$ErrorActionPreference = 'Continue'
Write-Output "=== processes ==="
Get-Process | Where-Object { $_.ProcessName -match 'arduino|serial|node|bun|chrome|edge|arduino-cli' } | Select-Object Id,ProcessName,MainWindowTitle | Format-Table -AutoSize | Out-String | Write-Output

Write-Output "=== serial capture COM3 115200 for 12s ==="
$port = New-Object System.IO.Ports.SerialPort('COM3',115200)
$port.ReadTimeout = 500
$port.DtrEnable = $true
$port.RtsEnable = $true
try {
  $port.Open()
  $deadline = (Get-Date).AddSeconds(12)
  $buf = ''
  while ((Get-Date) -lt $deadline) {
    try {
      $chunk = $port.ReadExisting()
      if ($chunk) { $buf += $chunk; Write-Output $chunk }
    } catch {}
    Start-Sleep -Milliseconds 200
  }
  $port.Close()
  Write-Output "=== end, total chars: $($buf.Length) ==="
} catch {
  Write-Output "SERIAL OPEN FAILED: $($_.Exception.Message)"
}
