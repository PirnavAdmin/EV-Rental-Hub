using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.DataProtection;
namespace EVRentalHub.Api.Services;
public partial class RentalWorkflow
{
    async Task Scan(byte[] bytes, bool validateMask = false)
    {
        using var scan = new System.Diagnostics.Process();
        scan.StartInfo = new System.Diagnostics.ProcessStartInfo(validateMask ? Setting("MaskValidator") : Setting("ClamScan"), validateMask ? "" : "--no-summary -")
        {
            UseShellExecute = false,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            CreateNoWindow = true
        };
        scan.Start();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        try
        {
            await scan.StandardInput.BaseStream.WriteAsync(bytes, timeout.Token);
            scan.StandardInput.Close();
            var output = await scan.StandardOutput.ReadToEndAsync(timeout.Token);
            await scan.WaitForExitAsync(timeout.Token);
            Require(scan.ExitCode == 0 && (validateMask ? output.Trim()=="MASKED" : output.Contains("OK")), validateMask ? "Use a masked document or an alternative ID." : "Security scan failed.");
        }
        finally { if (!scan.HasExited) scan.Kill(); }
    }
    async Task<bool> Verified(string owner, string kind, string value)
    {
        var proof = await db.ContactProofs.FindAsync(owner + ":" + kind);
        return proof != null && proof.Verified > Now.AddDays(-30) && Cipher(proof.Id).Unprotect(proof.Destination) == value;
    }
    public async Task<object> Contact(string owner, string kind, ChallengeInput input, bool verify)
    {
        var value = input.Destination.Trim();
        Require(kind == "phone" ? Mobile(value) : kind == "email" && Email(value), "Invalid contact.");
        var id = owner + ":" + kind;
        var proof = await db.ContactProofs.FindAsync(id);
        if (!verify)
        {
            Require(providers.MessagingEnabled, "Verification delivery is unavailable.");
            Require(proof == null || proof.Sent <= Now.AddSeconds(-60), "Wait one minute before resending.");
            if (proof == null)
            {
                proof = new ContactProof { Id = id, CustomerId = owner, Destination = "" };
                db.Add(proof);
            }
            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            proof.Sent = Now; proof.Attempts = 0; proof.Verified = null;
            proof.Destination = Cipher(id).Protect(value);
            proof.Challenge = Cipher("challenge." + id).Protect(code);
            proof.Revision++;
            await db.SaveChangesAsync();
            await providers.SendCode(kind, value, code);
            return new { retryAfter = 60 };
        }
        if (proof == null || proof.Sent < Now.AddMinutes(-5) || proof.Attempts >= 5 || proof.Challenge == "" ||
            Cipher(id).Unprotect(proof.Destination) != value) throw new ArgumentException("Challenge expired. Request another code.");
        proof.Attempts++; proof.Revision++;
        var valid = CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(Cipher("challenge." + id).Unprotect(proof.Challenge)), Encoding.UTF8.GetBytes(input.Code ?? ""));
        if (valid) { proof.Verified = Now; proof.Challenge = ""; }
        await db.SaveChangesAsync();
        Require(valid, "Incorrect code.");
        return new { verified = true };
    }
    string FilePath(string key)
    {
        var dir = Setting("PrivateDirectory");
        Require(Path.IsPathFullyQualified(dir) && !Path.GetFullPath(dir).StartsWith(Directory.GetCurrentDirectory(), StringComparison.OrdinalIgnoreCase), "Configure private storage outside the app.");
        Directory.CreateDirectory(dir);
        return Path.Combine(dir, key + ".evdoc");
    }
    public async Task<object> Document(RentalCase row, string kind, int revision, IFormFile? file)
    {
        Edit(row, revision);
        var d = Read(row);
        Require(Required(row, d).Contains(kind), "Unsupported document.");
        if (file == null) d.Files.Remove(kind);
        else
        {
            Require(file.Length is > 0 and <= 5242880, "Maximum file size is 5 MB.");
            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            var bytes = ms.ToArray();
            var mime = Path.GetExtension(file.FileName).ToLowerInvariant() switch
            {
                ".jpg" or ".jpeg" when bytes.AsSpan().StartsWith(new byte[] { 255, 216, 255 }) => "image/jpeg",
                ".png" when bytes.AsSpan().StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) => "image/png",
                ".pdf" when bytes.AsSpan().StartsWith("%PDF-"u8) => "application/pdf",
                _ => throw new ArgumentException("Unsupported or damaged document.")
            };
            Require(file.ContentType == mime, "MIME mismatch.");
            await Scan(bytes);
            if (kind is "identity" or "reverse" && d.Get("idType")=="Masked Aadhaar") await Scan(bytes,true);
            var key = Guid.NewGuid().ToString("N");
            await File.WriteAllBytesAsync(FilePath(key), Cipher(key).Protect(bytes));
            d.Files[kind] = new(key, mime, file.Length, Now);
        }
        d.ValidUntil = null;
        await Save(row, d);
        return await View(row);
    }
    public async Task<(byte[], string)> Preview(RentalCase row, string kind)
    {
        var f = Read(row).Files[kind];
        return (Cipher(f.Key).Unprotect(await File.ReadAllBytesAsync(FilePath(f.Key))), f.Mime);
    }
    public async Task Cleanup()
    {
        await db.ContactProofs.Where(x => x.Sent < Now.AddDays(-31)).ExecuteDeleteAsync();
        await db.RentalCases.Where(x => x.State == "Draft" && x.Updated < Now.AddDays(-30)).ExecuteDeleteAsync();
        
        var keys = new HashSet<string>();
        foreach (var row in await db.RentalCases.ToListAsync())
        {
            var d = Read(row);
            if ((row.State == "Approved" || row.State == "Pending" || row.State == "Under Review") && row.Start < India)
            {
                row.State = "Expired";
                await Save(row, d);
            }
            if (row.State is "Confirmed" or "Expired" or "Cancelled" or "Rejected" or "Resubmission Required" &&
                row.Updated < Now.AddDays(-30) && (row.End == null || row.End < India) && d.Files.Count > 0)
            {
                d.Files.Clear(); d.Fields.Clear(); d.ValidUntil = null;
                await Save(row, d);
            }
            foreach (var f in d.Files.Values) keys.Add(f.Key);
        }
        if (string.IsNullOrEmpty(config["Rental:PrivateDirectory"])) return;
        foreach (var path in Directory.EnumerateFiles(Path.GetDirectoryName(FilePath("probe"))!, "*.evdoc"))
            if (Guid.TryParseExact(Path.GetFileNameWithoutExtension(path), "N", out _) && !keys.Contains(Path.GetFileNameWithoutExtension(path)) && File.GetLastWriteTimeUtc(path) < Now.AddDays(-1)) File.Delete(path);
    }
}
public class RentalCleanup(IServiceScopeFactory factory, ILogger<RentalCleanup> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        while (await timer.WaitForNextTickAsync(stop))
        {
            try { using var scope = factory.CreateScope(); await scope.ServiceProvider.GetRequiredService<RentalWorkflow>().Cleanup(); }
            catch (Exception) { log.LogError("Rental cleanup failed. Check database and storage."); }
        }
    }
}
