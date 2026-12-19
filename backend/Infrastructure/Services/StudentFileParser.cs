using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using Volunteer.Application.Abstractions;

namespace Volunteer.Infrastructure.Services;

internal sealed class StudentFileParser : IStudentFileParser
{
    private static readonly XNamespace MainNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace RelNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static readonly XNamespace ContentTypesNs = "http://schemas.openxmlformats.org/package/2006/content-types";
    private static readonly XNamespace PackageRelNs = "http://schemas.openxmlformats.org/package/2006/relationships";

    public StudentFileParseResult Parse(Stream stream, string fileName)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        return ext switch
        {
            ".csv" => ParseCsv(stream),
            ".xlsx" => ParseXlsx(stream),
            _ => new StudentFileParseResult([], "Định dạng file không hỗ trợ. Vui lòng chọn file .xlsx hoặc .csv.")
        };
    }

    public byte[] GenerateTemplateXlsx()
    {
        var rows = new List<string[]>
        {
            new[] { "MaSinhVien", "HoTen", "Email", "Lop", "Khoa", "SoDienThoai" },
            new[] { "22110101", "Nguyễn Minh Hiếu", "minhhieu.22110101@student.uni.edu.vn", "CNTT23A", "Công nghệ Thông tin", "0912345678" },
            new[] { "22110102", "Trần Thị Lan Anh", "lananh.22110102@student.uni.edu.vn", "QTKD23B", "Quản trị Kinh doanh", "0987654321" }
        };

        using var memory = new MemoryStream();
        using (var archive = new ZipArchive(memory, ZipArchiveMode.Create, leaveOpen: true))
        {
            WriteXmlEntry(archive, "[Content_Types].xml", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(ContentTypesNs + "Types",
                    new XElement(ContentTypesNs + "Default", new XAttribute("Extension", "rels"), new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                    new XElement(ContentTypesNs + "Default", new XAttribute("Extension", "xml"), new XAttribute("ContentType", "application/xml")),
                    new XElement(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/workbook.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml")),
                    new XElement(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/worksheets/sheet1.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml")),
                    new XElement(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/styles.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml")))));

            WriteXmlEntry(archive, "_rels/.rels", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(PackageRelNs + "Relationships",
                    new XElement(PackageRelNs + "Relationship",
                        new XAttribute("Id", "rId1"),
                        new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"),
                        new XAttribute("Target", "xl/workbook.xml")))));

            WriteXmlEntry(archive, "xl/workbook.xml", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(MainNs + "workbook",
                    new XAttribute(XNamespace.Xmlns + "r", RelNs.NamespaceName),
                    new XElement(MainNs + "sheets",
                        new XElement(MainNs + "sheet",
                            new XAttribute("name", "DanhSachSinhVien"),
                            new XAttribute("sheetId", "1"),
                            new XAttribute(RelNs + "id", "rId1"))))));

            WriteXmlEntry(archive, "xl/_rels/workbook.xml.rels", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(PackageRelNs + "Relationships",
                    new XElement(PackageRelNs + "Relationship",
                        new XAttribute("Id", "rId1"),
                        new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"),
                        new XAttribute("Target", "worksheets/sheet1.xml")),
                    new XElement(PackageRelNs + "Relationship",
                        new XAttribute("Id", "rId2"),
                        new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"),
                        new XAttribute("Target", "styles.xml")))));

            WriteXmlEntry(archive, "xl/styles.xml", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(MainNs + "styleSheet",
                    new XElement(MainNs + "fonts", new XAttribute("count", "2"),
                        new XElement(MainNs + "font",
                            new XElement(MainNs + "sz", new XAttribute("val", "11")),
                            new XElement(MainNs + "name", new XAttribute("val", "Calibri"))),
                        new XElement(MainNs + "font",
                            new XElement(MainNs + "b"),
                            new XElement(MainNs + "sz", new XAttribute("val", "11")),
                            new XElement(MainNs + "name", new XAttribute("val", "Calibri")))),
                    new XElement(MainNs + "fills", new XAttribute("count", "2"),
                        new XElement(MainNs + "fill", new XElement(MainNs + "patternFill", new XAttribute("patternType", "none"))),
                        new XElement(MainNs + "fill", new XElement(MainNs + "patternFill", new XAttribute("patternType", "gray125")))),
                    new XElement(MainNs + "borders", new XAttribute("count", "1"),
                        new XElement(MainNs + "border",
                            new XElement(MainNs + "left"), new XElement(MainNs + "right"),
                            new XElement(MainNs + "top"), new XElement(MainNs + "bottom"),
                            new XElement(MainNs + "diagonal"))),
                    new XElement(MainNs + "cellStyleXfs", new XAttribute("count", "1"),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", "0"), new XAttribute("fontId", "0"), new XAttribute("fillId", "0"), new XAttribute("borderId", "0"))),
                    new XElement(MainNs + "cellXfs", new XAttribute("count", "2"),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", "0"), new XAttribute("fontId", "0"), new XAttribute("fillId", "0"), new XAttribute("borderId", "0"), new XAttribute("xfId", "0")),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", "0"), new XAttribute("fontId", "1"), new XAttribute("fillId", "0"), new XAttribute("borderId", "0"), new XAttribute("xfId", "0"), new XAttribute("applyFont", "1"))))));

            var sheetData = new XElement(MainNs + "sheetData");
            for (var r = 0; r < rows.Count; r++)
            {
                var rowIndex = r + 1;
                var rowEl = new XElement(MainNs + "row", new XAttribute("r", rowIndex));
                for (var c = 0; c < rows[r].Length; c++)
                {
                    var cellRef = $"{ColumnIndexToName(c)}{rowIndex}";
                    var cellEl = new XElement(MainNs + "c",
                        new XAttribute("r", cellRef),
                        new XAttribute("t", "inlineStr"),
                        new XAttribute("s", r == 0 ? "1" : "0"),
                        new XElement(MainNs + "is",
                            new XElement(MainNs + "t", rows[r][c])));
                    rowEl.Add(cellEl);
                }
                sheetData.Add(rowEl);
            }

            WriteXmlEntry(archive, "xl/worksheets/sheet1.xml", new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(MainNs + "worksheet", sheetData)));
        }

        return memory.ToArray();
    }

    private static StudentFileParseResult ParseCsv(Stream stream)
    {
        using var reader = new StreamReader(stream, Encoding.UTF8, detectEncodingFromByteOrderMarks: true, leaveOpen: true);
        var content = reader.ReadToEnd();
        if (string.IsNullOrWhiteSpace(content))
        {
            return new StudentFileParseResult([], "File CSV đang trống.");
        }

        var lines = SplitCsvLines(content);
        if (lines.Count < 2)
        {
            return new StudentFileParseResult([], "File CSV phải có dòng tiêu đề và ít nhất 1 dòng dữ liệu sinh viên.");
        }

        var delimiter = DetectCsvDelimiter(lines[0]);
        var table = lines.Select(line => ParseCsvLine(line, delimiter)).ToList();
        return MapTableRows(table);
    }

    private static StudentFileParseResult ParseXlsx(Stream stream)
    {
        try
        {
            using var archive = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: true);
            var sharedStrings = ReadSharedStrings(archive);
            var sheetEntry = ResolveFirstWorksheetEntry(archive);
            if (sheetEntry is null)
            {
                return new StudentFileParseResult([], "File Excel không có trang tính (worksheet) hợp lệ.");
            }

            using var sheetStream = sheetEntry.Open();
            var doc = XDocument.Load(sheetStream);
            var rows = doc.Descendants(MainNs + "row")
                .Select(row => ExtractXlsxRow(row, sharedStrings))
                .Where(r => r.Any(cell => !string.IsNullOrWhiteSpace(cell)))
                .ToList();

            if (rows.Count < 2)
            {
                return new StudentFileParseResult([], "File Excel phải có dòng tiêu đề và ít nhất 1 dòng dữ liệu sinh viên.");
            }

            return MapTableRows(rows);
        }
        catch (InvalidDataException)
        {
            return new StudentFileParseResult([], "File .xlsx không hợp lệ hoặc bị hỏng.");
        }
        catch (System.Xml.XmlException)
        {
            return new StudentFileParseResult([], "Cấu trúc XML bên trong file .xlsx không hợp lệ.");
        }
    }

    private static StudentFileParseResult MapTableRows(IReadOnlyList<string[]> rows)
    {
        var headers = rows[0];
        var columnMap = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < headers.Length; i++)
        {
            var normalized = NormalizeHeader(headers[i]);
            if (string.IsNullOrEmpty(normalized))
            {
                continue;
            }

            var canonical = MapHeaderName(normalized);
            if (canonical is not null && !columnMap.ContainsKey(canonical))
            {
                columnMap[canonical] = i;
            }
        }

        if (!columnMap.ContainsKey("StudentCode") || !columnMap.ContainsKey("FullName") || !columnMap.ContainsKey("Email"))
        {
            return new StudentFileParseResult(
                [],
                "File thiếu cột bắt buộc. Cần có đủ 3 cột: MaSinhVien, HoTen, Email (có thể tải file mẫu .xlsx để tham khảo).");
        }

        var parsed = new List<ParsedStudentRow>();
        for (var r = 1; r < rows.Count; r++)
        {
            var row = rows[r];
            if (row.All(string.IsNullOrWhiteSpace))
            {
                continue;
            }

            string GetCell(string key) =>
                columnMap.TryGetValue(key, out var idx) && idx < row.Length
                    ? row[idx].Trim()
                    : string.Empty;

            static string? GetOptionalCell(string value) =>
                string.IsNullOrWhiteSpace(value) ? null : value.Trim();

            parsed.Add(new ParsedStudentRow(
                RowNumber: r + 1,
                StudentCode: GetCell("StudentCode"),
                FullName: GetCell("FullName"),
                Email: GetCell("Email"),
                ClassName: GetOptionalCell(GetCell("ClassName")),
                Faculty: GetOptionalCell(GetCell("Faculty")),
                PhoneNumber: GetOptionalCell(GetCell("PhoneNumber"))));
        }

        if (parsed.Count == 0)
        {
            return new StudentFileParseResult([], "Không có dòng dữ liệu sinh viên nào trong file.");
        }

        return new StudentFileParseResult(parsed, null);
    }

    private static string? MapHeaderName(string normalized) => normalized switch
    {
        "masinhvien" or "mssv" or "masv" or "studentcode" or "manv" => "StudentCode",
        "hoten" or "hovaten" or "fullname" or "ten" or "tensinhvien" => "FullName",
        "email" or "mail" or "diachiemail" => "Email",
        "lop" or "tenslop" or "tenlop" or "lopsinhhoat" or "classname" or "class" => "ClassName",
        "khoa" or "khoavien" or "faculty" => "Faculty",
        "sodienthoai" or "sdt" or "dienthoai" or "phone" or "phonenumber" => "PhoneNumber",
        _ => null
    };

    private static string NormalizeHeader(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return string.Empty;
        }

        var decomposed = raw.Trim().Replace('đ', 'd').Replace('Đ', 'D').Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            var category = CharUnicodeInfo.GetUnicodeCategory(ch);
            if (category == UnicodeCategory.NonSpacingMark)
            {
                continue;
            }

            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(char.ToLowerInvariant(ch));
            }
        }

        return sb.ToString();
    }

    private static List<string> ReadSharedStrings(ZipArchive archive)
    {
        var entry = archive.GetEntry("xl/sharedStrings.xml");
        if (entry is null)
        {
            return [];
        }

        using var stream = entry.Open();
        var doc = XDocument.Load(stream);
        return doc.Descendants(MainNs + "si")
            .Select(si => string.Concat(si.Descendants(MainNs + "t").Select(t => t.Value)))
            .ToList();
    }

    private static ZipArchiveEntry? ResolveFirstWorksheetEntry(ZipArchive archive)
    {
        var direct = archive.GetEntry("xl/worksheets/sheet1.xml");
        if (direct is not null)
        {
            return direct;
        }

        return archive.Entries
            .Where(e => e.FullName.StartsWith("xl/worksheets/", StringComparison.OrdinalIgnoreCase)
                && e.FullName.EndsWith(".xml", StringComparison.OrdinalIgnoreCase))
            .OrderBy(e => e.FullName, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault();
    }

    private static string[] ExtractXlsxRow(XElement rowElement, IReadOnlyList<string> sharedStrings)
    {
        var cellsByIndex = new SortedDictionary<int, string>();
        var fallbackIndex = 0;

        foreach (var cell in rowElement.Elements(MainNs + "c"))
        {
            var cellRef = cell.Attribute("r")?.Value;
            var colIndex = !string.IsNullOrEmpty(cellRef) ? ParseColumnIndex(cellRef) : fallbackIndex;
            fallbackIndex = colIndex + 1;

            var type = cell.Attribute("t")?.Value;
            string value;
            if (type == "s")
            {
                var rawIdx = cell.Element(MainNs + "v")?.Value;
                value = int.TryParse(rawIdx, out var idx) && idx >= 0 && idx < sharedStrings.Count
                    ? sharedStrings[idx]
                    : string.Empty;
            }
            else if (type == "inlineStr")
            {
                value = string.Concat(cell.Descendants(MainNs + "t").Select(t => t.Value));
            }
            else
            {
                value = cell.Element(MainNs + "v")?.Value ?? string.Empty;
            }

            cellsByIndex[colIndex] = value;
        }

        if (cellsByIndex.Count == 0)
        {
            return [];
        }

        var maxCol = cellsByIndex.Keys.Max();
        var result = new string[maxCol + 1];
        Array.Fill(result, string.Empty);
        foreach (var kv in cellsByIndex)
        {
            result[kv.Key] = kv.Value;
        }

        return result;
    }

    private static int ParseColumnIndex(string cellRef)
    {
        var index = 0;
        foreach (var ch in cellRef)
        {
            if (char.IsLetter(ch))
            {
                index = index * 26 + (char.ToUpperInvariant(ch) - 'A' + 1);
            }
            else
            {
                break;
            }
        }
        return Math.Max(0, index - 1);
    }

    private static string ColumnIndexToName(int index)
    {
        var dividend = index + 1;
        var name = new StringBuilder();
        while (dividend > 0)
        {
            var modulo = (dividend - 1) % 26;
            name.Insert(0, (char)('A' + modulo));
            dividend = (dividend - modulo) / 26;
        }
        return name.ToString();
    }

    private static List<string> SplitCsvLines(string content)
    {
        var lines = new List<string>();
        using var reader = new StringReader(content);
        string? line;
        while ((line = reader.ReadLine()) is not null)
        {
            if (!string.IsNullOrWhiteSpace(line))
            {
                lines.Add(line);
            }
        }
        return lines;
    }

    private static char DetectCsvDelimiter(string headerLine)
        => headerLine.Count(c => c == ';') > headerLine.Count(c => c == ',') ? ';' : ',';

    private static string[] ParseCsvLine(string line, char delimiter)
    {
        var fields = new List<string>();
        var current = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (ch == '"')
            {
                if (inQuotes && i + 1 < line.Length && line[i + 1] == '"')
                {
                    current.Append('"');
                    i++;
                }
                else
                {
                    inQuotes = !inQuotes;
                }
            }
            else if (ch == delimiter && !inQuotes)
            {
                fields.Add(current.ToString());
                current.Clear();
            }
            else
            {
                current.Append(ch);
            }
        }

        fields.Add(current.ToString());
        return [.. fields];
    }

    private static void WriteXmlEntry(ZipArchive archive, string entryName, XDocument doc)
    {
        var entry = archive.CreateEntry(entryName, CompressionLevel.Optimal);
        using var stream = entry.Open();
        using var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        doc.Save(writer, SaveOptions.DisableFormatting);
    }
}
