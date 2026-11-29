# Builds OvercookedLauncher.exe from Program.cs using the in-box .NET Framework csc.exe.
# No SDK required. Usage: build-launcher.ps1 [-OutDir <dir>] [-SourceDir <dir>]
[CmdletBinding()]
param(
    [string]$OutDir = (Join-Path $PSScriptRoot 'bin'),
    [string]$SourceDir = $PSScriptRoot
)
$ErrorActionPreference = 'Stop'

$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "csc.exe not found: $csc" }

$src = Join-Path $SourceDir 'Program.cs'
if (-not (Test-Path $src)) { throw "Program.cs not found: $src" }

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$out = Join-Path $OutDir 'OvercookedLauncher.exe'

$refs = @(
    'System.dll',
    'System.Core.dll',
    'System.Net.Http.dll',
    'System.IO.Compression.dll',
    'System.IO.Compression.FileSystem.dll',
    'System.Web.Extensions.dll',
    'System.Windows.Forms.dll',
    'System.Drawing.dll'
)
$refArgs = $refs | ForEach-Object { "/reference:$_" }

# EAP lowered around the native call: PS 5.1 turns redirected native stderr
# into a terminating error under EAP=Stop.
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
& $csc /nologo /target:exe /platform:anycpu /optimize+ "/out:$out" $refArgs $src 2>&1 |
    ForEach-Object { Write-Output "$_" }
$cscExit = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($cscExit -ne 0) { throw "csc failed with exit code $cscExit" }

$vi = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($out)
Write-Output "BUILT $out version=$($vi.FileVersion) bytes=$((Get-Item $out).Length)"
