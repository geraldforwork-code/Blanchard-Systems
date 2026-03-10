using BandASystems.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace BandASystems.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users { get; set; }
    public DbSet<Role> Roles { get; set; }
    public DbSet<BandTask> Tasks { get; set; }
    public DbSet<Document> Documents { get; set; }
    public DbSet<BookkeepingEntry> BookkeepingEntries { get; set; }
    public DbSet<Binder> Binders { get; set; }
    public DbSet<BinderHistory> BinderHistories { get; set; }
    public DbSet<Client> Clients { get; set; }
    public DbSet<WorkflowStage> WorkflowStages { get; set; }
    public DbSet<WorkCode> WorkCodes { get; set; }
    public DbSet<TimeEntry> TimeEntries { get; set; }
    public DbSet<Timesheet> Timesheets { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<BookkeepingEntry>()
            .Property(b => b.Amount)
            .HasColumnType("decimal(18,2)");

        modelBuilder.Entity<BandTask>()
            .Property(t => t.Status)
            .HasConversion<string>();

        modelBuilder.Entity<BandTask>()
            .Property(t => t.Priority)
            .HasConversion<string>();

        modelBuilder.Entity<BookkeepingEntry>()
            .Property(b => b.Type)
            .HasConversion<string>();

        modelBuilder.Entity<User>()
            .HasOne(u => u.BandRole)
            .WithMany()
            .HasForeignKey(u => u.RoleId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Binder>()
            .Property(b => b.Type)
            .HasConversion<string>();

        modelBuilder.Entity<Binder>()
            .HasOne(b => b.AssignedTo)
            .WithMany()
            .HasForeignKey(b => b.AssignedToId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<BinderHistory>()
            .HasOne(h => h.Binder)
            .WithMany(b => b.History)
            .HasForeignKey(h => h.BinderId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Document>()
            .HasOne(d => d.Binder)
            .WithMany()
            .HasForeignKey(d => d.BinderId)
            .OnDelete(DeleteBehavior.SetNull);

        // Indexes for document inbox query performance
        modelBuilder.Entity<Document>()
            .HasIndex(d => d.UploadedAt)
            .HasDatabaseName("IX_Documents_UploadedAt");

        modelBuilder.Entity<Document>()
            .HasIndex(d => d.UploadedBy)
            .HasDatabaseName("IX_Documents_UploadedBy");

        modelBuilder.Entity<Document>()
            .HasIndex(d => d.FilePath)
            .HasDatabaseName("IX_Documents_FilePath");

        // Indexes for workflow query performance
        modelBuilder.Entity<Binder>()
            .HasIndex(b => b.AssignedToId)
            .HasDatabaseName("IX_Binders_AssignedToId");

        modelBuilder.Entity<Binder>()
            .HasIndex(b => b.UpdatedAt)
            .HasDatabaseName("IX_Binders_UpdatedAt");

        modelBuilder.Entity<Binder>()
            .HasIndex(b => b.Status)
            .HasDatabaseName("IX_Binders_Status");

        modelBuilder.Entity<Binder>()
            .HasIndex(b => b.DueDate)
            .HasDatabaseName("IX_Binders_DueDate");

        // Composite index for the overdue binders count query (DueDate + Status)
        modelBuilder.Entity<Binder>()
            .HasIndex(b => new { b.DueDate, b.Status })
            .HasDatabaseName("IX_Binders_DueDate_Status");

        modelBuilder.Entity<BinderHistory>()
            .HasIndex(h => h.BinderId)
            .HasDatabaseName("IX_BinderHistories_BinderId");

        // ── Time Tracking ────────────────────────────────────────────────────
        modelBuilder.Entity<WorkCode>()
            .Property(w => w.DefaultRate)
            .HasColumnType("decimal(18,2)");

        modelBuilder.Entity<TimeEntry>()
            .Property(t => t.Hours)
            .HasColumnType("decimal(8,2)");

        modelBuilder.Entity<TimeEntry>()
            .HasOne(t => t.User)
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<TimeEntry>()
            .HasOne(t => t.Binder)
            .WithMany()
            .HasForeignKey(t => t.BinderId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<TimeEntry>()
            .HasOne(t => t.WorkCode)
            .WithMany()
            .HasForeignKey(t => t.WorkCodeId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<TimeEntry>()
            .HasOne(t => t.Timesheet)
            .WithMany(ts => ts.Entries)
            .HasForeignKey(t => t.TimesheetId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Timesheet>()
            .HasOne(ts => ts.User)
            .WithMany()
            .HasForeignKey(ts => ts.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<TimeEntry>()
            .HasIndex(t => t.UserId)
            .HasDatabaseName("IX_TimeEntries_UserId");

        modelBuilder.Entity<TimeEntry>()
            .HasIndex(t => t.Date)
            .HasDatabaseName("IX_TimeEntries_Date");

        modelBuilder.Entity<TimeEntry>()
            .HasIndex(t => new { t.UserId, t.Date })
            .HasDatabaseName("IX_TimeEntries_UserId_Date");

        modelBuilder.Entity<Timesheet>()
            .HasIndex(t => t.UserId)
            .HasDatabaseName("IX_Timesheets_UserId");

        modelBuilder.Entity<Timesheet>()
            .HasIndex(t => new { t.UserId, t.PeriodStart })
            .HasDatabaseName("IX_Timesheets_UserId_PeriodStart");
    }
}
