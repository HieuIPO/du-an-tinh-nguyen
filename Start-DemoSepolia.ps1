param(
    [ValidateRange(1024, 65535)][int]$BackendPort = 5084,
    [ValidateRange(1024, 65535)][int]$FrontendPort = 3000,
    [string]$DemoDatabase = 'VolunteerDb_DemoSepolia'
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$envFile = Join-Path (Split-Path -Parent $root) 'BlockChain_chu_ky_so\backend\.env'

if (Test-Path -LiteralPath $envFile) {
    foreach ($line in Get-Content -LiteralPath $envFile) {
        if ($line -match '^\s*MASTER_PRIVATE_KEY=(.+)$' -and -not $env:Blockchain__PrivateKey) {
            $env:Blockchain__PrivateKey = $Matches[1].Trim()
        }
        elseif ($line -match '^\s*CONTRACT_ADDRESS=(.+)$' -and -not $env:Blockchain__ContractAddress) {
            $env:Blockchain__ContractAddress = $Matches[1].Trim()
        }
        elseif ($line -match '^\s*RPC_URL=(.+)$' -and -not $env:Blockchain__RpcUrl) {
            $env:Blockchain__RpcUrl = $Matches[1].Trim()
        }
    }
}

if (-not $env:Blockchain__ContractAddress) {
    $env:Blockchain__ContractAddress = '0xb0FF2C55312F6278ae33d422F27FC050D517B483'
}
if (-not $env:Blockchain__PrivateKey) {
    throw 'Thieu Blockchain__PrivateKey (dat bien moi truong hoac MASTER_PRIVATE_KEY trong ..\BlockChain_chu_ky_so\backend\.env).'
}

# Dung DB demo rieng (VolunteerDb_DemoSepolia) de khong dung vao VolunteerDb cu da EnsureCreated/migration cu
if (-not $env:ConnectionStrings__DefaultConnection) {
    $devSettingsPath = Join-Path $root 'backend\WebAPI\appsettings.Development.json'
    $baseConn = 'Server=MSI\MSSQLSERVER01;Database=VolunteerDb;Trusted_Connection=True;TrustServerCertificate=True'
    if (Test-Path -LiteralPath $devSettingsPath) {
        $devJson = Get-Content -LiteralPath $devSettingsPath -Raw | ConvertFrom-Json
        if ($devJson.ConnectionStrings -and $devJson.ConnectionStrings.DefaultConnection) {
            $baseConn = [string]$devJson.ConnectionStrings.DefaultConnection
        }
    }
    if ($baseConn -match '(?i)(Database|Initial Catalog)=[^;]*') {
        $env:ConnectionStrings__DefaultConnection = $baseConn -replace '(?i)(Database|Initial Catalog)=[^;]*', "Database=$DemoDatabase"
    }
    else {
        $env:ConnectionStrings__DefaultConnection = "$baseConn;Database=$DemoDatabase"
    }
}

$env:Database__AutoMigrateAndSeed = 'true'
if (-not $env:Jwt__SigningKey) {
    $env:Jwt__SigningKey = 'dev-local-signing-key-toi-thieu-32-ky-tu-123456'
}
$env:Blockchain__Mode = 'Sepolia'

$feEnvPath = Join-Path $root 'frontend\.env.local'
Set-Content -LiteralPath $feEnvPath -Encoding UTF8 -Value @(
    'DATA_MODE=api'
    "DOTNET_API_URL=http://127.0.0.1:$BackendPort"
)

$backendScript = Join-Path $root 'Start-Backend.ps1'
Start-Process -FilePath 'powershell.exe' -WorkingDirectory $root -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', $backendScript, '-Port', "$BackendPort"
) | Out-Null

Write-Host "Da mo Backend (.NET 11 + Sepolia, DB: $DemoDatabase) o cua so moi: http://127.0.0.1:$BackendPort" -ForegroundColor Green
Write-Host "Dang khoi dong Frontend Next.js tai: http://localhost:$FrontendPort" -ForegroundColor Cyan

& (Join-Path $root 'Start-Frontend.ps1') -Port $FrontendPort
