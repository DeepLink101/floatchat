@echo off
echo Stopping any processes on port 5000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5000') do (
    echo Killing process %%a
    taskkill /F /PID %%a >nul 2>&1
)
echo Waiting 2 seconds...
timeout /t 2 /nobreak >nul
echo Starting FloatChat server...
npm run dev
