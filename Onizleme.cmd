@echo off
cd /d "%~dp0"
echo Quizoo - statik onizleme - http://127.0.0.1:4190/
node serve-local.mjs --static
pause
