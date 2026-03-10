namespace BandASystems.Api.Models;

public class Document
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? FilePath { get; set; }
    public string? FileType { get; set; }
    public long? FileSizeBytes { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
    public string? UploadedBy { get; set; }

    // Binder link (optional — document can exist without a binder)
    public int? BinderId { get; set; }
    public Binder? Binder { get; set; }
    public string? ClientName { get; set; }

    // Inbox workflow
    public string InboxStatus { get; set; } = "New";   // New | Processing | FiledToBinder | Forwarded | Archived
    public string? ForwardedTo { get; set; }
    public string? ForwardedBy { get; set; }

    // Folder organisation
    public string? Folder { get; set; }
}
