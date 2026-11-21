@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-prototype.ps1"
if errorlevel 1 (
  echo 런처 실행 중 오류가 발생했습니다. 위 메시지를 확인하세요.
  pause
)
