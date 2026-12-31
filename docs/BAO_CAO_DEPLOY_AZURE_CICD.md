# Báo cáo Quá trình Triển khai (Deploy) & Vận hành CI/CD lên Microsoft Azure

- **Tên dự án:** Website Quản lý và Đăng ký Hoạt động Tình nguyện của Sinh viên — Nhóm 2
- **Người thực hiện triển khai:** Nguyễn Trung Hậu
- **Thời gian hoàn tất triển khai:** Tháng 12/2026
- **Trạng thái hiện tại:** Đã triển khai Production thành công & tự động hóa CI/CD trên nhánh `main` (commit `d751a9f`, GitHub Actions Run `52544862466` — `success`)
- **Đường dẫn hệ thống Production (HTTPS):**
  - **Website chính thức (Frontend — PC & Mobile):** https://ca-volunteer-web.proudbay-bc3dc150.eastasia.azurecontainerapps.io
  - **Trang xác minh chứng nhận Blockchain (Công khai, 0 PII):** https://ca-volunteer-web.proudbay-bc3dc150.eastasia.azurecontainerapps.io/xac-minh-chung-nhan
  - **Backend API (.NET 11 Health Check):** https://ca-volunteer-api.proudbay-bc3dc150.eastasia.azurecontainerapps.io/health/ready
  - **Pipeline GitHub Actions:** https://github.com/HieuIPO/du-an-tinh-nguyen/actions/workflows/deploy-azure.yml

---

## 1. Mục tiêu, Ràng buộc & Giai đoạn Lên kế hoạch (Pre-flight Checks)

### 1.1. Mục tiêu triển khai
1. Đưa đồng thời **Frontend (Next.js 16.5.0)** và **Backend (.NET 11.0 Clean Architecture Monolith)** cùng **SQL Server Database** lên môi trường cloud công khai có chứng chỉ **HTTPS hợp lệ**.
2. Giải quyết triệt để hạn chế khi chạy cục bộ (phải mở 2 link tách biệt giữa máy tính `localhost` và điện thoại qua `cloudflared` tunnel để trình duyệt cho phép bật camera quét QR): sau khi deploy, cả Ban tổ chức (PC) lẫn Sinh viên (Mobile) dùng chung **1 tên miền HTTPS duy nhất**.
3. Tự động hóa toàn bộ quy trình kiểm thử, đóng gói **Docker**, cập nhật cơ sở dữ liệu (**EF Core Migrations**) và triển khai revision mới thông qua **GitHub Actions CI/CD** khi có thay đổi trên nhánh `main`.
4. Vận hành tiết kiệm trong giới hạn ngân sách **Azure for Students** còn lại (~**\$90**), đặt mục tiêu chi phí thực tế chỉ khoảng **\$5.5 – \$6.5/tháng**, bảo toàn an toàn tuyệt đối cho các khóa bí mật (JWT, SQL, Private Key ví Ethereum Sepolia).

### 1.2. Kết quả kiểm tra điều kiện tiên quyết (Pre-flight Checks)
Trước khi khởi tạo tài nguyên, nhóm đã rà soát 4 yếu tố kỹ thuật đặc thù của tài khoản **Azure for Students** và kho mã nguồn `HieuIPO/du-an-tinh-nguyen`:

| Hạng mục kiểm tra | Kết quả thực tế ghi nhận | Quyết định kiến trúc |
|---|---|---|
| **Chính sách vùng triển khai (Azure Policy)** | Policy `Allowed resource deployment regions` chặn `southeastasia`, chỉ cho phép 5 vùng: `eastasia`, `indonesiacentral`, `japaneast`, `koreacentral`, `indiasouthcentral`. | Chốt triển khai tập trung toàn bộ tài nguyên tại 1 vùng duy nhất là **`eastasia` (Hồng Kông)** để giảm độ trễ từ Việt Nam và tránh phí truyền dữ liệu liên vùng. |
| **Quyền cấu hình GitHub Secrets** | Đã xác minh có đầy đủ quyền tạo **Repository Secrets** trên `HieuIPO/du-an-tinh-nguyen`. | Lưu toàn bộ 7 biến bí mật trong `Settings -> Secrets and variables -> Actions`. |
| **Quyền tạo Entra ID App Registration (OIDC)** | Tài khoản cho phép tạo App Registration + Service Principal + Federated Credential. | Áp dụng xác thực không mật khẩu (**GitHub OIDC -> Microsoft Entra ID**), chỉ cấp quyền `Contributor` giới hạn trong Resource Group `rg-tinh-nguyen-sv`. |
| **Môi trường đóng gói Docker** | Máy cá nhân Windows không cài sẵn `docker`/`az` cục bộ và phải giữ nguyên SDK global (`.NET 9`, `Node 24`). | Toàn bộ bước `docker build`/`push` thực hiện trên runner `ubuntu-latest` của GitHub Actions; khởi tạo hạ tầng Azure thực hiện trên **Azure Cloud Shell (Bash)**. |

---

## 2. Kiến trúc Hệ thống Production & Công nghệ Sử dụng

### 2.1. Sơ đồ kiến trúc triển khai thực tế
```mermaid
flowchart LR
    PUSH["Push / Merge vào nhánh main"] --> GHA["GitHub Actions CI/CD\n(deploy-azure.yml)"]
    GHA -->|"1. Verify BE + FE"| CI["dotnet test + lint/typecheck/test/build"]
    CI -->|"2. Docker Buildx + Push"| GHCR["GitHub Container Registry (ghcr.io)\nMIỄN PHÍ"]
    GHA -->|"3. OIDC Login + Temp Firewall\n+ EF Core Migrate & Seed"| AZSQL[("Azure SQL Database\nVolunteerPortalDb (Basic 5 DTU)")]
    GHCR -->|"4. Update Revision"| ACA_ENV

    subgraph AZURE["Azure Resource Group: rg-tinh-nguyen-sv (Region: eastasia)"]
        subgraph ACA_ENV["Azure Container Apps Environment (Express · min=0, max=2)"]
            FE["ca-volunteer-web\nNext.js 16.5.0 (:3000)\nHTTPS External"]
            BE["ca-volunteer-api\n.NET 11.0 Monolith (:8080)\nHTTPS External"]
        end
        BLOB[("Azure Blob Storage\nsttinhnguyenhau26 / activity-covers\n(Container SAS HTTPS)")]
        LAW["Log Analytics Workspace\n(law-tinh-nguyen-sv)"]
    end

    USER["PC (Ban tổ chức) & Mobile Camera QR (Sinh viên)\n1 Link HTTPS duy nhất"] --> FE
    FE -->|"Server BFF + HttpOnly Cookies"| BE
    FE <-->|"HTTPS PUT/GET (BlockBlob)"| BLOB
    BE <-->|"TLS Encrypt=True"| AZSQL
    BE <-->|"Nethereum JSON-RPC (id + sha256)"| SEPOLIA["Ethereum Sepolia Testnet\n0xb0FF2C55...B483"]
```

### 2.2. Bảng tổng hợp Công nghệ & Kỹ thuật đã áp dụng

| Lớp hệ thống | Công nghệ / Dịch vụ | Tên tài nguyên / Cấu hình thực tế | Vai trò & Lý do lựa chọn |
|---|---|---|---|
| **Container Compute** | Azure Container Apps (ACA) | `cae-tinh-nguyen-sv`, `ca-volunteer-api`, `ca-volunteer-web` | Tự cấp chứng chỉ TLS/HTTPS, hỗ trợ scale-to-zero (`min-replicas 0`, `max-replicas 2`) tận dụng gói miễn phí hàng tháng. |
| **Container Registry** | GitHub Container Registry (`ghcr.io`) | `ghcr.io/hieuipo/volunteer-api`, `ghcr.io/hieuipo/volunteer-web` | Lưu image miễn phí (**\$0/tháng**), tiết kiệm ~\$5/tháng so với Azure Container Registry (ACR Basic). |
| **Đóng gói Backend** | Docker Multi-stage Build | `mcr.microsoft.com/dotnet/sdk:11.0.100` -> `aspnet:11.0.0` | Tách biệt SDK và Runtime, chạy quyền non-root (`USER $APP_UID`), cài `libfontconfig1` & `libfreetype6` hỗ trợ **QuestPDF (Skia)** xuất PDF tiếng Việt, tích hợp `HEALTHCHECK` nội bộ (`--healthcheck`). |
| **Đóng gói Frontend** | Docker Multi-stage Build (3 stage) | `node:26-alpine` (`deps` -> `build` -> `runtime`) | Image nhẹ dựa trên Alpine Linux, chạy quyền non-root (`USER node`), bật `DATA_MODE=api` kết nối BFF tới Backend. |
| **Cơ sở dữ liệu** | Azure SQL Database | `sql-tinhnguyen-hau26.database.windows.net` / `VolunteerPortalDb` | Gói **Basic (5 DTU, 2 GB)** (~**\$5/tháng**), bật `Encrypt=True;TrustServerCertificate=False`, sao lưu `Local` redundancy. |
| **Lưu trữ tệp bền vững** | Azure Blob Storage + Container SAS | `sttinhnguyenhau26` / container `activity-covers` | Lưu ảnh bìa hoạt động và tệp chỉ mục `covers.json` bền vững qua REST API HTTPS (`x-ms-blob-type: BlockBlob`), tương thích tuyệt đối với **ACA Express**. |
| **CI/CD & Xác thực Cloud** | GitHub Actions + Entra ID OIDC | `.github/workflows/deploy-azure.yml`, App `gha-oidc-tinh-nguyen-sv` | Xác thực bằng Workload Identity Federation (không lưu Client Secret dài hạn), cache Docker layer qua `type=gha`. |
| **Blockchain Ký số** | Ethereum Sepolia + Nethereum | Contract `0xb0FF2C55312F6278ae33d422F27FC050D517B483` | Neo mã băm `SHA-256` + `CertificateId` lên chuỗi khối Sepolia và cung cấp trang xác minh công khai không lộ dữ liệu cá nhân (0 PII). |
| **Giám sát & Ngân sách** | Azure Log Analytics & Cost Budgets | `law-tinh-nguyen-sv`, `budget-tinh-nguyen-15usd` | Thu thập log container (miễn phí 5 GB/tháng đầu tiên) và gửi email cảnh báo khi chi phí đạt **50%** (\$7.5) và **80%** (\$12) của hạn mức \$15/tháng. |

---

## 3. Quá trình Thực hiện chi tiết theo từng Giai đoạn

### Giai đoạn 1: Chuẩn hóa mã nguồn sẵn sàng cho môi trường Container & Cloud
Trước khi đẩy lên Azure, 4 hạng mục mã nguồn cốt lõi đã được tinh chỉnh (đều giữ nguyên kết quả kiểm thử **91/91 Backend PASS** và **97/97 Frontend PASS**):
1. **Bỏ chuyển hướng HTTPS nội bộ khi chạy sau Reverse Proxy (`backend/WebAPI/Program.cs`, commit `7c29144`):** Khi `DOTNET_RUNNING_IN_CONTAINER=true`, bỏ qua `app.UseHttpsRedirection()` vì Azure Container Apps Ingress đã chịu trách nhiệm kết thúc TLS (TLS Termination) ở cổng 443 và chuyển tiếp HTTP nội bộ vào cổng `8080`.
2. **Bổ sung nhánh CLI an toàn `--migrate-and-seed` (`backend/WebAPI/Program.cs`, commit `300a423`):** Chạy ngay sau `builder.Build()` để thực thi `Database.MigrateAsync()` và chỉ nạp dữ liệu mẫu `VolunteerDbSeeder` **khi bảng `Organizations` đang trống**, sau đó thoát mã `0`. Nhờ đó không cần tắt bảo vệ `Production` trên web server đang chạy.
3. **Bổ sung thư viện font Linux cho QuestPDF (`backend/Dockerfile`, commit `300a423`):** Cài đặt `libfontconfig1` và `libfreetype6` trong stage `runtime` để thư viện `libquestpdf_skia.so` kết xuất PDF chứng nhận tiếng Việt không lỗi font trên Linux.
4. **Nâng cấp lưu trữ ảnh bìa lên Azure Blob Storage SAS (`frontend/src/lib/server/cover-storage.ts`, commit `57fc1ef`):** Tự động ưu tiên ghi/đọc ảnh bìa và `covers.json` trực tiếp lên Azure Blob qua biến bí mật `AZURE_BLOB_SAS_URL` (giữ nguyên cơ chế fallback đọc/ghi đĩa cục bộ `.uploads/` khi chạy dev offline).

### Giai đoạn 2: Khởi tạo Hạ tầng Azure bằng Script Idempotent
Toàn bộ hạ tầng trong Resource Group `rg-tinh-nguyen-sv` (vùng `eastasia`) được khởi tạo lặp lại an toàn (idempotent) bằng script `scripts/setup-azure-eastasia.sh` chạy trên Azure Cloud Shell qua 8 bước (`[0/7]` -> `[7/7]`):
- **`[0/7]`** Kiểm tra và tự động đăng ký 4 Resource Providers: `Microsoft.Sql`, `Microsoft.Storage`, `Microsoft.OperationalInsights`, `Microsoft.App`.
- **`[1/7]`** Tạo Resource Group `rg-tinh-nguyen-sv` tại `eastasia`.
- **`[2/7]`** Tạo Azure SQL Server `sql-tinhnguyen-hau26` (admin `sqladminuser`), Database `VolunteerPortalDb` (gói Basic, Local backup) và mở rule `AllowAzureServices` (`0.0.0.0`).
- **`[3/7]`** Tạo Storage Account `sttinhnguyenhau26` (`Standard_LRS`, `StorageV2`), Blob Container `activity-covers` và sinh chuỗi **Container SAS HTTPS** có quyền `racwdl` thời hạn 365 ngày.
- **`[4/7]`** Tạo Log Analytics Workspace `law-tinh-nguyen-sv` và Container Apps Environment `cae-tinh-nguyen-sv`.
- **`[5/7]`** Khởi tạo Container App Backend `ca-volunteer-api` (port `8080`, `min=0`, `max=2`) kèm 3 secrets (`sql-conn`, `jwt-key`, `blockchain-private-key`) và cấu hình mạng Ethereum Sepolia.
- **`[6/7]`** Khởi tạo Container App Frontend `ca-volunteer-web` (port `3000`, `min=0`, `max=2`), gắn secret `blob-sas-url` (`AZURE_BLOB_SAS_URL`), đồng bộ 2 chiều `DOTNET_API_URL`, `APP_ORIGIN` và `Cors__AllowedOrigins__0`.
- **`[7/7]`** Tạo Entra ID App Registration `gha-oidc-tinh-nguyen-sv`, cấp quyền `Contributor` trong phạm vi `rg-tinh-nguyen-sv` và gắn OIDC Federated Credentials cho nhánh `main`.

### Giai đoạn 3: Xây dựng Pipeline CI/CD (`.github/workflows/deploy-azure.yml`)
Pipeline chạy tự động khi push lên `main` (bỏ qua các thay đổi chỉ nằm trong `docs/**`, `scripts/**`, `*.md`) hoặc chạy thủ công qua `workflow_dispatch`, gồm 3 job nối tiếp nhau:
1. **`verify` (Verify Backend & Frontend):** Chạy `dotnet restore/build/test` (.NET 11 theo `global.json`) và `npm ci/lint/typecheck/test/build` (Node 26 theo `.nvmrc`). Nếu bất kỳ bài test nào thất bại, pipeline dừng ngay lập tức.
2. **`build-and-push` (Build & Push Docker Images to GHCR):** Sử dụng Docker Buildx + cache GHA để build và đẩy 2 image `volunteer-api` và `volunteer-web` lên `ghcr.io/hieuipo/*` theo 2 tag: `sha-<7-ký-tự-commit>` và `latest`.
3. **`deploy-azure` (Migrate Azure SQL & Deploy Container Apps):**
   - Đăng nhập Azure bằng `azure/login@v2` (OIDC).
   - Lấy IP công khai của runner GitHub, mở tạm 1 rule firewall `gha-migrate-<run_id>` trên Azure SQL.
   - Chạy `dotnet run --project backend/WebAPI/Volunteer.WebAPI.csproj -c Release --no-build -- --migrate-and-seed` để áp dụng migration (`InitialCreate`, `AddCertificateBlockchainAnchor`) và seed dữ liệu ban đầu nếu DB trống.
   - **Luôn xóa rule firewall tạm** ở bước có điều kiện `if: always()`.
   - Cập nhật secrets và đẩy tag image mới `sha-<short_sha>` cho cả `ca-volunteer-api` và `ca-volunteer-web`.
   - Chạy **Smoke Test** trực tiếp trên HTTPS (`/health/ready`, `/dang-nhap`, `/xac-minh-chung-nhan`) và xuất bảng tóm tắt ra `$GITHUB_STEP_SUMMARY`.

### Giai đoạn 4: Khai báo 7 GitHub Secrets & Thiết lập Bảo mật
Toàn bộ khóa nhạy cảm được lưu hoàn toàn trong **GitHub Repository Secrets** (không commit vào mã nguồn, không in ra log):
- **Nhóm xác thực Azure OIDC:** `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`.
- **Nhóm Cơ sở dữ liệu:** `AZURE_SQL_SERVER_NAME`, `AZURE_SQL_CONNECTION_STRING`.
- **Nhóm Bảo mật & Blockchain:** `JWT_SIGNING_KEY` (khóa ngẫu nhiên >= 32 byte), `BLOCKCHAIN_PRIVATE_KEY` (ví test Sepolia riêng biệt, không dùng ví Mainnet).

### Giai đoạn 5: Bảo vệ ngân sách Azure for Students
Đã tạo thành công **Azure Budget Alert** mang tên `budget-tinh-nguyen-15usd` trên phạm vi tài khoản thanh toán với chu kỳ hàng tháng (**Monthly**), hạn mức **US\$15/tháng** (dự báo thực tế của Azure cho tài khoản là ~**US\$9/tháng**), cấu hình gửi email cảnh báo tự động tới địa chỉ cá nhân khi chi phí thực tế (`Actual`) chạm mốc **50%** (\$7.5) và **80%** (\$12).

---

## 4. Nhật ký Lỗi phát sinh thực tế & Cách khắc phục (Troubleshooting Log)

Trong quá trình triển khai thực tế lên **Azure for Students**, nhóm gặp **6 sự cố kỹ thuật điển hình** (đặc thù của tài khoản sinh viên, nền tảng ACA và chuẩn OIDC mới của GitHub). Toàn bộ đều đã được chẩn đoán tận gốc và xử lý triệt để:

| # | Giai đoạn | Triệu chứng / Mã lỗi thực tế | Nguyên nhân gốc rễ | Giải pháp khắc phục & Commit |
|---|---|---|---|---|
| **1** | Pre-flight Region | Chính sách chặn tạo tài nguyên tại `southeastasia` (`Allowed resource deployment regions`). | Subscription `Azure for Students` bị giới hạn chỉ được tạo tài nguyên ở 5 vùng chỉ định. | Tra cứu policy bằng `az policy assignment list`, chuyển toàn bộ hạ tầng (SQL, Storage, ACA, Log Analytics) sang **`eastasia`**. |
| **2** | Khởi tạo Storage & ACA | `(SubscriptionNotFound) Subscription c7e6ec25-... was not found` khi chạy `az storage account create`. | Sau khi dọn tài nguyên cũ, các Azure Resource Provider (`Microsoft.Storage`, `Microsoft.App`) chưa ở trạng thái `Registered` trên subscription. | Bổ sung bước `[0/7]` trong `setup-azure-eastasia.sh` tự động gọi `az provider register --namespace ... --wait` cho 4 namespace trước khi tạo tài nguyên (`eb12184`). |
| **3** | Gắn lưu trữ ảnh bìa lên ACA | `(ExpressEnvironmentResourceNotSupported) 'Storage' resources are not supported on express environments`. | Subscription `Azure for Students` cưỡng bức Container Apps Environment chạy ở chế độ **ACA Express** (ngay cả khi truyền `--environment-mode WorkloadProfiles` hay triển khai bằng ARM template `Microsoft.App/managedEnvironments@2024-03-01`), và ACA Express không hỗ trợ mount volume SMB Azure Files. | Chuyển hẳn kiến trúc lưu ảnh bìa từ SMB mount sang **Azure Blob Storage Container SAS HTTPS**: cập nhật `cover-storage.ts` dùng REST `PUT/GET` với header `x-ms-blob-type: BlockBlob` qua secret `AZURE_BLOB_SAS_URL` và sửa script tạo Blob Container + SAS 365 ngày (`57fc1ef`). |
| **4** | GitHub Actions OIDC Login | `AADSTS700213: No matching federated identity record found for presented assertion subject 'repo:HieuIPO@253194116/du-an-tinh-nguyen@1482179687:ref:refs/heads/main'`. | GitHub Actions năm 2026 phát hành OIDC subject kèm mã ID bất biến chống đổi tên repo (`@owner_id` và `@repo_id`), không khớp với subject cũ `repo:HieuIPO/du-an-tinh-nguyen:ref:refs/heads/main`. | Tạo bổ sung Federated Credential `github-main-immutable` khớp chính xác subject mới trên Entra ID và cập nhật vào `setup-azure-eastasia.sh` (`5720a6d`). |
| **5** | Container sau HTTPS Ingress | Nguy cơ vòng lặp chuyển hướng HTTPS hoặc lỗi health probe nội bộ trên cổng `8080`. | `.NET` mặc định gọi `app.UseHttpsRedirection()` dù Container Apps đã giải mã HTTPS ở lớp Ingress bên ngoài. | Kiểm tra `DOTNET_RUNNING_IN_CONTAINER=true` trong `Program.cs` để bỏ qua `UseHttpsRedirection()` khi chạy trong container (`7c29144`). |
| **6** | Seed dữ liệu & Firewall SQL | `Program.cs` chặn `AutoMigrateAndSeed` ở `Production`; runner GitHub cần kết nối vào Azure SQL nhưng không được phép mở rộng IP `0.0.0.0–255.255.255.255`. | Môi trường Production yêu cầu tách biệt quá trình migrate DB khỏi tiến trình web và đảm bảo nguyên tắc đặc quyền tối thiểu. | Thêm CLI `--migrate-and-seed` (chỉ seed khi `Organizations` trống) trong `Program.cs` và cấu hình workflow mở firewall cho đúng IP runner, sau đó **luôn xóa rule** ở bước `if: always()` (`300a423`, `d751a9f`). |

---

## 5. Kết quả Nghiệm thu & Đánh giá An toàn Nghiệp vụ

### 5.1. Các hạng mục đã kiểm chứng thành công (Thực tế & Tự động hóa)
- [x] **CI/CD toàn trình (GitHub Actions Run `52544862466` — commit `d751a9f`):** Cả 3 job `Verify Backend & Frontend`, `Build & Push Docker Images to GHCR`, và `Migrate Azure SQL & Deploy Container Apps` đều đạt **`success`**.
- [x] **Sức khỏe hệ thống HTTPS:**
  - `GET https://ca-volunteer-api.proudbay-bc3dc150.eastasia.azurecontainerapps.io/health/live` -> `200 Healthy`
  - `GET https://ca-volunteer-api.proudbay-bc3dc150.eastasia.azurecontainerapps.io/health/ready` -> `200 Healthy` (đã xác nhận kết nối Azure SQL `VolunteerPortalDb`)
  - `GET https://ca-volunteer-web.proudbay-bc3dc150.eastasia.azurecontainerapps.io/dang-nhap` -> `200 OK`
  - `GET https://ca-volunteer-web.proudbay-bc3dc150.eastasia.azurecontainerapps.io/xac-minh-chung-nhan` -> `200 OK`
- [x] **Database Migration & Initial Seed:** Xác minh đăng nhập thực tế thành công cho cả tài khoản Ban tổ chức (`btc.dtn@uni.edu.vn`) và Sinh viên (`sv.an@student.uni.edu.vn`), trả về JWT hợp lệ, gọi `GET /api/v1/auth/me` và `GET /api/v1/activities` có đầy đủ dữ liệu mẫu.
- [x] **Luồng kết nối Frontend BFF -> Backend API -> Azure SQL:** Xác minh gọi qua proxy Next.js (`/api/certificates/.../verify`) trả phản hồi JSON chuẩn từ Backend API.
- [x] **Đăng nhập & Thao tác web trên link HTTPS Azure:** Đã trực tiếp mở trình duyệt truy cập link Production, đăng nhập và thao tác giao diện hoạt động bình thường.
- [x] **Upload ảnh bìa bền vững lên Azure Blob Storage (`sttinhnguyenhau26/activity-covers`):** Đã kiểm chứng thực tế khi tạo hoạt động `test1`; Storage Browser xác nhận ghi thành công tệp ảnh `BlockBlob` (`124.1 KiB`) cùng `covers.json` (`116 B`) và hiển thị ảnh bìa mượt mà trên cả máy tính lẫn điện thoại.
- [x] **Quét QR bằng camera điện thoại thật trên 1 link HTTPS Azure duy nhất:** Đã kiểm chứng đồng thời trên PC (BTC mở mã QR tại `https://ca-volunteer-web...`) và Mobile (SV `Nguyễn Văn An` — `22110001` quét thành công lúc `11:33 31/12/2026`, chuyển trạng thái `Đã quét QR` & `Đã xác nhận` mà không cần `cloudflared`).
- [x] **Chốt giờ & Xuất báo cáo Excel 3 sheet từ Azure SQL:** Đã kiểm chứng thực tế trên hoạt động `test1` (chốt `5 giờ` cho SV `Nguyễn Văn An`); file `bao-cao-hoat-dong-96fb57bc...xlsx` mở trên WPS/Excel hiển thị đủ 3 sheet (`TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa`) khớp 100% số liệu và tiếng Việt có dấu.
- [x] **Cấp & tải Giấy chứng nhận PDF tiếng Việt trên Linux Container:** Đã kiểm chứng thực tế file `giay-xac-nhan-d9108120-8b0b-418d-a396-b90cc457b605.pdf` (`32.1 KB`) sinh bởi QuestPDF trên Linux container (`libfontconfig1` + `libfreetype6`) — hiển thị đầy đủ dấu tiếng Việt, bố cục Quốc hiệu/Tiêu ngữ chuẩn, không lỗi font.
- [x] **Ký số & Xác minh Blockchain Ethereum Sepolia (0 PII) trên Azure:** Đã ký số thật từ Backend Azure (`ca-volunteer-api`) lên mạng Ethereum Sepolia và xác minh công khai tại `/xac-minh-chung-nhan?id=d9108120-8b0b-418d-a396-b90cc457b605`:
  - Trạng thái: **Hợp lệ & Đã xác thực trên Ethereum Sepolia (Khớp On-Chain)**
  - `TxHash`: `0x53a8991a08a92efa18e064bd91df0fac6a390c697041622dd429d66fb01dc276`
  - `Block`: `#12447032` | `Contract`: `0xb0FF2C55312F6278ae33d422F27FC050D517B483`
  - Xác nhận hoàn toàn không lộ thông tin cá nhân (0 PII) trên trang công khai.
- [x] **Import sinh viên & Cấp/Quên mật khẩu qua Gmail SMTP (`smtp.gmail.com:587`):** Đã cấu hình `Smtp__Host=smtp.gmail.com`, `Smtp__Port=587`, `Smtp__EnableSsl=true` và Google App Password 16 ký tự trong Container App Secret `smtp-password` (`secretref:smtp-password`); kiểm chứng gửi thành công email mật khẩu tạm và khôi phục mật khẩu tới hộp thư Gmail thật.
- [x] **Bảo vệ ngân sách Cloud:** Đã tạo xong **Azure Budget Alert** `budget-tinh-nguyen-15usd` (\$15/tháng, cảnh báo email ở 50% và 80%).

### 5.2. Ghi chú tối ưu trải nghiệm (Phát hiện trong quá trình test thực tế)
- Trong quá trình test tải PDF sau 30 phút đứng yên trên cùng 1 trang mà không tải lại, trình duyệt trả thông báo yêu cầu đăng nhập do Access Token (hạn 30 phút) hết hạn; chỉ cần bấm **F5** để hệ thống tự gia hạn qua `Refresh Token` là tải file bình thường. *(Có thể nâng cấp thêm cơ chế tự làm mới phiên trực tiếp trong route tải file ở phiên bản tiếp theo).*

### 5.3. Đánh giá an toàn phiên đa thiết bị & đồng thời nghiệp vụ
- **Đa thiết bị trên cùng 1 tài khoản:** Hệ thống **cho phép** nhiều máy đăng nhập cùng lúc vào 1 tài khoản nhờ tách riêng chuỗi phiên `RefreshToken.FamilyId` theo từng trình duyệt; đăng xuất hoặc gia hạn ở máy này không ảnh hưởng máy kia (chỉ thu hồi tất cả máy khi đổi/đặt lại mật khẩu).
- **Khóa đồng thời trong Database:** Mọi nghiệp vụ trọng yếu (duyệt đơn/chỉ tiêu, mở phiên QR, chốt kết quả giờ tình nguyện, cấp giấy chứng nhận) đều khóa mức dòng bằng `SELECT * FROM [Activities] WITH (UPDLOCK, ROWLOCK)` trong transaction, ngăn chặn hoàn toàn lỗi duyệt lố chỉ tiêu hay cộng trùng giờ.
- **Lưu ý thực tế khi nhiều người cùng thao tác:** Tránh bấm nút **Ký số Sepolia** đồng thời trên 2 máy trong cùng 1 giây (vì cùng dùng 1 ví ký số Sepolia, có thể đụng số `nonce` của Ethereum — nếu gặp chỉ cần bấm thử lại sau vài giây). Sau khi máy A duyệt/chốt xong, máy B nên bấm **F5** để cập nhật giao diện mới nhất.

---

## 6. Phụ lục Vận hành & Bàn giao cho Thành viên Nhóm

### 6.1. Tài khoản demo sẵn sàng trên môi trường Azure
| Vai trò | Email đăng nhập | Mật khẩu | Đơn vị / Ghi chú |
|---|---|---|---|
| **Ban tổ chức (BTC 1)** | `btc.dtn@uni.edu.vn` | `Btc@123456` | Đội tình nguyện sinh viên |
| **Ban tổ chức (BTC 2)** | `btc.clb@uni.edu.vn` | `Btc@123456` | Câu lạc bộ vì cộng đồng |
| **Sinh viên 1** | `sv.an@student.uni.edu.vn` | `Sv@123456` | MSSV `22110001` |
| **Sinh viên 2** | `sv.binh@student.uni.edu.vn` | `Sv@123456` | MSSV `22110002` |
| **Sinh viên 3** | `sv.chi@student.uni.edu.vn` | `Sv@123456` | MSSV `22110003` |

### 6.2. Quy trình cập nhật code mới lên Production (Tự động 100%)
Thành viên nhóm **không cần** cài Azure CLI hay thao tác tay trên Azure Portal khi sửa code:
1. Code và kiểm thử trên nhánh cá nhân (ví dụ `member/...`), sau đó tạo Pull Request và merge vào nhánh **`main`**.
2. GitHub Actions tự động kích hoạt workflow `Deploy Azure Container Apps`: chạy test -> build & push Docker image -> tự động chạy EF Core Migration mới (nếu có) -> cập nhật revision mới cho `ca-volunteer-api` và `ca-volunteer-web` -> chạy Smoke Test.
3. Theo dõi trạng thái trực tiếp tại tab **Actions** của repository (thời gian hoàn tất trung bình ~3–5 phút).

### 6.3. Mẹo vận hành cho buổi Demo / Bảo vệ đồ án
- **Hiện tượng Cold Start (3–6 giây):** Để tiết kiệm ngân sách, cả 2 Container Apps đang đặt `min-replicas = 0`. Nếu không có lượt truy cập trong ~10–15 phút, container sẽ tự ngủ (\$0).
- **Khuyến nghị trước giờ bảo vệ 10 phút:** Chỉ cần mở sẵn trang web một lần (hoặc tạm nâng `min-replicas` lên `1` trong buổi bảo vệ rồi trả về `0` ngay sau khi thi xong):
  ```bash
  # Tạm giữ ấm trong buổi bảo vệ (chạy trên Azure Cloud Shell)
  az containerapp update -g rg-tinh-nguyen-sv -n ca-volunteer-api --min-replicas 1
  az containerapp update -g rg-tinh-nguyen-sv -n ca-volunteer-web --min-replicas 1

  # Trả về 0 sau khi bảo vệ xong để tiết kiệm tiền
  az containerapp update -g rg-tinh-nguyen-sv -n ca-volunteer-api --min-replicas 0
  az containerapp update -g rg-tinh-nguyen-sv -n ca-volunteer-web --min-replicas 0
  ```

### 6.4. Dự toán chi phí thực tế & Lệnh dọn dẹp sau khi kết thúc môn học
| Tài nguyên Azure | Gói / Cấu hình | Chi phí ước tính/tháng |
|---|---|---:|
| GitHub Container Registry (`ghcr.io`) | GitHub Packages | **\$0** |
| Azure Container Apps (`ca-volunteer-api`, `ca-volunteer-web`) | Consumption (`min 0`, `max 2`) | **\$0 – \$1** |
| Azure SQL Database (`VolunteerPortalDb`) | Basic (5 DTU, 2 GB, Local Backup) | **~\$5** |
| Azure Storage Account (`sttinhnguyenhau26`) | Standard LRS (Blob `activity-covers`) | **< \$0.5** |
| Log Analytics Workspace (`law-tinh-nguyen-sv`) | Pay-as-you-go (Free 5 GB/tháng) | **\$0** |
| **Tổng chi phí vận hành dự kiến** | | **~\$5.5 – \$6.5/tháng** |

Khi môn học kết thúc và không cần duy trì website nữa, chạy duy nhất lệnh sau trên **Azure Cloud Shell** để xóa trọn bộ tài nguyên dự án và dừng 100% chi phí phát sinh:
```bash
az group delete --name rg-tinh-nguyen-sv --yes --no-wait
```
