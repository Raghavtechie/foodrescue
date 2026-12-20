# Stops what scripts\start.ps1 started: the web app, the backend and the database.
$pidFile = Join-Path $env:TEMP 'foodrescue-pids.txt'
if (Test-Path $pidFile) {
    foreach ($id in Get-Content $pidFile) {
        # The web app runs as cmd -> node: stop the children first.
        Get-CimInstance Win32_Process -Filter "ParentProcessId=$id" -ErrorAction SilentlyContinue | ForEach-Object {
            Get-CimInstance Win32_Process -Filter "ParentProcessId=$($_.ProcessId)" -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
            Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
        }
        Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
    }
    Remove-Item $pidFile -Force
}
& (Join-Path $PSScriptRoot 'db.ps1') stop
Write-Host 'FoodRescue stopped.'
