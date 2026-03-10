using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TimesheetsController : ControllerBase
{
    private readonly AppDbContext _db;
    public TimesheetsController(AppDbContext db) => _db = db;

    // ── List timesheets ────────────────────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? userId, [FromQuery] string? status)
    {
        var q = _db.Timesheets
            .Include(ts => ts.User)
            .Include(ts => ts.Entries)
            .AsQueryable();

        if (userId.HasValue) q = q.Where(ts => ts.UserId == userId);
        if (!string.IsNullOrEmpty(status)) q = q.Where(ts => ts.Status == status);

        var sheets = await q
            .OrderByDescending(ts => ts.PeriodStart)
            .Select(ts => new
            {
                ts.Id, ts.UserId,
                userName     = ts.User != null ? (ts.User.DisplayName ?? ts.User.Username) : (string?)null,
                ts.PeriodStart, ts.PeriodEnd, ts.Status,
                ts.SubmittedAt, ts.ApprovedBy, ts.ApprovedAt, ts.Notes,
                ts.CreatedAt,
                totalHours    = ts.Entries.Sum(e => e.Hours),
                billableHours = ts.Entries.Where(e => e.IsBillable).Sum(e => e.Hours),
                entryCount    = ts.Entries.Count,
            })
            .ToListAsync();

        return Ok(sheets);
    }

    // ── Get single timesheet with all entries ──────────────────────────────
    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var ts = await _db.Timesheets
            .Include(ts => ts.User)
            .Include(ts => ts.Entries)
                .ThenInclude(e => e.WorkCode)
            .Include(ts => ts.Entries)
                .ThenInclude(e => e.Binder)
            .FirstOrDefaultAsync(ts => ts.Id == id);

        if (ts is null) return NotFound();

        return Ok(new
        {
            ts.Id, ts.UserId,
            userName     = ts.User != null ? (ts.User.DisplayName ?? ts.User.Username) : (string?)null,
            ts.PeriodStart, ts.PeriodEnd, ts.Status,
            ts.SubmittedAt, ts.ApprovedBy, ts.ApprovedAt, ts.Notes,
            ts.CreatedAt,
            totalHours    = ts.Entries.Sum(e => e.Hours),
            billableHours = ts.Entries.Where(e => e.IsBillable).Sum(e => (decimal?)e.Hours) ?? 0,
            entries = ts.Entries.OrderBy(e => e.Date).Select(e => new
            {
                e.Id, e.UserId, e.BinderId,
                e.ClientName,
                e.WorkCodeId,
                workCodeName = e.WorkCode?.Name,
                workCodeCode = e.WorkCode?.Code,
                e.Date, e.Hours, e.Notes, e.IsBillable, e.Status,
            }),
        });
    }

    // ── Create / transfer draft entries into a new timesheet ────────────────
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateTimesheetRequest req)
    {
        if (req.UserId <= 0) return BadRequest(new { message = "UserId is required." });

        var mon = req.PeriodStart.Date.AddDays(-(((int)req.PeriodStart.DayOfWeek + 6) % 7));
        var sun = mon.AddDays(6);

        // Prevent duplicate timesheet for the same period
        var existing = await _db.Timesheets.FirstOrDefaultAsync(
            ts => ts.UserId == req.UserId && ts.PeriodStart == mon);
        if (existing is not null)
            return BadRequest(new { message = "A timesheet for this period already exists.", id = existing.Id });

        // Gather draft entries for that week/user
        var entries = await _db.TimeEntries
            .Where(t => t.UserId == req.UserId
                     && t.TimesheetId == null
                     && t.Status == "Draft"
                     && t.Date >= mon && t.Date <= sun)
            .ToListAsync();

        var sheet = new Timesheet
        {
            UserId      = req.UserId,
            PeriodStart = mon,
            PeriodEnd   = sun,
            Status      = "Draft",
            Notes       = req.Notes?.Trim(),
            CreatedAt   = DateTime.UtcNow,
        };
        _db.Timesheets.Add(sheet);
        await _db.SaveChangesAsync();

        // Link entries to this timesheet
        foreach (var e in entries)
        {
            e.TimesheetId = sheet.Id;
            e.UpdatedAt   = DateTime.UtcNow;
        }
        await _db.SaveChangesAsync();

        return await Get(sheet.Id);
    }

    // ── Submit for approval ────────────────────────────────────────────────
    [HttpPut("{id}/submit")]
    public async Task<IActionResult> Submit(int id)
    {
        var ts = await _db.Timesheets.Include(ts => ts.Entries).FirstOrDefaultAsync(ts => ts.Id == id);
        if (ts is null) return NotFound();
        if (ts.Status != "Draft")
            return BadRequest(new { message = "Only Draft timesheets can be submitted." });
        if (!ts.Entries.Any())
            return BadRequest(new { message = "Cannot submit an empty timesheet." });

        ts.Status      = "Submitted";
        ts.SubmittedAt = DateTime.UtcNow;

        foreach (var e in ts.Entries.Where(e => e.Status == "Draft"))
            e.Status = "Submitted";

        await _db.SaveChangesAsync();
        return Ok(new { message = "Timesheet submitted for approval." });
    }

    // ── Approve ────────────────────────────────────────────────────────────
    [HttpPut("{id}/approve")]
    public async Task<IActionResult> Approve(int id, [FromBody] ApproveRequest req)
    {
        var ts = await _db.Timesheets.Include(ts => ts.Entries).FirstOrDefaultAsync(ts => ts.Id == id);
        if (ts is null) return NotFound();
        if (ts.Status != "Submitted")
            return BadRequest(new { message = "Only Submitted timesheets can be approved." });

        ts.Status     = "Approved";
        ts.ApprovedBy = req.ApprovedBy;
        ts.ApprovedAt = DateTime.UtcNow;

        foreach (var e in ts.Entries)
            e.Status = "Approved";

        await _db.SaveChangesAsync();
        return Ok(new { message = "Timesheet approved." });
    }

    // ── Reject / return to draft ────────────────────────────────────────────
    [HttpPut("{id}/reject")]
    public async Task<IActionResult> Reject(int id, [FromBody] ApproveRequest req)
    {
        var ts = await _db.Timesheets.Include(ts => ts.Entries).FirstOrDefaultAsync(ts => ts.Id == id);
        if (ts is null) return NotFound();
        if (ts.Status != "Submitted")
            return BadRequest(new { message = "Only Submitted timesheets can be rejected." });

        ts.Status = "Draft";
        ts.Notes  = string.IsNullOrWhiteSpace(req.ApprovedBy) ? ts.Notes
                    : $"Returned by {req.ApprovedBy}: {req.Note}";

        foreach (var e in ts.Entries.Where(e => e.Status == "Submitted"))
            e.Status = "Draft";

        await _db.SaveChangesAsync();
        return Ok(new { message = "Timesheet returned for revision." });
    }

    // ── Delete (draft only) ────────────────────────────────────────────────
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var ts = await _db.Timesheets.Include(ts => ts.Entries).FirstOrDefaultAsync(ts => ts.Id == id);
        if (ts is null) return NotFound();
        if (ts.Status == "Approved")
            return BadRequest(new { message = "Approved timesheets cannot be deleted." });

        // Unlink entries so they can be associated with a new timesheet
        foreach (var e in ts.Entries)
        {
            e.TimesheetId = null;
            e.Status      = "Draft";
        }

        _db.Timesheets.Remove(ts);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Deleted." });
    }

    public record CreateTimesheetRequest(int UserId, DateTime PeriodStart, string? Notes);
    public record ApproveRequest(string ApprovedBy, string? Note);
}
