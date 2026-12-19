# The HomeCinema original on .NET Framework 4.8 (Windows Server 2022 runner), IIS Express, SQL Server LocalDB.
param([string]$Src, [string]$Out)
$ErrorActionPreference = 'Stop'
Write-Host "== tools"
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msbuild = & $vswhere -latest -requires Microsoft.Component.MSBuild -find 'MSBuild\**\Bin\MSBuild.exe' | Select-Object -First 1
Write-Host "msbuild: $msbuild"
Get-ChildItem 'C:\Program Files (x86)\Reference Assemblies\Microsoft\Framework\.NETFramework' | ForEach-Object { $_.Name }
$iis = 'C:\Program Files\IIS Express\iisexpress.exe'
if (-not (Test-Path $iis)) { Write-Host "no IIS Express, installing"; choco install iisexpress -y --no-progress | Out-Null }
Write-Host "iisexpress: $(Test-Path $iis)"
& sqllocaldb info
& sqllocaldb start MSSQLLocalDB
& sqllocaldb info MSSQLLocalDB
Write-Host "== build"
Push-Location $Src
& nuget restore HomeCinema.sln -NonInteractive
# 4.5 reference assemblies are not on the runner: the NuGet package of them, so the original compiles for its own target.
& nuget install Microsoft.NETFramework.ReferenceAssemblies.net45 -Version 1.0.3 -OutputDirectory C:\refasm -NonInteractive
& $msbuild HomeCinema.sln /p:Configuration=Release /p:RestorePackages=false /p:TargetFrameworkRootPath=C:\refasm\Microsoft.NETFramework.ReferenceAssemblies.net45.1.0.3\build /v:minimal
if ($LASTEXITCODE -ne 0) { throw "build failed" }
$bin = Join-Path $Src 'HomeCinema.Web\bin'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo "/out:$bin\dbtool.exe" "/r:$bin\EntityFramework.dll" /r:System.Data.dll "$PSScriptRoot\dbtool.cs"
if ($LASTEXITCODE -ne 0) { throw "dbtool failed to build" }
$conn = 'Data Source=(LocalDb)\MSSQLLocalDB;Initial Catalog=HomeCinema;Integrated Security=SSPI; MultipleActiveResultSets=true'
$master = 'Data Source=(LocalDb)\MSSQLLocalDB;Initial Catalog=master;Integrated Security=SSPI'
$wc = Join-Path $Src 'HomeCinema.Web\Web.config'
(Get-Content $wc -Raw) -replace 'connectionString="[^"]*"', ('connectionString="' + $conn + '"') | Set-Content $wc -Encoding UTF8
Write-Host "== seed"
& "$bin\dbtool.exe" seed "$bin\HomeCinema.Data.dll" $conn; if ($LASTEXITCODE -ne 0) { throw "seed failed" }
New-Item -ItemType Directory -Force C:\hcbak | Out-Null
& "$bin\dbtool.exe" backup $master HomeCinema C:\hcbak\hc.bak; if ($LASTEXITCODE -ne 0) { throw "backup failed" }
Pop-Location
foreach ($run in 1, 2) {
  & "$bin\dbtool.exe" restore $master HomeCinema C:\hcbak\hc.bak; if ($LASTEXITCODE -ne 0) { throw "restore failed" }
  $p = Start-Process -FilePath $iis -ArgumentList "/path:$Src\HomeCinema.Web", '/port:18400', '/systray:false' -PassThru -NoNewWindow -RedirectStandardOutput "$Out\iis-$run.log"
  $ok = $false
  foreach ($i in 1..120) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 http://localhost:18400/api/genres | Out-Null; $ok = $true; break } catch { Start-Sleep 1 } }
  Write-Host "run $run ready: $ok"
  & bash "$PSScriptRoot/requests.sh" http://localhost:18400 "$Out/run$run"
  Stop-Process -Id $p.Id -Force
  Start-Sleep 2
}
