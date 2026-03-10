using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;
    public UsersController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var users = await _db.Users
            .Include(u => u.BandRole)
            .Select(u => new
            {
                u.Id, u.Username, u.DisplayName, u.Email,
                u.SystemRole, u.CreatedAt,
                RoleId = u.RoleId,
                RoleName = u.BandRole != null ? u.BandRole.Name : null
            })
            .ToListAsync();
        return Ok(users);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var user = await _db.Users.Include(u => u.BandRole).FirstOrDefaultAsync(u => u.Id == id);
        if (user is null) return NotFound();
        return Ok(new
        {
            user.Id, user.Username, user.DisplayName, user.Email,
            user.SystemRole, user.CreatedAt,
            RoleId = user.RoleId,
            RoleName = user.BandRole?.Name
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateUserRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { message = "Username and password are required" });

        if (await _db.Users.AnyAsync(u => u.Username == req.Username))
            return BadRequest(new { message = "Username already exists" });

        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(req.Password, salt, 100000, HashAlgorithmName.SHA256, 32);

        var user = new User
        {
            Username = req.Username,
            DisplayName = req.DisplayName,
            Email = req.Email,
            PasswordHash = Convert.ToBase64String(salt) + ":" + Convert.ToBase64String(hash),
            SystemRole = req.SystemRole ?? "Member",
            RoleId = req.RoleId,
            CreatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = user.Id }, new
        {
            user.Id, user.Username, user.DisplayName, user.Email, user.SystemRole, user.RoleId
        });
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, UpdateUserRequest req)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound();

        user.DisplayName = req.DisplayName;
        user.Email = req.Email;
        user.SystemRole = req.SystemRole ?? user.SystemRole;
        user.RoleId = req.RoleId;

        if (!string.IsNullOrWhiteSpace(req.Password))
        {
            var salt = RandomNumberGenerator.GetBytes(16);
            var hash = Rfc2898DeriveBytes.Pbkdf2(req.Password, salt, 100000, HashAlgorithmName.SHA256, 32);
            user.PasswordHash = Convert.ToBase64String(salt) + ":" + Convert.ToBase64String(hash);
        }

        await _db.SaveChangesAsync();
        return Ok(new { user.Id, user.Username, user.DisplayName, user.Email, user.SystemRole, user.RoleId });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound();
        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

public record CreateUserRequest(
    string Username, string Password,
    string? DisplayName, string? Email,
    string? SystemRole, int? RoleId);

public record UpdateUserRequest(
    string? DisplayName, string? Email,
    string? SystemRole, int? RoleId, string? Password);
