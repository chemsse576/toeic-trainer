@echo off
cd /d "%~dp0"
where node >/dev/null 2>/dev/null || (echo Node.js est requis : https://nodejs.org ^& pause ^& exit /b 1)
start "" http://localhost:8787
node tools\serve.cjs 8787
