using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BandASystems.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddDocumentBinderLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BinderId",
                table: "Documents",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ClientName",
                table: "Documents",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Documents_BinderId",
                table: "Documents",
                column: "BinderId");

            migrationBuilder.AddForeignKey(
                name: "FK_Documents_Binders_BinderId",
                table: "Documents",
                column: "BinderId",
                principalTable: "Binders",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Documents_Binders_BinderId",
                table: "Documents");

            migrationBuilder.DropIndex(
                name: "IX_Documents_BinderId",
                table: "Documents");

            migrationBuilder.DropColumn(
                name: "BinderId",
                table: "Documents");

            migrationBuilder.DropColumn(
                name: "ClientName",
                table: "Documents");
        }
    }
}
