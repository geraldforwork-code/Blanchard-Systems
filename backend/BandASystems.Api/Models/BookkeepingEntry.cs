namespace BandASystems.Api.Models;

public enum TransactionType { Income, Expense }

public class BookkeepingEntry
{
    public int Id { get; set; }
    public TransactionType Type { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Category { get; set; } // e.g. Gig Fee, Equipment, Travel, Studio
    public DateTime Date { get; set; }
    public string? Reference { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
