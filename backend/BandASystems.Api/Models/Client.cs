namespace BandASystems.Api.Models;

public enum ClientType   { Individual, Company, Trust, Partnership, SMSF, Other }
public enum ClientStatus { Active, Inactive, Prospect }

public class Client
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;   // e.g. "ACM001"
    public ClientType Type { get; set; } = ClientType.Company;
    public ClientStatus Status { get; set; } = ClientStatus.Active;
    public string? ContactPerson { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? Industry { get; set; }
    public string? ABN { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
