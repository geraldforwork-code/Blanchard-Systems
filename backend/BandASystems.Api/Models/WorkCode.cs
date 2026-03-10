namespace BandASystems.Api.Models;

public class WorkCode
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;     // e.g. "TAX", "AUD", "ADV"
    public string Name { get; set; } = string.Empty;     // e.g. "Tax Compliance", "Audit"
    public string? Description { get; set; }
    public decimal DefaultRate { get; set; } = 0;        // Default hourly charge rate
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
