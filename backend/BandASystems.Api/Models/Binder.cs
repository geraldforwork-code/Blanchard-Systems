namespace BandASystems.Api.Models;

public enum BinderType { WorkingPapers, TaxReturn, Audit, Compilation, Other }

public class Binder
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public BinderType Type { get; set; } = BinderType.WorkingPapers;
    public string Status { get; set; } = "Preparation";
    public string? ClientName { get; set; }
    public string? Period { get; set; }          // e.g. "FY2025", "Q1 2026"
    public string? Notes { get; set; }
    public int? AssignedToId { get; set; }
    public User? AssignedTo { get; set; }
    public DateTime DueDate { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<BinderHistory> History { get; set; } = [];

    // ── CaseWare integration ────────────────────────────────────────────────
    /// <summary>Full UNC or local path to the CaseWare .ac file, e.g. \\server\cw\FY2025\Smith.ac</summary>
    public string? CaseWareFilePath { get; set; }
    /// <summary>CaseWare client code / entity code, e.g. "SMITH001"</summary>
    public string? CaseWareClientCode { get; set; }
    /// <summary>CaseWare engagement ID or reference number</summary>
    public string? CaseWareEngagementId { get; set; }
    /// <summary>UTC timestamp of the last time the file path was verified or synced</summary>
    public DateTime? CaseWareLastSyncAt { get; set; }
}
