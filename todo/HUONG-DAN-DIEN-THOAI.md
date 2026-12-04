# Hướng dẫn: đưa "Việc cần làm" lên điện thoại + đồng bộ + nói để thêm việc

Làm lần lượt 4 phần. Phần A và B chỉ làm **1 lần**.

---

## A. Tạo kho đồng bộ Firebase (khoảng 10 phút)

Firebase là "kho chung trên mạng" miễn phí của Google. Máy tính và điện thoại cùng đọc/ghi vào đây.

1. Mở <https://console.firebase.google.com> → đăng nhập Gmail.
2. Bấm **Create a project** (Tạo dự án) → đặt tên, ví dụ `viec-can-lam` → **tắt** Google Analytics → **Create project**.
3. **Bật đăng nhập bằng email**
   - Menu trái: **Build → Authentication** → **Get started**.
   - Tab **Sign-in method** → chọn **Email/Password** → gạt **Enable** → **Save**.
   - Tab **Users** → **Add user** → nhập email + mật khẩu bạn sẽ dùng cho app → **Add user**.
     (Mật khẩu này chỉ dùng cho app Việc cần làm, nên khác mật khẩu Gmail.)
4. **Tạo kho dữ liệu**
   - Menu trái: **Build → Realtime Database** → **Create Database**.
   - Vị trí: **Singapore (asia-southeast1)** → **Next** → chọn **Start in locked mode** → **Enable**.
   - Tab **Rules** → xóa hết chữ cũ, dán đoạn dưới → **Publish**:
     ```json
     { "rules": { "users": { "$uid": {
       ".read": "auth != null && auth.uid === $uid",
       ".write": "auth != null && auth.uid === $uid" } } } }
     ```
     (Nghĩa là: mỗi tài khoản chỉ đọc/ghi được ngăn của chính mình.)
   - Tab **Data** → chép **địa chỉ ở trên cùng**, dạng
     `https://viec-can-lam-default-rtdb.asia-southeast1.firebasedatabase.app`
5. **Lấy Web API Key**
   - Bấm bánh răng ⚙️ cạnh "Project Overview" → **Project settings** → tab **General**.
   - Nếu thấy dòng **Web API Key** thì chép lại.
   - Nếu chưa có: kéo xuống **Your apps** → bấm biểu tượng **`</>`** (Web) → đặt tên bất kỳ → **Register app**
     → trong đoạn code hiện ra, chép giá trị `apiKey: "..."`.
6. **Gửi cho Claude 2 thứ**: *Web API Key* và *địa chỉ Database* (2 thứ này công khai được, an toàn nhờ Rules + mật khẩu).
   Hoặc tự điền vào đầu phần ĐỒNG BỘ trong `script.js`:
   ```js
   const FIREBASE_CONFIG = {
     apiKey: 'AIza...',
     databaseURL: 'https://viec-can-lam-default-rtdb.asia-southeast1.firebasedatabase.app',
   };
   ```

**Tự kiểm tra phần A**
- Mở trang Todo → ⚙️ Cài đặt → mục **☁️ Đồng bộ** có ô Email + Mật khẩu (trước đó chỉ có dòng "Chưa cài Firebase").
- Đăng nhập → dòng trạng thái thành "✅ Đã đồng bộ lúc ...".
- Trong Firebase → Realtime Database → tab Data: thấy `users → (mã) → todos → ...` có các việc của bạn.

---

## B. Đưa trang lên mạng bằng GitHub Pages (khoảng 10 phút)

Điện thoại cần một địa chỉ `https://...` để cài app.

1. Mở <https://github.com> → đăng nhập (chưa có thì **Sign up**).
2. Góc phải trên: **+** → **New repository** → tên `hoc-claude-code` → chọn **Public** → **không** tích README → **Create repository**.
3. Chạy lần lượt các lệnh sau trong PowerShell (thay `TEN-CUA-BAN` bằng tên GitHub của bạn):
   ```powershell
   cd D:\hoc-claude-code
   ```
   ```powershell
   git remote add origin https://github.com/TEN-CUA-BAN/hoc-claude-code.git
   ```
   ```powershell
   git push -u origin master
   ```
   Lần đầu Windows sẽ mở cửa sổ đăng nhập GitHub → đăng nhập là xong.
4. Trên trang kho GitHub: **Settings** → **Pages** → *Source*: **Deploy from a branch** → *Branch*: **master** và **/ (root)** → **Save**.
5. Đợi 1–2 phút, tải lại trang Pages sẽ thấy địa chỉ. App nằm ở:
   `https://TEN-CUA-BAN.github.io/hoc-claude-code/todo/`

> File `todo-data.json` (việc thật của bạn) đã nằm trong `.gitignore` nên **không** bị đưa lên mạng.
> Kho Public: ai cũng xem được *code*, nhưng không xem được *việc* của bạn (việc nằm trong Firebase, có khóa).

**Lần sau sửa code**: commit rồi `git push` → đợi khoảng 1 phút → mở lại app là có bản mới.

**Tự kiểm tra phần B**
- Mở địa chỉ trên bằng máy tính → thấy trang Việc cần làm như bình thường.

---

## C. Cài app lên điện thoại Android

1. Mở **Chrome** trên điện thoại → gõ địa chỉ `https://TEN-CUA-BAN.github.io/hoc-claude-code/todo/`.
2. Bấm **⋮** (góc phải trên) → **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**) → **Cài đặt**.
3. Trên màn hình chính có biểu tượng **ô vuông tím + dấu tích**. Mở ra: app chạy toàn màn hình, không có thanh địa chỉ.
4. Bấm ⚙️ → **☁️ Đồng bộ** → đăng nhập **cùng email/mật khẩu** đã tạo ở phần A.

**Tự kiểm tra phần C**
- Thêm 1 việc trên điện thoại → trên máy tính (đã đăng nhập) việc đó hiện ra sau 1–2 giây, không cần tải lại.
- Tích xong / xóa 1 việc trên máy tính → điện thoại đổi theo.
- Bật **chế độ máy bay** → thêm 1 việc → tắt chế độ máy bay → việc đó tự gửi lên (máy tính thấy).
- Tắt mạng hẳn rồi mở app → app vẫn mở được (nhờ `sw.js` cất sẵn các tệp).

---

## D. Nói để thêm việc 🎤

1. Bấm nút **🎤** cạnh ô nhập. Lần đầu điện thoại hỏi quyền micro → **Cho phép**.
2. Nút chuyển **đỏ nháy** = đang nghe. Nói, ví dụ:
   - "Gọi khách hàng lúc 3 giờ chiều ngày mai" → việc *Gọi khách hàng*, ngày mai, hạn 15:00
   - "Họp 8 giờ rưỡi sáng thứ hai quan trọng" → *Họp*, Thứ Hai tới, hạn 08:30, ⭐
   - "Nộp báo cáo ngày 15 tháng 12" → *Nộp báo cáo*, ngày 15/12
   - "Nhắc tôi uống thuốc lúc 9 giờ tối nay" → *Uống thuốc*, hôm nay, hạn 21:00
3. Ngừng nói thì app tự thêm việc và báo dòng "✅ Đã thêm ...". Bấm 🎤 lần nữa nếu muốn dừng sớm.

App hiểu: *hôm nay, ngày mai, ngày kia/mốt, thứ hai…chủ nhật, … tuần sau, ngày 15, 15/12, 15 tháng 12*;
*3 giờ, 3 giờ 30, 3 giờ rưỡi, 4 giờ kém 15, 15h30, 15:30* kèm *sáng/trưa/chiều/tối/đêm*; chữ *quan trọng*.
Nói "3 giờ" mà không nói buổi thì app hiểu là **15:00** (giờ làm việc); muốn 3 giờ sáng thì nói rõ "3 giờ sáng".

**Tự kiểm tra phần D**
- Nói "Đi chợ" → việc *Đi chợ* thêm vào ngày đang xem, không có hạn.
- Nói "Gọi chị Mai" → tên việc giữ nguyên "Gọi chị Mai" (không bị hiểu nhầm là *ngày mai*).
- Nói 1 câu có "ngày mai" → dòng báo ghi Thứ ... của ngày mai; chọn ngày mai trong ô chọn ngày sẽ thấy việc.

> Nhận giọng nói cần có mạng (Chrome gửi tiếng nói lên máy chủ Google để đổi thành chữ).

---

## Máy tính: chuyển sang dùng địa chỉ mới

Lối tắt cũ "Việc cần làm" mở bằng `file://` nên dữ liệu nằm riêng ở đó. Muốn máy tính dùng chung:

1. Trong app cũ: ⚙️ → **Lưu bản riêng** (để có bản sao lưu).
2. Mở địa chỉ GitHub Pages bằng **Edge** → **⋯** → **Ứng dụng** → **Cài đặt trang web này dưới dạng ứng dụng**.
3. Trong app mới: ⚙️ → **Mở bản riêng** → chọn file vừa lưu (hoặc `todo-data.json`) → rồi đăng nhập **☁️ Đồng bộ**.
   Việc trên máy tính sẽ được gửi lên kho, điện thoại thấy ngay.
