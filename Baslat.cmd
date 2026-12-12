@echo off
cd /d "%~dp0"
echo Quizoo V2 - Yerel onizleme
where node >nul 2>&1
if errorlevel 1 goto prerequisite
node -e "process.exit(Number(process.versions.node.split('.')[0]) < 22 ? 1 : 0)"
if errorlevel 1 goto prerequisite
docker info --format "{{.ServerVersion}}" >nul 2>&1
if errorlevel 1 goto prerequisite
call npx --offline --yes supabase status >nul 2>&1
if errorlevel 1 (
  call npx --offline --yes supabase start
  if errorlevel 1 goto failed
)
call npx --offline --yes supabase migration up --local
if errorlevel 1 goto failed
echo Tarayicida http://127.0.0.1:3000/ adresini acin.
node serve-local.mjs
if errorlevel 1 goto failed
exit /b 0
:prerequisite
echo Mevcut Node.js 22+ ve Docker Desktop kurulumlarinizi kontrol edin.
:failed
echo Acik olan eski Quizoo baslaticisini kapatin ve Docker Desktop'i kontrol edin.
pause
exit /b 1
