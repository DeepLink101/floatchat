Write-Host "Stopping any processes on port 5000..." -ForegroundColor Yellow
Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue | ForEach-Object {
    $processId = $_.OwningProcess
    Write-Host "Killing process $processId" -ForegroundColor Red
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
}

Write-Host "Waiting 3 seconds..." -ForegroundColor Yellow
Start-Sleep -Seconds 3

Write-Host "Starting FloatChat server..." -ForegroundColor Green
npm run dev
