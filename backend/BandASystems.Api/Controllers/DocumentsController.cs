using BandASystems.Api.Data;
using BandASystems.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PdfSharpCore.Pdf;
using PdfSharpCore.Pdf.IO;

namespace BandASystems.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DocumentsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IWebHostEnvironment _env;
    private readonly IConfiguration _config;

    public DocumentsController(AppDbContext db, IWebHostEnvironment env, IConfiguration config)
    {
        _db = db;
        _env = env;
        _config = config;
    }

    private string InboxDir => Path.Combine(_env.ContentRootPath, "inbox-files");
    private string ScanBaseDir => _config["ScanInbox:BasePath"]
                                  ?? Path.Combine(_env.ContentRootPath, "scan-inbox");

    // GET /api/documents/scan-folder?username=JShah
    [HttpGet("scan-folder")]
    public IActionResult GetScanFolder([FromQuery] string username)
    {
        if (string.IsNullOrWhiteSpace(username))
            return BadRequest(new { message = "Username required" });
        var path = Path.Combine(ScanBaseDir, username);
        Directory.CreateDirectory(path);
        return Ok(new { path });
    }

    // GET /api/documents?binderId=5&search=tax&category=Tax+Return&inboxStatus=New&uploadedBy=JShah&forwardedTo=Rick+Blanchard
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? binderId,
        [FromQuery] string? search,
        [FromQuery] string? category,
        [FromQuery] string? inboxStatus,
        [FromQuery] string? uploadedBy,
        [FromQuery] string? forwardedTo,
        [FromQuery] string? forwardedToUser)
    {
        var q = _db.Documents.Where(d => d.FilePath != null).AsQueryable();
        if (binderId.HasValue)  q = q.Where(d => d.BinderId == binderId);
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(d => d.Title.Contains(search)
                || (d.ClientName != null && d.ClientName.Contains(search)));
        if (!string.IsNullOrWhiteSpace(category))
            q = q.Where(d => d.Category == category);
        if (!string.IsNullOrWhiteSpace(inboxStatus))
            q = q.Where(d => d.InboxStatus == inboxStatus);
        if (!string.IsNullOrWhiteSpace(uploadedBy) || !string.IsNullOrWhiteSpace(forwardedTo) || !string.IsNullOrWhiteSpace(forwardedToUser))
            q = q.Where(d =>
                (!string.IsNullOrWhiteSpace(uploadedBy) && d.UploadedBy == uploadedBy) ||
                (!string.IsNullOrWhiteSpace(forwardedTo) && d.ForwardedTo == forwardedTo) ||
                (!string.IsNullOrWhiteSpace(forwardedToUser) && d.ForwardedTo == forwardedToUser));

        var docs = await q
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new {
                d.Id, d.Title, d.FileType, d.FileSizeBytes,
                d.UploadedAt, d.UploadedBy, d.ClientName,
                d.InboxStatus, d.ForwardedTo, d.ForwardedBy, d.FilePath, d.Folder,
            })
            .ToListAsync();
        return Ok(docs);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(int id)
    {
        var doc = await _db.Documents.FindAsync(id);
        return doc is null ? NotFound() : Ok(doc);
    }

    // GET /api/documents/{id}/file  — streams the stored PDF inline
    [HttpGet("{id}/file")]
    public async Task<IActionResult> GetFile(int id)
    {
        var doc = await _db.Documents.FindAsync(id);
        if (doc is null || string.IsNullOrEmpty(doc.FilePath)) return NotFound();

        // Guard against path traversal: only use the filename component
        var safeName = Path.GetFileName(doc.FilePath);
        var fullPath = Path.Combine(InboxDir, safeName);
        if (!System.IO.File.Exists(fullPath)) return NotFound();

        Response.Headers["Content-Disposition"] = $"inline; filename=\"{doc.Title}.pdf\"";
        var stream = System.IO.File.OpenRead(fullPath);
        return File(stream, "application/pdf");
    }

    // POST /api/documents/upload  — multipart PDF upload
    [HttpPost("upload")]
    [RequestSizeLimit(52_428_800)] // 50 MB
    public async Task<IActionResult> Upload(IFormFile file, [FromQuery] string? uploadedBy)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "No file provided" });
        if (!file.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Only PDF files are accepted" });

        Directory.CreateDirectory(InboxDir);

        var storedName = Guid.NewGuid().ToString("N") + ".pdf";
        var fullPath = Path.Combine(InboxDir, storedName);

        using (var fs = System.IO.File.Create(fullPath))
            await file.CopyToAsync(fs);

        var doc = new Document
        {
            Title = Path.GetFileNameWithoutExtension(file.FileName),
            FileType = "pdf",
            FilePath = storedName,
            FileSizeBytes = file.Length,
            UploadedAt = DateTime.UtcNow,
            UploadedBy = uploadedBy,
            InboxStatus = "New",
            Category = "Other",
        };
        _db.Documents.Add(doc);
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPost]
    public async Task<IActionResult> Create(Document doc)
    {
        doc.UploadedAt = DateTime.UtcNow;
        if (string.IsNullOrWhiteSpace(doc.InboxStatus)) doc.InboxStatus = "New";
        // Auto-populate ClientName from binder if not set
        if (doc.BinderId.HasValue && string.IsNullOrWhiteSpace(doc.ClientName))
        {
            var binder = await _db.Binders.FindAsync(doc.BinderId);
            if (binder is not null) doc.ClientName = binder.ClientName;
        }
        _db.Documents.Add(doc);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = doc.Id }, doc);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, Document updated)
    {
        var doc = await _db.Documents.FindAsync(id);
        if (doc is null) return NotFound();
        doc.Title = updated.Title;
        doc.Description = updated.Description;
        doc.Category = updated.Category;
        doc.FilePath = updated.FilePath;
        doc.FileType = updated.FileType;
        doc.FileSizeBytes = updated.FileSizeBytes;
        doc.UploadedBy = updated.UploadedBy;
        doc.BinderId = updated.BinderId;
        doc.ClientName = updated.ClientName;
        doc.InboxStatus = string.IsNullOrWhiteSpace(updated.InboxStatus) ? doc.InboxStatus : updated.InboxStatus;
        doc.ForwardedTo = updated.ForwardedTo;
        doc.ForwardedBy = updated.ForwardedBy;
        doc.Folder = updated.Folder;
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var doc = await _db.Documents.FindAsync(id);
        if (doc is null) return NotFound();

        // Remove physical file if present
        if (!string.IsNullOrEmpty(doc.FilePath))
        {
            var safeName = Path.GetFileName(doc.FilePath);
            var fullPath = Path.Combine(InboxDir, safeName);
            if (System.IO.File.Exists(fullPath))
                System.IO.File.Delete(fullPath);
        }

        _db.Documents.Remove(doc);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // POST /api/documents/merge — merge multiple PDFs into one new inbox document
    [HttpPost("merge")]
    public async Task<IActionResult> Merge([FromBody] MergeRequest req)
    {
        if (req.Ids is null || req.Ids.Count < 2)
            return BadRequest(new { message = "Select at least 2 files to merge" });
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "A title for the merged file is required" });

        var docs = await _db.Documents
            .Where(d => req.Ids.Contains(d.Id) && d.FilePath != null)
            .ToListAsync();

        if (docs.Count < 2)
            return BadRequest(new { message = "Could not find enough source files" });

        Directory.CreateDirectory(InboxDir);

        using var output = new PdfDocument();

        // Preserve order requested by caller
        foreach (var id in req.Ids)
        {
            var doc = docs.FirstOrDefault(d => d.Id == id);
            if (doc is null) continue;

            var safeName = Path.GetFileName(doc.FilePath!);
            var fullPath = Path.Combine(InboxDir, safeName);
            if (!System.IO.File.Exists(fullPath)) continue;

            using var src = PdfReader.Open(fullPath, PdfDocumentOpenMode.Import);
            for (int i = 0; i < src.PageCount; i++)
                output.AddPage(src.Pages[i]);
        }

        if (output.PageCount == 0)
            return BadRequest(new { message = "Source files had no readable pages" });

        var mergedName = Guid.NewGuid().ToString("N") + ".pdf";
        var mergedPath = Path.Combine(InboxDir, mergedName);
        output.Save(mergedPath);

        var mergedDoc = new Document
        {
            Title       = req.Title.Trim(),
            FileType    = "pdf",
            FilePath    = mergedName,
            FileSizeBytes = new FileInfo(mergedPath).Length,
            UploadedAt  = DateTime.UtcNow,
            UploadedBy  = req.UploadedBy,
            InboxStatus = "New",
            Category    = "Other",
        };
        _db.Documents.Add(mergedDoc);
        await _db.SaveChangesAsync();

        return Ok(new { mergedDoc.Id, mergedDoc.Title, mergedDoc.FileSizeBytes });
    }
}

public record MergeRequest(List<int> Ids, string Title, string? UploadedBy);
