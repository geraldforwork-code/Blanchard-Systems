using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BandASystems.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCaseWareFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CaseWareClientCode",
                table: "Binders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CaseWareEngagementId",
                table: "Binders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CaseWareFilePath",
                table: "Binders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CaseWareLastSyncAt",
                table: "Binders",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CaseWareClientCode",
                table: "Binders");

            migrationBuilder.DropColumn(
                name: "CaseWareEngagementId",
                table: "Binders");

            migrationBuilder.DropColumn(
                name: "CaseWareFilePath",
                table: "Binders");

            migrationBuilder.DropColumn(
                name: "CaseWareLastSyncAt",
                table: "Binders");
        }
    }
}
