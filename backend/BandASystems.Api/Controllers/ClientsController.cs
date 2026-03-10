using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ClientsController : ControllerBase
{
    private readonly AppDbContext _db;
    public ClientsController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? status)
    {
        var q = _db.Clients.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(c => c.Name.Contains(search) || c.Code.Contains(search) || (c.ContactPerson != null && c.ContactPerson.Contains(search)));
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<ClientStatus>(status, out var s))
            q = q.Where(c => c.Status == s);
        return Ok(await q.OrderBy(c => c.Name).ToListAsync());
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var client = await _db.Clients.FindAsync(id);
        return client is null ? NotFound() : Ok(client);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] ClientRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Name is required" });

        var client = new Client
        {
            Name          = req.Name.Trim(),
            Code          = req.Code?.Trim() ?? GenerateCode(req.Name),
            Type          = req.Type,
            Status        = req.Status,
            ContactPerson = req.ContactPerson?.Trim(),
            Email         = req.Email?.Trim(),
            Phone         = req.Phone?.Trim(),
            Address       = req.Address?.Trim(),
            Industry      = req.Industry?.Trim(),
            ABN           = req.ABN?.Trim(),
            Notes         = req.Notes?.Trim(),
        };
        _db.Clients.Add(client);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = client.Id }, client);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] ClientRequest req)
    {
        var client = await _db.Clients.FindAsync(id);
        if (client is null) return NotFound();

        client.Name          = req.Name?.Trim() ?? client.Name;
        client.Code          = req.Code?.Trim() ?? client.Code;
        client.Type          = req.Type;
        client.Status        = req.Status;
        client.ContactPerson = req.ContactPerson?.Trim();
        client.Email         = req.Email?.Trim();
        client.Phone         = req.Phone?.Trim();
        client.Address       = req.Address?.Trim();
        client.Industry      = req.Industry?.Trim();
        client.ABN           = req.ABN?.Trim();
        client.Notes         = req.Notes?.Trim();
        client.UpdatedAt     = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var client = await _db.Clients.FindAsync(id);
        if (client is null) return NotFound();
        _db.Clients.Remove(client);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static string GenerateCode(string name)
    {
        var words = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var prefix = words.Length >= 2
            ? string.Concat(words.Take(3).Select(w => char.ToUpper(w[0])))
            : name.Length >= 3 ? name[..3].ToUpper() : name.ToUpper();
        return prefix + new Random().Next(100, 999);
    }
}

public record ClientRequest(
    string? Name,
    string? Code,
    ClientType Type,
    ClientStatus Status,
    string? ContactPerson,
    string? Email,
    string? Phone,
    string? Address,
    string? Industry,
    string? ABN,
    string? Notes);
