using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _db;
    public DashboardController(AppDbContext db) => _db = db;

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary()
    {
        var taskCounts = await _db.Tasks
            .GroupBy(t => t.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync();

        var totalDocuments = await _db.Documents.CountAsync();
        var totalRoles = await _db.Roles.CountAsync();
        var totalTasks = await _db.Tasks.CountAsync();

        var income = await _db.BookkeepingEntries
            .Where(e => e.Type == TransactionType.Income)
            .SumAsync(e => (decimal?)e.Amount) ?? 0;

        var expenses = await _db.BookkeepingEntries
            .Where(e => e.Type == TransactionType.Expense)
            .SumAsync(e => (decimal?)e.Amount) ?? 0;

        var recentTasks = await _db.Tasks
            .OrderByDescending(t => t.CreatedAt)
            .Take(5)
            .Select(t => new { t.Id, t.Title, t.Status, t.Priority, t.DueDate })
            .ToListAsync();

        var totalBinders = await _db.Binders.CountAsync();
        var overdueBindersCount = await _db.Binders
            .CountAsync(b => b.DueDate < DateTime.UtcNow && b.Status != "Complete");

        var totalClients = await _db.Clients.CountAsync();
        var activeClients = await _db.Clients.CountAsync(c => c.Status == ClientStatus.Active);
        var totalStaff = await _db.Users.CountAsync();

        var bindersByStatus = await _db.Binders
            .GroupBy(b => b.Status)
            .Select(g => new { status = g.Key.ToString(), count = g.Count() })
            .ToListAsync();

        var recentBinders = await _db.Binders
            .Where(b => b.Status != "Complete")
            .OrderBy(b => b.DueDate)
            .Take(5)
            .Select(b => new {
                b.Id, b.Title, b.Status, b.DueDate, b.ClientName,
                assignedToName = b.AssignedTo != null ? (b.AssignedTo.DisplayName ?? b.AssignedTo.Username) : (string?)null
            })
            .ToListAsync();

        return Ok(new
        {
            taskCounts,
            totalTasks,
            totalDocuments,
            totalRoles,
            totalIncome = income,
            totalExpenses = expenses,
            balance = income - expenses,
            recentTasks,
            totalBinders,
            overdueBindersCount,
            totalClients,
            activeClients,
            totalStaff,
            bindersByStatus,
            recentBinders,
        });
    }
}
