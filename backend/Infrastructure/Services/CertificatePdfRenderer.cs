using System.Globalization;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using Volunteer.Application.Features.Certificates;

namespace Volunteer.Infrastructure.Services;

internal sealed class CertificatePdfRenderer : ICertificatePdfRenderer
{
    private static readonly Lazy<bool> FontReady = new(ConfigureFont, LazyThreadSafetyMode.ExecutionAndPublication);
    private static readonly CultureInfo Vietnamese = CultureInfo.GetCultureInfo("vi-VN");
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    public byte[] Render(CertificateSnapshot snapshot)
    {
        ArgumentNullException.ThrowIfNull(snapshot);
        _ = FontReady.Value;
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.MarginTop(2.2f, Unit.Centimetre);
                page.MarginBottom(1.8f, Unit.Centimetre);
                page.MarginLeft(2.7f, Unit.Centimetre);
                page.MarginRight(2f, Unit.Centimetre);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(text => text.FontFamily("Noto Serif").FontSize(13).LineHeight(1.35f));

                page.Header().PaddingBottom(30).Row(row =>
                {
                    row.Spacing(12);
                    row.RelativeItem(5).Column(left =>
                    {
                        left.Spacing(5);
                        left.Item().AlignCenter().Text("ĐƠN VỊ TỔ CHỨC").Bold().FontSize(10);
                        left.Item().AlignCenter().Text(snapshot.OrganizationName).Bold().FontSize(11);
                    });
                    row.RelativeItem(7).Column(right =>
                    {
                        right.Spacing(4);
                        right.Item().AlignCenter().Text("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM")
                            .Bold().FontSize(10);
                        right.Item().AlignCenter().Text("Độc lập - Tự do - Hạnh phúc")
                            .Bold().FontSize(10);
                        right.Item().AlignCenter().Width(120).LineHorizontal(0.7f);
                    });
                });

                page.Content().Column(column =>
                {
                    column.Spacing(14);
                    column.Item().AlignCenter().Text("GIẤY XÁC NHẬN").Bold().FontSize(19);
                    column.Item().AlignCenter().Text("Về việc tham gia hoạt động tình nguyện")
                        .FontSize(12);
                    column.Item().PaddingTop(12).Text("Kết quả tham gia hoạt động tình nguyện đã được chốt trên hệ thống.");
                    column.Item().PaddingTop(5).Text("Thông tin người tham gia và số giờ được ghi nhận như sau:");
                    column.Item().PaddingTop(5).Column(details =>
                    {
                        details.Spacing(11);
                        Detail(details, "Họ và tên:", snapshot.StudentName);
                        Detail(details, "Mã sinh viên:", snapshot.StudentCode);
                        Detail(details, "Hoạt động:", snapshot.ActivityTitle);
                        Detail(details, "Đơn vị tổ chức:", snapshot.OrganizationName);
                        Detail(details, "Thời gian:", $"Từ {Format(snapshot.StartsAt)} đến {Format(snapshot.EndsAt)}");
                        Detail(details, "Số giờ ghi nhận:", $"{snapshot.RecordedHours.ToString("0.##", Vietnamese)} giờ tình nguyện");
                    });
                    column.Item().PaddingTop(14).Text($"Kết quả hoạt động được chốt ngày {Format(snapshot.FinalizedAt)}.");
                    var issued = snapshot.IssuedAt.ToOffset(VietnamOffset);
                    column.Item().PaddingTop(26).AlignRight()
                        .Text($"Ngày {issued.Day:00} tháng {issued.Month:00} năm {issued.Year}")
                        .FontSize(12);
                });

                page.Footer().BorderTop(0.5f).PaddingTop(7).Column(footer =>
                {
                    footer.Spacing(4);
                    footer.Item().AlignCenter()
                        .Text("BẢN THỬ NGHIỆM - Không phải giấy xác nhận chính thức của nhà trường.")
                        .Bold().FontSize(9);
                    footer.Item().AlignCenter().Text($"Mã giấy: {snapshot.Id:D}").FontSize(8);
                });
            });
        });
        return document.GeneratePdf();
    }

    private static void Detail(ColumnDescriptor column, string label, string value)
    {
        column.Item().Row(row =>
        {
            row.ConstantItem(130).Text(label).Bold();
            row.RelativeItem().Text(value);
        });
    }

    private static string Format(DateTimeOffset date) => date.ToOffset(VietnamOffset).ToString("dd/MM/yyyy HH:mm", Vietnamese);

    private static bool ConfigureFont()
    {
        QuestPDF.Settings.License = LicenseType.Community;
        foreach (var name in new[] { "NotoSerif-Regular.ttf", "NotoSerif-Bold.ttf" })
        {
            var path = Path.Combine(AppContext.BaseDirectory, "Fonts", name);
            if (!File.Exists(path))
                throw new FileNotFoundException("Thiếu font Noto Serif dành cho giấy xác nhận.", path);
            FontManager.RegisterFontFromFile(path);
        }
        return true;
    }
}
