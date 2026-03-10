using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BandASystems.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddInboxStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ForwardedTo",
                table: "Documents",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InboxStatus",
                table: "Documents",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ForwardedTo",
                table: "Documents");

            migrationBuilder.DropColumn(
                name: "InboxStatus",
                table: "Documents");
        }
    }
}
