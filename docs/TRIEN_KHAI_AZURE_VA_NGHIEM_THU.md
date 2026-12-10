# Hướng dẫn triển khai Azure SQL + Azure Container Apps & Checklist nghiệm thu (N4, N9)

> **Quy ước ghi chú phiên bản công cụ:** Các phiên bản CLI/extension hoặc tag image phụ thuộc thời điểm chạy thực tế được đánh dấu **`(cần kiểm)`** để rà soát trước khi chạy lệnh, không gán bừa số phiên bản chưa kiểm chứng.

---

## 1. Điều kiện chuẩn bị trước khi triển khai Cloud

- **Azure CLI (`az`)** và extension **`containerapp`**: *(cần kiểm phiên bản `az --version` và `az extension list` trên máy triển khai; cài/cập nhật bằng `az extension add --name containerapp --upgrade`)*.
- **Docker Engine / Docker Desktop** để build và push image lên registry *(cần kiểm phiên bản `docker --version` trên máy build hoặc dùng GitHub Actions runner)*.
- Biến shell dùng chung trong phiên làm việc (không lưu mật khẩu vào script/Git):

```powershell
$RG = "rg-tinh-nguyen-sv"
$LOCATION = "southeastasia" # cần kiểm vùng được phép tạo Azure SQL & Container Apps trên subscription sinh viên
$ACR_NAME = "acrtinhnguyensv01" # chỉ chữ thường và số, duy nhất toàn cầu
$SQL_SERVER = "sql-tinh-nguyen-sv01"
$SQL_DB = "VolunteerPortalDb"
$ACA_ENV = "cae-tinh-nguyen-sv"
$ACA_APP = "ca-volunteer-api"
$LOG_WS = "law-tinh-nguyen-sv"
```

---

## 2. Triển khai Azure SQL Database (lưu trữ bền, mã hóa TLS)

```powershell
# 1. Đăng nhập và tạo Resource Group
az login
az group create --name $RG --location $LOCATION

# 2. Nhập mật khẩu quản trị SQL an toàn từ bàn phím (không gõ trực tiếp vào lịch sử lệnh)
$SqlAdminUser = "sqladminuser"
$SqlSecurePwd = Read-Host "Nhập mật khẩu SQL Admin mạnh" -AsSecureString
$SqlPlainPwd = [System.Net.NetworkCredential]::new("", $SqlSecurePwd).Password

# 3. Tạo logical SQL Server và Azure SQL Database
# Lưu ý: cần kiểm SKU khả dụng trên Azure for Students (ví dụ Basic hoặc GP_S_Gen5_1 Serverless)
az sql server create `
  --resource-group $RG `
  --location $LOCATION `
  --name $SQL_SERVER `
  --admin-user $SqlAdminUser `
  --admin-password $SqlPlainPwd

az sql db create `
  --resource-group $RG `
  --server $SQL_SERVER `
  --name $SQL_DB `
  --edition Basic # cần kiểm quota/edition được cấp trên subscription

# 4. Cho phép các dịch vụ Azure kết nối tới SQL Server (hoặc cấu hình Private Endpoint/IP tĩnh nếu cần)
az sql server firewall-rule create `
  --resource-group $RG `
  --server $SQL_SERVER `
  --name AllowAzureServices `
  --start-ip-address 0.0.0.0 `
  --end-ip-address 0.0.0.0
```

- **Chuỗi kết nối chuẩn TLS cho Azure SQL** (`Encrypt=True;TrustServerCertificate=False`):
  `Server=tcp:<SQL_SERVER>.database.windows.net,1433;Initial Catalog=VolunteerPortalDb;User ID=<SqlAdminUser>;Password=<SqlPlainPwd>;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;`
- **Chạy Migration EF Core lên Azure SQL** (từ máy có `.NET SDK 11.0.100` và đã mở firewall tạm thời cho IP máy chạy migration, sau đó xóa rule IP cá nhân):
  ```powershell
  $env:ConnectionStrings__DefaultConnection="Server=tcp:$SQL_SERVER.database.windows.net,1433;Initial Catalog=$SQL_DB;User ID=$SqlAdminUser;Password=$SqlPlainPwd;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"
  dotnet ef database update --project backend/Infrastructure --startup-project backend/WebAPI
  Remove-Item Env:ConnectionStrings__DefaultConnection
  ```

---

## 3. Triển khai Azure Container Apps (HTTPS, Secret, Log, Health Probes)

### Bước 3.1 — Build & đẩy image lên Azure Container Registry (ACR)
```powershell
az acr create --resource-group $RG --name $ACR_NAME --sku Basic
az acr build --registry $ACR_NAME --image volunteer-api:v1 --file backend/Dockerfile .
```

### Bước 3.2 — Tạo Log Analytics Workspace & Container Apps Environment
```powershell
az monitor log-analytics workspace create `
  --resource-group $RG `
  --workspace-name $LOG_WS `
  --location $LOCATION

$LogCustomerId = az monitor log-analytics workspace show -g $RG -n $LOG_WS --query customerId -o tsv
$LogSharedKey = az monitor log-analytics workspace get-shared-keys -g $RG -n $LOG_WS --query primarySharedKey -o tsv

az containerapp env create `
  --resource-group $RG `
  --name $ACA_ENV `
  --location $LOCATION `
  --logs-workspace-id $LogCustomerId `
  --logs-workspace-key $LogSharedKey
```

### Bước 3.3 — Tạo Container App với HTTPS Ingress & Secret tách biệt
```powershell
$JwtSecret = Read-Host "Nhập khóa ký JWT (>= 32 byte)"
$AzureSqlConn = "Server=tcp:$SQL_SERVER.database.windows.net,1433;Initial Catalog=$SQL_DB;User ID=$SqlAdminUser;Password=$SqlPlainPwd;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"

# Tạo Container App dùng Managed Identity kéo image từ ACR, bật HTTPS external ingress cổng 8080
az containerapp create `
  --resource-group $RG `
  --name $ACA_APP `
  --environment $ACA_ENV `
  --image "$ACR_NAME.azurecr.io/volunteer-api:v1" `
  --registry-server "$ACR_NAME.azurecr.io" `
  --registry-identity system `
  --ingress external `
  --target-port 8080 `
  --transport auto `
  --min-replicas 1 `
  --max-replicas 2 `
  --secrets "sql-conn=$AzureSqlConn" "jwt-key=$JwtSecret" `
  --env-vars `
    "ASPNETCORE_ENVIRONMENT=Production" `
    "ASPNETCORE_HTTP_PORTS=8080" `
    "ConnectionStrings__DefaultConnection=secretref:sql-conn" `
    "Jwt__SigningKey=secretref:jwt-key" `
    "Jwt__Issuer=Volunteer.WebAPI" `
    "Jwt__Audience=Volunteer.Client" `
    "Database__AutoMigrateAndSeed=false"
```
*(Mặc định Azure Container Apps tự cấp chứng chỉ TLS quản lý và tự chuyển hướng HTTP → **HTTPS** trên FQDN `https://<app>.<region>.azurecontainerapps.io`; cần kiểm cờ `--allow-insecure false` luôn tắt để bắt buộc HTTPS 100%).*

### Bước 3.4 — Cấu hình Health Probes (`/health/live` & `/health/ready`) và xem Log
- Trong cấu hình YAML/Portal của Container App (`Health probes`), bật 2 probe HTTP cổng `8080`:
  - **Liveness probe:** `GET /health/live`, `initialDelaySeconds: 10`, `periodSeconds: 15`
  - **Readiness probe:** `GET /health/ready`, `initialDelaySeconds: 15`, `periodSeconds: 15` *(kiểm tra kết nối thực tới Azure SQL qua `CanConnectAsync()`)*
- **Xem log vận hành & truy vết lỗi (`traceId`):**
  ```powershell
  # Luồng console log trực tiếp của ứng dụng (không chứa secret/token)
  az containerapp logs show --resource-group $RG --name $ACA_APP --type console --follow

  # Log hệ thống của Container Apps (khởi động revision, kết quả probe, pull image)
  az containerapp logs show --resource-group $RG --name $ACA_APP --type system --follow
  ```

---

## 4. Checklist nghiệm thu từng bước

### Mốc N4 — Nghiệm thu Docker & GitHub Actions CI chạy thật

- [ ] **1. Kiểm tra không lộ mật khẩu trong kho mã:**
  - Chạy `git status --ignored` xác nhận `.env` bị bỏ qua, chỉ `.env.example` được theo dõi.
  - Kiểm tra `backend/WebAPI/appsettings.json`, `backend/Dockerfile`, `docker-compose.yml` không chứa mật khẩu thật hay JWT secret.
- [ ] **2. Dựng stack Docker Compose từ trạng thái sạch:**
  - Tạo `.env` từ `.env.example`, điền `MSSQL_SA_PASSWORD` và `JWT_SIGNING_KEY`.
  - Chạy `docker compose up -d --build`.
  - Chạy `docker compose ps` xác nhận **cả 2 container** `volunteer-sqlserver` và `volunteer-backend-api` đều đạt trạng thái **`Up (healthy)`**.
- [ ] **3. Kiểm tra Health & API Unicode tiếng Việt qua Docker:**
  - `curl -i http://localhost:5080/health/live` → `HTTP/1.1 200 OK` (`Healthy`).
  - `curl -i http://localhost:5080/health/ready` → `HTTP/1.1 200 OK` (`Healthy`).
  - `curl -i http://localhost:5080/api/v1/activities` (không token) → `HTTP/1.1 401 Unauthorized` kèm JSON `ProblemDetails` tiếng Việt đúng dấu.
- [ ] **4. Kiểm tra tính bền dữ liệu của Volume SQL Server 2025:**
  - Xác nhận dữ liệu seed/bản ghi phát sinh đã có trong `VolunteerPortalDb`.
  - Chạy `docker compose down` *(không thêm cờ `-v`)* rồi chạy lại `docker compose up -d`.
  - Đối chiếu dữ liệu trong `VolunteerPortalDb` vẫn còn nguyên vẹn (volume `volunteer_sqlserver_2025_data` lưu bền).
- [ ] **5. Kiểm tra GitHub Actions CI & NuGet Cache:**
  - Đẩy nhánh / tạo Pull Request vào `main` có thay đổi trong `backend/`.
  - Mở tab **Actions → Backend CI**: xác nhận 3 bước `Restore dependencies`, `Build solution`, `Run backend xUnit tests` đều xanh.
  - Chạy lại workflow (Re-run jobs) hoặc đẩy commit nhỏ không đổi `.csproj`: xác nhận bước `Cache NuGet packages` báo **`Cache restored from key: ...`** (cache hit).

### Mốc N9 — Nghiệm thu Cloud (Azure Container Apps) + CSDL bền (Azure SQL)

- [ ] **1. Kiểm tra bắt buộc HTTPS:**
  - Lấy FQDN của Container App: `https://<ca-volunteer-api>...azurecontainerapps.io`.
  - Gọi `https://<fqdn>/health/live` và `https://<fqdn>/health/ready` trả `200 OK` với chứng chỉ TLS hợp lệ.
  - Thử gọi `http://<fqdn>/health/live` xác nhận tự động chuyển hướng `301/308` sang `https://` hoặc từ chối kết nối không mã hóa.
- [ ] **2. Kiểm tra tách biệt Secret & cấu hình an toàn:**
  - Trong Azure Portal → Container App → **Secrets** & **Environment variables**: xác nhận `ConnectionStrings__DefaultConnection` và `Jwt__SigningKey` dùng `secretref:`, không hiển thị dạng plain-text trong biến môi trường.
- [ ] **3. Kiểm tra Unicode tiếng Việt trên Azure SQL:**
  - Đăng nhập tài khoản mẫu / tạo thông báo hoặc phản hồi có dấu tiếng Việt (`"Chủ nhật xanh — Đội tình nguyện sinh viên"`).
  - Gọi lại API đọc dữ liệu xác nhận hiển thị chuẩn UTF-8/NVARCHAR, không bị lỗi dấu `?`.
- [ ] **4. Kiểm tra tính bền CSDL sau khi khởi động lại / tạo Revision mới:**
  - Khởi động lại revision Container App (`az containerapp revision restart ...`) hoặc cập nhật image mới.
  - Sau khi revision mới báo `Healthy`, gọi lại API `GET /api/v1/activities` và báo cáo thống kê: xác nhận toàn bộ hoạt động, đăng ký, điểm danh, phản hồi trong Azure SQL giữ nguyên 100%.
- [ ] **5. Kiểm tra Log tập trung & Health Probe thực tế:**
  - Chạy `az containerapp logs show --type console` (hoặc truy vấn bảng `ContainerAppConsoleLogs_CL` trong Log Analytics): thấy log request/lỗi có `traceId` và tuyệt đối không lộ chuỗi kết nối hay JWT token.
