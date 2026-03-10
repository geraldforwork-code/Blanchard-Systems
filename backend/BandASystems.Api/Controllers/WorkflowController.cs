using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WorkflowController : ControllerBase
{
    private readonly AppDbContext _db;
    public WorkflowController(AppDbContext db) => _db = db;

    // ── List all binders ────────────────────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var binders = await _db.Binders
            .OrderByDescending(b => b.UpdatedAt)
            .Select(b => new
            {
                b.Id, b.Title, b.Type, b.Status, b.ClientName,
                b.Period, b.Notes, b.DueDate, b.CreatedAt, b.UpdatedAt,
                assignedToId   = b.AssignedToId,
                assignedToName = b.AssignedTo != null
                    ? (b.AssignedTo.DisplayName ?? b.AssignedTo.Username)
                    : (string?)null,
                b.CaseWareFilePath, b.CaseWareClientCode,
                b.CaseWareEngagementId, b.CaseWareLastSyncAt,
            })
            .ToListAsync();

        return Ok(binders);
    }

    // ── Get single binder with full history ─────────────────────────────────
    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var binder = await _db.Binders
            .Include(b => b.History.OrderByDescending(h => h.ChangedAt))
            .Where(b => b.Id == id)
            .Select(b => new
            {
                b.Id, b.Title, b.Type, b.Status, b.ClientName,
                b.Period, b.Notes, b.DueDate, b.CreatedAt, b.UpdatedAt,
                assignedToId   = b.AssignedToId,
                assignedToName = b.AssignedTo != null
                    ? (b.AssignedTo.DisplayName ?? b.AssignedTo.Username)
                    : (string?)null,
                b.CaseWareFilePath, b.CaseWareClientCode,
                b.CaseWareEngagementId, b.CaseWareLastSyncAt,
                history = b.History.OrderByDescending(h => h.ChangedAt).Select(h => new
                {
                    h.Id, h.FromStatus, h.ToStatus,
                    h.AssignedToId, h.AssignedToName,
                    h.ActionNote, h.ChangedBy, h.ChangedAt,
                }),
            })
            .FirstOrDefaultAsync();

        if (binder is null) return NotFound();
        return Ok(binder);
    }

    // ── Create ───────────────────────────────────────────────────────────────
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateBinderRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Title is required" });

        var binder = new Binder
        {
            Title      = req.Title.Trim(),
            Type       = req.Type,
            Status     = "Preparation",
            ClientName = req.ClientName?.Trim(),
            Period     = req.Period?.Trim(),
            Notes      = req.Notes?.Trim(),
            DueDate    = req.DueDate,
            AssignedToId          = req.AssignedToId,
            CaseWareFilePath      = req.CaseWareFilePath?.Trim(),
            CaseWareClientCode    = req.CaseWareClientCode?.Trim(),
            CaseWareEngagementId  = req.CaseWareEngagementId?.Trim(),
        };

        _db.Binders.Add(binder);
        await _db.SaveChangesAsync();

        if (req.AssignedToId.HasValue)
        {
            var user = await _db.Users.FindAsync(req.AssignedToId.Value);
            _db.BinderHistories.Add(new BinderHistory
            {
                BinderId       = binder.Id,
                FromStatus     = "Preparation",
                ToStatus       = "Preparation",
                AssignedToId   = binder.AssignedToId,
                AssignedToName = user != null ? (user.DisplayName ?? user.Username) : null,
                ActionNote     = "Binder created and assigned",
                ChangedBy      = req.ChangedBy,
            });
            await _db.SaveChangesAsync();
        }

        return CreatedAtAction(nameof(Get), new { id = binder.Id }, new { binder.Id });
    }

    // ── Update metadata (title, client, period, due date, notes) ────────────
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateBinderRequest req)
    {
        var binder = await _db.Binders.FindAsync(id);
        if (binder is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(req.Title)) binder.Title = req.Title.Trim();
        if (req.Type.HasValue)       binder.Type       = req.Type.Value;
        if (req.ClientName != null)  binder.ClientName = req.ClientName.Trim();
        if (req.Period     != null)  binder.Period     = req.Period.Trim();
        if (req.Notes      != null)  binder.Notes      = req.Notes.Trim();
        if (req.DueDate.HasValue)    binder.DueDate    = req.DueDate.Value;
        // CaseWare fields: empty string clears the value, null means no change
        if (req.CaseWareFilePath     != null) binder.CaseWareFilePath     = req.CaseWareFilePath.Trim()     == "" ? null : req.CaseWareFilePath.Trim();
        if (req.CaseWareClientCode   != null) binder.CaseWareClientCode   = req.CaseWareClientCode.Trim()   == "" ? null : req.CaseWareClientCode.Trim();
        if (req.CaseWareEngagementId != null) binder.CaseWareEngagementId = req.CaseWareEngagementId.Trim() == "" ? null : req.CaseWareEngagementId.Trim();
        if (req.CaseWareFilePath != null && !string.IsNullOrWhiteSpace(req.CaseWareFilePath))
            binder.CaseWareLastSyncAt = DateTime.UtcNow;
        binder.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── Route: change status and/or reassign ────────────────────────────────
    [HttpPost("{id}/route")]
    public async Task<IActionResult> Route(int id, [FromBody] RouteBinderRequest req)
    {
        var binder = await _db.Binders.FindAsync(id);
        if (binder is null) return NotFound();

        var prevStatus = binder.Status;

        if (req.Status != null)      binder.Status     = req.Status;
        if (req.AssignedToId != -1)  binder.AssignedToId = req.AssignedToId == 0 ? null : req.AssignedToId;
        binder.UpdatedAt = DateTime.UtcNow;

        string? assignedName = null;
        if (binder.AssignedToId.HasValue)
        {
            var user = await _db.Users.FindAsync(binder.AssignedToId.Value);
            assignedName = user != null ? (user.DisplayName ?? user.Username) : null;
        }

        _db.BinderHistories.Add(new BinderHistory
        {
            BinderId       = binder.Id,
            FromStatus     = prevStatus,
            ToStatus       = binder.Status,
            AssignedToId   = binder.AssignedToId,
            AssignedToName = assignedName,
            ActionNote     = req.Note?.Trim(),
            ChangedBy      = req.ChangedBy,
        });

        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── Delete ───────────────────────────────────────────────────────────────
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var binder = await _db.Binders.FindAsync(id);
        if (binder is null) return NotFound();
        _db.Binders.Remove(binder);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── Summary counts by status ─────────────────────────────────────────────
    [HttpGet("summary")]
    public async Task<IActionResult> Summary()
    {
        var counts = await _db.Binders
            .GroupBy(b => b.Status)
            .Select(g => new { status = g.Key.ToString(), count = g.Count() })
            .ToListAsync();

        return Ok(new
        {
            total      = await _db.Binders.CountAsync(),
            overdue    = await _db.Binders.CountAsync(
                b => b.DueDate < DateTime.UtcNow && b.Status != "Complete"),
            statusBreakdown = counts,
        });
    }
}

public record CreateBinderRequest(
    string Title,
    BinderType Type,
    string? ClientName,
    string? Period,
    string? Notes,
    DateTime DueDate,
    int? AssignedToId,
    string? ChangedBy,
    string? CaseWareFilePath,
    string? CaseWareClientCode,
    string? CaseWareEngagementId);

public record UpdateBinderRequest(
    string? Title,
    BinderType? Type,
    string? ClientName,
    string? Period,
    string? Notes,
    DateTime? DueDate,
    string? CaseWareFilePath,
    string? CaseWareClientCode,
    string? CaseWareEngagementId);

// AssignedToId: null = no change, 0 = unassign, positive = assign to user id
public record RouteBinderRequest(
    string? Status,
    int? AssignedToId,
    string? Note,
    string? ChangedBy);
