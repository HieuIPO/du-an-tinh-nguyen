using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ActivityExportService(
    ApplicationDbContext dbContext,
    ICurrentUser currentUser) : IActivityExportService
{
    public const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private static readonly XNamespace MainNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace RelNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static readonly XNamespace ContentTypesNs = "http://schemas.openxmlformats.org/package/2006/content-types";
    private static readonly XNamespace PackageRelNs = "http://schemas.openxmlformats.org/package/2006/relationships";

    public async Task<ExportedFileResult> ExportActivityReportXlsxAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var organizerOrgId = ActivityReportCalculator.EnsureOrganizerWithOrganization(
            currentUser,
            "Chỉ tài khoản Ban tổ chức mới có quyền xuất báo cáo hoạt động.");

        if (activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var activity = await dbContext.Activities
            .AsNoTracking()
            .Include(a => a.Organization)
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken)
            ?? throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");

        if (activity.OrganizationId != organizerOrgId)
        {
            throw new ForbiddenAppException("Ban tổ chức chỉ được phép xuất báo cáo hoạt động thuộc đơn vị mình.");
        }

        var summaryReports = await ActivityReportCalculator.BuildActivityReportsAsync(
            dbContext,
            [activity],
            cancellationToken);
        var summary = summaryReports[0];

        var participants = await dbContext.ActivityRegistrations
            .AsNoTracking()
            .Include(r => r.Student)
            .Where(r => r.ActivityId == activityId && r.Status != RegistrationStatus.Cancelled)
            .OrderBy(r => r.Status)
            .ThenBy(r => r.Student.StudentCode)
            .ThenBy(r => r.Student.FullName)
            .ThenBy(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

        List<XlsxCell[]> summaryRows =
        [
            [XlsxCell.Text("Chi tieu"), XlsxCell.Text("Gia tri")],
            [XlsxCell.Text("Ma hoat dong"), XlsxCell.Text(summary.ActivityId)],
            [XlsxCell.Text("Ten hoat dong"), XlsxCell.Text(summary.ActivityTitle)],
            [XlsxCell.Text("Don vi to chuc"), XlsxCell.Text(summary.OrganizationName)],
            [XlsxCell.Text("Trang thai"), XlsxCell.Text(summary.Status)],
            [XlsxCell.Text("Da chot gio"), XlsxCell.Text(summary.IsFinalized ? "Co" : "Chua")],
            [XlsxCell.Text("So gio du kien"), XlsxCell.Number(activity.ExpectedHours)],
            [XlsxCell.Text("Tong luot dang ky"), XlsxCell.Number(summary.RegistrationCount)],
            [XlsxCell.Text("So luong da duyet"), XlsxCell.Number(summary.ApprovedCount)],
            [XlsxCell.Text("So luong co mat"), XlsxCell.Number(summary.PresentCount)],
            [XlsxCell.Text("So luong vang mat"), XlsxCell.Number(summary.AbsentCount)],
            [XlsxCell.Text("Tong gio tinh nguyen ghi nhan"), XlsxCell.Number(summary.TotalHours)]
        ];

        List<XlsxCell[]> participantRows =
        [
            [
                XlsxCell.Text("STT"),
                XlsxCell.Text("Ma sinh vien"),
                XlsxCell.Text("Ho va ten"),
                XlsxCell.Text("Email"),
                XlsxCell.Text("Lop"),
                XlsxCell.Text("Khoa"),
                XlsxCell.Text("Trang thai dang ky"),
                XlsxCell.Text("Diem danh"),
                XlsxCell.Text("Thoi diem diem danh"),
                XlsxCell.Text("So gio ghi nhan"),
                XlsxCell.Text("Ghi chu")
            ]
        ];

        for (var i = 0; i < participants.Count; i++)
        {
            var reg = participants[i];
            var recordedHours = summary.IsFinalized && reg.AttendanceStatus == AttendanceStatus.Present && reg.RecordedHours is > 0m
                ? reg.RecordedHours.Value
                : 0m;

            participantRows.Add(
            [
                XlsxCell.Number(i + 1),
                XlsxCell.Text(reg.Student.StudentCode ?? string.Empty),
                XlsxCell.Text(reg.Student.FullName),
                XlsxCell.Text(reg.Student.Email),
                XlsxCell.Text(reg.Student.ClassName ?? string.Empty),
                XlsxCell.Text(reg.Student.Faculty ?? string.Empty),
                XlsxCell.Text(MapRegistrationStatus(reg.Status)),
                XlsxCell.Text(MapAttendanceStatus(reg.AttendanceStatus)),
                XlsxCell.Text(reg.CheckedInAt?.ToOffset(TimeSpan.FromHours(7)).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) ?? string.Empty),
                XlsxCell.Number(recordedHours),
                XlsxCell.Text(reg.DecisionReason ?? string.Empty)
            ]);
        }

        List<XlsxCell[]> departmentSummaryRows =
        [
            [
                XlsxCell.Text("Khoa"),
                XlsxCell.Text("Lop"),
                XlsxCell.Text("Tong dang ky"),
                XlsxCell.Text("Da duyet"),
                XlsxCell.Text("Co mat"),
                XlsxCell.Text("Vang mat"),
                XlsxCell.Text("Tong gio ghi nhan")
            ]
        ];

        var groupedByFacultyClass = participants
            .GroupBy(r => (
                Faculty: string.IsNullOrWhiteSpace(r.Student.Faculty) ? "Chua cap nhat" : r.Student.Faculty.Trim(),
                ClassName: string.IsNullOrWhiteSpace(r.Student.ClassName) ? "Chua cap nhat" : r.Student.ClassName.Trim()))
            .OrderBy(g => g.Key.Faculty, StringComparer.OrdinalIgnoreCase)
            .ThenBy(g => g.Key.ClassName, StringComparer.OrdinalIgnoreCase);

        foreach (var group in groupedByFacultyClass)
        {
            var groupApproved = group.Where(r => r.Status == RegistrationStatus.Approved).ToList();
            var groupPresent = groupApproved.Count(r => r.AttendanceStatus == AttendanceStatus.Present);
            var groupAbsent = summary.IsFinalized
                ? groupApproved.Count - groupPresent
                : groupApproved.Count(r => r.AttendanceStatus == AttendanceStatus.Absent);
            var groupHours = summary.IsFinalized
                ? Math.Round(
                    groupApproved
                        .Where(r => r.AttendanceStatus == AttendanceStatus.Present && r.RecordedHours is > 0m)
                        .Sum(r => r.RecordedHours!.Value),
                    2)
                : 0m;

            departmentSummaryRows.Add(
            [
                XlsxCell.Text(group.Key.Faculty),
                XlsxCell.Text(group.Key.ClassName),
                XlsxCell.Number(group.Count()),
                XlsxCell.Number(groupApproved.Count),
                XlsxCell.Number(groupPresent),
                XlsxCell.Number(groupAbsent),
                XlsxCell.Number(groupHours)
            ]);
        }

        var content = BuildWorkbookBytes(summaryRows, participantRows, departmentSummaryRows);
        return new ExportedFileResult(
            Content: content,
            ContentType: XlsxContentType,
            FileName: $"bao-cao-hoat-dong-{activityId:N}.xlsx");
    }

    private static byte[] BuildWorkbookBytes(
        IReadOnlyList<XlsxCell[]> summaryRows,
        IReadOnlyList<XlsxCell[]> participantRows,
        IReadOnlyList<XlsxCell[]> departmentSummaryRows)
    {
        using var ms = new MemoryStream();
        using (var archive = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            WriteXmlEntry(archive, "[Content_Types].xml", BuildContentTypesDoc());
            WriteXmlEntry(archive, "_rels/.rels", BuildRootRelsDoc());
            WriteXmlEntry(archive, "xl/workbook.xml", BuildWorkbookDoc());
            WriteXmlEntry(archive, "xl/_rels/workbook.xml.rels", BuildWorkbookRelsDoc());
            WriteXmlEntry(archive, "xl/styles.xml", BuildStylesDoc());
            WriteXmlEntry(archive, "xl/worksheets/sheet1.xml", BuildWorksheetDoc(summaryRows));
            WriteXmlEntry(archive, "xl/worksheets/sheet2.xml", BuildWorksheetDoc(participantRows));
            WriteXmlEntry(archive, "xl/worksheets/sheet3.xml", BuildWorksheetDoc(departmentSummaryRows));
        }

        return ms.ToArray();
    }

    private static void WriteXmlEntry(ZipArchive archive, string entryPath, XDocument document)
    {
        var entry = archive.CreateEntry(entryPath, CompressionLevel.Optimal);
        using var stream = entry.Open();
        using var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        document.Save(writer, SaveOptions.DisableFormatting);
    }

    private static XDocument BuildContentTypesDoc()
        => new(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                ContentTypesNs + "Types",
                new XElement(ContentTypesNs + "Default",
                    new XAttribute("Extension", "rels"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                new XElement(ContentTypesNs + "Default",
                    new XAttribute("Extension", "xml"),
                    new XAttribute("ContentType", "application/xml")),
                new XElement(ContentTypesNs + "Override",
                    new XAttribute("PartName", "/xl/workbook.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml")),
                new XElement(ContentTypesNs + "Override",
                    new XAttribute("PartName", "/xl/styles.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml")),
                new XElement(ContentTypesNs + "Override",
                    new XAttribute("PartName", "/xl/worksheets/sheet1.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml")),
                new XElement(ContentTypesNs + "Override",
                    new XAttribute("PartName", "/xl/worksheets/sheet2.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml")),
                new XElement(ContentTypesNs + "Override",
                    new XAttribute("PartName", "/xl/worksheets/sheet3.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"))));

    private static XDocument BuildRootRelsDoc()
        => new(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                PackageRelNs + "Relationships",
                new XElement(PackageRelNs + "Relationship",
                    new XAttribute("Id", "rId1"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"),
                    new XAttribute("Target", "xl/workbook.xml"))));

    private static XDocument BuildWorkbookDoc()
        => new(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                MainNs + "workbook",
                new XAttribute(XNamespace.Xmlns + "r", RelNs.NamespaceName),
                new XElement(
                    MainNs + "sheets",
                    new XElement(MainNs + "sheet",
                        new XAttribute("name", "TongQuan"),
                        new XAttribute("sheetId", "1"),
                        new XAttribute(RelNs + "id", "rId1")),
                    new XElement(MainNs + "sheet",
                        new XAttribute("name", "DanhSachSinhVien"),
                        new XAttribute("sheetId", "2"),
                        new XAttribute(RelNs + "id", "rId2")),
                    new XElement(MainNs + "sheet",
                        new XAttribute("name", "ThongKeKhoa"),
                        new XAttribute("sheetId", "3"),
                        new XAttribute(RelNs + "id", "rId3")))));

    private static XDocument BuildWorkbookRelsDoc()
        => new(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                PackageRelNs + "Relationships",
                new XElement(PackageRelNs + "Relationship",
                    new XAttribute("Id", "rId1"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"),
                    new XAttribute("Target", "worksheets/sheet1.xml")),
                new XElement(PackageRelNs + "Relationship",
                    new XAttribute("Id", "rId2"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"),
                    new XAttribute("Target", "worksheets/sheet2.xml")),
                new XElement(PackageRelNs + "Relationship",
                    new XAttribute("Id", "rId3"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"),
                    new XAttribute("Target", "worksheets/sheet3.xml")),
                new XElement(PackageRelNs + "Relationship",
                    new XAttribute("Id", "rId4"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"),
                    new XAttribute("Target", "styles.xml"))));

    private static XDocument BuildStylesDoc()
        => new(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                MainNs + "styleSheet",
                new XElement(MainNs + "fonts", new XAttribute("count", "1"),
                    new XElement(MainNs + "font",
                        new XElement(MainNs + "sz", new XAttribute("val", "11")),
                        new XElement(MainNs + "name", new XAttribute("val", "Calibri")))),
                new XElement(MainNs + "fills", new XAttribute("count", "1"),
                    new XElement(MainNs + "fill",
                        new XElement(MainNs + "patternFill", new XAttribute("patternType", "none")))),
                new XElement(MainNs + "borders", new XAttribute("count", "1"),
                    new XElement(MainNs + "border")),
                new XElement(MainNs + "cellStyleXfs", new XAttribute("count", "1"),
                    new XElement(MainNs + "xf",
                        new XAttribute("numFmtId", "0"),
                        new XAttribute("fontId", "0"),
                        new XAttribute("fillId", "0"),
                        new XAttribute("borderId", "0"))),
                new XElement(MainNs + "cellXfs", new XAttribute("count", "1"),
                    new XElement(MainNs + "xf",
                        new XAttribute("numFmtId", "0"),
                        new XAttribute("fontId", "0"),
                        new XAttribute("fillId", "0"),
                        new XAttribute("borderId", "0"),
                        new XAttribute("xfId", "0")))));

    private static XDocument BuildWorksheetDoc(IReadOnlyList<XlsxCell[]> rows)
    {
        var rowElements = new List<XElement>(rows.Count);
        for (var r = 0; r < rows.Count; r++)
        {
            var rowNumber = r + 1;
            var cells = rows[r];
            var cellElements = new List<XElement>(cells.Length);

            for (var c = 0; c < cells.Length; c++)
            {
                var cellRef = $"{GetColumnName(c + 1)}{rowNumber}";
                var cell = cells[c];

                if (cell.IsNumeric)
                {
                    cellElements.Add(new XElement(
                        MainNs + "c",
                        new XAttribute("r", cellRef),
                        new XAttribute("t", "n"),
                        new XElement(MainNs + "v", cell.Value)));
                }
                else
                {
                    cellElements.Add(new XElement(
                        MainNs + "c",
                        new XAttribute("r", cellRef),
                        new XAttribute("t", "inlineStr"),
                        new XElement(
                            MainNs + "is",
                            new XElement(
                                MainNs + "t",
                                new XAttribute(XNamespace.Xml + "space", "preserve"),
                                cell.Value))));
                }
            }

            rowElements.Add(new XElement(
                MainNs + "row",
                new XAttribute("r", rowNumber.ToString(CultureInfo.InvariantCulture)),
                cellElements));
        }

        return new XDocument(
            new XDeclaration("1.0", "UTF-8", "yes"),
            new XElement(
                MainNs + "worksheet",
                new XElement(MainNs + "sheetData", rowElements)));
    }

    private static string GetColumnName(int oneBasedColumn)
    {
        var name = new StringBuilder();
        var col = oneBasedColumn;
        while (col > 0)
        {
            var modulo = (col - 1) % 26;
            name.Insert(0, (char)('A' + modulo));
            col = (col - modulo) / 26;
        }
        return name.ToString();
    }

    internal static string SanitizeSpreadsheetText(string? raw)
    {
        if (string.IsNullOrEmpty(raw))
        {
            return string.Empty;
        }

        var filtered = new StringBuilder(raw.Length);
        foreach (var ch in raw)
        {
            if (ch == '\t' || ch == '\n' || ch == '\r' || ch >= ' ')
            {
                filtered.Append(ch);
            }
        }

        var safe = filtered.ToString();
        if (safe.Length == 0)
        {
            return string.Empty;
        }

        if (safe[0] is '=' or '+' or '-' or '@' or '\t' or '\r' or '\n')
        {
            return "'" + safe;
        }

        var trimmedStart = safe.TrimStart();
        if (trimmedStart.Length > 0 && trimmedStart[0] is '=' or '+' or '-' or '@')
        {
            return "'" + safe;
        }

        return safe;
    }

    private static string MapRegistrationStatus(RegistrationStatus status) => status switch
    {
        RegistrationStatus.Pending => "Cho duyet",
        RegistrationStatus.Approved => "Da duyet",
        RegistrationStatus.Rejected => "Tu choi",
        RegistrationStatus.Cancelled => "Da huy",
        _ => status.ToString()
    };

    private static string MapAttendanceStatus(AttendanceStatus status) => status switch
    {
        AttendanceStatus.Present => "Co mat",
        AttendanceStatus.Absent => "Vang mat",
        AttendanceStatus.Unmarked => "Chua diem danh",
        _ => status.ToString()
    };

    private readonly record struct XlsxCell(string Value, bool IsNumeric)
    {
        public static XlsxCell Text(string? raw) => new(SanitizeSpreadsheetText(raw), false);
        public static XlsxCell Number(int value) => new(value.ToString(CultureInfo.InvariantCulture), true);
        public static XlsxCell Number(decimal value) => new(value.ToString(CultureInfo.InvariantCulture), true);
    }
}
