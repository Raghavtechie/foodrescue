# Starts FoodRescue on this PC: database, backend (memory-capped) and web app, then opens the browser.
#   .\scripts\start.ps1        stop everything with .\scripts\stop.ps1
param([string]$Root = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')
$pidFile = Join-Path $env:TEMP 'foodrescue-pids.txt'

function Wait-Url($url, $seconds) {
    for ($i = 0; $i -lt $seconds; $i++) {
        try { $null = Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 2; return $true } catch { Start-Sleep 1 }
    }
    return $false
}

& (Join-Path $PSScriptRoot 'db.ps1') start

$jar = Join-Path $Root 'backend\target\foodrescue-backend-0.1.0.jar'
if (-not (Test-Path $jar)) {
    Write-Host 'Building the backend (first run only)...'
    Push-Location (Join-Path $Root 'backend'); mvn -B -q -o package -DskipTests; Pop-Location
}
Write-Host 'Starting the backend...'
$backend = Start-Process java -ArgumentList '-jar', "`"$jar`"" -WorkingDirectory (Join-Path $Root 'backend') `
    -RedirectStandardOutput (Join-Path $env:TEMP 'foodrescue-backend.log') -RedirectStandardError (Join-Path $env:TEMP 'foodrescue-backend.err') `
    -WindowStyle Hidden -PassThru
if (-not (Wait-Url 'http://localhost:8080/api/public/impact' 120)) { throw "Backend did not start. See $env:TEMP\foodrescue-backend.log" }

Write-Host 'Starting the web app...'
$web = Start-Process cmd -ArgumentList '/c', 'npx vite --port 5173 --strictPort' -WorkingDirectory (Join-Path $Root 'frontend') -WindowStyle Hidden -PassThru
if (-not (Wait-Url 'http://localhost:5173/' 60)) { throw 'Web app did not start.' }

Set-Content -Path $pidFile -Value @($backend.Id, $web.Id)
Start-Process 'http://localhost:5173/'
Write-Host 'FoodRescue is running at http://localhost:5173  (stop it with .\scripts\stop.ps1)'
