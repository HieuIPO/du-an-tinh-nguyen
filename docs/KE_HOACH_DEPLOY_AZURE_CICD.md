# Kế hoạch Triển khai Thực tế (Deploy) — Azure for Students + Docker + GitHub CI/CD

- **Dự án:** Website quản lý và đăng ký hoạt động tình nguyện của sinh viên — Nhóm 2
- **Link Web Production (HTTPS — PC & Mobile QR):** https://ca-volunteer-web.proudbay-bc3dc150.eastasia.azurecontainerapps.io
- **Link API Production (HTTPS):** https://ca-volunteer-api.proudbay-bc3dc150.eastasia.azurecontainerapps.io
- **Trạng thái mã nguồn nền:** Nhánh `main` và `member/hau-backend` đã đồng bộ sạch (Backend **91/91 PASS**, Frontend **97/97 PASS**, `lint` / `typecheck` / `build` PASS, **0 migration drift**).
- **Ngân sách:** Tài khoản **Azure for Students** còn ~**\$90** (tối ưu chi phí vận hành thực tế **~\$5.5 – \$6.5/tháng**).
- **Vùng Azure đã xác minh (Pre-flight):** **`eastasia`** (Hồng Kông — nằm trong 5 vùng được phép của subscription `Azure for Students`: `eastasia`, `indonesiacentral`, `japaneast`, `koreacentral`, `indiasouthcentral`; `southeastasia` không được phép).
- **Lưu trữ ảnh bìa trên ACA Express:** Do policy của `Azure for Students` bắt buộc Container Apps Environment chạy ở chế độ **ACA Express** (không hỗ trợ SMB Azure Files mount), ảnh bìa được lưu bền vững qua **Azure Blob Storage (`sttinhnguyenhau26/activity-covers`)** bằng Container SAS Secret (`AZURE_BLOB_SAS_URL`).
- **Quyền GitHub:** Đã cấu hình đầy đủ **7 GitHub Repository Secrets** + Entra ID OIDC (`gha-oidc-tinh-nguyen-sv`) trên `HieuIPO/du-an-tinh-nguyen`.

---

## 1. Kiểm tra điều kiện tiên quyết thực tế (Pre-flight Checks — Làm trước tiên)

Trên thực tế khi deploy bằng **Azure for Students** và repo nhóm `HieuIPO/du-an-tinh-nguyen`, có **4 rào cản rất hay gặp** cần kiểm tra ngay trước khi viết workflow hay tạo tài nguyên:

| # | Điểm cần kiểm tra thực tế | Cách kiểm tra nhanh | Phương án xử lý nếu bị chặn |
|---|---|---|---|
| **1** | **Quyền mở `Settings -> Secrets` trên repo `HieuIPO/du-an-tinh-nguyen`** | Mở GitHub repo xem có thấy tab **Settings** không (vì chủ repo là `HieuIPO`). | Nếu bạn không có quyền Admin: gửi danh sách Secrets (hoặc ngồi cùng Hiếu nhập trực tiếp) để Hiếu thêm vào GitHub Secrets; tuyệt đối không gửi Private Key qua tin nhắn công khai. |
| **2** | **Vùng (Region) được phép tạo trên Azure for Students** | Chạy `az policy assignment list -o table` hoặc thử tạo thử RG ở `southeastasia` / `eastasia`. | Nhiều tài khoản Azure for Students chỉ cho phép 5 vùng cố định (hay gặp lỗi `RequestDisallowedByAzure`). Dùng đúng 1 vùng được phép chung cho cả SQL, Storage và Container Apps để tránh phí truyền dữ liệu liên vùng. |
| **3** | **Quyền tạo App Registration (OIDC) trong Entra ID trường học** | Chạy `az ad app list --top 1` sau khi `az login`. | Nếu tenant trường học khóa tạo App Registration/Service Principal: vẫn dùng GitHub Actions để build & push Docker lên `ghcr.io`, còn bước update revision Azure chạy bằng `az containerapp update` từ máy có `az login` (hoặc tạo Service Principal nếu được phép). |
| **4** | **Tag Docker `.NET 11` trên MCR & QuestPDF trên Linux** | Chạy `docker build -f backend/Dockerfile .` và `docker build -f frontend/Dockerfile ./frontend` kiểm chứng thực tế trước khi đẩy lên CI. | Nếu tag `11.0.100` / `11.0.0` khác với tag thực tế trên `mcr.microsoft.com`, chỉnh về tag `11.0` đã xác minh. Nếu QuestPDF thiếu thư viện native Linux (`libfontconfig1`), bổ sung cài trong stage `runtime` của `backend/Dockerfile`. |

---

## 2. Kiến trúc triển khai thực tế & Dự toán chi phí

```mermaid
flowchart LR
    PUSH["Push lên nhánh main"] --> GHA["GitHub Actions CI/CD"]
    GHA -->|"1. Verify BE + FE"| CI["dotnet test + lint/typecheck/test/build"]
    CI -->|"2. Build & Push Docker"| GHCR["GitHub Container Registry (ghcr.io)\nMIỄN PHÍ"]
    CI -->|"3. EF Core Migrate"| AZSQL[("Azure SQL Database\n(VolunteerPortalDb)")]
    GHCR -->|"4. Update Container Apps"| ACA_ENV

    subgraph AZURE["Azure RG mới: rg-tinh-nguyen-sv (1 Region duy nhất)"]
        subgraph ACA_ENV["Azure Container Apps Environment (Consumption)"]
            FE["ca-volunteer-web\nNext.js 16.5.0 (:3000)\nHTTPS External · min=0"]
            BE["ca-volunteer-api\n.NET 11 Monolith (:8080)\nHTTPS External · min=0"]
        end
        FILES[("Azure Files Share\n(activity-covers -> /app/.uploads)")]
        LAW["Log Analytics Workspace"]
    end

    USER["PC (BTC) & Camera Mobile (SV)\nHTTPS tự cấp, không cần cloudflared"] --> FE
    FE -->|"Server BFF + HttpOnly Cookie"| BE
    FE <-->|"Ảnh bìa bền vững"| FILES
    BE <-->|"TLS Encrypt=True"| AZSQL
    BE <-->|"Nethereum JSON-RPC (id + sha256)"| SEPOLIA["Ethereum Sepolia\n0xb0FF2C55...B483"]
```

### Dự toán chi phí thực tế (trên quỹ ~\$90)

| Tài nguyên | Tên gợi ý *(gắn hậu tố duy nhất toàn cầu)* | Gói / SKU | Ước tính/tháng | Ghi chú thực tế |
|---|---|---|---:|---|
| **Resource Group** | `rg-tinh-nguyen-sv` | — | \$0 | Tách biệt hoàn toàn với tài nguyên `nhom7` |
| **Container Registry** | `ghcr.io/hieuipo/volunteer-api` & `volunteer-web` | GitHub Packages | **\$0** | Tiết kiệm ~\$5/tháng so với ACR Basic |
| **Container Apps** | `ca-volunteer-api`, `ca-volunteer-web` | Consumption (`min-replicas 0`, `max-replicas 2`) | **\$0 – \$1** | Free grant 180k vCPU-s, 360k GiB-s, 2M req/tháng *(cold start 3–6s khi ngủ)* |
| **Azure SQL Database** | `sql-tinhnguyen-hau26` / `VolunteerPortalDb` | Basic (5 DTU, 2 GB) | **~\$5** | Do subscription đã có `CloudServiceDb`, dự trù dùng Basic cho chắc chắn |
| **Azure Storage (Files)** | `sttinhnguyenhau26` (`activity-covers`, 5 GB) | Standard LRS | **< \$0.5** | Mount vào `/app/.uploads` của `ca-volunteer-web` |
| **Log Analytics** | `law-tinh-nguyen-sv` | Pay-as-you-go | **\$0** | Miễn phí 5 GB đầu tiên/tháng |
| **Tổng cộng** | | | **~\$5.5 – \$6.5/tháng** | An toàn tuyệt đối với quỹ ~\$90 |

---

## 3. Các chỉnh sửa mã nguồn tối thiểu cần làm trước khi Deploy (Chưa thực hiện)

Chỉ chỉnh đúng **4 chỗ thực sự cần thiết** (không sửa lan man logic nghiệp vụ đang chạy xanh):

1. **Hỗ trợ Seed dữ liệu ban đầu an toàn 1 lần trên Production ([Program.cs](file:///d:/QLDAvaCNW/du-an-tinh-nguyen/backend/WebAPI/Program.cs)):**
   - Hiện `Program.cs` dòng 192 chặn `AutoMigrateAndSeed` khi `ASPNETCORE_ENVIRONMENT=Production`.
   - Bổ sung 1 nhánh CLI gọn (`if (args.Contains("--seed-if-empty"))`) để chạy `VolunteerDbSeeder.SeedAsync` **chỉ khi bảng `Organizations` còn trống**, sau đó thoát với mã `0`. Nhờ vậy không phải đổi `ASPNETCORE_ENVIRONMENT` sang `Staging` rồi đổi lại `Production`.
2. **Kiểm tra & tối ưu 2 file Docker:**
   - [backend/Dockerfile](file:///d:/QLDAvaCNW/du-an-tinh-nguyen/backend/Dockerfile): Xác minh tag `.NET 11` pull được thật và kiểm tra QuestPDF render PDF tiếng Việt trên Linux container (cài thêm `libfontconfig1` nếu thiếu).
   - [frontend/Dockerfile](file:///d:/QLDAvaCNW/du-an-tinh-nguyen/frontend/Dockerfile): Kiểm tra quyền ghi vào `/app/.uploads` khi mount Azure Files với user `node` (`UID 1000`). *(Tùy chọn tối ưu dung lượng image sau: dùng `output: "standalone"` trong `next.config.ts` để giảm thời gian pull & cold-start trên Container Apps).*
3. **Đồng bộ filter test trong [.github/workflows/backend.yml](file:///d:/QLDAvaCNW/du-an-tinh-nguyen/.github/workflows/backend.yml):**
   - Giữ nguyên đường dẫn `Volunteer.slnx` (đã tồn tại ở root repo).
   - Xác nhận filter `Category!=SqlServer&FullyQualifiedName!~SqlServerIntegrationTests` tự động bỏ qua cả `ActivityDeletionSqlTests` (vì class đó đã có `[Trait("Category", "SqlServer")]`).
4. **Tạo mới workflow triển khai `.github/workflows/deploy-azure.yml`:**
   - Chạy tự động khi push lên `main` (hoặc bấm tay `workflow_dispatch`).

---

## 4. Lộ trình thực hiện tuần tự (5 Giai đoạn)

### Giai đoạn 1: Kiểm chứng Pre-flight & Build Docker cục bộ
- [ ] Kiểm tra 4 mục Pre-flight ở Mục 1 (quyền GitHub Settings trên `HieuIPO/du-an-tinh-nguyen`, vùng được phép trên `Azure for Students`, quyền tạo OIDC/SP trong Entra ID, và Docker build cục bộ).
- [ ] Chốt 1 vùng Azure duy nhất: **`eastasia`** (đã xác minh).
- [ ] Hoàn thiện 2 chỉnh sửa nhỏ ở Mục 3 (`--seed-if-empty` và xác minh 2 Dockerfile), chạy lại `91/91` Backend test + `97/97` Frontend test.

### Giai đoạn 2: Dựng Hạ tầng Azure (Thực hiện 1 lần bằng Azure CLI)
1. **Tạo Resource Group mới:**
   ```powershell
   az login
   az group create -n rg-tinh-nguyen-sv -l eastasia
   ```
2. **Tạo Azure SQL Server & Database `VolunteerPortalDb` (Basic):**
   - Tạo server `sql-tinhnguyen-hau26` + DB `VolunteerPortalDb` (`--edition Basic`).
   - Mở rule `AllowAzureServices` (`0.0.0.0` – `0.0.0.0`).
   - Chuỗi kết nối chuẩn TLS:
     `Server=tcp:sql-tinhnguyen-hau26.database.windows.net,1433;Initial Catalog=VolunteerPortalDb;User ID=<admin>;Password=<pass>;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;`
3. **Tạo Azure Storage Account & Azure Files Share (`activity-covers`):**
   - Tạo Storage Account `sttinhnguyenhau26` (`Standard_LRS`) + File Share `activity-covers` (`5 GB`).
4. **Tạo Container Apps Environment & Gắn Azure Files:**
   - Tạo Log Analytics `law-tinh-nguyen-sv` + Environment `cae-tinh-nguyen-sv`.
   - Gắn File Share `activity-covers` vào Environment với tên `uploads-share` (`ReadWrite`).
5. **Tạo 2 Container Apps ban đầu (sau khi có image đầu tiên trên `ghcr.io`):**
   - **`ca-volunteer-api`** (port `8080`, `min-replicas 0`, `max-replicas 2`, HTTPS external):
     - Secrets: `sql-conn`, `jwt-key` (>= 32 byte), `blockchain-private-key` (ví Sepolia test).
     - Env vars:
       - `ASPNETCORE_ENVIRONMENT=Production`
       - `ASPNETCORE_HTTP_PORTS=8080`
       - `DOTNET_RUNNING_IN_CONTAINER=true`
       - `ConnectionStrings__DefaultConnection=secretref:sql-conn`
       - `Jwt__Issuer=Volunteer.WebAPI`
       - `Jwt__Audience=Volunteer.Frontend`
       - `Jwt__SigningKey=secretref:jwt-key`
       - `Database__AutoMigrateAndSeed=false`
       - `Blockchain__Mode=Sepolia`
       - `Blockchain__Network=sepolia`
       - `Blockchain__ChainId=11155111`
       - `Blockchain__RpcUrl=https://ethereum-sepolia-rpc.publicnode.com`
       - `Blockchain__ContractAddress=0xb0FF2C55312F6278ae33d422F27FC050D517B483`
       - `Blockchain__PrivateKey=secretref:blockchain-private-key`
     - Health Probes: Liveness `GET /health/live`, Readiness `GET /health/ready` (cổng `8080`).
   - **`ca-volunteer-web`** (port `3000`, `min-replicas 0`, `max-replicas 2`, HTTPS external):
     - Mount volume `uploads-share` vào `/app/.uploads`.
     - Env vars: `NODE_ENV=production`, `DATA_MODE=api`, `PORT=3000`, `DOTNET_API_URL=https://<FQDN-api>`, `APP_ORIGIN=https://<FQDN-web>`.
   - Cập nhật lại `Cors__AllowedOrigins__0=https://<FQDN-web>` trên `ca-volunteer-api`.

### Giai đoạn 3: Kết nối GitHub Actions CI/CD & Secrets
- **Khai báo GitHub Secrets** (chỉ lưu ở `Settings -> Secrets and variables -> Actions`):
  - Nhóm xác thực Azure: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` *(OIDC — quyền Contributor chỉ trong `rg-tinh-nguyen-sv`)* **hoặc** `AZURE_CREDENTIALS` *(nếu dùng Service Principal)*.
  - Nhóm ứng dụng & DB: `AZURE_SQL_CONNECTION_STRING`, `JWT_SIGNING_KEY`, `BLOCKCHAIN_PRIVATE_KEY` *(chỉ dùng ví test Sepolia, tuyệt đối không dùng ví Mainnet)*.
  - Nhóm kéo image (nếu package GHCR để private): `GHCR_PULL_TOKEN` (`read:packages`).
- **Luồng `.github/workflows/deploy-azure.yml`:**
  1. `verify`: Chạy lại test Backend + Frontend (`lint`, `typecheck`, `test`, `build`).
  2. `build-and-push`: Build 2 Docker image và đẩy lên `ghcr.io` theo tag `sha-<short_sha>` và `latest`.
  3. `migrate-db`: Mở tạm firewall IP của GitHub runner trên `sql-tinhnguyen-hau26` -> chạy `dotnet tool restore` + `dotnet tool run dotnet-ef database update` -> **luôn xóa rule IP tạm ở bước `if: always()`**.
  4. `deploy`: Cập nhật revision mới cho `ca-volunteer-api` và `ca-volunteer-web` -> chạy Smoke Test kiểm tra `GET /health/ready` (`200`) và `GET /dang-nhap` (`200`).

### Giai đoạn 4: Seed dữ liệu ban đầu & Nghiệm thu E2E thật trên HTTPS Azure
Chạy seed tài khoản BTC/SV mẫu 1 lần đầu trên `VolunteerPortalDb`, sau đó kiểm chứng đầy đủ trên tên miền `https://<FQDN-web>` (chụp ảnh nộp báo cáo):

- [ ] **HTTPS & Health:** `https://<FQDN-api>/health/ready` trả `200 OK`; truy cập `http://` tự chuyển sang `https://`.
- [ ] **Cold start:** Chờ container ngủ (sau ~10 phút không có traffic), mở lại trang xác nhận tự khởi động lại bình thường trong 3–6 giây.
- [ ] **Azure Files `/app/.uploads`:** BTC tạo hoạt động có **upload ảnh bìa**, restart revision của `ca-volunteer-web`, F5 xác nhận ảnh bìa vẫn còn.
- [ ] **Camera QR thật trên Mobile Android (không cần Cloudflare Tunnel):** Mở thẳng `https://<FQDN-web>` bằng Google Chrome Android -> SV bật camera quét QR từ màn hình BTC -> chuyển `Có mặt`.
- [ ] **Chốt giờ & Excel 3 sheet:** Chốt hoạt động -> tải `.xlsx` kiểm tra đủ `TongQuan`, `DanhSachSinhVien`, `ThongKeKhoa` và chữ tiếng Việt.
- [ ] **PDF Chứng nhận tiếng Việt trên Linux:** BTC bấm **Cấp phiếu** -> tải PDF kiểm tra font `NotoSerif`/`NotoSans` không lỗi dấu tiếng Việt.
- [ ] **Blockchain Sepolia & Xác minh 0 PII:** BTC bấm **Ký số Sepolia** -> SV tải PDF & bấm **Xác minh Blockchain** -> xác nhận **"✅ Hợp lệ & Đã xác thực trên Ethereum Sepolia"** + mở `TxHash` trên `sepolia.etherscan.io`.
- [ ] **Kiểm tra Log không lộ Secret:** Xem `az containerapp logs show` xác nhận không có Private Key, JWT hay SQL password.

### Giai đoạn 5: Bảo vệ ngân sách ~\$90 & Dọn dẹp sau bảo vệ
1. Tạo **Azure Budget Alert** mức **\$15/tháng** (cảnh báo email tại 50% và 80%) trong **Cost Management -> Budgets**.
2. Giữ `min-replicas 0` cho cả 2 Container Apps khi không demo (chỉ đổi tạm `min-replicas 1` trong buổi bảo vệ đồ án để web phản hồi tức thì không bị cold start, rồi trả về `0` sau buổi bảo vệ).
3. Sau khi bảo vệ xong: xóa duy nhất `rg-tinh-nguyen-sv` (`az group delete -n rg-tinh-nguyen-sv --yes`) để dừng toàn bộ chi phí mà **không đụng tới tài nguyên `nhom7` cũ**.
