Write-Host "=== Serial ports ==="
$ports = [System.IO.Ports.SerialPort]::GetPortNames()
if ($ports.Count -eq 0) { Write-Host "(none)" } else { $ports }

Write-Host ""
Write-Host "=== USB / serial PnP devices ==="
Get-CimInstance Win32_PnPEntity |
  Where-Object { $_.Name -match 'COM|USB|Serial|CH3|CH9|CP21|FTDI|ESP|Unknown|Composite|CDC' } |
  Select-Object Name, DeviceID, Status |
  Format-Table -AutoSize | Out-String -Width 220

Write-Host "=== Problem devices (yellow !) ==="
Get-CimInstance Win32_PnPEntity |
  Where-Object { $_.ConfigManagerErrorCode -ne 0 } |
  Select-Object Name, DeviceID, ConfigManagerErrorCode |
  Format-Table -AutoSize | Out-String -Width 220
