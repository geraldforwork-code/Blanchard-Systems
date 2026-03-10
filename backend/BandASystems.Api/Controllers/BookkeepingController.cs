using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BookkeepingController : ControllerBase
{
    private readonly AppDbContext _db;
    public BookkeepingController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await _db.BookkeepingEntries.OrderByDescending(e => e.Date).ToListAsync());

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var entry = await _db.BookkeepingEntries.FindAsync(id);
        return entry is null ? NotFound() : Ok(entry);
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary()
    {
        var entries = await _db.BookkeepingEntries.ToListAsync();
        var income = entries.Where(e => e.Type == TransactionType.Income).Sum(e => e.Amount);
        var expenses = entries.Where(e => e.Type == TransactionType.Expense).Sum(e => e.Amount);
        return Ok(new { TotalIncome = income, TotalExpenses = expenses, Balance = income - expenses });
    }

    [HttpPost]
    public async Task<IActionResult> Create(BookkeepingEntry entry)
    {
        entry.CreatedAt = DateTime.UtcNow;
        _db.BookkeepingEntries.Add(entry);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = entry.Id }, entry);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, BookkeepingEntry updated)
    {
        var entry = await _db.BookkeepingEntries.FindAsync(id);
        if (entry is null) return NotFound();
        entry.Type = updated.Type;
        entry.Description = updated.Description;
        entry.Amount = updated.Amount;
        entry.Category = updated.Category;
        entry.Date = updated.Date;
        entry.Reference = updated.Reference;
        entry.Notes = updated.Notes;
        await _db.SaveChangesAsync();
        return Ok(entry);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var entry = await _db.BookkeepingEntries.FindAsync(id);
        if (entry is null) return NotFound();
        _db.BookkeepingEntries.Remove(entry);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
