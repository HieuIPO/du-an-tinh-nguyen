using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Volunteer.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261210143906_AddParticipationCertificates : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ParticipationCertificates",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                RegistrationId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                Version = table.Column<int>(type: "int", nullable: false),
                StudentName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                StudentCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                ActivityTitle = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                OrganizationName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                StartsAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                EndsAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                FinalizedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                IssuedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                RecordedHours = table.Column<decimal>(type: "decimal(5,2)", precision: 5, scale: 2, nullable: false),
                Sha256 = table.Column<string>(type: "varchar(64)", unicode: false, maxLength: 64, nullable: false),
                PdfBytes = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ParticipationCertificates", x => x.Id);
                table.CheckConstraint("CK_ParticipationCertificates_PdfSize", "DATALENGTH([PdfBytes]) BETWEEN 1 AND 5242880");
                table.ForeignKey(
                    name: "FK_ParticipationCertificates_ActivityRegistrations_RegistrationId",
                    column: x => x.RegistrationId,
                    principalTable: "ActivityRegistrations",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_ParticipationCertificates_RegistrationId_Version",
            table: "ParticipationCertificates",
            columns: new[] { "RegistrationId", "Version" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "ParticipationCertificates");
    }
}
