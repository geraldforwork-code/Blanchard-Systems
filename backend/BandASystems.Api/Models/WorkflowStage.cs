namespace BandASystems.Api.Models;

public class WorkflowStage
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Order { get; set; }
    /// <summary>Badge background colour, e.g. "#dbeafe"</summary>
    public string Color { get; set; } = "#f3f4f6";
    /// <summary>Badge text colour, e.g. "#1e40af"</summary>
    public string TextColor { get; set; } = "#374151";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
