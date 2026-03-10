using BandASystems.Api.Data;
using BandASystems.Api.Models;
using BandASystems.Api.Services;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 52_428_800);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddOpenApi();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddHostedService<ScanWatcherService>();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();
app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();

// Seed default admin user if no users exist
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (!db.Users.Any())
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2("admin123", salt, 100000, HashAlgorithmName.SHA256, 32);
        db.Users.Add(new User
        {
            Username = "admin",
            PasswordHash = Convert.ToBase64String(salt) + ":" + Convert.ToBase64String(hash),
            SystemRole = "Admin",
            DisplayName = "Administrator",
            CreatedAt = DateTime.UtcNow
        });
        db.SaveChanges();
    }

    DataSeeder.Seed(db);
    DataSeeder.SeedWorkCodes(db);

    // Warm up SQL Server query plan cache so the first user request is fast
    _ = db.Tasks.Count();
    _ = db.Binders.Count();
    _ = db.Clients.Count();
    _ = db.Binders.Count(b => b.DueDate < DateTime.UtcNow && b.Status != "Complete");
    _ = db.Binders.Where(b => b.Status != "Complete").OrderBy(b => b.DueDate)
          .Take(5).Select(b => b.Id).ToList();
}

app.Run();
