@echo off
if not defined JAVA_HOME if exist "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot" set "JAVA_HOME=C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot"
if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"
cd /d "%~dp0"
call gradlew.bat assembleRelease
if errorlevel 1 exit /b %errorlevel%
if not exist "%~dp0..\..\..\ejecutables" mkdir "%~dp0..\..\..\ejecutables"
if exist "app\build\outputs\apk\release\app-release.apk" (
    copy /y "app\build\outputs\apk\release\app-release.apk" "%~dp0..\..\..\ejecutables\aurora-music-player.apk"
)
