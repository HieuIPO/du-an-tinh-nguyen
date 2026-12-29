#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Script khởi tạo hạ tầng Azure for Students (vùng eastasia) + OIDC GitHub Actions
# Chạy trực tiếp trên Azure Cloud Shell (Bash) — KHÔNG lưu cứng bất kỳ mật khẩu/key nào.
# ==============================================================================

RG="rg-tinh-nguyen-sv"
LOCATION="eastasia"
SUFFIX="${1:-hau26}"
SQL_SERVER="sql-tinhnguyen-${SUFFIX}"
SQL_DB="VolunteerPortalDb"
SQL_ADMIN="sqladminuser"
STORAGE_ACCOUNT="sttinhnguyen${SUFFIX}"
FILE_SHARE="activity-covers"
LAW_NAME="law-tinh-nguyen-sv"
ACA_ENV="cae-tinh-nguyen-sv"
API_APP="ca-volunteer-api"
WEB_APP="ca-volunteer-web"
GH_REPO="HieuIPO/du-an-tinh-nguyen"
GH_OWNER_LC="hieuipo"
SEPOLIA_CONTRACT="0xb0FF2C55312F6278ae33d422F27FC050D517B483"

echo "=== KIỂM TRA SUBSCRIPTION HIỆN TẠI ==="
SUB_ID=$(az account show --query id -o tsv)
TENANT_ID=$(az account show --query tenantId -o tsv)
SUB_NAME=$(az account show --query name -o tsv)
echo "Subscription: $SUB_NAME ($SUB_ID) | Region: $LOCATION"

echo ""
read -rsp "1) Nhập mật khẩu mới cho Azure SQL ($SQL_ADMIN, >=10 ký tự có chữ hoa/thường/số/ký tự đặc biệt): " SQL_PASSWORD
echo ""
if [ "${#SQL_PASSWORD}" -lt 10 ]; then
  echo "Lỗi: Mật khẩu SQL cần tối thiểu 10 ký tự."
  exit 1
fi

read -rsp "2) Nhập Private Key ví Sepolia test (không in ra màn hình): " BLOCKCHAIN_PRIVATE_KEY
echo ""
if [ -z "$BLOCKCHAIN_PRIVATE_KEY" ]; then
  echo "Lỗi: Private Key ví Sepolia không được để trống."
  exit 1
fi

read -rp "3) Nếu package GHCR đang ở chế độ Private, nhập GitHub Username của bạn (hoặc bấm Enter nếu Public): " GHCR_USER
GHCR_PAT=""
if [ -n "$GHCR_USER" ]; then
  read -rsp "   Nhập GitHub Personal Access Token (quyền read:packages): " GHCR_PAT
  echo ""
fi

JWT_SIGNING_KEY=$(openssl rand -base64 48 | tr -d '\n')

echo ""
echo "=== [1/7] Tạo Resource Group $RG tại $LOCATION ==="
az group create --name "$RG" --location "$LOCATION" -o none

echo "=== [2/7] Tạo Azure SQL Server ($SQL_SERVER) & Database ($SQL_DB - Basic) ==="
az sql server create \
  --resource-group "$RG" \
  --location "$LOCATION" \
  --name "$SQL_SERVER" \
  --admin-user "$SQL_ADMIN" \
  --admin-password "$SQL_PASSWORD" -o none

az sql db create \
  --resource-group "$RG" \
  --server "$SQL_SERVER" \
  --name "$SQL_DB" \
  --edition Basic -o none

az sql server firewall-rule create \
  --resource-group "$RG" \
  --server "$SQL_SERVER" \
  --name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0 -o none

SQL_CONN="Server=tcp:${SQL_SERVER}.database.windows.net,1433;Initial Catalog=${SQL_DB};User ID=${SQL_ADMIN};Password=${SQL_PASSWORD};Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"

echo "=== [3/7] Tạo Azure Storage ($STORAGE_ACCOUNT) & File Share ($FILE_SHARE) ==="
az storage account create \
  --resource-group "$RG" \
  --name "$STORAGE_ACCOUNT" \
  --location "$LOCATION" \
  --sku Standard_LRS \
  --kind StorageV2 -o none

STORAGE_KEY=$(az storage account keys list -g "$RG" -n "$STORAGE_ACCOUNT" --query "[0].value" -o tsv)

az storage share-rm create \
  --resource-group "$RG" \
  --storage-account "$STORAGE_ACCOUNT" \
  --name "$FILE_SHARE" \
  --quota 5 -o none

echo "=== [4/7] Tạo Log Analytics & Container Apps Environment ($ACA_ENV) ==="
az extension add --name containerapp --upgrade --yes -o none

az monitor log-analytics workspace create \
  --resource-group "$RG" \
  --workspace-name "$LAW_NAME" \
  --location "$LOCATION" -o none

LAW_ID=$(az monitor log-analytics workspace show -g "$RG" -n "$LAW_NAME" --query customerId -o tsv)
LAW_KEY=$(az monitor log-analytics workspace get-shared-keys -g "$RG" -n "$LAW_NAME" --query primarySharedKey -o tsv)

az containerapp env create \
  --resource-group "$RG" \
  --name "$ACA_ENV" \
  --location "$LOCATION" \
  --logs-workspace-id "$LAW_ID" \
  --logs-workspace-key "$LAW_KEY" -o none

az containerapp env storage set \
  --resource-group "$RG" \
  --name "$ACA_ENV" \
  --storage-name uploads-share \
  --azure-file-account-name "$STORAGE_ACCOUNT" \
  --azure-file-account-key "$STORAGE_KEY" \
  --azure-file-share-name "$FILE_SHARE" \
  --access-mode ReadWrite -o none

REGISTRY_ARGS=()
if [ -n "$GHCR_USER" ] && [ -n "$GHCR_PAT" ]; then
  REGISTRY_ARGS=(--registry-server ghcr.io --registry-username "$GHCR_USER" --registry-password "$GHCR_PAT")
fi

echo "=== [5/7] Tạo Container App Backend ($API_APP) ==="
az containerapp create \
  --resource-group "$RG" \
  --name "$API_APP" \
  --environment "$ACA_ENV" \
  --image "ghcr.io/${GH_OWNER_LC}/volunteer-api:latest" \
  "${REGISTRY_ARGS[@]}" \
  --ingress external \
  --target-port 8080 \
  --min-replicas 0 \
  --max-replicas 2 \
  --secrets \
    "sql-conn=$SQL_CONN" \
    "jwt-key=$JWT_SIGNING_KEY" \
    "blockchain-private-key=$BLOCKCHAIN_PRIVATE_KEY" \
  --env-vars \
    "ASPNETCORE_ENVIRONMENT=Production" \
    "ASPNETCORE_HTTP_PORTS=8080" \
    "DOTNET_RUNNING_IN_CONTAINER=true" \
    "ConnectionStrings__DefaultConnection=secretref:sql-conn" \
    "Jwt__Issuer=Volunteer.WebAPI" \
    "Jwt__Audience=Volunteer.Frontend" \
    "Jwt__SigningKey=secretref:jwt-key" \
    "Database__AutoMigrateAndSeed=false" \
    "Blockchain__Mode=Sepolia" \
    "Blockchain__Network=sepolia" \
    "Blockchain__ChainId=11155111" \
    "Blockchain__RpcUrl=https://ethereum-sepolia-rpc.publicnode.com" \
    "Blockchain__ContractAddress=$SEPOLIA_CONTRACT" \
    "Blockchain__PrivateKey=secretref:blockchain-private-key" -o none

API_FQDN=$(az containerapp show -g "$RG" -n "$API_APP" --query properties.configuration.ingress.fqdn -o tsv)

echo "=== [6/7] Tạo Container App Frontend ($WEB_APP) & Mount Azure Files (/app/.uploads) ==="
az containerapp create \
  --resource-group "$RG" \
  --name "$WEB_APP" \
  --environment "$ACA_ENV" \
  --image "ghcr.io/${GH_OWNER_LC}/volunteer-web:latest" \
  "${REGISTRY_ARGS[@]}" \
  --ingress external \
  --target-port 3000 \
  --min-replicas 0 \
  --max-replicas 2 \
  --env-vars \
    "NODE_ENV=production" \
    "DATA_MODE=api" \
    "PORT=3000" \
    "DOTNET_API_URL=https://${API_FQDN}" \
    "APP_ORIGIN=https://placeholder.invalid" -o none

WEB_FQDN=$(az containerapp show -g "$RG" -n "$WEB_APP" --query properties.configuration.ingress.fqdn -o tsv)

# Cập nhật APP_ORIGIN thật cho Web + CORS cho API
az containerapp update \
  --resource-group "$RG" \
  --name "$WEB_APP" \
  --set-env-vars "APP_ORIGIN=https://${WEB_FQDN}" -o none

az containerapp update \
  --resource-group "$RG" \
  --name "$API_APP" \
  --set-env-vars \
    "Cors__AllowedOrigins__0=https://${WEB_FQDN}" \
    "Smtp__AppLoginUrl=https://${WEB_FQDN}/dang-nhap" -o none

# Mount Azure Files volume uploads-share vào /app/.uploads trên ca-volunteer-web
TMP_YAML=$(mktemp)
az containerapp show -g "$RG" -n "$WEB_APP" -o yaml > "$TMP_YAML"
python3 - "$TMP_YAML" <<'PY'
import sys, yaml
path = sys.argv[1]
with open(path, "r", encoding="utf-8") as f:
    doc = yaml.safe_load(f)
tpl = doc.setdefault("properties", {}).setdefault("template", {})
tpl["volumes"] = [{"name": "uploads-vol", "storageName": "uploads-share", "storageType": "AzureFile"}]
for c in tpl.get("containers", []):
    c["volumeMounts"] = [{"volumeName": "uploads-vol", "mountPath": "/app/.uploads"}]
with open(path, "w", encoding="utf-8") as f:
    yaml.safe_dump(doc, f, sort_keys=False)
PY
az containerapp update -g "$RG" -n "$WEB_APP" --yaml "$TMP_YAML" -o none
rm -f "$TMP_YAML"

echo "=== [7/7] Tạo App Registration + OIDC Federated Credential cho GitHub Actions ==="
APP_DISPLAY="gha-oidc-tinh-nguyen-sv"
APP_ID=$(az ad app list --display-name "$APP_DISPLAY" --query "[0].appId" -o tsv)
if [ -z "$APP_ID" ]; then
  APP_ID=$(az ad app create --display-name "$APP_DISPLAY" --query appId -o tsv)
fi
OBJ_ID=$(az ad app show --id "$APP_ID" --query id -o tsv)
SP_ID=$(az ad sp list --filter "appId eq '$APP_ID'" --query "[0].id" -o tsv)
if [ -z "$SP_ID" ]; then
  SP_ID=$(az ad sp create --id "$APP_ID" --query id -o tsv)
fi

az role assignment create \
  --assignee-object-id "$SP_ID" \
  --assignee-principal-type ServicePrincipal \
  --role Contributor \
  --scope "/subscriptions/${SUB_ID}/resourceGroups/${RG}" -o none || true

az ad app federated-credential create --id "$OBJ_ID" --parameters "{
  \"name\": \"github-main-branch\",
  \"issuer\": \"https://token.actions.githubusercontent.com\",
  \"subject\": \"repo:${GH_REPO}:ref:refs/heads/main\",
  \"description\": \"GitHub Actions deploy from main\",
  \"audiences\": [\"api://AzureADTokenExchange\"]
}" -o none || true

echo ""
echo "=================================================================="
echo "HOÀN TẤT KHỞI TẠO HẠ TẦNG AZURE!"
echo "Link Web chính thức (HTTPS): https://${WEB_FQDN}"
echo "Link API Backend (HTTPS):    https://${API_FQDN}"
echo "------------------------------------------------------------------"
echo "Hãy khai báo 6 GitHub Repository Secrets sau vào:"
echo "https://github.com/${GH_REPO}/settings/secrets/actions"
echo ""
echo "1. AZURE_CLIENT_ID             = ${APP_ID}"
echo "2. AZURE_TENANT_ID             = ${TENANT_ID}"
echo "3. AZURE_SUBSCRIPTION_ID       = ${SUB_ID}"
echo "4. AZURE_SQL_SERVER_NAME       = ${SQL_SERVER}"
echo "5. AZURE_SQL_CONNECTION_STRING = (Chuỗi kết nối SQL với mật khẩu bạn vừa nhập)"
echo "   Mẫu: Server=tcp:${SQL_SERVER}.database.windows.net,1433;Initial Catalog=${SQL_DB};User ID=${SQL_ADMIN};Password=<MAT_KHAU_SQL_VUA_NHAP>;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"
echo "6. JWT_SIGNING_KEY             = ${JWT_SIGNING_KEY}"
echo "7. BLOCKCHAIN_PRIVATE_KEY      = (Private Key ví Sepolia bạn vừa nhập)"
echo "=================================================================="
