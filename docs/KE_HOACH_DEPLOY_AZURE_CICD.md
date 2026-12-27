# Kế hoạch Triển khai (Deploy) Azure for Students + Docker + GitHub CI/CD

- **Dự án:** Website quản lý và đăng ký hoạt động tình nguyện của sinh viên — Nhóm 2
- **Ngày lập kế hoạch:** 27/12/2026
- **Người thực hiện / Phụ trách triển khai:** Nguyễn Trung Hậu
- **Ngân sách mục tiêu:** Azure for Students (còn ~\$90) — tối ưu chi phí ở mức **~\$6–\$8/tháng**
- **Phạm vi chốt:**
  1. **Hạ tầng Azure:** Azure Container Apps (Consumption, `min-replicas 0`, tự cấp HTTPS) + GitHub Container Registry (`ghcr.io`, miễn phí) + Azure SQL Database (`Basic`) + Azure Files Storage mount vào `/app/.uploads` của Frontend.
  2. **Nhánh CI/CD:** Tự động build & deploy khi push lên **`main`** (sau khi merge `member/hau-backend` vào `main` để có đầy đủ Blockchain Sepolia, EF Core Migration và Excel 3 sheet).
  3. **Cấu hình tính năng:** Bật **Blockchain Sepolia** (`CertificateRegistry` tại `0xb0FF2C55312F6278ae33d422F27FC050D517B483`, khóa ví lưu trong Azure/GitHub Secrets) + khởi tạo/seed dữ liệu mẫu BTC/SV để demo; chưa bật SMTP Email.
  4. **Cô lập tài nguyên:** Tạo Resource Group mới hoàn toàn (`rg-tinh-nguyen-sv`), **không chạm vào** các tài nguyên môn cũ (`nhom7`, `cloudsqlservernhom7us`, `CloudServiceDb`, `cloudservice-api-nhom7`, `cloudservice-frontend-nhom7`).

---

## 1. Kiến trúc triển khai & Dự toán chi phí

```mermaid
flowchart LR
    DEV["Push lên nhánh main"] --> GHA["GitHub Actions CI/CD"]
    GHA -->|"1. Test BE + FE"| TEST["xUnit + ESLint/Typecheck/Test"]
    TEST -->|"2. Build & Push Docker"| GHCR["GitHub Container Registry (ghcr.io)"]
    TEST -->|"3. EF Core Migrate"| AZSQL[("Azure SQL Database\n(VolunteerPortalDb)")]
    GHCR -->|"4. Deploy revision"| ACA_ENV

    subgraph AZURE["Azure Resource Group: rg-tinh-nguyen-sv (southeastasia)"]
        subgraph ACA_ENV["Azure Container Apps Environment (Consumption)"]
            FE["ca-volunteer-web\nNext.js 16.5.0 (:3000)\nHTTPS External"]
            BE["ca-volunteer-api\n.NET 11 Monolith (:8080)\nHTTPS External/Internal"]
        end
        FILES[("Azure Files\n(activity-covers -> /app/.uploads)")]
        LAW["Log Analytics Workspace"]
    end

    USER["Trình duyệt PC & Camera Mobile (HTTPS)"] --> FE
    FE -->|"BFF + HttpOnly Cookie"| BE
    FE <-->|"Lưu ảnh bìa bền vững"| FILES
    BE <-->|"TLS Encrypt=True"| AZSQL
    BE <-->|"Nethereum JSON-RPC (id + sha256)"| SEPOLIA["Ethereum Sepolia Testnet\n0xb0FF2C55...B483"]
```

### Dự toán chi phí ước tính trên Azure for Students (ngân sách ~\$90)

| Tài nguyên Azure | Tên đề xuất | Gói / SKU | Chi phí ước tính/tháng | Ghi chú tối ưu |
|---|---|---|---:|---|
| **Resource Group** | `rg-tinh-nguyen-sv` | — | \$0 | Tách biệt hoàn toàn với tài nguyên `nhom7` cũ |
| **Container Registry** | `ghcr.io/<owner>/*` | GitHub Packages | **\$0** | Tiết kiệm ~\$5/tháng so với ACR Basic |
| **Azure Container Apps** | `ca-volunteer-api`, `ca-volunteer-web` | Consumption (`min-replicas 0`) | **\$0 – \$1** | Miễn phí 180k vCPU-s, 360k GiB-s, 2M req/tháng |
| **Azure SQL Database** | `sql-tinh-nguyen-sv` / `VolunteerPortalDb` | Basic (5 DTU, 2 GB) | **~\$5** | Kiểm tra thêm Azure SQL Free Offer nếu còn suất |
| **Azure Storage (Files)** | `sttinhnguyensv` (`activity-covers`) | Standard LRS (Hot) | **< \$0.5** | Mount vào `/app/.uploads` giữ ảnh bìa bền vững |
| **Log Analytics** | `law-tinh-nguyen-sv` | Pay-as-you-go | **\$0** | Miễn phí 5 GB log đầu tiên/tháng |
| **Tổng cộng** | | | **~\$5.5 – \$6.5/tháng** | Chạy cả kỳ học vẫn dư > \$75 |

---

## 2. Các vấn đề kỹ thuật trong mã nguồn cần xử lý trước khi Deploy

Qua rà soát trực tiếp codebase hiện tại, cần xử lý 5 điểm kỹ thuật sau trước khi chạy CD lên Azure:

1. **Hợp nhất nhánh `member/hau-backend` vào `main`:**
   - Đảm bảo `main` chứa toàn bộ phần Blockchain Sepolia (`Nethereum.Web3`, `SepoliaCertificateAnchor.cs`, Migration `20261219051624_AddCertificateBlockchainAnchor`, API `/anchor` & `/verify`, UI `/xac-minh-chung-nhan`, nút **Ký số Sepolia** ở `organizer-reports.tsx` và **Xác minh Blockchain** ở `student-history.tsx`).
2. **Sửa lỗi đường dẫn trong `.github/workflows/backend.yml`:**
   - Hiện file đang chạy `dotnet restore/build/test Volunteer.slnx` ở root repo, nhưng file solution nằm tại **`backend/Volunteer.slnx`**.
   - Bổ sung bộ lọc `--filter "Category!=SqlServer&FullyQualifiedName!~SqlServerIntegrationTests&FullyQualifiedName!~ActivityDeletionSqlTests"` để CI không fail ở test opt-in Docker SQL.
3. **Kiểm tra `backend/Dockerfile` & khả năng chạy QuestPDF trên Linux:**
   - Xác minh tag `mcr.microsoft.com/dotnet/sdk:11.0.100` và `mcr.microsoft.com/dotnet/aspnet:11.0.0` (hoặc `11.0`) hoạt động ổn định trên GitHub Actions `ubuntu-latest`.
   - Kiểm tra chạy render PDF mẫu bằng QuestPDF trong container Linux (nếu image runtime thiếu thư viện font/native như `libfontconfig1`, bổ sung bước cài gọn trong `backend/Dockerfile`).
4. **Cơ chế Migration & Seed dữ liệu trên môi trường `Production`:**
   - `backend/WebAPI/Program.cs` (dòng 192) đang bọc `if (!app.Environment.IsProduction())` nên ở `Production`, ứng dụng **không tự chạy `MigrateAsync()` và không tự chạy `VolunteerDbSeeder`**.
   - **Giải pháp chuẩn:**
     - **Migration:** GitHub Actions chạy `dotnet tool restore` rồi áp migration lên Azure SQL (`dotnet tool run dotnet-ef database update`) trước khi cập nhật Container App.
     - **Seed dữ liệu ban đầu (chạy 1 lần):** Bổ sung tùy chọn dòng lệnh/flag khởi tạo an toàn (ví dụ `dotnet Volunteer.WebAPI.dll --seed-if-empty` hoặc bật tạm `Database__AutoMigrateAndSeed=true` ở môi trường `Staging` lần đầu rồi chuyển hẳn sang `Production`), chỉ seed khi bảng `Organizations` còn trống để không bao giờ ghi đè dữ liệu thật.
5. **Đồng nhất biến môi trường Production & Quyền ghi Azure Files:**
   - Đồng nhất `Jwt__Audience=Volunteer.Frontend` (khớp `appsettings.json`).
   - Trên `ca-volunteer-web`, khi mount Azure Files Share `activity-covers` vào `/app/.uploads`, đảm bảo quyền ghi cho user `node` (`UID 1000`, `dir_mode=0777,file_mode=0777` hoặc cấu hình SMB mount của Azure Container Apps).

---

## 3. Kế hoạch triển khai chi tiết (6 Giai đoạn)

### Giai đoạn 1: Chuẩn hóa Mã nguồn & Kiểm thử Docker cục bộ
- [ ] Merge `member/hau-backend` vào `main` (hoặc tạo PR để nhóm trưởng duyệt merge).
- [ ] Sửa `.github/workflows/backend.yml` trỏ đúng `backend/Volunteer.slnx` và cập nhật bộ lọc test.
- [ ] Cập nhật `backend/WebAPI/Program.cs` (nếu cần hỗ trợ seed 1 lần có kiểm soát `--seed-if-empty`) và kiểm tra `backend/Dockerfile` + `frontend/Dockerfile` build sạch trên Linux container (kiểm tra cả render PDF QuestPDF).
- [ ] Kiểm tra lại toàn bộ test: Backend `89/89 PASS`, Frontend `lint` + `typecheck` + `97/97 PASS` + `build`.

---

### Giai đoạn 2: Khởi tạo Hạ tầng Azure (Thực hiện 1 lần qua Azure CLI)

Tất cả tài nguyên tạo mới trong **`rg-tinh-nguyen-sv`** tại vùng **`southeastasia`**:

1. **Đăng nhập & xác nhận đúng Subscription `Azure for Students`:**
   ```powershell
   az login
   az account show --query "{name:name, id:id}" -o table
   az group create --name rg-tinh-nguyen-sv --location southeastasia
   ```
2. **Tạo Azure SQL Server & Database `VolunteerPortalDb` (Basic):**
   ```powershell
   az sql server create -g rg-tinh-nguyen-sv -l southeastasia -n sql-tinh-nguyen-sv -u sqladminuser -p "<MAT_KHAU_MANH>"
   az sql db create -g rg-tinh-nguyen-sv -s sql-tinh-nguyen-sv -n VolunteerPortalDb --edition Basic
   az sql server firewall-rule create -g rg-tinh-nguyen-sv -s sql-tinh-nguyen-sv -n AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
   ```
3. **Tạo Azure Storage Account & File Share cho `/app/.uploads`:**
   ```powershell
   az storage account create -g rg-tinh-nguyen-sv -n sttinhnguyensv -l southeastasia --sku Standard_LRS
   az storage share-rm create -g rg-tinh-nguyen-sv --storage-account sttinhnguyensv --name activity-covers --quota 5
   ```
4. **Tạo Log Analytics Workspace & Container Apps Environment:**
   ```powershell
   az extension add --name containerapp --upgrade
   az monitor log-analytics workspace create -g rg-tinh-nguyen-sv -n law-tinh-nguyen-sv -l southeastasia
   az containerapp env create -g rg-tinh-nguyen-sv -n cae-tinh-nguyen-sv -l southeastasia
   ```
   - Gắn Azure Files Share `activity-covers` vào Environment `cae-tinh-nguyen-sv` (`az containerapp env storage set ... --storage-name uploads-share --access-mode ReadWrite`).
5. **Tạo 2 Container Apps (`ca-volunteer-api` & `ca-volunteer-web`):**
   - `ca-volunteer-api`: cổng `8080`, `min-replicas 0`, `max-replicas 2`, bật HTTPS external ingress, cấu hình Health Probes (`/health/live`, `/health/ready`) và Secrets (`sql-conn`, `jwt-key`, `blockchain-private-key`).
   - `ca-volunteer-web`: cổng `3000`, `min-replicas 0`, `max-replicas 2`, bật HTTPS external ingress, mount volume `uploads-share` vào `/app/.uploads`, cấu hình `DATA_MODE=api`, `DOTNET_API_URL=https://<FQDN-api>`, `APP_ORIGIN=https://<FQDN-web>`.
   - Quay lại cập nhật `Cors__AllowedOrigins__0=https://<FQDN-web>` trên `ca-volunteer-api`.

---

### Giai đoạn 3: Cấu hình Xác thực GitHub Actions -> Azure & GitHub Secrets

1. **Tạo xác thực OIDC (Federated Credentials — ưu tiên, không lưu mật khẩu lâu dài) hoặc Service Principal scoped riêng trong `rg-tinh-nguyen-sv`:**
   - Tạo App Registration trong Microsoft Entra ID -> gán quyền **Contributor** chỉ trên phạm vi Resource Group `/subscriptions/<SUB_ID>/resourceGroups/rg-tinh-nguyen-sv` (nguyên tắc quyền tối thiểu, không đụng các RG khác).
   - Thêm Federated Credential khớp repo `HieuIPO/du-an-tinh-nguyen`, branch `main`.
2. **Khai báo GitHub Repository Secrets (Settings -> Secrets and variables -> Actions):**

| Tên Secret | Nội dung | Dùng ở bước nào |
|---|---|---|
| `AZURE_CLIENT_ID` | Application (client) ID của App Registration | `azure/login@v2` (OIDC) |
| `AZURE_TENANT_ID` | Directory (tenant) ID | `azure/login@v2` (OIDC) |
| `AZURE_SUBSCRIPTION_ID` | ID subscription Azure for Students | `azure/login@v2` (OIDC) |
| `AZURE_SQL_CONNECTION_STRING` | Chuỗi kết nối TLS (`Encrypt=True;TrustServerCertificate=False`) | EF Core Migration & Secret API |
| `JWT_SIGNING_KEY` | Chuỗi ngẫu nhiên >= 32 byte | Secret `jwt-key` của `ca-volunteer-api` |
| `BLOCKCHAIN_PRIVATE_KEY` | Private Key ví Sepolia của bạn | Secret `blockchain-private-key` của `ca-volunteer-api` |
| `GHCR_PULL_TOKEN` *(nếu repo private)* | Personal Access Token `read:packages` | Cho Container Apps pull image từ `ghcr.io` |

> **Lưu ý bảo mật:** Không bao giờ đưa bất kỳ Secret nào vào file workflow, `Dockerfile`, `appsettings.json` hay log console.

---

### Giai đoạn 4: Xây dựng Pipeline CI/CD (`.github/workflows/deploy-azure.yml`)

Luồng tự động hóa khi push lên `main` (hoặc chạy thủ công `workflow_dispatch`):

1. **Job `verify`:** Chạy test Backend (`backend/Volunteer.slnx`) và Frontend (`lint`, `typecheck`, `test`, `build`). Nếu fail -> dừng toàn bộ pipeline.
2. **Job `build-and-push`:**
   - Đăng nhập `ghcr.io` bằng `GITHUB_TOKEN`.
   - Build & push 2 Docker image gắn tag `sha-<short_sha>` và `latest`:
     - `ghcr.io/<owner>/volunteer-api:sha-<commit>` (từ `backend/Dockerfile`, context `.`)
     - `ghcr.io/<owner>/volunteer-web:sha-<commit>` (từ `frontend/Dockerfile`, context `./frontend`)
3. **Job `migrate-database`:**
   - Đăng nhập Azure bằng OIDC -> mở tạm firewall IP runner GitHub Actions trên `sql-tinh-nguyen-sv` -> chạy `dotnet tool restore` + `dotnet tool run dotnet-ef database update` -> **luôn xóa rule IP tạm ở bước `if: always()`**.
4. **Job `deploy-container-apps`:**
   - Cập nhật `ca-volunteer-api` sang image `volunteer-api:sha-<commit>`.
   - Cập nhật `ca-volunteer-web` sang image `volunteer-web:sha-<commit>`.
   - Chạy **Smoke Test** tự động gọi `GET https://<FQDN-api>/health/ready` và `GET https://<FQDN-web>/dang-nhap` xác nhận `200 OK`.

---

### Giai đoạn 5: Seed dữ liệu ban đầu & Nghiệm thu E2E trên HTTPS Azure

Sau lần deploy đầu tiên thành công, thực hiện checklist nghiệm thu thật trên tên miền `https://<FQDN-web>` (chụp ảnh nộp báo cáo):

- [ ] **1. Khởi tạo dữ liệu mẫu:** Xác nhận đã tạo xong 2 đơn vị (`Đội TN`, `CLB Cộng đồng`) và tài khoản BTC/SV trên `VolunteerPortalDb`.
- [ ] **2. Kiểm tra HTTPS & Health:** `/health/live` và `/health/ready` trả `200 OK`; truy cập `http://` tự chuyển sang `https://`.
- [ ] **3. Kiểm tra lưu trữ bền vững Azure Files (`/app/.uploads`):** BTC tạo hoạt động có **upload ảnh bìa**, khởi động lại revision của `ca-volunteer-web`, tải lại trang xác nhận ảnh bìa vẫn hiển thị bình thường.
- [ ] **4. Kiểm tra Camera QR thật trên điện thoại Android (không cần Cloudflare Tunnel):** Mở thẳng `https://<FQDN-web>` bằng Google Chrome Android -> SV bật camera quét mã QR từ màn hình máy tính BTC -> cập nhật `Có mặt`.
- [ ] **5. Kiểm tra Chốt giờ & Xuất Excel 3 sheet:** Đóng QR -> chốt giờ -> tải `.xlsx` xác nhận đủ 3 sheet `TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa` và đúng Unicode tiếng Việt.
- [ ] **6. Kiểm tra Chứng nhận PDF tiếng Việt trên Linux Container:** BTC bấm **Cấp phiếu** -> tải PDF mở xem xác nhận font `NotoSerif`/`NotoSans` tiếng Việt hiển thị chuẩn, không lỗi chữ.
- [ ] **7. Kiểm tra Blockchain Sepolia & Xác minh 0 PII:** BTC bấm **Ký số Sepolia** -> SV vào `/sinh-vien/lich-su` bấm **Xác minh Blockchain** -> tải PDF kiểm tra hiện **"✅ Hợp lệ & Đã xác thực trên Ethereum Sepolia"** + mở `TxHash` trên `sepolia.etherscan.io`.
- [ ] **8. Kiểm tra Log & Bảo mật:** Chạy `az containerapp logs show` xác nhận không lộ JWT, mật khẩu hay Private Key trong log.

---

### Giai đoạn 6: Quản trị chi phí & An toàn sau bảo vệ

1. **Thiết lập cảnh báo chi phí (Azure Cost Management -> Budgets):** Tạo Budget mức **\$15/tháng**, gửi email cảnh báo ở mốc 50% (\$7.5) và 80% (\$12).
2. **Giữ `min-replicas 0` cho cả 2 Container Apps:** Container tự ngủ khi không có người dùng truy cập (cold start ~3–6 giây khi mở lại), giữ chi phí compute gần như \$0.
3. **Dọn dẹp sau khi bảo vệ môn học xong:** Chỉ cần xóa duy nhất Resource Group `rg-tinh-nguyen-sv` (`az group delete -n rg-tinh-nguyen-sv --yes`) để ngắt toàn bộ chi phí mà **tuyệt đối không ảnh hưởng** tới tài nguyên `nhom7` cũ của bạn.
