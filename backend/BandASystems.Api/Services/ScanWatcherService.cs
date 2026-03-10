using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Services;

/// <summary>
/// Background service that watches per-user scan-drop folders.
/// Folder layout: {ScanInboxBase}/{username}/
/// When a PDF lands in a user folder it is moved into inbox-files/ and
/// a Document record is created tagged to that user.
/// </summary>
public class ScanWatcherService : BackgroundService
{
    private readonly IServiceScopeFactory   _scopeFactory;
    private readonly IWebHostEnvironment    _env;
    private readonly IConfiguration         _config;
    private readonly ILogger<ScanWatcherService> _logger;
    private readonly List<FileSystemWatcher> _watchers = new();

    public ScanWatcherService(
        IServiceScopeFactory scopeFactory,
        IWebHostEnvironment env,
        IConfiguration config,
        ILogger<ScanWatcherService> logger)
    {
        _scopeFactory = scopeFactory;
        _env          = env;
        _config       = config;
        _logger       = logger;
    }

    private string InboxDir     => Path.Combine(_env.ContentRootPath, "inbox-files");
    private string ScanBaseDir  => _config["ScanInbox:BasePath"]
                                   ?? Path.Combine(_env.ContentRootPath, "scan-inbox");

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        Directory.CreateDirectory(InboxDir);
        Directory.CreateDirectory(ScanBaseDir);

        // Start watchers for any username folders that already exist
        foreach (var dir in Directory.GetDirectories(ScanBaseDir))
            StartWatcher(dir);

        // Also watch the base folder so new user folders are picked up automatically
        var baseWatcher = new FileSystemWatcher(ScanBaseDir)
        {
            NotifyFilter            = NotifyFilters.DirectoryName,
            IncludeSubdirectories   = false,
            EnableRaisingEvents     = true,
        };
        baseWatcher.Created += (_, e) =>
        {
            if (Directory.Exists(e.FullPath))
                StartWatcher(e.FullPath);
        };
        _watchers.Add(baseWatcher);

        _logger.LogInformation("ScanWatcherService started. Watching: {Base}", ScanBaseDir);

        await Task.Delay(Timeout.Infinite, stoppingToken);

        // Cleanup
        foreach (var w in _watchers) { w.EnableRaisingEvents = false; w.Dispose(); }
    }

    private void StartWatcher(string userDir)
    {
        var username = Path.GetFileName(userDir);
        Directory.CreateDirectory(userDir);

        var watcher = new FileSystemWatcher(userDir, "*.pdf")
        {
            NotifyFilter            = NotifyFilters.FileName | NotifyFilters.Size,
            IncludeSubdirectories   = false,
            EnableRaisingEvents     = true,
        };

        watcher.Created += (_, e) => _ = ProcessScanAsync(e.FullPath, username);
        watcher.Renamed += (_, e) => _ = ProcessScanAsync(e.FullPath, username);
        _watchers.Add(watcher);

        _logger.LogInformation("Watching scan folder for user '{User}': {Dir}", username, userDir);
    }

    private async Task ProcessScanAsync(string sourcePath, string username)
    {
        // Wait briefly for the printer/scanner to finish writing the file
        await Task.Delay(2000);

        try
        {
            if (!File.Exists(sourcePath)) return;

            Directory.CreateDirectory(InboxDir);
            var storedName = Guid.NewGuid().ToString("N") + ".pdf";
            var destPath   = Path.Combine(InboxDir, storedName);

            // Retry in case the scanner is still writing
            for (int attempt = 0; attempt < 5; attempt++)
            {
                try
                {
                    File.Move(sourcePath, destPath, overwrite: true);
                    break;
                }
                catch (IOException)
                {
                    if (attempt == 4) throw;
                    await Task.Delay(1000);
                }
            }

            var fileInfo  = new FileInfo(destPath);
            var docTitle  = Path.GetFileNameWithoutExtension(sourcePath);

            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            // Resolve display name for the username
            var user = await db.Users.FirstOrDefaultAsync(u => u.Username == username);

            db.Documents.Add(new Document
            {
                Title         = string.IsNullOrWhiteSpace(docTitle) ? $"Scan {DateTime.Now:yyyy-MM-dd HH:mm}" : docTitle,
                FileType      = "pdf",
                FilePath      = storedName,
                FileSizeBytes = fileInfo.Length,
                UploadedAt    = DateTime.UtcNow,
                UploadedBy    = username,
                InboxStatus   = "New",
                Category      = "Other",
            });
            await db.SaveChangesAsync();

            _logger.LogInformation("Scan from '{User}' imported: {File}", username, docTitle);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process scanned file '{File}' for user '{User}'", sourcePath, username);
        }
    }
}
