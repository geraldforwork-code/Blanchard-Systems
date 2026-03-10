namespace BandASystems.Api.Models;

public class TimeEntry
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    /// <summary>Optional link to a binder (project). If null, ClientName serves as the project reference.</summary>
    public int? BinderId { get; set; }
    public Binder? Binder { get; set; }

    /// <summary>Denormalised client name — populated from the linked binder or entered manually.</summary>
    public string? ClientName { get; set; }

    public int? WorkCodeId { get; set; }
    public WorkCode? WorkCode { get; set; }

    public DateTime Date { get; set; }

    /// <summary>Duration in decimal hours, e.g. 1.5 = 1h 30m.</summary>
    public decimal Hours { get; set; }

    public string? Notes { get; set; }
    public bool IsBillable { get; set; } = true;

    /// <summary>Draft | Submitted | Approved</summary>
    public string Status { get; set; } = "Draft";

    /// <summary>Set when the entry is transferred to a timesheet.</summary>
    public int? TimesheetId { get; set; }
    public Timesheet? Timesheet { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
