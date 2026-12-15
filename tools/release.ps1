# Overcooked2URP release pipeline (design: docs/업데이트런처-설계-2026-11-29.md §7).
# Manual one-shot command. Builds origin/main in a dedicated release worktree,
# stamps version.json, zips the build, and publishes a GitHub Release with
# zip + sha256 + manifest.json + OvercookedLauncher.exe.
# After publishing, prunes old releases so only the newest -KeepReleases remain.
#
# Usage:
#   release.ps1 [-Draft] [-KeepReleases 5] [-PlayModeGate]
#   release.ps1 -PruneOnly [-KeepReleases 5]   # only run the retention step
#
# Note: all native calls (git/gh/csc) go through helpers that lower
# $ErrorActionPreference first. Windows PowerShell 5.1 turns redirected native
# stderr into a terminating error under EAP=Stop, even for successful commands
# that merely print progress (e.g. git worktree).
[CmdletBinding()]
param(
    [switch]$Draft,
    [switch]$PruneOnly,
    # Also run the PlayMode tests before building (the GitHub Actions
    # release workflow turns this on; EditMode always runs).
    [switch]$PlayModeGate,
    [int]$KeepReleases = 5,
    [string]$UnityExe = 'C:\Program Files\Unity\Hub\Editor\6000.3.29f1\Editor\Unity.exe',
    [string]$ReleaseWt = (Join-Path $env:USERPROFILE 'oc2-release-wt'),
    [string]$StageRoot = (Join-Path $env:USERPROFILE 'oc2-release-stage')
)
$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false

function Log([string]$msg) {
    Write-Output ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $msg)
}

function Invoke-Native([string]$file, [string[]]$argList, [string]$workDir) {
    if ($workDir) { Push-Location $workDir }
    $prevEAP = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        # Write-Host (not Write-Output): child output must not pollute the
        # function's return value, which callers capture as the exit code.
        & $file $argList 2>&1 | ForEach-Object { Write-Host "$_" }
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevEAP
        if ($workDir) { Pop-Location }
    }
    return $code
}

function Get-NativeOutput([string]$file, [string[]]$argList, [string]$workDir) {
    if ($workDir) { Push-Location $workDir }
    $prevEAP = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = & $file $argList 2>$null
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevEAP
        if ($workDir) { Pop-Location }
    }
    if ($code -ne 0) { throw "$file $($argList -join ' ') failed (exit $code)" }
    return $out
}

function Invoke-Git([string]$workDir, [string[]]$argList) {
    $code = Invoke-Native 'git' $argList $workDir
    if ($code -ne 0) { throw "git $($argList -join ' ') failed in $workDir (exit $code)" }
}

function Get-GitOutput([string]$workDir, [string[]]$argList) {
    return Get-NativeOutput 'git' $argList $workDir
}

function Invoke-Gh([string[]]$argList) {
    $code = Invoke-Native 'gh' $argList $RepoRoot
    if ($code -ne 0) { throw "gh $($argList -join ' ') failed (exit $code)" }
}

function Get-GhOutput([string[]]$argList) {
    return Get-NativeOutput 'gh' $argList $RepoRoot
}

function Test-GhReleaseExists([string]$tagName) {
    $prevEAP = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location $RepoRoot
    try {
        & gh release view $tagName --json tagName 2>$null | Out-Null
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevEAP
        Pop-Location
    }
    return ($code -eq 0)
}

# Keeps the newest $Keep releases (drafts included), deletes the rest.
# Tag cleanup is best-effort: draft releases have no git tag ref yet.
function Invoke-PruneReleases([int]$Keep) {
    Log "prune: keeping newest $Keep releases"
    $json = Get-GhOutput @('release', 'list', '--limit', '100', '--json', 'tagName,createdAt,isDraft')
    $parsed = $json | ConvertFrom-Json
    $releases = @($parsed | Sort-Object { [datetime]$_.createdAt } -Descending)
    Log "prune: found $($releases.Count) releases"
    if ($releases.Count -le $Keep) { Log 'prune: nothing to delete'; return }
    $toDelete = $releases | Select-Object -Skip $Keep
    foreach ($r in $toDelete) {
        Log "prune: deleting $($r.tagName) (created $($r.createdAt))"
        Invoke-Gh @('release', 'delete', $r.tagName, '--yes')
        $null = Invoke-Native 'gh' @('api', '--method', 'DELETE', "repos/{owner}/{repo}/git/refs/tags/$($r.tagName)") $RepoRoot
    }
    Log "prune: done, $($releases.Count - $toDelete.Count) releases remain"
}

if ($PruneOnly) {
    Invoke-PruneReleases $KeepReleases
    return
}

# ---------- preconditions ----------
if (-not (Test-Path $UnityExe)) { throw "Unity not found: $UnityExe" }
$authCode = Invoke-Native 'gh' @('auth', 'status') $RepoRoot
if ($authCode -ne 0) { throw 'gh is not authenticated' }
New-Item -ItemType Directory -Force -Path $StageRoot | Out-Null

# ---------- release worktree at origin/main ----------
Log "fetch origin"
Invoke-Git $RepoRoot @('fetch', 'origin', '--quiet')

if (-not (Test-Path (Join-Path $ReleaseWt '.git'))) {
    if (Test-Path $ReleaseWt) { throw "release worktree path exists but is not a worktree: $ReleaseWt" }
    $branchExists = Get-GitOutput $RepoRoot @('branch', '--list', 'muse/release-build')
    if ($branchExists) {
        Log "creating release worktree (existing branch muse/release-build)"
        Invoke-Git $RepoRoot @('worktree', 'add', $ReleaseWt, 'muse/release-build')
    } else {
        Log "creating release worktree (new branch muse/release-build from origin/main)"
        Invoke-Git $RepoRoot @('worktree', 'add', '-b', 'muse/release-build', $ReleaseWt, 'origin/main')
    }
}
$dirty = Get-GitOutput $ReleaseWt @('status', '--porcelain', '--untracked-files=no')
if ($dirty) { throw "release worktree has tracked modifications, aborting:`n$dirty" }
Invoke-Git $ReleaseWt @('checkout', 'muse/release-build')
Invoke-Git $ReleaseWt @('merge', '--ff-only', 'origin/main')
$commit = (Get-GitOutput $ReleaseWt @('rev-parse', 'HEAD')).Trim()
$shortHash = (Get-GitOutput $ReleaseWt @('rev-parse', '--short=7', 'HEAD')).Trim()
Log "release source: $commit"

$ProjectPath = Join-Path $ReleaseWt 'unity\Overcooked2URP'
if (-not (Test-Path $ProjectPath)) { throw "Unity project not found: $ProjectPath" }

# ---------- test gates ----------
# Runs one Unity test platform in batch mode and stops the release unless
# at least one test ran and none failed. PlayMode keeps graphics on, since
# its scenes render through URP.
function Invoke-TestGate([string]$Platform, [bool]$NoGraphics) {
    $results = Join-Path $StageRoot ("{0}-results.xml" -f $Platform.ToLower())
    $log = Join-Path $StageRoot ("{0}.log" -f $Platform.ToLower())
    Remove-Item $results, $log -ErrorAction SilentlyContinue
    Log "$Platform tests running"
    $argsList = @('-batchmode')
    if ($NoGraphics) { $argsList += '-nographics' }
    $argsList += @('-projectPath', $ProjectPath, '-runTests', '-testPlatform', $Platform,
                   '-testResults', $results, '-logFile', $log)
    $p = Start-Process $UnityExe -ArgumentList $argsList -Wait -PassThru
    Log "$Platform Unity exit code: $($p.ExitCode)"
    if (-not (Test-Path $results)) { throw "$Platform results not produced (see $log)" }
    [xml]$x = Get-Content $results
    $r = $x.'test-run'
    $total = [int]$r.GetAttribute('total'); $failed = [int]$r.GetAttribute('failed')
    Log "${Platform}: total=$total failed=$failed"
    if ($total -le 0 -or $failed -ne 0) { throw "$Platform gate failed (total=$total failed=$failed)" }
}

Invoke-TestGate 'EditMode' $true
if ($PlayModeGate) { Invoke-TestGate 'PlayMode' $false }

# ---------- build ----------
$BuildOut = Join-Path $StageRoot 'build'
if (Test-Path $BuildOut) { Remove-Item $BuildOut -Recurse -Force }
New-Item -ItemType Directory -Force -Path $BuildOut | Out-Null
$BuildLog = Join-Path $StageRoot 'build.log'
$buildTarget = Join-Path $BuildOut 'Overcooked2URP.exe'
Log 'Unity build running'
$buildArgs = @('-batchmode', '-nographics', '-quit', '-projectPath', $ProjectPath,
               '-buildWindows64Player', $buildTarget, '-logFile', $BuildLog)
$bp = Start-Process $UnityExe -ArgumentList $buildArgs -Wait -PassThru
Log "build Unity exit code: $($bp.ExitCode)"
if ($bp.ExitCode -ne 0 -or -not (Test-Path $buildTarget)) { throw "build failed (see $BuildLog)" }

# ---------- version ----------
$dateStr = Get-Date -Format 'yyyy.MM.dd'
$baseVersion = "$dateStr-$shortHash"
$version = $baseVersion
$n = 1
while (Test-GhReleaseExists "v$version") {
    $n++
    $version = "$baseVersion-b$n"
}
$tag = "v$version"
$buildNumber = [int64]([DateTimeOffset]::UtcNow).ToUnixTimeSeconds()
$unityVersion = ((Get-Content (Join-Path $ProjectPath 'ProjectSettings\ProjectVersion.txt') |
    Select-String 'm_EditorVersion:').Line -split ':')[1].Trim()
Log "version=$version buildNumber=$buildNumber commit=$commit unity=$unityVersion"

# ---------- package ----------
$PkgDir = Join-Path $StageRoot 'pkg'
if (Test-Path $PkgDir) { Remove-Item $PkgDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $PkgDir | Out-Null
Get-ChildItem $BuildOut | Where-Object { $_.Name -ne 'Overcooked2URP_BurstDebugInformation_DoNotShip' } |
    ForEach-Object { Copy-Item $_.FullName -Destination $PkgDir -Recurse -Force }

$versionObj = [ordered]@{
    version      = $version
    buildNumber  = $buildNumber
    commit       = $commit
    unityVersion = $unityVersion
    builtAt      = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
}
[System.IO.File]::WriteAllText((Join-Path $PkgDir 'version.json'),
    ($versionObj | ConvertTo-Json), $Utf8NoBom)

# launcher build (from this repo's tools/launcher)
$LauncherBin = Join-Path $StageRoot 'launcherbin'
& (Join-Path $RepoRoot 'tools\launcher\build-launcher.ps1') -OutDir $LauncherBin -SourceDir (Join-Path $RepoRoot 'tools\launcher') | ForEach-Object { Log $_ }
$launcherExe = Join-Path $LauncherBin 'OvercookedLauncher.exe'
$launcherVersion = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($launcherExe).FileVersion
$launcherSha = (Get-FileHash $launcherExe -Algorithm SHA256).Hash.ToLower()

$ZipName = "game-v$version.zip"
$ZipPath = Join-Path $StageRoot $ZipName
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Log "zipping -> $ZipName"
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($PkgDir, $ZipPath,
    [System.IO.Compression.CompressionLevel]::Optimal, $false)
$zipBytes = (Get-Item $ZipPath).Length
$zipSha = (Get-FileHash $ZipPath -Algorithm SHA256).Hash.ToLower()
$shaPath = "$ZipPath.sha256"
[System.IO.File]::WriteAllText($shaPath, "$zipSha  $ZipName`n", [System.Text.Encoding]::ASCII)

$manifestObj = [ordered]@{
    schema          = 1
    gameVersion     = $version
    buildNumber     = $buildNumber
    commit          = $commit
    zipAsset        = $ZipName
    zipBytes        = [int64]$zipBytes
    zipSha256       = $zipSha
    launcherVersion = $launcherVersion
    launcherSha256  = $launcherSha
}
$manifestPath = Join-Path $StageRoot 'manifest.json'
[System.IO.File]::WriteAllText($manifestPath, ($manifestObj | ConvertTo-Json), $Utf8NoBom)
Log "zip bytes=$zipBytes sha256=$zipSha launcher=$launcherVersion"

# ---------- publish ----------
$notes = "Overcooked2URP $version`ncommit $commit`nbuildNumber $buildNumber"
$createArgs = @('release', 'create', $tag, '--title', "Overcooked2URP $version", '--notes', $notes,
                $ZipPath, $shaPath, $manifestPath, $launcherExe)
if ($Draft) { $createArgs += '--draft' }
Log "gh release create $tag (draft=$Draft)"
Invoke-Gh $createArgs

Invoke-PruneReleases $KeepReleases

# ---------- verify ----------
$viewJson = Get-GhOutput @('release', 'view', $tag, '--json', 'tagName,isDraft,assets')
$view = $viewJson | ConvertFrom-Json
$assetNames = @($view.assets) | ForEach-Object { "$($_.name) ($($_.size))" }
Log "release $tag draft=$($view.isDraft) assets: $($assetNames -join ', ')"
$zipAsset = @($view.assets) | Where-Object { $_.name -eq $ZipName }
if (-not $zipAsset -or [int64]$zipAsset.size -ne [int64]$zipBytes) { throw 'published zip size mismatch' }
Log "RELEASE DONE version=$version tag=$tag draft=$Draft"
