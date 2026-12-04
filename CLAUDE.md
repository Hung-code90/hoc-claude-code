# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Về tôi
- Người mới học lập trình: giải thích từng bước thật đơn giản (như cho học sinh lớp 6).
- Luôn trả lời bằng tiếng Việt.
- Làm xong tính năng nào thì kèm hướng dẫn tự kiểm tra từng bước.

## Danh sách file
- `pomodoro/index.html`: khung trang đồng hồ (nút chế độ, số giờ, nút điều khiển, ô cài đặt).
- `pomodoro/style.css`: màu nền theo chế độ, chữ to, khung giữa màn hình.
- `pomodoro/script.js`: đếm ngược, đổi chế độ, tiếng bíp, nghỉ dài sau 4 phiên, cài số phút.
- `todo/index.html`: bố cục 3 cột `.layout` = `#side-panel` (Lịch) | `main.card` (việc cần làm) | `#pomo-panel` (Pomodoro).
- `todo/style.css`: trang trí; cột rộng cố định; chuông nháy đỏ; thu gọn khi < 720px; 3 cỡ: ≥ 1360px = Lịch dính liền khung việc + cột Pomodoro; 1000–1359px = Lịch vẫn dính liền, Pomodoro thành ngăn kéo bên phải; < 1000px = chỉ hiện tờ ghi chú việc gấp `#note-view`.
- `todo/script.js`: thêm/tích/xóa, loại + ưu tiên, giờ, hạn chót, theo ngày, tag + ghi chú (khung chi tiết), loại sửa được (`categories`, mục ⚙️ Cài đặt), lọc theo tag, localStorage + file mặc định tự lưu (tay cầm cất trong IndexedDB) + bản riêng; file `{ app, version: 2, savedAt, categories, todos }`, lịch tháng, đồng hồ Pomodoro (biến/hàm có tiền tố `pomo`).
- `todo/icon.png`, `todo/icon.ico`: biểu tượng ứng dụng (ô vuông tím xanh + dấu tích trắng), vẽ bằng Python thuần.
- `todo/cai-dat-ung-dung.bat` → chạy `cai-dat-ung-dung.ps1`: tạo lối tắt "Việc cần làm" (Desktop + Start) mở `index.html` bằng Edge `--app` (cửa sổ riêng như ứng dụng).
- `.claude/launch.json`: máy chủ xem thử, `pomodoro` cổng 8123, `todo` cổng 8124.
- `.gitignore`: bỏ qua `.claude/settings.local.json`.

## Quy ước
- **Mỗi bài chỉ 1 trang HTML** (`index.html`), kèm `style.css` và `script.js`. Không thư viện, framework hay npm.
- **Màu**:
  - Pomodoro: đỏ cam `#d9534f` (làm việc), xanh lá `#3a9d6b` (nghỉ ngắn), xanh dương `#3b7bbf` (nghỉ dài).
  - Todo: nền trang xám tím nhạt `#eef0f8`, điểm nhấn tím xanh `#5b6ee1`, xanh lá `#3a9d6b` = đã xong, đỏ `#d9534f` = chưa xong / quá hạn. Chữ xám `#333` / `#777` / `#999`, viền `#ddd`.
- **Đặt tên**: id và class viết `kebab-case` (`add-form`, `todo-list`). Biến JS viết `camelCase`. Hằng số viết HOA (`STORAGE_KEY`, `DEFAULT_CATEGORIES`). Biến phần tử thêm đuôi `El`/`Btn` (`countEl`, `saveBtn`). Dùng `data-*` để nút báo cho JS biết nó là gì (`data-mode`, `data-filter`).
- Chú thích tiếng Việt, chia JS thành `// BƯỚC 1, 2, 3…`. Dùng `function () {}`, `forEach`, `filter` cho dễ đọc.
- Todo: sửa mảng `todos` → `save()` → `render()` (vẽ lại cả danh sách). Chữ người dùng nhập gán bằng `textContent`.
- Tôi hay yêu cầu "không thay đổi giao diện". Bắt buộc phải đổi thì đổi ít nhất có thể và nói rõ.

## Lỗi từng gặp và cách tránh
- Mở `file://` trong khung trình duyệt của app thì CSS/JS không chạy → dùng `preview_start` với tên trong `launch.json`.
- PowerShell / Terminal báo `EPERM` / `Access is denied` → không tự chạy lệnh, đưa lệnh `git` để tôi tự chạy.
- `git commit` báo "Author identity unknown" → chạy `git config --global user.name` / `user.email` trước.
- Dán nhầm chữ vào HTML thì chữ hiện lên trang → sửa xong xem lại cả tệp.
- Nút chạy sai chế độ do `data-mode` không khớp chữ trên nút → kiểm tra `data-*` khớp với nhãn.
- Phần tử có `display: flex` thì thuộc tính `hidden` mất tác dụng → thêm `#id[hidden] { display: none; }`.
- Thêm cột làm tên việc bị ép còn vài chữ một dòng → đo độ rộng; nới khung + `@media (max-width: 720px)`.
- Thêm khoảng đệm cho `.layout` làm trang tràn ngang trên màn hình hẹp → so `scrollWidth` với `clientWidth`; < 720px bỏ đệm.
- Gọi `render()` khi đang chỉnh ô giờ thì mất con trỏ → `setDeadline()` chỉ lưu và cập nhật chuông.
- Việc cũ trong localStorage thiếu trường mới → luôn có giá trị dự phòng (`getDate()`, `todo.category || DEFAULT_CATEGORY`).
- Thử nghiệm làm mất việc thật của tôi → sao lưu `localStorage.getItem('todos')` trước, thử xong trả lại.
- Khung trình duyệt của app có thể bị xóa sạch `localStorage` khi khởi động lại → dữ liệu thật nằm ở trình duyệt tôi tự mở, không phải ở khung này. Muốn giữ lâu dài thì dùng file `todo-data.json`.
- Khung trình duyệt của app không có `showSaveFilePicker` → chỉ thử được cách dự phòng (tải về / chọn file). Tự lưu vào file chỉ chạy trên Chrome / Edge thật. Thử logic file mặc định bằng tay cầm giả (`getFile`, `createWritable`).
- Tạo lối tắt bằng `WScript.Shell` với tên có dấu báo "Unable to save shortcut" → lưu tên không dấu rồi `Move-Item` đổi tên. Tệp `.ps1` có chữ Việt phải lưu UTF-8 có BOM.
- Ngăn kéo `position: fixed` (top 0, bottom 0) bị ngắn lại vì còn `align-self: flex-start` (phần tử fixed trong flex vẫn nghe align-self) → chỉ đặt align-self ở cỡ ≥ 1360px.
- Khung việc không co lại khi cửa sổ hẹp (tràn ngang) → `.layout { max-width: 100% }` + `.card { min-width: 0 }`.
- Chèn code JS bằng Python heredoc làm `
` trong chuỗi thành xuống dòng thật → JS báo `SyntaxError`, cả trang chết. Sửa xong luôn tải lại trang và xem console.
- Thêm nút vào góc phải khung làm nút đè lên tiêu đề trên điện thoại → `@media (max-width: 560px)` đẩy `h1` xuống.

## Tiến độ
**Đã làm hôm nay (02/12/2026)**
- Pomodoro: đếm ngược 3 chế độ, tự chuyển chế độ, tiếng bíp, đếm 🍅, ô cài số phút, nghỉ dài sau 4 phiên (khóa nút, nhắc đi lại). Tập tìm lỗi `data-mode` (đã tự sửa).
- Todo: thêm/tích/xóa/lọc, lưu localStorage, giờ bắt đầu và kết thúc, loại (sổ xuống) + tự xếp theo ưu tiên (Công việc → Học tập → Việc nhà → Sức khỏe → Khác), xem theo ngày + tóm tắt (số chưa xong tô đỏ), nút Lưu, hạn chót + chuông nháy đỏ, chuyển việc chưa xong sang ngày khác.
- Git: khởi tạo, khai báo tên và email, có `.gitignore`, đã commit đến "Viết lại CLAUDE.md theo 5 mục".
- CLAUDE.md viết lại theo 5 mục.

**04/12/2026**
- Đã xóa dòng thừa `3:28 PM 12/2/2026` trong `pomodoro/index.html`.
- Todo: việc đã tích xong bị khóa (không bỏ tích, không đổi Loại và Hạn; tích thì hỏi lại bằng `confirm`). Thêm cột "Chuyển" có ô tích tím xanh riêng (`moveSelection`, không lưu). Nút ➡️ Chuyển chỉ chuyển các việc đã chọn. Khung rộng 720px.
- Todo: side panel "📅 Lịch" (lịch tháng có chấm đỏ/xanh, bấm ngày nào cũng xem được kể cả tương lai; danh sách ngày Sắp tới / Hôm nay / Đã qua). File dữ liệu `todo-data.json`: "Lưu ra file" / "Mở file"; Chrome/Edge tự ghi vào file sau mỗi thay đổi.
- Todo: gắn đồng hồ Pomodoro vào cột phải (nút ⏱ góc phải khung, đóng panel vẫn chạy, nút hiện số phút còn lại). Bố cục 3 cột cân nhau, `isDrawerMode()` khớp với `@media (max-width: 1359px)`.
- Todo: bỏ dòng tóm tắt `#day-summary` (trùng ô chọn ngày). Pomodoro: nút chế độ chỉ báo, không đổi chế độ (chỉ tự chuyển khi hết giờ); hết nghỉ ngắn thì chờ bấm Bắt đầu. Thêm loại 🤝 Gặp khách hàng (ưu tiên 1.5, `warnBefore: 30` → chuông nháy đỏ trước hạn 30 phút).
- Todo: tag `TAGS` (`myDay`, `important`, `planned` — trường true/false của việc) + ngôi sao ⭐ bên phải tên việc; ô tích hoàn thành tròn (`.done-check`, `appearance: none`); bấm tên việc mở `<dialog id="detail-dialog">` (sửa tên, xem thông tin, bật tag, ghi chú `todo.note`). Việc đã xong chỉ sửa được ghi chú.
- Todo: lịch tự hiện khi mở trang (màn hình ≥ 1360px), nút 📅 để ẩn. Danh sách tag dưới lịch có số đếm, bấm để lọc (`tagFilter`), việc mới thêm khi đang lọc tự mang tag đó. Nút ⚙️ (góc phải) mở `#setup-dialog`: thêm/sửa/xóa loại, ▲▼ đổi ưu tiên (thứ tự mảng = ưu tiên), ⏰ phút báo trước. File mặc định: chọn 1 lần, tự lưu liên tục, mở trang đọc trước tiên (chưa có quyền thì bấm 1 nút cho phép). "Lưu bản riêng" / "Mở bản riêng" với biểu tượng SVG.
- Todo: giao diện mới — nền trang sáng `#eef0f8`, bóng nhẹ; Lịch + khung việc liền 1 khối (màn hình rộng); dòng việc cao hơn (padding 14px); chuông thành nhãn "🔔 giờ" dưới tên việc (bỏ cột chuông); nút Lưu có biểu tượng SVG, bấm thì xanh lá "Đã lưu ✓".
- Todo: đóng gói như ứng dụng desktop: biểu tượng riêng + lối tắt Edge chế độ ứng dụng (Edge là trình duyệt mặc định, dữ liệu thật ở đó). Đã tạo lối tắt trên máy.
- Todo: 3 cỡ cửa sổ (Lịch không còn đè lên khung việc). Cửa sổ < 1000px: tờ ghi chú "📌 Việc gấp" — việc hôm nay chưa xong còn dưới `URGENT_MINUTES` (60) phút tới hạn hoặc quá hạn (đỏ nháy), tích xong được, bấm tên mở chi tiết, tự cập nhật mỗi 10 giây. `isDrawerMode()` giờ chỉ dùng cho Pomodoro.
- Todo: nút thu nhỏ (giữa ⏱ và ⚙️) → `window.resizeTo/moveTo` còn 1/4 bề ngang, cao hết màn hình, sát mép phải (tự hiện tờ ghi chú); nút ⤢ trên tờ ghi chú phóng to về cỡ cũ (nhớ trong localStorage `windowBeforeMini`). Chỉ chạy trong cửa sổ ứng dụng (lối tắt Desktop), tab thường thì báo hướng dẫn.

**Việc tiếp theo**
- Thử file mặc định (chọn, tự lưu, mở lại trang tự đọc) và Lưu/Mở bản riêng trên Chrome hoặc Edge thật (khung trình duyệt của app không thử được).
- Kiểm tra lại chuông tự chuyển sang nháy đỏ khi tới giờ hạn (chưa ai ngồi chờ thử).
- Làm rõ quy ước "chỉ 1 file HTML": giữ 3 tệp như hiện tại hay gộp CSS/JS vào `index.html`.
- Gợi ý: lưu cài đặt số phút Pomodoro vào localStorage; đưa trang lên mạng (Netlify Drop / Artifact).
