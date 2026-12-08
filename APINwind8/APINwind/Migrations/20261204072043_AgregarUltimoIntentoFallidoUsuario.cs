using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace APINwind.Migrations
{
    /// <inheritdoc />
    public partial class AgregarUltimoIntentoFallidoUsuario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "UltimoIntentoFallido",
                table: "Usuarios",
                type: "datetime(6)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "UltimoIntentoFallido",
                table: "Usuarios");
        }
    }
}
