namespace BandASystems.Api.Models;

public class BinderHistory
{
    public int Id { get; set; }
    public int BinderId { get; set; }
    public Binder Binder { get; set; } = null!;
    public string FromStatus { get; set; } = string.Empty;
    public string ToStatus { get; set; } = string.Empty;
    public int? AssignedToId { get; set; }
    public string? AssignedToName { get; set; }
    public string? ActionNote { get; set; }
    public string? ChangedBy { get; set; }
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}
