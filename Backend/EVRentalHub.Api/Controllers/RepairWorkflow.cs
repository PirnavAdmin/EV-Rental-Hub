using System.Net.Mail;
using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EVRentalHub.Api.Data;

namespace EVRentalHub.Api.Controllers;

public partial class BikeServiceController
{
    static bool OnDuty(RepairShift? shift, DateTime when)
    {
        if (shift?.Opens == null) return true;
        var start=TimeOnly.ParseExact(shift.Opens,"HH:mm");
        var end=TimeOnly.ParseExact(shift.Closes!,"HH:mm");
        return TimeOnly.FromDateTime(when).IsBetween(start,end);
    }

    async Task SaveShift(ServiceTechnician input)
    {
        var shift=await db.RepairShifts.FindAsync(input.Id);
        if(shift==null) db.RepairShifts.Add(shift=new(){Id=input.Id});
        Check(shift.Job==null || (input.Active && shift.Account==input.Account),"Finish or reassign the current job first.");
        if(!string.IsNullOrEmpty(input.Account))
            Check(await db.Customers.AnyAsync(c=>c.Status=="Active" && c.Id==input.Account && c.Phone==input.Phone),
                "Link a verified account ID with the same registered mobile number.");
        Check((string.IsNullOrEmpty(input.Opens) && string.IsNullOrEmpty(input.Closes)) ||
            (TimeOnly.TryParseExact(input.Opens,"HH:mm",out _) && TimeOnly.TryParseExact(input.Closes,"HH:mm",out _)
             && input.Opens!=input.Closes),"Enter valid opening and closing times, or leave both blank.");
        shift.Account=string.IsNullOrEmpty(input.Account)?null:input.Account;
        shift.Opens=string.IsNullOrEmpty(input.Opens)?null:input.Opens;
        shift.Closes=string.IsNullOrEmpty(input.Closes)?null:input.Closes;
    }

    async Task<RepairShift?> Worker()
    {
        var id=Owner;
        return await (from s in db.RepairShifts join t in db.ServiceTechnicians on s.Id equals t.Id
                      join c in db.Customers on s.Account equals c.Id
                      where s.Account==id && c.Status=="Active" && t.Active && c.Phone==t.Phone select s).SingleOrDefaultAsync();
    }

    [HttpPost(Customer+"/support"),Authorize(Roles="customer")]
    public async Task<object> Support(ServiceChange change)
    {
        Check(!string.IsNullOrWhiteSpace(change.Note),"Describe what happened and where you need help.");
        var account=await db.Customers.SingleAsync(c=>c.Id==Owner && c.Status=="Active");
        var type="Emergency bike service";
        var detail=change.Note!.Trim();
        var customer=account.Id+" · "+account.Name;
        customer=customer[..Math.Min(100,customer.Length)];
        var existing=await db.Requests.FirstOrDefaultAsync(r=>r.Customer==customer && r.Type==type &&
            r.Detail==detail && r.Status=="Pending");
        if(existing!=null)return new {existing.Id};
        var id="REQ-"+Guid.NewGuid().ToString("N")[..16];
        db.Requests.Add(new(){Id=id,Customer=customer,Type=type,Detail=detail,Date=Now.ToString("yyyy-MM-dd")});
        await Save();
        return new {id};
    }

    [HttpPost(Customer+"/workspace/availability"),Authorize(Roles="customer")]
    public async Task<object> Availability(ServiceChange input)
    {
        var worker=await Worker() ?? throw new KeyNotFoundException();
        var t=await db.ServiceTechnicians.SingleAsync(t=>t.Id==worker.Id);
        Check(t.Revision==input.Revision,"Refresh technician details.");
        t.Available=input.Action=="online";
        t.Revision++;
        await Save();
        return new { t.Id };
    }

    [HttpPost(Customer+"/workspace/{id}"),Authorize(Roles="customer")]
    public Task<object> Work(string id,ServiceChange change)=>UpdateTicket(id,change,false,true);

    [HttpGet(Customer+"/{id}/images/{kind}"),HttpGet(Admin+"/{id}/images/{kind}")]
    [Authorize(Roles="admin,customer")]
    public async Task<string[]> Gallery(string id,string kind)
    {
        var row=await db.ServiceTickets.FindAsync(id) ?? throw new KeyNotFoundException();
        if(!User.IsInRole("admin") && row.Owner!=Owner && (await Worker())?.Id!=Read(row).Visit.TechnicianId)
            throw new KeyNotFoundException();
        Check(kind is "damage" or "before" or "after","Unknown gallery.");
        var key=kind=="damage"?id:id+(kind=="before"?"B":"A");
        return System.Text.Json.JsonSerializer.Deserialize<string[]>((await db.ServiceImages.FindAsync(key)
            ?? throw new KeyNotFoundException()).Images)!;
    }

    IDataProtector Codes => protector.CreateProtector("bike-service-completion-v1");
    async Task SendCode(ServiceTicket row,ServiceDetail d)
    {
        var record=await db.RepairCodes.FindAsync(row.Id);
        if(record==null) db.RepairCodes.Add(record=new(){Id=row.Id});
        Check(record.Sent.AddMinutes(1)<=Now,"Wait one minute before requesting another code.");
        if(record.Attempts>=5) Check(record.Sent.AddMinutes(10)<=Now,"Too many attempts. Wait ten minutes.");
        var code=RandomNumberGenerator.GetInt32(100000,1000000).ToString();
        if(!env.IsDevelopment())
        {
            var email=await db.Customers.Where(c=>c.Id==row.Owner).Select(c=>c.Email).SingleAsync();
            var smtp=config.GetSection("ServiceSmtp");
            Check(!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(smtp["Host"]) &&
                !string.IsNullOrWhiteSpace(smtp["From"]),"Registered email and service email delivery must be configured.");
            try {
                using var client=new SmtpClient(smtp["Host"],smtp.GetValue("Port",587)){EnableSsl=true};
                if(!string.IsNullOrEmpty(smtp["User"])) client.Credentials=new System.Net.NetworkCredential(smtp["User"],smtp["Password"]);
                using var mail=new MailMessage { From=new MailAddress(smtp["From"]!), Subject="EV Rental Hub repair verification",
                    Body=$"Service {row.Id}. After inspecting your repair, share {code} with your technician. Expires in 10 minutes." };
                mail.To.Add(new MailAddress(email!));
                await client.SendMailAsync(mail);
            } catch(Exception ex) when(ex is SmtpException or FormatException or InvalidOperationException or ArgumentException) {
                throw new ArgumentException("Unable to deliver verification email. Check registered email and mail settings.");
            }
        }
        record.Secret=Codes.Protect(row.Id+":"+code);
        record.Attempts=0;
        record.Sent=Now;
        d.CodeSent=record.Sent;
    }

    async Task VerifyCode(ServiceTicket row,string? code)
    {
        var record=await db.RepairCodes.FindAsync(row.Id) ?? throw new ArgumentException("Request a code first.");
        Check(record.Sent.AddMinutes(10)>Now && record.Attempts<5,"Code expired or locked. Request a new code.");
        if(Codes.Unprotect(record.Secret)!=row.Id+":"+code)
        {
            record.Attempts++;
            await Save();
            throw new ArgumentException($"Incorrect code. {5-record.Attempts} attempts remaining.");
        }
        db.RepairCodes.Remove(record);
    }

    [HttpGet(Customer+"/{id}/development-code"),Authorize(Roles="customer")]
    public async Task<object> Demo(string id)
    {
        if(!env.IsDevelopment() || !await db.ServiceTickets.AnyAsync(t=>t.Id==id && t.Owner==Owner))
            throw new KeyNotFoundException();
        var record=await db.RepairCodes.FindAsync(id) ?? throw new KeyNotFoundException();
        return new { code=Codes.Unprotect(record.Secret).Split(':')[1] };
    }
}
