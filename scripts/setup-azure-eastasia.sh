#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Script khởi tạo hạ tầng Azure for Students (vùng eastasia) + OIDC GitHub Actions
# Idempotent (chạy lại an toàn) & dùng Consumption Workload Profile để gắn Azure Files.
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
read -rsp "1) Nhập mật khẩu cho Azure SQL ($SQL_ADMIN, >=10 ký tự): " SQL_PASSWORD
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

JWT_SIGNING_KEY=$(openssl rand -base64 48 | tr -d '\n')

echo ""
echo "=== [0/7] Kiểm tra Azure Resource Providers ==="
for ns in Microsoft.Sql Microsoft.Storage Microsoft.OperationalInsights Microsoft.App; do
  STATE=$(az provider show --namespace "$ns" --query registrationState -o tsv 2>/dev/null || echo "NotRegistered")
  if [ "$STATE" != "Registered" ]; then
    echo "   Đang đăng ký $ns..."
    az provider register --namespace "$ns" --wait -o none
  else
    echo "   $ns: Đã đăng ký."
  fi
done

echo "=== [1/7] Kiểm tra Resource Group $RG ==="
az group create --name "$RG" --location "$LOCATION" -o none

echo "=== [2/7] Kiểm tra Azure SQL Server ($SQL_SERVER) & Database ($SQL_DB) ==="
if az sql server show -g "$RG" -n "$SQL_SERVER" >/dev/null 2>&1; then
  echo "   SQL Server $SQL_SERVER đã tồn tại -> đồng bộ mật khẩu admin."
  az sql server update -g "$RG" -n "$SQL_SERVER" -p "$SQL_PASSWORD" -o none
else
  az sql server create \
    --resource-group "$RG" \
    --location "$LOCATION" \
    --name "$SQL_SERVER" \
    --admin-user "$SQL_ADMIN" \
    --admin-password "$SQL_PASSWORD" -o none
fi

if ! az sql db show -g "$RG" -s "$SQL_SERVER" -n "$SQL_DB" >/dev/null 2>&1; then
  az sql db create \
    --resource-group "$RG" \
    --server "$SQL_SERVER" \
    --name "$SQL_DB" \
    --edition Basic \
    --backup-storage-redundancy Local \
    --yes -o none
else
  echo "   SQL Database $SQL_DB đã tồn tại."
fi

az sql server firewall-rule create \
  --resource-group "$RG" \
  --server "$SQL_SERVER" \
  --name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0 -o none

SQL_CONN="Server=tcp:${SQL_SERVER}.database.windows.net,1433;Initial Catalog=${SQL_DB};User ID=${SQL_ADMIN};Password=${SQL_PASSWORD};Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"

echo "=== [3/7] Kiểm tra Azure Storage ($STORAGE_ACCOUNT) & File Share ($FILE_SHARE) ==="
if ! az storage account show -g "$RG" -n "$STORAGE_ACCOUNT" >/dev/null 2>&1; then
  az storage account create \
    --resource-group "$RG" \
    --name "$STORAGE_ACCOUNT" \
    --location "$LOCATION" \
    --sku Standard_LRS \
    --kind StorageV2 -o none
else
  echo "   Storage Account $STORAGE_ACCOUNT đã tồn tại."
fi

STORAGE_KEY=$(az storage account keys list -g "$RG" -n "$STORAGE_ACCOUNT" --query "[0].value" -o tsv --only-show-errors)

if ! az storage share-rm show -g "$RG" --storage-account "$STORAGE_ACCOUNT" -n "$FILE_SHARE" >/dev/null 2>&1; then
  az storage share-rm create \
    --resource-group "$RG" \
    --storage-account "$STORAGE_ACCOUNT" \
    --name "$FILE_SHARE" \
    --quota 5 -o none
else
  echo "   File Share $FILE_SHARE đã tồn tại."
fi

echo "=== [4/7] Tạo Container Apps Environment Consumption Workload Profile ($ACA_ENV) ==="
az extension add --name containerapp --upgrade --yes -o none --only-show-errors || true

if ! az monitor log-analytics workspace show -g "$RG" -n "$LAW_NAME" >/dev/null 2>&1; then
  az monitor log-analytics workspace create \
    --resource-group "$RG" \
    --workspace-name "$LAW_NAME" \
    --location "$LOCATION" -o none
fi

LAW_ID=$(az monitor log-analytics workspace show -g "$RG" -n "$LAW_NAME" --query customerId -o tsv)
LAW_KEY=$(az monitor log-analytics workspace get-shared-keys -g "$RG" -n "$LAW_NAME" --query primarySharedKey -o tsv --only-show-errors)

create_aca_env() {
  if az containerapp env create --help 2>&1 | grep -q -- '--environment-mode'; then
    az containerapp env create \
      --resource-group "$RG" \
      --name "$ACA_ENV" \
      --location "$LOCATION" \
      --environment-mode WorkloadProfiles \
      --logs-destination log-analytics \
      --logs-workspace-id "$LAW_ID" \
      --logs-workspace-key "$LAW_KEY" -o none
  else
    az containerapp env create \
      --resource-group "$RG" \
      --name "$ACA_ENV" \
      --location "$LOCATION" \
      --enable-workload-profiles \
      --logs-destination log-analytics \
      --logs-workspace-id "$LAW_ID" \
      --logs-workspace-key "$LAW_KEY" -o none
  fi
}

if ! az containerapp env show -g "$RG" -n "$ACA_ENV" >/dev/null 2>&1; then
  create_aca_env
fi

if ! az containerapp env storage set \
  --resource-group "$RG" \
  --name "$ACA_ENV" \
  --storage-name uploads-share \
  --azure-file-account-name "$STORAGE_ACCOUNT" \
  --azure-file-account-key "$STORAGE_KEY" \
  --azure-file-share-name "$FILE_SHARE" \
  --access-mode ReadWrite -o none 2>/dev/null; then
  echo "   Environment $ACA_ENV đang ở chế độ Express -> xóa và tạo lại ở chế độ WorkloadProfiles để gắn Azure Files..."
  az containerapp env delete -g "$RG" -n "$ACA_ENV" --yes -o none
  create_aca_env
  az containerapp env storage set \
    --resource-group "$RG" \
    --name "$ACA_ENV" \
    --storage-name uploads-share \
    --azure-file-account-name "$STORAGE_ACCOUNT" \
    --azure-file-account-key "$STORAGE_KEY" \
    --azure-file-share-name "$FILE_SHARE" \
    --access-mode ReadWrite -o none
fi

echo "=== [5/7] Tạo / Cập nhật Container App Backend ($API_APP) ==="
if ! az containerapp show -g "$RG" -n "$API_APP" >/dev/null 2>&1; then
  az containerapp create \
    --resource-group "$RG" \
    --name "$API_APP" \
    --environment "$ACA_ENV" \
    --image "ghcr.io/${GH_OWNER_LC}/volunteer-api:latest" \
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
fi

API_FQDN=$(az containerapp show -g "$RG" -n "$API_APP" --query properties.configuration.ingress.fqdn -o tsv)

echo "=== [6/7] Tạo / Cập nhật Container App Frontend ($WEB_APP) & Mount Azure Files ==="
if ! az containerapp show -g "$RG" -n "$WEB_APP" >/dev/null 2>&1; then
  az containerapp create \
    --resource-group "$RG" \
    --name "$WEB_APP" \
    --environment "$ACA_ENV" \
    --image "ghcr.io/${GH_OWNER_LC}/volunteer-web:latest" \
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
fi

WEB_FQDN=$(az containerapp show -g "$RG" -n "$WEB_APP" --query properties.configuration.ingress.fqdn -o tsv)

az containerapp update \
  --resource-group "$RG" \
  --name "$WEB_APP" \
  --set-env-vars "APP_ORIGIN=https://${WEB_FQDN}" "DOTNET_API_URL=https://${API_FQDN}" -o none

az containerapp update \
  --resource-group "$RG" \
  --name "$API_APP" \
  --set-env-vars \
    "Cors__AllowedOrigins__0=https://${WEB_FQDN}" \
    "Smtp__AppLoginUrl=https://${WEB_FQDN}/dang-nhap" -o none

PY_BIN="/opt/az/bin/python3"
if [ ! -x "$PY_BIN" ]; then
  PY_BIN="python3"
fi

TMP_YAML=$(mktemp)
az containerapp show -g "$RG" -n "$WEB_APP" -o yaml > "$TMP_YAML"
"$PY_BIN" - "$TMP_YAML" <<'PY'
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
  --scope "/subscriptions/${SUB_ID}/resourceGroups/${RG}" -o none 2>/dev/null || true

FED_JSON=$(mktemp)
cat > "$FED_JSON" <<EOF
{
  "name": "github-main-branch",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:${GH_REPO}:ref:refs/heads/main",
  "description": "GitHub Actions deploy from main",
  "audiences": ["api://AzureADTokenExchange"]
}
EOF
az ad app federated-credential create --id "$OBJ_ID" --parameters @"$FED_JSON" -o none 2>/dev/null || true
rm -f "$FED_JSON"

echo ""
echo "=================================================================="
echo "HOÀN TẤT KHỞI TẠO HẠ TẦNG AZURE!"
echo "Link Web chính thức (HTTPS): https://${WEB_FQDN}"
echo "Link API Backend (HTTPS):    https://${API_FQDN}"
echo "------------------------------------------------------------------"
echo "Hãy khai báo 7 GitHub Repository Secrets sau vào:"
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
