# Dot-source this file to put the portable toolchain on PATH for the current shell:
#   . .\scripts\env.ps1
$Tools = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'tools'
$env:JAVA_HOME = Join-Path $Tools 'jdk21'
$env:PATH = @(
  (Join-Path $env:JAVA_HOME 'bin'),
  (Join-Path $Tools 'maven\bin'),
  (Join-Path $Tools 'pgsql\bin'),
  (Join-Path $Tools 'git\cmd'),
  (Join-Path $Tools 'gh\bin'),
  $env:PATH
) -join ';'
$env:FR_TOOLS = $Tools

# Keep every JVM small on this 8 GB laptop. Without this, Java may take up to a quarter of the RAM.
# JAVA_TOOL_OPTIONS reaches every JVM (the backend, test forks); MAVEN_OPTS then shrinks Maven itself further.
# SerialGC and C1-only compilation use far less memory than the defaults, at no cost for local work.
$env:JAVA_TOOL_OPTIONS = '-Xmx384m -Xss512k -XX:MaxMetaspaceSize=256m -XX:ReservedCodeCacheSize=64m -XX:+UseSerialGC -XX:TieredStopAtLevel=1'
$env:MAVEN_OPTS = '-Xmx256m'
$env:FR_PGDATA = Join-Path $Tools 'pgdata'
