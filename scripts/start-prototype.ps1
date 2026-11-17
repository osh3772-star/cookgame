#Requires -Version 5.1
param(
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$PrototypeRoot = (Split-Path -Parent $PSScriptRoot).TrimEnd('\')
$VitePath = Join-Path (Join-Path $PrototypeRoot 'node_modules') 'vite\bin\vite.js'
$Port = 5173
$PrototypeHost = '127.0.0.1'
$OpenUrl = 'http://127.0.0.1:5173/prototype.html'
$Marker = 'overcook-prototype-launcher'

function Test-Node {
  $node = Get-Command node -ErrorAction SilentlyContinue
  return $null -ne $node
}

function Test-PortInUse {
  param([int]$Port)
  $conn = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
  return $null -ne $conn
}

function Test-ExistingServer {
  $html = $null
  try {
    $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/prototype.html' -Method Get -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    $html = $resp.Content
    return $html -like "*$Marker*"
  } catch {
    return $false
  }
}

function Show-Error {
  param([string]$Message)
  Write-Host "런처 오류: $Message" -ForegroundColor Red
  Write-Host "자세한 원인은 위 로그를 확인하거나, Orca 터미널에서 다음 명령을 직접 실행하세요:" -ForegroundColor Yellow
  Write-Host "  node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort --open /prototype.html" -ForegroundColor Gray
  Write-Host "node 또는 vite가 없으면 공식 사이트에서 설치한 뒤 다시 실행하세요." -ForegroundColor Gray
}

if (-not (Test-Node)) {
  Show-Error 'node 가 설치되어 있지 않습니다. https://nodejs.org 에서 LTS 를 설치하세요.'
  exit 1
}

if (-not (Test-Path $VitePath)) {
  Show-Error "vite 가 설치되지 않았습니다. 이 저장소를 clone 한 뒤 다음 명령을 실행하세요:"
  Write-Host "  npm install" -ForegroundColor Yellow
  exit 1
}

if (Test-PortInUse 5173) {
  $markerFound = $false
  try {
    $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/prototype.html' -Method Get -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    if ($resp.Content -like "*$Marker*") {
      $markerFound = $true
    }
  } catch {
    # request failed
  }
  if ($markerFound) {
    if (-not $NoBrowser) {
      Start-Process "cmd.exe" -ArgumentList "/c start $OpenUrl"
    }
    exit 0
  } else {
    Write-Host "포트 5173이 이미 사용 중입니다. 이 프로젝트를 서비스하는지 확인하세요." -ForegroundColor Red
    exit 1
  }
}

Push-Location $PrototypeRoot
try {
  Write-Host "개발 서버를 시작합니다. Ctrl+C 로 중지합니다." -ForegroundColor Cyan
  & node $VitePath --config "$PrototypeRoot/vite.prototype.config.ts" --host $PrototypeHost --port 5173 --strictPort --open /prototype.html
  $ExitCode = $LASTEXITCODE
} finally {
  Pop-Location
}

if ($ExitCode -ne 0) {
  Write-Host "서버 종료 코드: $ExitCode" -ForegroundColor Red
  Write-Host "node 또는 vite 실행 중 오류가 발생했습니다." -ForegroundColor Red
  exit $ExitCode
}

exit 0
