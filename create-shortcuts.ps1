$desktop = [Environment]::GetFolderPath('Desktop')
$wsh = New-Object -ComObject WScript.Shell

# App shortcut -> root project /app on port 3000 (same server serves site, one server suffices)
$appLnk = $wsh.CreateShortcut("$desktop\FrostX - App.lnk")
$appLnk.TargetPath = "http://localhost:3000/app"
$appLnk.Description = "FrostX App - تطبيق FrostX"
$appLnk.Save()

# Commercial site shortcut -> Arabic homepage
$siteLnk = $wsh.CreateShortcut("$desktop\FrostX - Commercial Site.lnk")
$siteLnk.TargetPath = "http://localhost:3000/ar"
$siteLnk.Description = "FrostX Commercial Site - الموقع التجاري"
$siteLnk.Save()

Write-Output "Desktop: $desktop"
Get-ChildItem $desktop -Filter "FrostX*.lnk" | Select-Object Name, Length, LastWriteTime | Format-Table -AutoSize | Out-String -Width 200
Write-Output "Done"
