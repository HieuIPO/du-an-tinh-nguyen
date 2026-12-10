$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compose = Join-Path $root 'docker-compose.yml'
$settings = Join-Path $root 'backend/WebAPI/appsettings.Development.json'
$envFile = Join-Path $PSScriptRoot ('.compose-safety-' + [guid]::NewGuid().ToString('N') + '.env')
$names = @('MSSQL_SA_PASSWORD', 'JWT_SIGNING_KEY', 'COMPOSE_PROJECT_NAME', 'FRONTEND_HOST_PORT', 'APP_ORIGIN', 'AUTO_MIGRATE_AND_SEED')
$original = @{}
foreach ($name in $names) { $original[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }

function Assert-Condition([bool]$condition, [string]$message) {
    if (-not $condition) { throw $message }
}

function Read-Config([string]$project, [string]$port) {
    $env:COMPOSE_PROJECT_NAME = $project
    $env:FRONTEND_HOST_PORT = $port
    $output = & docker compose --env-file $envFile --project-directory $root -f $compose config --format json
    Assert-Condition ($LASTEXITCODE -eq 0) 'Compose config validation failed'
    return ($output | ConvertFrom-Json)
}

try {
    # Explicitly empty env-file prevents Compose from reading a user's private .env.
    [System.IO.File]::WriteAllText($envFile, '')
    $env:MSSQL_SA_PASSWORD = 'ConfigTestOnlyNotUsed12345'
    $env:JWT_SIGNING_KEY = 'ConfigTestOnlySigningKeyMoreThan32Characters'
    [Environment]::SetEnvironmentVariable('APP_ORIGIN', $null, 'Process')
    [Environment]::SetEnvironmentVariable('AUTO_MIGRATE_AND_SEED', $null, 'Process')

    foreach ($case in @(@('volunteer-safety-a', '3000'), @('volunteer-safety-b', '33010'))) {
        $project = $case[0]
        $port = $case[1]
        $config = Read-Config $project $port
        foreach ($name in @('sqlserver', 'backend-api', 'frontend')) {
            $service = $config.services.$name
            Assert-Condition ($null -eq $service.container_name) "$name has a fixed container name"
            Assert-Condition (@($service.ports).Count -eq 1) "$name must publish exactly one loopback port"
            foreach ($published in $service.ports) {
                Assert-Condition ($published.host_ip -eq '127.0.0.1') "$name publishes a port outside loopback"
            }
        }
        Assert-Condition ($config.volumes.sqlserver_data.name -eq "${project}_sqlserver_data") 'SQL volume is not project-scoped'
        Assert-Condition ($config.services.frontend.environment.APP_ORIGIN -eq "http://localhost:$port") 'Frontend origin does not follow its published port'
        Assert-Condition ($config.services.'backend-api'.environment.Cors__AllowedOrigins__0 -eq "http://localhost:$port") 'Backend CORS origin does not follow frontend port'
        Assert-Condition ($config.services.'backend-api'.environment.Database__AutoMigrateAndSeed -eq 'false') 'Compose defaults to auto-migration'
    }
    $dev = Get-Content $settings -Raw | ConvertFrom-Json
    $base = Get-Content (Join-Path $root 'backend/WebAPI/appsettings.json') -Raw | ConvertFrom-Json
    Assert-Condition (-not $dev.Database.AutoMigrateAndSeed) 'Development startup migrates/seed DB by default'
    Assert-Condition (-not $dev.ConnectionStrings.DefaultConnection -and -not $base.ConnectionStrings.DefaultConnection) 'Development settings point at a DB by default'
    Write-Output 'Compose and development config safety checks passed.'
}
finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $original[$name], 'Process') }
    if (Test-Path -LiteralPath $envFile) { Remove-Item -LiteralPath $envFile }
}
