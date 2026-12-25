@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title TriNetra Control Center

REM Enable Windows 10/11 ANSI Virtual Terminal Processing safely
reg add "HKCU\Console" /v VirtualTerminalLevel /t REG_DWORD /d 1 /f >nul 2>&1

REM Extract ESC (0x1B) byte cleanly for ANSI colors in cmd.exe and Windows Terminal
for /f %%a in ('echo prompt $E^| cmd') do set "ESC=%%a"

set "C_RESET=%ESC%[0m"
set "C_BOLD=%ESC%[1m"
set "C_DIM=%ESC%[90m"
set "C_CYAN=%ESC%[96m"
set "C_GOLD=%ESC%[93m"
set "C_GREEN=%ESC%[92m"
set "C_RED=%ESC%[91m"
set "C_WHITE=%ESC%[97m"
set "C_MAGENTA=%ESC%[95m"
set "C_BG_GREEN=%ESC%[42;30m"
set "C_BG_RED=%ESC%[41;97m"

set "APP_PORT=5174"
set "ALT_PORT=5173"

:MENU
call :DETECT_STATUS
cls
echo.
echo %C_CYAN%  ============================================================================%C_RESET%
echo %C_GOLD%%C_BOLD%     _____     _ _   _      _               ____            _             _ %C_RESET%
echo %C_GOLD%%C_BOLD%    ^|_   _^|_ __(_) \ ^| ^| ___^| ^|_ _ __ __ _ / ___^|___  _ __ ^| ^|_ _ __ ___ ^| ^|%C_RESET%
echo %C_GOLD%%C_BOLD%      ^| ^|^| '__^| ^|  \^| ^|/ _ \ __^| '__/ _` ^| ^|   / _ \^| '_ \^| __^| '__/ _ \^| ^|%C_RESET%
echo %C_GOLD%%C_BOLD%      ^| ^|^| ^|  ^| ^| ^|\  ^|  __/ ^|_^| ^| ^| (_^| ^| ^|__^| (_) ^| ^| ^| ^| ^|_^| ^| ^| (_) ^| ^|%C_RESET%
echo %C_GOLD%%C_BOLD%      ^|_^|^|_^|  ^|_^|_^| \_/\___^|\__^|_^|  \__,_^|\____\___/^|_^| ^|_^|\__^|_^|  \___/^|_^|%C_RESET%
echo.
echo %C_DIM%     Seismic GIS Globe Hero  ^|  12-Keyword Encrypted PDF Auth  ^|  Command Centre%C_RESET%
echo %C_CYAN%  ============================================================================%C_RESET%
echo.
echo   %C_WHITE%Workspace:%C_RESET% %C_DIM%%CD%%C_RESET%
if defined ACTIVE_URL goto :PRINT_ONLINE
echo   %C_WHITE%Server   :%C_RESET% %C_BG_RED% OFFLINE %C_RESET% %C_RED%No local TriNetra server listening on port %APP_PORT%/%ALT_PORT%%C_RESET%
goto :PRINT_OPTIONS

:PRINT_ONLINE
echo   %C_WHITE%Server   :%C_RESET% %C_BG_GREEN% ONLINE %C_RESET%  %C_GREEN%%ACTIVE_URL%%C_RESET%  %C_DIM%[PID:%ACTIVE_PIDS%]%C_RESET%

:PRINT_OPTIONS
echo.
echo %C_CYAN%  ----------------------------------------------------------------------------%C_RESET%
echo   %C_GOLD%[1]%C_RESET% %C_WHITE%Start All Processes%C_RESET%      %C_DIM%- Install missing deps ^& start TriNetra on :%APP_PORT%%C_RESET%
echo   %C_RED%[2]%C_RESET% %C_WHITE%Kill All Processes%C_RESET%       %C_DIM%- Terminate TriNetra server processes ^(%APP_PORT%/%ALT_PORT%^)%C_RESET%
echo   %C_CYAN%[3]%C_RESET% %C_WHITE%Show in Browser%C_RESET%          %C_DIM%- Launch Globe Hero, Login, or Dharamsala view%C_RESET%
echo   %C_MAGENTA%[4]%C_RESET% %C_WHITE%Restart All Processes%C_RESET%    %C_DIM%- Clean stop + fresh Vite start ^(--force^)%C_RESET%
echo   %C_GREEN%[5]%C_RESET% %C_WHITE%Build ^& Typecheck%C_RESET%        %C_DIM%- Run tsc --noEmit and vite build into dist/%C_RESET%
echo   %C_DIM%[0]%C_RESET% %C_WHITE%Exit%C_RESET%                     %C_DIM%- Close this control console%C_RESET%
echo %C_CYAN%  ----------------------------------------------------------------------------%C_RESET%
echo.
choice /C 123450 /N /M "  Select an option [1-5, 0]: "

if errorlevel 6 goto EXIT_APP
if errorlevel 5 goto BUILD_APP
if errorlevel 4 goto RESTART_ALL
if errorlevel 3 goto SHOW_BROWSER
if errorlevel 2 goto KILL_ALL
if errorlevel 1 goto START_ALL
goto MENU

REM ============================================================================
:DETECT_STATUS
set "ACTIVE_URL="
set "ACTIVE_PIDS="
set "FOUND_PORT="
for /f "tokens=2,5" %%a in ('netstat -ano 2^>nul ^| findstr "LISTENING"') do (
    set "ADDR=%%a"
    if "!ADDR:~-5!"==":%APP_PORT%" (
        set "FOUND_PORT=%APP_PORT%"
        set "ACTIVE_PIDS=!ACTIVE_PIDS! %%b"
    ) else if "!ADDR:~-5!"==":%ALT_PORT%" (
        if not defined FOUND_PORT set "FOUND_PORT=%ALT_PORT%"
        set "ACTIVE_PIDS=!ACTIVE_PIDS! %%b"
    )
)
if defined FOUND_PORT set "ACTIVE_URL=http://localhost:%FOUND_PORT%/"
exit /b 0

REM ============================================================================
:START_ALL
echo.
echo %C_CYAN%  [START]%C_RESET% Checking dependencies and local server status...
if not exist "node_modules\" (
    echo %C_GOLD%  [SETUP]%C_RESET% node_modules missing - running npm install...
    call npm install
    if errorlevel 1 (
        echo %C_RED%  [ERROR]%C_RESET% npm install failed. Check Node.js 20.19+ / 22.12+ and retry.
        pause
        goto MENU
    )
)

call :DETECT_STATUS
if defined ACTIVE_URL (
    echo %C_GREEN%  [READY]%C_RESET% TriNetra server is already running at %C_WHITE%%ACTIVE_URL%%C_RESET%
    ping -n 3 127.0.0.1 >nul
    goto MENU
)

echo %C_GOLD%  [BOOT]%C_RESET% Launching Vite Dev Server on port %APP_PORT%...
start "TriNetra Vite Server" cmd /k "cd /d "%~dp0" && npx vite --port %APP_PORT% --force"

set /a WAIT_TRIES=0
:WAIT_FOR_SERVER
set /a WAIT_TRIES+=1
call :DETECT_STATUS
if defined ACTIVE_URL (
    echo.
    echo %C_BG_GREEN% SUCCESS %C_RESET% %C_GREEN%TriNetra is LIVE at %ACTIVE_URL%%C_RESET%
    ping -n 3 127.0.0.1 >nul
    goto MENU
)
if %WAIT_TRIES% GEQ 15 (
    echo.
    echo %C_GOLD%  [WARN]%C_RESET% Server window started, still initializing. Check "TriNetra Vite Server".
    pause
    goto MENU
)
<nul set /p "=%C_CYAN%.%C_RESET%"
ping -n 2 127.0.0.1 >nul
goto WAIT_FOR_SERVER

REM ============================================================================
:KILL_ALL
echo.
echo %C_RED%  [KILL]%C_RESET% Scanning for running TriNetra processes...
set /a KILLED_COUNT=0

for /f "tokens=2,5" %%a in ('netstat -ano 2^>nul ^| findstr "LISTENING"') do (
    set "ADDR=%%a"
    if "!ADDR:~-5!"==":%APP_PORT%" (
        echo   %C_DIM%- Stopping process on port %APP_PORT% [PID %%b]...%C_RESET%
        taskkill /F /T /PID %%b >nul 2>&1
        set /a KILLED_COUNT+=1
    ) else if "!ADDR:~-5!"==":%ALT_PORT%" (
        echo   %C_DIM%- Stopping process on port %ALT_PORT% [PID %%b]...%C_RESET%
        taskkill /F /T /PID %%b >nul 2>&1
        set /a KILLED_COUNT+=1
    )
)

taskkill /F /FI "WINDOWTITLE eq TriNetra Vite Server*" /T >nul 2>&1

if %KILLED_COUNT% GTR 0 (
    echo %C_GREEN%  [DONE]%C_RESET% Terminated %KILLED_COUNT% listening TriNetra process/es.
) else (
    echo %C_GOLD%  [INFO]%C_RESET% No active TriNetra server processes were found on ports %APP_PORT%/%ALT_PORT%.
)
ping -n 3 127.0.0.1 >nul
goto MENU

REM ============================================================================
:SHOW_BROWSER
echo.
call :DETECT_STATUS
if not defined ACTIVE_URL (
    echo %C_GOLD%  [INFO]%C_RESET% No running server detected. Starting TriNetra first...
    call :START_INLINE
    call :DETECT_STATUS
)
if not defined ACTIVE_URL (
    echo %C_RED%  [ERROR]%C_RESET% Could not detect server URL. Start processes first.
    pause
    goto MENU
)

echo %C_CYAN%  [BROWSER]%C_RESET% Choose target view to open:
echo   %C_GOLD%[1]%C_RESET% Globe Hero Story         %C_DIM%[%ACTIVE_URL%]%C_RESET%
echo   %C_GOLD%[2]%C_RESET% Officer Login ^& Command  %C_DIM%[%ACTIVE_URL%#command-centre]%C_RESET%
echo   %C_GOLD%[3]%C_RESET% Dharamsala Earthquake    %C_DIM%[%ACTIVE_URL%?scenario=dharamsala]%C_RESET%
echo   %C_DIM%[0]%C_RESET% Back to Main Menu
echo.
choice /C 1230 /N /M "  Open view [1-3, 0]: "

if errorlevel 4 goto MENU
if errorlevel 3 (
    start "" "%ACTIVE_URL%?scenario=dharamsala"
    goto BROWSER_OPENED
)
if errorlevel 2 (
    start "" "%ACTIVE_URL%#command-centre"
    goto BROWSER_OPENED
)
if errorlevel 1 (
    start "" "%ACTIVE_URL%"
    goto BROWSER_OPENED
)
goto MENU

:BROWSER_OPENED
echo %C_GREEN%  [OPENED]%C_RESET% Launched default browser!
ping -n 3 127.0.0.1 >nul
goto MENU

:START_INLINE
start "TriNetra Vite Server" cmd /k "cd /d "%~dp0" && npx vite --port %APP_PORT%"
for /L %%i in (1,1,12) do (
    call :DETECT_STATUS
    if defined ACTIVE_URL exit /b 0
    ping -n 2 127.0.0.1 >nul
)
exit /b 0

REM ============================================================================
:RESTART_ALL
echo.
echo %C_MAGENTA%  [RESTART]%C_RESET% Stopping existing processes and launching fresh server...
for /f "tokens=2,5" %%a in ('netstat -ano 2^>nul ^| findstr "LISTENING"') do (
    set "ADDR=%%a"
    if "!ADDR:~-5!"==":%APP_PORT%" taskkill /F /T /PID %%b >nul 2>&1
    if "!ADDR:~-5!"==":%ALT_PORT%" taskkill /F /T /PID %%b >nul 2>&1
)
taskkill /F /FI "WINDOWTITLE eq TriNetra Vite Server*" /T >nul 2>&1
ping -n 2 127.0.0.1 >nul
goto START_ALL

REM ============================================================================
:BUILD_APP
echo.
echo %C_CYAN%  [BUILD]%C_RESET% Running TypeScript check ^& Vite production build...
echo.
call npm run build
echo.
if errorlevel 1 (
    echo %C_BG_RED% BUILD FAILED %C_RESET% %C_RED%Review TypeScript/Vite errors above.%C_RESET%
) else (
    echo %C_BG_GREEN% BUILD PASSED %C_RESET% %C_GREEN%Clean dist/ bundle compiled with 0 errors.%C_RESET%
)
echo.
pause
goto MENU

REM ============================================================================
:EXIT_APP
echo.
echo %C_GOLD%  Goodbye from TriNetra Control Center.%C_RESET%
ping -n 2 127.0.0.1 >nul
exit /b 0
