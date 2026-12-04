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
- `todo/style.css`: trang trí; cột rộng cố định; khối cuối `@media (max-width: 999px) and (pointer: coarse)` = ĐIỆN THOẠI (hiện lại danh sách, Lịch/Pomodoro thành ngăn kéo `position: fixed`, mỗi việc xếp 2 hàng, ẩn nút thu nhỏ, nút 🎤 tròn to nổi giữa đáy màn hình `body > .voice-btn` — JS chuyển `#voice-btn` ra `<body>` khi `isPhone()` vì `.card` có `container-type` làm `position: fixed` không dính màn hình); chuông nháy đỏ; thu gọn khi < 720px; 3 cỡ: ≥ 1360px = Lịch dính liền khung việc + cột Pomodoro; 1000–1359px = Lịch vẫn dính liền, Pomodoro là cột hẹp 250px đứng cạnh (khung việc co lại, `@container card` thu gọn cột phụ, < 520px ẩn 2 cột giờ); < 1000px = chỉ hiện tờ ghi chú việc gấp `#note-view` (có đồng hồ Pomodoro thu gọn `#note-pomo`).
- `todo/script.js`: thêm/tích/xóa, loại + ưu tiên, giờ, hạn chót, theo ngày, tag + ghi chú (khung chi tiết), loại sửa được (`categories`, mục ⚙️ Cài đặt), lọc theo tag, localStorage + file mặc định tự lưu (tay cầm cất trong IndexedDB) + bản riêng; file `{ app, version: 2, savedAt, categories, todos }`, lịch tháng có tô ngày lễ Việt Nam (`holidaysOfYear`, đổi âm → dương bằng các hàm tiền tố `lunar`), đồng hồ Pomodoro (biến/hàm có tiền tố `pomo`).
- `todo/script.js` (tiếp): nhập bằng giọng nói (hàm tiền tố `voice`, nút 🎤 `#voice-btn`, `voiceParse(câu, mãNgàyHômNay)` tách ngày/giờ hạn/⭐), đồng bộ Firebase (hàm tiền tố `sync`, mục ☁️ trong ⚙️ Cài đặt, hằng `FIREBASE_CONFIG`), `isPhone()` khớp media điện thoại.
- `todo/manifest.webmanifest`, `todo/sw.js`, `todo/icon-192.png`, `todo/icon-512.png`: phần "app web" (PWA) để cài lên điện thoại; `sw.js` cất sẵn tệp kiểu mạng trước, kho sau (đổi `CACHE_NAME` khi muốn xóa kho cũ; thêm tệp mới vào trang thì thêm vào `APP_FILES`).
- `todo/HUONG-DAN-DIEN-THOAI.md`: hướng dẫn tạo Firebase, đưa lên GitHub Pages, cài trên Android, dùng 🎤, kèm các bước tự kiểm tra.
- `todo/fonts/roboto-*.woff2`: font Roboto (latin, latin-ext, vietnamese; 1 tệp đủ độ đậm 100–900) tải từ Google Fonts, khai báo `@font-face` ở đầu `style.css`.
- `todo/icon.png`, `todo/icon.ico`: biểu tượng ứng dụng (ô vuông tím xanh + dấu tích trắng), vẽ bằng Python thuần.
- `todo/cai-dat-ung-dung.bat` → chạy `cai-dat-ung-dung.ps1`: tạo lối tắt "Việc cần làm" (Desktop + Start) mở `index.html` bằng Edge `--app` (cửa sổ riêng như ứng dụng).
- `.claude/launch.json`: máy chủ xem thử, `pomodoro` cổng 8123, `todo` cổng 8124.
- `.gitignore`: bỏ qua `.claude/settings.local.json` và dữ liệu thật `todo/todo-data.json`, `todo/todo-ban-rieng_*.json` (kho GitHub công khai).

## Chạy và kiểm tra
- Không có build, lint hay test tự động. Trang tĩnh, mở thẳng là chạy.
- Xem thử trong app: `preview_start` tên `todo` (cổng 8124) hoặc `pomodoro` (cổng 8123); bên dưới là `python -m http.server <cổng> --directory <thư mục>`.
- Sửa xong: tải lại trang → `read_console_messages` (không được có lỗi) → thử bằng `javascript_tool` (hàm và biến ở cấp ngoài cùng của `script.js` gọi được trực tiếp, ví dụ `render()`, `todos`, `selectedDate`) → chụp màn hình.
- Thử cỡ cửa sổ bằng `resize_window`: 1400 (3 cột), 1024 (cỡ vừa), 900 (chuột → tờ ghi chú), `preset: mobile` (chạm → giao diện điện thoại). Lưu ý: mọi cỡ < 768 đều giả lập điện thoại cảm ứng, nên tờ ghi chú phải thử ở 768–999. Xong nhớ đặt lại `preset: desktop`.
- Giọng nói: khung xem thử không có micro → thử `voiceParse('Gọi khách lúc 3 giờ chiều ngày mai', '2026-12-04')` và `voiceFinish('...')`.
- Đưa bản mới lên điện thoại: commit → tôi tự chạy `git push` → GitHub Pages cập nhật sau khoảng 1 phút → đóng hẳn app rồi mở lại (máy tính bấm F5). Kiểm tra bản trên mạng: `curl https://hung-code90.github.io/hoc-claude-code/todo/script.js` có chứa hàm mới.
- Đồng bộ: không có mật khẩu của tôi nên Claude không tự đăng nhập được → thử bằng tin giả `syncHandleChange('/', { todos: {...} }, 'put')` / `('/', { 'todos/<id>': {...} }, 'patch')`, đặt tạm `syncAuth = {...}`; thử gửi bằng `fetch` giả. Thử xong trả lại `todos`, `categories`, xóa `syncState`, `syncAuth` trong localStorage.

## Kiến trúc Todo (`todo/script.js`)
- **Một việc** = `{ id, text, done, startedAt, finishedAt, category, date ('YYYY-MM-DD'), deadline ('HH:mm' | null), myDay, important, planned, note, alarmMuted }`. `id` = `Date.now()` lúc thêm. Trường mới phải có giá trị dự phòng khi đọc.
- **Trạng thái** nằm ở biến toàn cục cấp ngoài cùng (`todos`, `categories`, `selectedDate`, `filter`, `tagFilter`, `pomo*`…). Không có module hay lớp (class).
- **Luồng dữ liệu**: thao tác → sửa `todos` → `save()` → `render()`. `save()` ghi localStorage (`todos`, `categories`) rồi `scheduleFileWrite()` (gộp 0,3 giây, ghi ra file mặc định nếu đã nối). Tay cầm (handle) file cất trong IndexedDB; mở trang thì `initDefaultFile()` đọc file trước, file thắng localStorage (`useLoadedData`) — TRỪ KHI đã đăng nhập ☁️ đồng bộ: lúc đó kho Firebase là bản chính, file chỉ được ghi ra làm bản sao lưu.
- **`render()` vẽ lại tất cả**: danh sách, ô chọn ngày, chuông, panel Lịch (lịch + 4 ô tag + danh sách ngày) và tờ ghi chú `renderNote()`. Ngoại lệ cố ý: đổi giờ hạn và tắt chuông chỉ gọi `updateBells()` để không mất con trỏ.
- **Hẹn giờ chạy nền** (BƯỚC 7): `updateBells` và `renderNote` mỗi 10 giây, `checkAlarm` mỗi 2 giây (tiếng tít tít; chỉ phát được sau lần bấm đầu tiên vào trang), `pomoTick` mỗi giây khi đồng hồ chạy.
- **Đồng bộ Firebase** (REST, không SDK): đăng nhập `accounts:signInWithPassword` → `idToken` 1 giờ, gia hạn bằng `refreshToken` (cất ở `syncAuth`, KHÔNG cất mật khẩu). Kho: `users/<uid>/todos/<id>` và `users/<uid>/categories = { list, updatedAt }`. `save()` gọi `syncStamp()` = CHỖ DUY NHẤT đánh dấu thay đổi: so với bản chụp `syncState.snapshot` → việc đổi có `updatedAt = now`, việc biến mất thành bia mộ `{ id, deleted: true, updatedAt }`, cho vào hàng chờ `syncState.pending` (cất localStorage `syncState`). `syncUpload()` gom 1 giây, `PATCH users/<uid>.json` một lần. Nhận về bằng `EventSource` (sự kiện `put`/`patch`) → `syncMerge()`: `updatedAt` mới hơn thắng. Đường nghe hay đứt im lặng (app chạy nền, vé hết hạn) nên có 4 lớp tự nối lại: `visibilitychange` (mở lại app), `syncWatchdog()` mỗi 20 giây (quá 75 giây không có tin, kể cả `keep-alive`), `syncRenewTimer` trước khi vé hết hạn, và thử lại sau 10 giây khi nối lỗi; `syncConnectCount` chặn 2 lần nối chồng nhau. Dữ liệu nhận về vẽ bằng `renderSoon()` (đang gõ trong danh sách / mở hộp thoại thì chờ). Firebase bỏ ô `null` → `syncNormalize()` điền lại. `syncInit()` phải chạy trước `save()` đầu tiên. Lối tắt Edge `file://` và app cài từ GitHub Pages là 2 "trang khác nhau": localStorage riêng, phải đăng nhập riêng (Firebase cho phép cả hai, đã kiểm tra CORS).
- **Bảo mật Firebase**: `apiKey` trong `FIREBASE_CONFIG` CÔNG KHAI theo thiết kế của Firebase (GitHub báo "Secrets detected / Google API Key" là bình thường, đổi key không giúp gì vì key mới vẫn phải nằm trong code). Bảo vệ thật = mật khẩu + Rules `users/$uid` chỉ chủ đọc/ghi. Nên làm thêm: tắt "Enable create (sign-up)" trong Authentication → Settings, giới hạn key chỉ Identity Toolkit API + Token Service API (KHÔNG giới hạn theo trang web vì lối tắt `file://` sẽ hỏng).
- **Quên mật khẩu**: app chưa có nút. Cách lấy lại: Firebase Console → Authentication → Users → ⋮ → Reset password (gửi thư); email không thật thì xóa tài khoản, Add user lại (đổi `uid`, dữ liệu trên máy sẽ được gửi lên tài khoản mới khi đăng nhập). Đăng nhập rồi thì app nhớ mãi (`refreshToken`) — đừng bấm Đăng xuất khi chưa nhớ mật khẩu.
- **Giọng nói**: `voiceStart()` dùng `webkitSpeechRecognition` `vi-VN`; nói xong `voiceFinish()` → `voiceParse()` → `addTodo(text, { date, deadline, important })`. "3 giờ" không nói buổi = 15:00; chữ "mai" chỉ hiểu là ngày mai khi viết thường ở cuối câu (tên "Mai" viết hoa).
- **Pomodoro chỉ có MỘT bộ đếm**; `pomoRender()` vẽ ra cả panel lớn, nút ⏱ trên khung, tiêu đề tab và đồng hồ thu gọn `#note-pomo`. Nút của bản thu gọn chỉ gọi `.click()` nút của panel lớn.
- **Mốc độ rộng** của cửa sổ: 1360 / 1000 / 720px nằm trong `@media` của CSS; `isDrawerMode()` trong JS phải khớp mốc 1359px. Cột phụ của khung việc co theo `@container card`, không theo cửa sổ.
- **Điện thoại** = `(max-width: 999px) and (pointer: coarse)` trong CSS và `isPhone()` trong JS (phải khớp). Điện thoại không tự mở Lịch lúc đầu, mở ngăn kéo này thì đóng ngăn kéo kia, chọn ngày xong tự cất Lịch.
- Các phần tử nằm ngoài `.layout` (`#note-view` và các `<dialog>`: chi tiết, cài đặt có mục File dữ liệu, chuyển ngày) nên không bị ẩn theo cỡ cửa sổ.

## Quy ước
- **Mỗi bài chỉ 1 trang HTML** (`index.html`), kèm `style.css` và `script.js`. Không thư viện, framework hay npm. Ngoại lệ đã thống nhất: Todo có thêm `manifest.webmanifest` + `sw.js` (bắt buộc để cài app điện thoại). Firebase gọi bằng `fetch` / `EventSource`, không dùng SDK.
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
- Chèn code JS bằng Python heredoc làm `\n` trong chuỗi thành xuống dòng thật → JS báo `SyntaxError`, cả trang chết. Sửa xong luôn tải lại trang và xem console.
- Thêm nút vào góc phải khung làm nút đè lên tiêu đề trên điện thoại → `@media (max-width: 560px)` đẩy `h1` xuống.
- Đồng bộ "không chạy" giữa điện thoại và máy tính: máy tính đọc file mặc định `todo-data.json` (cũ) SAU khi đã nhận việc mới từ kho → file đè lên danh sách, việc từ điện thoại biến mất và `syncStamp()` gửi bia mộ xóa nó lên kho → khi đã đăng nhập ☁️, `useDefaultFile()` không lấy dữ liệu file nữa, chỉ ghi ra file làm bản sao lưu. Luật chung: mọi chỗ THAY cả danh sách (`useLoadedData`) đều thắng kho vì được đóng dấu giờ mới — chỉ dùng khi người dùng chủ động chọn.
- `read_console_messages` KHÔNG báo lỗi cú pháp của `script.js` (trang chết im lặng, hàm thành `undefined`) → sau khi sửa kiểm tra `typeof <hàm mới>` hoặc `new Function(await (await fetch('script.js')).text())`.
- Khung xem thử giữ `script.js` / `style.css` cũ trong bộ nhớ đệm → `await fetch('script.js', { cache: 'reload' })` rồi mới `location.reload()`.
- `preview_start todo` báo đổi sang cổng khác (8124 bận vì phiên khác đang chạy) nhưng `launch.json` ghi cứng 8124 nên máy chủ mới không chạy → mở thẳng `http://localhost:8124` (cùng thư mục).

## Tiến độ
**02/12/2026 (tóm tắt)**
- Pomodoro: đếm ngược 3 chế độ, tự chuyển chế độ, tiếng bíp, đếm 🍅, cài số phút, nghỉ dài sau 4 phiên.
- Todo bản đầu: thêm/tích/xóa/lọc, localStorage, giờ bắt đầu–kết thúc, loại + xếp theo ưu tiên, xem theo ngày, hạn chót + chuông.
- Git: đã khởi tạo, có `.gitignore`; CLAUDE.md viết theo các mục.

**04/12/2026 (tóm tắt)**
- Việc đã xong bị khóa (chỉ sửa ghi chú); tích xong thì hỏi lại.
- Panel 📅 Lịch: lịch tháng có chấm đỏ/xanh, danh sách ngày Sắp tới / Hôm nay / Đã qua, 4 ô tag lọc việc.
- Tag ☀️ ⭐ 📅 + ngôi sao, ô tích tròn, khung chi tiết có ghi chú; loại sửa được trong ⚙️ Cài đặt (loại 🤝 Gặp khách hàng báo trước 30 phút).
- Dữ liệu: file mặc định tự lưu + Lưu/Mở bản riêng, nằm trong ⚙️ Cài đặt.
- Pomodoro gắn vào trang Todo (cột phải; cửa sổ vừa thì thành cột hẹp, không đè lên việc).
- Ứng dụng desktop: biểu tượng riêng + lối tắt Edge `--app`; nút thu nhỏ còn 1/4 màn hình → tờ ghi chú "📌 Việc gấp" có đồng hồ Pomodoro thu gọn.
- Chuyển ngày: nút mũi tên ➜ mở hộp chọn ngày + hạn mới + OK.
- Chuông quá hạn: nháy đỏ + kêu "tít tít"; bấm chuông thì tắt tiếng hẳn, vẫn nháy.
- Giao diện: nền sáng, Lịch dính liền khung việc, font Roboto (tệp trong `todo/fonts/`), dấu tròn xanh/đỏ thay ✅ ❌ ✓.
- CLAUDE.md: thêm mục "Chạy và kiểm tra", "Kiến trúc Todo"; gom gọn mục Tiến độ. Đã commit toàn bộ Todo.
- Lịch tháng tô màu cam các ngày lễ Việt Nam: 1/1, 30/4, 1/5, 2/9 (`VN_HOLIDAYS_SOLAR`) + Tết (giao thừa → mùng 3) và Giỗ Tổ 10/3 âm, tự tính cho mọi năm (đã đối chiếu Tết 2024–2027, Giỗ Tổ 2023/2025/2026). Rê chuột vào ngày thấy tên lễ. Chưa tính ngày nghỉ bù / ngày nghỉ thêm do Chính phủ công bố từng năm (nghỉ Tết dài hơn, ngày liền kề 2/9).

**04/12/2026 (chiều)**
- App điện thoại (PWA): manifest + `sw.js` + icon 192/512; giao diện điện thoại riêng (chạm tay), máy tính thu nhỏ vẫn là tờ ghi chú. Đã cài lên Android.
- Nút 🎤 nói để thêm việc, tự hiểu ngày / giờ hạn / "quan trọng" (đã thử ~25 câu mẫu bằng `voiceParse`). Trên điện thoại nút 🎤 tròn to nổi giữa đáy màn hình.
- Đồng bộ Firebase: dự án `first-todo-project-3d068`, kho Singapore `asia-southeast1`; Email/Password bật, người chưa đăng nhập bị chặn (401). Tôi đã đăng nhập thật trên Edge + điện thoại; lần đầu báo chạy tốt, sau đó báo không đồng bộ → sửa 2 lỗi: tự nối lại đường nghe khi đứt im lặng (`55a789a`) và file mặc định đè lên dữ liệu đồng bộ rồi gửi lệnh xóa (`48b0c52`, nguyên nhân chính).
- Đưa lên mạng: kho `github.com/Hung-code90/hoc-claude-code` (công khai, nhánh `master`), app ở `https://hung-code90.github.io/hoc-claude-code/todo/`. Commit mới nhất `48b0c52` đã push.
- `.gitignore` bỏ qua dữ liệu thật; viết `todo/HUONG-DAN-DIEN-THOAI.md`. GitHub báo "Secrets detected" cho `apiKey` Firebase → đã giải thích là công khai theo thiết kế.

**Việc tiếp theo**
- **Thử lại đồng bộ sau bản `48b0c52`** (chưa có kết quả): thêm việc trên điện thoại → máy tính hiện → F5 máy tính việc vẫn còn → xóa trên máy tính → điện thoại mất. Không được thì xin ảnh chụp mục ☁️ Đồng bộ của cả 2 máy. Việc bị xóa nhầm trước bản sửa không tự lấy lại được.
- Bảo mật Firebase (tôi tự làm, chưa rõ đã làm chưa): tắt "Enable create (sign-up)", giới hạn API key, rồi đóng cảnh báo GitHub bằng "Won't fix".
- Tôi quên mật khẩu đồng bộ → lấy lại theo mục "Quên mật khẩu" ở trên. Gợi ý: thêm nút "Quên mật khẩu?" trong mục ☁️ (REST `accounts:sendOobCode`, `requestType: PASSWORD_RESET`).
- Chưa thử trên điện thoại: micro thật (🎤) và mất mạng vẫn mở app. (Khung xem thử localhost không đăng ký lại được `sw.js`, trên https thì được.)
- Thử trên Edge thật (lối tắt Desktop), vì khung trình duyệt của app không thử được: file mặc định (chọn, tự lưu, mở lại trang tự đọc), Lưu/Mở bản riêng, tiếng "tít tít" khi quá hạn, font Roboto khi mở bằng `file://`.
- Ngồi chờ thử chuông tự chuyển sang nháy đỏ đúng lúc tới giờ hạn (mới thử bằng dữ liệu giả).
- Làm rõ quy ước "chỉ 1 file HTML": giữ 3 tệp như hiện tại hay gộp CSS/JS vào `index.html`.
- Gợi ý: lưu cài đặt số phút Pomodoro vào localStorage.
