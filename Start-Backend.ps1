param([ValidateRange(1024,65535)][int]$Port = 5084)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backend = Join-Path $projectRoot 'backend'
$portableDotnet = Join-Path (Split-Path -Parent $projectRoot) 'runtime-dotnet'

if (Test-Path -LiteralPath (Join-Path $portableDotnet 'dotnet.exe')) {
    $env:DOTNET_ROOT = $portableDotnet
    $env:PATH = $portableDotnet + ';' + $env:PATH
}

$dotnetCommand = Get-Command dotnet.exe -ErrorAction Stop
$sdkVersion = (& $dotnetCommand.Source --version).Trim()
if ($sdkVersion -notmatch '^11\.0\.') {
    throw "Can .NET SDK 11.0.100 (xem global.json) de chay dung bo phien ban. Hien tai: $sdkVersion"
}

$env:ASPNETCORE_ENVIRONMENT = 'Development'
Push-Location -LiteralPath (Join-Path $backend 'WebAPI')
try {
    & dotnet run --no-launch-profile --urls "http://127.0.0.1:$Port"
}
finally {
    Pop-Location
}
