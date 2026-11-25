@echo off
setlocal
set "LOCAL_BUILDS=%~dp0Builds"
set "REPO_BUILDS=c:\Users\eric5\OneDrive\Desktop\¿À¹öÄî\unity\Overcooked2URP\Builds"
if exist "%LOCAL_BUILDS%\Overcooked2URP.exe" if exist "%LOCAL_BUILDS%\UnityPlayer.dll" (
    set "TARGET_DIR=%LOCAL_BUILDS%"
) else if exist "%REPO_BUILDS%\Overcooked2URP.exe" if exist "%REPO_BUILDS%\UnityPlayer.dll" (
    set "TARGET_DIR=%REPO_BUILDS%"
) else (
    echo [ERROR] Overcooked2URP.exe or UnityPlayer.dll was not found.
    pause
    exit /b 1
)
if /i "%~1"=="--check" (
    echo RESOLVED_DIR=%TARGET_DIR%
    exit /b 0
)
pushd "%TARGET_DIR%"
start "" "%TARGET_DIR%\Overcooked2URP.exe"
popd