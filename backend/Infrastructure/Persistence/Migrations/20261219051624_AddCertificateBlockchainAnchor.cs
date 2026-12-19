using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Volunteer.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261219051624_AddCertificateBlockchainAnchor : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "AnchorSigner",
            table: "ParticipationCertificates",
            type: "varchar(42)",
            unicode: false,
            maxLength: 42,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "AnchorStatus",
            table: "ParticipationCertificates",
            type: "varchar(20)",
            unicode: false,
            maxLength: 20,
            nullable: false,
            defaultValue: "NotAnchored");

        migrationBuilder.AddColumn<DateTimeOffset>(
            name: "AnchoredAt",
            table: "ParticipationCertificates",
            type: "datetimeoffset",
            nullable: true);

        migrationBuilder.AddColumn<long>(
            name: "BlockNumber",
            table: "ParticipationCertificates",
            type: "bigint",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "BlockchainNetwork",
            table: "ParticipationCertificates",
            type: "varchar(40)",
            unicode: false,
            maxLength: 40,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ContractAddress",
            table: "ParticipationCertificates",
            type: "varchar(42)",
            unicode: false,
            maxLength: 42,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "TransactionHash",
            table: "ParticipationCertificates",
            type: "varchar(66)",
            unicode: false,
            maxLength: 66,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "AnchorSigner",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "AnchorStatus",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "AnchoredAt",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "BlockNumber",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "BlockchainNetwork",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "ContractAddress",
            table: "ParticipationCertificates");

        migrationBuilder.DropColumn(
            name: "TransactionHash",
            table: "ParticipationCertificates");
    }
}
