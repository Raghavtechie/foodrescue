# Start, stop or check the local PostgreSQL server.
#   .\scripts\db.ps1 start | stop | status
param([ValidateSet('start', 'stop', 'status')][string]$Action = 'status')
. (Join-Path $PSScriptRoot 'env.ps1')
$pgCtl = Join-Path $env:FR_TOOLS 'pgsql\bin\pg_ctl.exe'
$log = Join-Path $env:FR_TOOLS 'pg.log'
switch ($Action) {
  'start' {
    # Start-Process without -Wait detaches the server, so this shell does not hang on
    # its output pipe (-Wait in Windows PowerShell 5.1 also waits for the server processes).
    & $pgCtl -D $env:FR_PGDATA status *> $null
    if ($LASTEXITCODE -eq 0) { Write-Output 'PostgreSQL is already running.'; return }
    Start-Process -FilePath $pgCtl -ArgumentList @('-D', "`"$env:FR_PGDATA`"", '-l', "`"$log`"", 'start') -WindowStyle Hidden
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      & $pgCtl -D $env:FR_PGDATA status *> $null
      if ($LASTEXITCODE -eq 0) { Write-Output 'PostgreSQL started.'; return }
    }
    Write-Error "PostgreSQL did not start within 30 s; see $log"
  }
  'stop' { & $pgCtl -D $env:FR_PGDATA stop -m fast }
  'status' { & $pgCtl -D $env:FR_PGDATA status }
}
