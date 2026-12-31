@echo off
setlocal EnableExtensions
cd /d "%~dp0\.."

where npm >nul 2>nul || (
  echo npm is required to build the station.
  exit /b 1
)
where makensis >nul 2>nul || (
  echo makensis is required. Install NSIS from https://nsis.sourceforge.io/
  exit /b 1
)

echo Building Vite production station
if not exist node_modules call npm install
call npm run build
if not exist dist\index.html (
  echo Vite build did not produce dist\index.html
  exit /b 1
)

if exist installer\staging rmdir /s /q installer\staging
mkdir installer\staging\web
mkdir installer\out
xcopy /e /i /y dist installer\staging\web >nul
copy /y public\firecontrol.ico installer\staging\firecontrol.ico >nul
copy /y public\firecontrol.ico installer\launcher\firecontrol.ico >nul

set "USED_DESKTOP=0"
if defined FIRECONTROL_DESKTOP_DIR if exist "%FIRECONTROL_DESKTOP_DIR%\FireControl.exe" (
  echo Packaging desktop shell from %FIRECONTROL_DESKTOP_DIR%
  xcopy /e /i /y "%FIRECONTROL_DESKTOP_DIR%" installer\staging >nul
  set "USED_DESKTOP=1"
  goto :have_launcher
)
if defined FIRECONTROL_DESKTOP_EXE if exist "%FIRECONTROL_DESKTOP_EXE%" (
  echo Packaging desktop launcher %FIRECONTROL_DESKTOP_EXE%
  copy /y "%FIRECONTROL_DESKTOP_EXE%" installer\staging\FireControl.exe >nul
  set "USED_DESKTOP=1"
  goto :have_launcher
)
if exist release\win-unpacked\FireControl.exe (
  echo Packaging desktop shell from release\win-unpacked
  xcopy /e /i /y release\win-unpacked installer\staging >nul
  set "USED_DESKTOP=1"
  goto :have_launcher
)
if exist desktop\FireControl.exe (
  echo Packaging desktop launcher desktop\FireControl.exe
  copy /y desktop\FireControl.exe installer\staging\FireControl.exe >nul
  set "USED_DESKTOP=1"
  goto :have_launcher
)

echo No desktop shell found; compiling launcher stub
where x86_64-w64-mingw32-gcc >nul 2>nul && (
  x86_64-w64-mingw32-windres -I installer\launcher installer\launcher\firecontrol.rc -O coff -o installer\launcher\firecontrol.res
  x86_64-w64-mingw32-gcc -O2 -s -municode -mwindows -static -o installer\staging\FireControl.exe installer\launcher\firecontrol.c installer\launcher\firecontrol.res -lws2_32 -lshell32 -luser32 -lole32
  goto :have_launcher
)
where gcc >nul 2>nul && (
  windres -I installer\launcher installer\launcher\firecontrol.rc -O coff -o installer\launcher\firecontrol.res
  gcc -O2 -s -municode -mwindows -static -o installer\staging\FireControl.exe installer\launcher\firecontrol.c installer\launcher\firecontrol.res -lws2_32 -lshell32 -luser32 -lole32
  goto :have_launcher
)

echo Need MinGW-w64 to compile the launcher stub, or set FIRECONTROL_DESKTOP_EXE.
exit /b 1

:have_launcher
if not exist installer\staging\FireControl.exe (
  echo Staging is missing FireControl.exe
  exit /b 1
)

echo Compiling NSIS installer
pushd installer
makensis -V3 firecontrol.nsi
popd

if not exist installer\out\FireControl-10.2.0-Setup.exe (
  echo NSIS did not produce the setup executable.
  exit /b 1
)

echo Built installer\out\FireControl-10.2.0-Setup.exe
endlocal
