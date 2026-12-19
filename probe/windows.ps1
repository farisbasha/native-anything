# The HomeCinema original on .NET Framework 4.8 (Windows Server 2022 runner), IIS Express, SQL Server LocalDB: the
# same seed tool as the Mono rig, then the corpus replayed once (replay.py) for the Mono-against-IIS cross-check.
param([string]$Src, [string]$Tools, [string]$Config, [string]$Out)
$ErrorActionPreference = 'Stop'
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msbuild = & $vswhere -latest -requires Microsoft.Component.MSBuild -find 'MSBuild\**\Bin\MSBuild.exe' | Select-Object -First 1
$iis = 'C:\Program Files\IIS Express\iisexpress.exe'
& sqllocaldb start MSSQLLocalDB
Push-Location $Src
& nuget restore HomeCinema.sln -NonInteractive
& $msbuild HomeCinema.sln /p:Configuration=Release /p:RestorePackages=false /v:minimal
if ($LASTEXITCODE -ne 0) { throw "build failed" }
$bin = Join-Path $Src 'HomeCinema.Web\bin'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo "/out:$bin\dbtool.exe" "/r:$bin\EntityFramework.dll" "$Tools\dbtool.cs"
if ($LASTEXITCODE -ne 0) { throw "dbtool failed to build" }
$conn = 'Data Source=(LocalDb)\MSSQLLocalDB;Initial Catalog=HomeCinema;Integrated Security=SSPI; MultipleActiveResultSets=true'
$wc = Join-Path $Src 'HomeCinema.Web\Web.config'
(Get-Content $wc -Raw) -replace 'connectionString="[^"]*"', ('connectionString="' + $conn + '"') | Set-Content $wc -Encoding UTF8
& "$bin\dbtool.exe" seed "$bin\HomeCinema.Data.dll" $conn; if ($LASTEXITCODE -ne 0) { throw "seed failed" }
Pop-Location
$p = Start-Process -FilePath $iis -ArgumentList "/path:$Src\HomeCinema.Web", '/port:18400', '/systray:false' -PassThru -NoNewWindow -RedirectStandardOutput "$Out\iis.log"
foreach ($i in 1..120) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 http://localhost:18400/api/genres | Out-Null; break } catch { Start-Sleep 1 } }
& python "$PSScriptRoot\replay.py" $Config http://localhost:18400 "$Out\replay"
Stop-Process -Id $p.Id -Force
