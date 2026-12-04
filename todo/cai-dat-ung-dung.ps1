# =====================================================
# Tạo lối tắt "Việc cần làm" để dùng như một ứng dụng trên máy tính
# - Có lối tắt trên màn hình Desktop và trong menu Start
# - Bấm vào thì mở trang index.html trong một CỬA SỔ RIÊNG của Edge
#   (chế độ ứng dụng: không có thanh địa chỉ, không có tab)
# Không cài thêm gì vào máy. Muốn gỡ thì chỉ cần xóa 2 lối tắt.
# =====================================================
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# BƯỚC 1: Tìm các tệp của ứng dụng (cùng thư mục với tệp này)
$todoDir = $PSScriptRoot
$page    = Join-Path $todoDir 'index.html'
$icon    = Join-Path $todoDir 'icon.ico'
$url     = ([System.Uri]$page).AbsoluteUri    # ví dụ file:///D:/hoc-claude-code/todo/index.html

# BƯỚC 2: Tìm trình duyệt. Ưu tiên Edge (có sẵn trên Windows), không có thì dùng Chrome
$browsers = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser = $browsers | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) {
  Write-Host 'Không tìm thấy Edge hoặc Chrome trên máy.'
  exit 1
}

# BƯỚC 3: Tạo lối tắt ở Desktop và menu Start
$shell  = New-Object -ComObject WScript.Shell
$places = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')
)
$ErrorActionPreference = 'Stop'    # có lỗi thì dừng lại và báo, không báo "Đã tạo" sai
foreach ($place in $places) {
  # Công cụ tạo lối tắt của Windows không lưu được tên có dấu,
  # nên lưu tạm tên không dấu, rồi đổi tên lại thành "Việc cần làm.lnk"
  $tempPath = Join-Path $place 'viec-can-lam-tam.lnk'
  $path     = Join-Path $place 'Việc cần làm.lnk'
  $lnk  = $shell.CreateShortcut($tempPath)
  $lnk.TargetPath       = $browser
  $lnk.Arguments        = "--app=`"$url`" --window-size=1440,900"   # mở kiểu ứng dụng, cửa sổ đủ rộng cho 3 cột
  $lnk.IconLocation     = "$icon,0"
  $lnk.WorkingDirectory = $todoDir
  $lnk.Description      = 'Việc cần làm - danh sách việc, lịch và đồng hồ Pomodoro'
  $lnk.Save()
  Move-Item -LiteralPath $tempPath -Destination $path -Force
  Write-Host "Đã tạo: $path"
}
Write-Host ''
Write-Host 'Xong! Bấm đúp biểu tượng "Việc cần làm" trên Desktop để mở ứng dụng.'
