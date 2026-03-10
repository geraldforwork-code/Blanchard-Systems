using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TimeEntriesController : ControllerBase
{
    private readonly AppDbContext _db;
    public TimeEntriesController(AppDbContext db) => _db = db;

    // ── List entries — filterable by userId, date range, status ────────────
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? userId,
        [FromQuery] string? date,       // ISO date — returns entries for that day
        [FromQuery] string? weekOf,     // ISO date inside the week — returns Mon–Sun
        [FromQuery] string? status)
    {
        var q = _db.TimeEntries
            .Include(t => t.WorkCode)
            .Include(t => t.User)
            .AsQueryable();

        if (userId.HasValue)
            q = q.Where(t => t.UserId == userId.Value);

        if (!string.IsNullOrEmpty(date) && DateTime.TryParse(date, out var d))
        {
            var start = d.Date;
            var end   = start.AddDays(1);
            q = q.Where(t => t.Date >= start && t.Date < end);
        }
        else if (!string.IsNullOrEmpty(weekOf) && DateTime.TryParse(weekOf, out var w))
        {
            var mon = w.Date.AddDays(-(((int)w.DayOfWeek + 6) % 7));   // Monday
            var sun = mon.AddDays(7);
            q = q.Where(t => t.Date >= mon && t.Date < sun);
        }

        if (!string.IsNullOrEmpty(status))
            q = q.Where(t => t.Status == status);

        var entries = await q
            .OrderByDescending(t => t.Date)
            .ThenByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                t.Id, t.UserId,
                userName     = t.User != null ? (t.User.DisplayName ?? t.User.Username) : (string?)null,
                t.BinderId,
                t.ClientName,
                t.WorkCodeId,
                workCodeName = t.WorkCode != null ? t.WorkCode.Name : (string?)null,
                workCodeCode = t.WorkCode != null ? t.WorkCode.Code : (string?)null,
                t.Date, t.Hours, t.Notes, t.IsBillable, t.Status,
                t.TimesheetId, t.CreatedAt, t.UpdatedAt,
            })
            .ToListAsync();

        return Ok(entries);
    }

    // ── Get single entry ────────────────────────────────────────────────────
    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var entry = await _db.TimeEntries
            .Include(t => t.WorkCode)
            .Include(t => t.User)
            .Where(t => t.Id == id)
            .Select(t => new
            {
                t.Id, t.UserId,
                userName     = t.User != null ? (t.User.DisplayName ?? t.User.Username) : (string?)null,
                t.BinderId,
                t.ClientName,
                t.WorkCodeId,
                workCodeName = t.WorkCode != null ? t.WorkCode.Name : (string?)null,
                workCodeCode = t.WorkCode != null ? t.WorkCode.Code : (string?)null,
                t.Date, t.Hours, t.Notes, t.IsBillable, t.Status,
                t.TimesheetId, t.CreatedAt, t.UpdatedAt,
            })
            .FirstOrDefaultAsync();

        if (entry is null) return NotFound();
        return Ok(entry);
    }

    // ── Create ───────────────────────────────────────────────────────────────
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] TimeEntryRequest req)
    {
        if (req.UserId <= 0)    return BadRequest(new { message = "UserId is required." });
        if (req.Hours <= 0)     return BadRequest(new { message = "Hours must be greater than zero." });

        // Denormalise client name from binder if not supplied
        string? clientName = req.ClientName?.Trim();
        if (string.IsNullOrEmpty(clientName) && req.BinderId.HasValue)
        {
            clientName = await _db.Binders
                .Where(b => b.Id == req.BinderId.Value)
                .Select(b => b.ClientName)
                .FirstOrDefaultAsync();
        }

        var entry = new TimeEntry
        {
            UserId      = req.UserId,
            BinderId    = req.BinderId,
            ClientName  = clientName,
            WorkCodeId  = req.WorkCodeId,
            Date        = req.Date.Date,
            Hours       = Math.Round(req.Hours, 2),
            Notes       = req.Notes?.Trim(),
            IsBillable  = req.IsBillable,
            Status      = "Draft",
            CreatedAt   = DateTime.UtcNow,
            UpdatedAt   = DateTime.UtcNow,
        };

        _db.TimeEntries.Add(entry);
        await _db.SaveChangesAsync();

        // Return with joined data
        return await Get(entry.Id);
    }

    // ── Update ───────────────────────────────────────────────────────────────
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] TimeEntryRequest req)
    {
        var entry = await _db.TimeEntries.FindAsync(id);
        if (entry is null) return NotFound();
        if (entry.Status == "Approved")
            return BadRequest(new { message = "Approved entries cannot be edited." });

        string? clientName = req.ClientName?.Trim();
        if (string.IsNullOrEmpty(clientName) && req.BinderId.HasValue)
        {
            clientName = await _db.Binders
                .Where(b => b.Id == req.BinderId.Value)
                .Select(b => b.ClientName)
                .FirstOrDefaultAsync();
        }

        entry.BinderId   = req.BinderId;
        entry.ClientName = clientName;
        entry.WorkCodeId = req.WorkCodeId;
        entry.Date       = req.Date.Date;
        entry.Hours      = Math.Round(req.Hours, 2);
        entry.Notes      = req.Notes?.Trim();
        entry.IsBillable = req.IsBillable;
        entry.UpdatedAt  = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await Get(id);
    }

    // ── Delete ────────────────────────────────────────────────────────────────
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var entry = await _db.TimeEntries.FindAsync(id);
        if (entry is null) return NotFound();
        if (entry.Status == "Approved")
            return BadRequest(new { message = "Approved entries cannot be deleted." });

        _db.TimeEntries.Remove(entry);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Deleted." });
    }

    // ── Summary: total hours per user per day for a week ─────────────────────
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] int? userId, [FromQuery] string? weekOf)
    {
        var q = _db.TimeEntries.AsQueryable();
        if (userId.HasValue) q = q.Where(t => t.UserId == userId);

        if (!string.IsNullOrEmpty(weekOf) && DateTime.TryParse(weekOf, out var w))
        {
            var mon = w.Date.AddDays(-(((int)w.DayOfWeek + 6) % 7));
            var sun = mon.AddDays(7);
            q = q.Where(t => t.Date >= mon && t.Date < sun);
        }

        var rows = await q
            .GroupBy(t => new { t.UserId, t.Date })
            .Select(g => new
            {
                g.Key.UserId,
                g.Key.Date,
                totalHours    = g.Sum(t => t.Hours),
                billableHours = g.Where(t => t.IsBillable).Sum(t => t.Hours),
                entryCount    = g.Count(),
            })
            .ToListAsync();

        return Ok(rows);
    }

    public record TimeEntryRequest(
        int UserId, int? BinderId, string? ClientName, int? WorkCodeId,
        DateTime Date, decimal Hours, string? Notes, bool IsBillable);
}
