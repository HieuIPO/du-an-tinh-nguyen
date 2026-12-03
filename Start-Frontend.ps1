param([ValidateRange(1024,65535)][int]$Port = 3000)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$frontend = Join-Path $projectRoot 'frontend'
$portable = Join-Path (Split-Path -Parent $projectRoot) 'work\runtime-node\node-v26.14.0-win-x64'
if (Test-Path -LiteralPath (Join-Path $portable 'node.exe')) {
    $env:PATH = $portable + ';' + $env:PATH
}
$nodeCommand = Get-Command node.exe -ErrorAction Stop
$version = (& $nodeCommand.Source --version).TrimStart('v')
if ([version]$version -lt [version]'26.14.0' -or ([version]$version).Major -ne 26) {
    throw 'Can Node.js 26.14.0 (xem .nvmrc) de chay dung bo phien ban.'
}
if (!(Test-Path -LiteralPath (Join-Path $frontend 'node_modules\next\package.json'))) {
    throw 'Chua co dependencies. Chay: cd frontend; npm ci'
}
$localEnv = Join-Path $frontend '.env.local'
if (!(Test-Path -LiteralPath $localEnv)) {
    Copy-Item -LiteralPath (Join-Path $frontend '.env.example') -Destination $localEnv
}
$env:NEXT_TELEMETRY_DISABLED = '1'
Push-Location -LiteralPath $frontend
try { & npm.cmd run dev -- --port $Port }
finally { Pop-Location }
