using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StagesController : ControllerBase
{
    private readonly AppDbContext _db;
    public StagesController(AppDbContext db) => _db = db;

    // ── List all stages sorted by Order ──────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var stages = await _db.WorkflowStages
            .OrderBy(s => s.Order)
            .ToListAsync();
        return Ok(stages);
    }

    // ── Create ───────────────────────────────────────────────────────────────
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] StageRequest req)
    {
        if (!IsAuthorized()) return Forbid();
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Name is required" });
        if (await _db.WorkflowStages.AnyAsync(s => s.Name == req.Name.Trim()))
            return BadRequest(new { message = "Stage name already exists" });

        var maxOrder = await _db.WorkflowStages.MaxAsync(s => (int?)s.Order) ?? 0;
        var stage = new WorkflowStage
        {
            Name      = req.Name.Trim(),
            Order     = req.Order ?? maxOrder + 1,
            Color     = req.Color     ?? "#f3f4f6",
            TextColor = req.TextColor ?? "#374151",
        };
        _db.WorkflowStages.Add(stage);
        await _db.SaveChangesAsync();
        return Ok(stage);
    }

    // ── Update ───────────────────────────────────────────────────────────────
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] StageRequest req)
    {
        if (!IsAuthorized()) return Forbid();
        var stage = await _db.WorkflowStages.FindAsync(id);
        if (stage is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(req.Name))  stage.Name      = req.Name.Trim();
        if (req.Order.HasValue)                     stage.Order     = req.Order.Value;
        if (req.Color     != null)                  stage.Color     = req.Color;
        if (req.TextColor != null)                  stage.TextColor = req.TextColor;

        await _db.SaveChangesAsync();
        return Ok(stage);
    }

    // ── Delete ───────────────────────────────────────────────────────────────
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!IsAuthorized()) return Forbid();
        var stage = await _db.WorkflowStages.FindAsync(id);
        if (stage is null) return NotFound();
        _db.WorkflowStages.Remove(stage);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── Reorder: bulk update Order values ────────────────────────────────────
    [HttpPost("reorder")]
    public async Task<IActionResult> Reorder([FromBody] List<ReorderItem> items)
    {
        if (!IsAuthorized()) return Forbid();
        var ids = items.Select(i => i.Id).ToList();
        var stages = await _db.WorkflowStages.Where(s => ids.Contains(s.Id)).ToListAsync();
        foreach (var item in items)
        {
            var stage = stages.FirstOrDefault(s => s.Id == item.Id);
            if (stage != null) stage.Order = item.Order;
        }
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // ── Role guard: only Partner or Admin may mutate stages ──────────────────
    private bool IsAuthorized()
    {
        var role = Request.Headers["X-User-Role"].FirstOrDefault() ?? "";
        return role == "Partner" || role == "Admin";
    }
}

public record StageRequest(string? Name, int? Order, string? Color, string? TextColor);
public record ReorderItem(int Id, int Order);
