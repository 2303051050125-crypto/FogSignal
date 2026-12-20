# Helper script to run FogSignal Backend & Frontend locally on Windows PowerShell
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "Starting FogSignal Backend (127.0.0.1:8000) and Frontend (127.0.0.1:5173)..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"
