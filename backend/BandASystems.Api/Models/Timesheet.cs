namespace BandASystems.Api.Models;

public class Timesheet
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }

    /// <summary>Draft | Submitted | Approved | Rejected</summary>
    public string Status { get; set; } = "Draft";

    public DateTime? SubmittedAt { get; set; }
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public string? Notes { get; set; }

    public List<TimeEntry> Entries { get; set; } = [];

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
