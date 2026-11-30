# tars_bat24_ligne.ps1 - battery runner for variant M (La Ligne du temps).
# Same contract as bat23: pull main, serve kit_peda on :8911, run the battery,
# log everything to C:\temp\kallees\verif24.log, EXIT line appended. ASCII only.
Set-Location D:\GT_conflits
$env:PATH += ";C:\Users\khadi\AppData\Local\hermes\tools\git-2.53.0+3-win32-x64\cmd"
git pull --ff-only origin main | Select-Object -Last 1
git rev-parse --short HEAD
$env:POC_BASE = "http://localhost:8911/frise"
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\GT_conflits\.runtime\ms-playwright"
if ($env:K_GL -eq "") { $env:K_GL = "gpu" }
$s = Start-Process -PassThru -WindowStyle Hidden -FilePath D:\GT_conflits\.runtime\node\node.exe -ArgumentList "D:\GT_conflits\kit_peda\scripts\tars_serve.mjs","8911" -WorkingDirectory D:\GT_conflits\kit_peda
Start-Sleep 3
& D:\GT_conflits\.runtime\node\node.exe D:\GT_conflits\kit_peda\scripts\verif_ligne.mjs *> C:\temp\kallees\verif24.log
"EXIT=$LASTEXITCODE" | Out-File -Append C:\temp\kallees\verif24.log
Stop-Process -Id $s.Id -Force -ErrorAction SilentlyContinue
(Get-Content C:\temp\kallees\verif24.log | Select-Object -Last 17)
"BATTERY_DONE"
