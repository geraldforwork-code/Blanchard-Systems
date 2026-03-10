using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WorkCodesController : ControllerBase
{
    private readonly AppDbContext _db;
    public WorkCodesController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] bool? activeOnly)
    {
        var q = _db.WorkCodes.AsQueryable();
        if (activeOnly == true) q = q.Where(w => w.IsActive);
        var codes = await q.OrderBy(w => w.Name).ToListAsync();
        return Ok(codes);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] WorkCodeRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Code) || string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Code and Name are required." });

        if (await _db.WorkCodes.AnyAsync(w => w.Code == req.Code.ToUpper()))
            return BadRequest(new { message = "A work code with that code already exists." });

        var wc = new WorkCode
        {
            Code        = req.Code.Trim().ToUpper(),
            Name        = req.Name.Trim(),
            Description = req.Description?.Trim(),
            DefaultRate = req.DefaultRate,
            IsActive    = true,
            CreatedAt   = DateTime.UtcNow,
        };
        _db.WorkCodes.Add(wc);
        await _db.SaveChangesAsync();
        return Ok(wc);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] WorkCodeRequest req)
    {
        var wc = await _db.WorkCodes.FindAsync(id);
        if (wc is null) return NotFound();

        wc.Name        = req.Name.Trim();
        wc.Description = req.Description?.Trim();
        wc.DefaultRate = req.DefaultRate;
        wc.IsActive    = req.IsActive;
        await _db.SaveChangesAsync();
        return Ok(wc);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var wc = await _db.WorkCodes.FindAsync(id);
        if (wc is null) return NotFound();

        var hasEntries = await _db.TimeEntries.AnyAsync(t => t.WorkCodeId == id);
        if (hasEntries)
        {
            // Soft-delete — preserve data integrity
            wc.IsActive = false;
            await _db.SaveChangesAsync();
            return Ok(new { message = "Work code deactivated (has linked time entries)." });
        }

        _db.WorkCodes.Remove(wc);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Deleted." });
    }

    public record WorkCodeRequest(string Code, string Name, string? Description, decimal DefaultRate, bool IsActive = true);
}
