param(
    [Parameter(Mandatory = $true)][string]$AppOrigin,
    [ValidateRange(1024, 65535)][int]$Port = 3000,
    [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location -LiteralPath $root
$frontend = Join-Path $root 'frontend'
$portableNode = Join-Path (Split-Path -Parent $root) 'work\runtime-node\node-v26.14.0-win-x64'

if (Test-Path -LiteralPath (Join-Path $portableNode 'node.exe')) {
    $env:PATH = $portableNode + ';' + $env:PATH
}

$nodeCommand = Get-Command node.exe -ErrorAction Stop
$version = (& $nodeCommand.Source --version).TrimStart('v')
if ([version]$version -lt [version]'26.14.0' -or ([version]$version).Major -ne 26) {
    throw "Can Node.js 26.14.0 (xem .nvmrc). Hien tai: $version"
}

$cleanOrigin = $AppOrigin.Trim().TrimEnd('/')
if ($cleanOrigin -notmatch '^https?://') {
    throw 'AppOrigin phai bat dau bang https:// hoac http://'
}

$env:APP_ORIGIN = $cleanOrigin
$env:NEXT_TELEMETRY_DISABLED = '1'

Push-Location -LiteralPath $frontend
try {
    if (-not $SkipBuild) {
        Write-Host 'Dang build Frontend Production...' -ForegroundColor Cyan
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    Write-Host "Dang chay Frontend Production tai port $Port (APP_ORIGIN=$cleanOrigin)" -ForegroundColor Green
    & npm.cmd run start -- --port $Port
}
finally {
    Pop-Location
}
