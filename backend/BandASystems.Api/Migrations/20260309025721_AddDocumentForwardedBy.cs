using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BandASystems.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddDocumentForwardedBy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ForwardedBy",
                table: "Documents",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ForwardedBy",
                table: "Documents");
        }
    }
}
