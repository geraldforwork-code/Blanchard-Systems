using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BandASystems.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBinderIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "Binders",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateIndex(
                name: "IX_Binders_Status",
                table: "Binders",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Binders_UpdatedAt",
                table: "Binders",
                column: "UpdatedAt");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Binders_Status",
                table: "Binders");

            migrationBuilder.DropIndex(
                name: "IX_Binders_UpdatedAt",
                table: "Binders");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "Binders",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");
        }
    }
}
