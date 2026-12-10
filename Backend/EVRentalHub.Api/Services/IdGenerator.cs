namespace EVRentalHub.Api.Services;

public static class IdGenerator
{
    public static string NextId(IEnumerable<string> existingIds, string prefix, int minDigits = 3, int defaultStart = 1)
    {
        int max = defaultStart - 1;
        foreach (var id in existingIds)
        {
            if (id.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) &&
                int.TryParse(id[prefix.Length..], out var num) &&
                num > max)
            {
                max = num;
            }
        }
        return $"{prefix}{(max + 1).ToString($"D{minDigits}")}";
    }
}
