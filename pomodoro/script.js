// ================================================
// BƯỚC 1: Cài đặt thời gian cho mỗi chế độ (tính bằng phút)
// Dùng "let" thay vì "const" vì người dùng có thể đổi trong ô Cài đặt
// ================================================
let MINUTES = {
  work: 25,   // làm việc
  short: 5,   // nghỉ ngắn
  long: 15,   // nghỉ dài
};

// Làm xong bao nhiêu phiên thì được nghỉ dài
const SESSIONS_BEFORE_LONG = 4;

// ================================================
// BƯỚC 2: Các biến lưu "trạng thái" của đồng hồ
// ================================================
let mode = 'work';                    // chế độ hiện tại
let secondsLeft = MINUTES.work * 60;  // số giây còn lại
let timerId = null;                   // mã của bộ đếm (null = đang dừng)
let completed = 0;                    // số phiên làm việc đã xong
let locked = false;                   // true = đang nghỉ dài, khóa nút chuyển chế độ

// ================================================
// BƯỚC 3: Lấy các phần tử trên trang để điều khiển
// ================================================
const timeEl    = document.getElementById('time');
const startBtn  = document.getElementById('start-btn');
const resetBtn  = document.getElementById('reset-btn');
const countEl   = document.getElementById('count');
const messageEl = document.getElementById('message');
const saveBtn   = document.getElementById('save-btn');
const modeBtns  = document.querySelectorAll('.mode-btn');
const workInput  = document.getElementById('work-min');
const shortInput = document.getElementById('short-min');
const longInput  = document.getElementById('long-min');

// ================================================
// BƯỚC 4: Các hàm nhỏ
// ================================================

// Đổi số giây thành chữ dạng "mm:ss". Ví dụ: 90 -> "01:30"
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);   // số phút (làm tròn xuống)
  const s = seconds % 60;               // số giây còn dư
  // padStart(2, '0') thêm số 0 phía trước nếu chỉ có 1 chữ số: 5 -> "05"
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// Cập nhật màn hình theo trạng thái hiện tại
function render() {
  const text = formatTime(secondsLeft);
  timeEl.textContent = text;
  document.title = text + ' - Pomodoro';          // tiêu đề tab
  countEl.textContent = 'Đã hoàn thành: ' + completed + ' 🍅';
}

// Hiện một dòng thông báo trên trang
function showMessage(text) {
  messageEl.textContent = text;
  messageEl.hidden = false;
}

// Ẩn dòng thông báo
function hideMessage() {
  messageEl.hidden = true;
}

// Khóa hoặc mở khóa các nút chuyển chế độ
// isLocked = true  -> khóa (đang nghỉ dài, chưa được làm tiếp)
// isLocked = false -> mở khóa
function setLocked(isLocked) {
  locked = isLocked;
  modeBtns.forEach(function (btn) {
    btn.disabled = isLocked;
  });
}

// Hàm này chạy mỗi 1 giây khi đồng hồ đang chạy
function tick() {
  secondsLeft = secondsLeft - 1;   // trừ đi 1 giây
  if (secondsLeft <= 0) {
    finish();                      // hết giờ!
  } else {
    render();
  }
}

// Bắt đầu đếm
function start() {
  // setInterval: cứ 1000 mili giây (= 1 giây) thì gọi tick() một lần
  timerId = setInterval(tick, 1000);
  startBtn.textContent = 'Tạm dừng';
}

// Tạm dừng
function pause() {
  clearInterval(timerId);   // tắt bộ đếm
  timerId = null;
  startBtn.textContent = 'Bắt đầu';
}

// Chuyển sang một chế độ khác (work / short / long)
function setMode(newMode) {
  pause();
  mode = newMode;
  secondsLeft = MINUTES[mode] * 60;
  document.body.className = mode;   // đổi màu nền theo chế độ

  // Tô đậm nút của chế độ đang chọn
  modeBtns.forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  render();
}

// Khi hết giờ
function finish() {
  beep();

  if (mode === 'work') {
    completed = completed + 1;

    if (completed % SESSIONS_BEFORE_LONG === 0) {
      // Đủ 4 phiên -> báo thành công, chuyển sang nghỉ dài và khóa nút
      setMode('long');
      setLocked(true);
      showMessage('🎉 Thành công! Bạn đã hoàn thành ' + completed +
                  ' phiên. Hãy đứng dậy đi lại đi! 🚶');
    } else {
      setMode('short');
      showMessage('☕ Xong 1 phiên! Nghỉ ngắn một chút nhé.');
    }
    start();             // tự chạy giờ nghỉ

  } else if (mode === 'long') {
    // Nghỉ dài xong -> mở khóa, chờ người dùng tự bấm Bắt đầu
    setLocked(false);
    setMode('work');
    showMessage('💪 Hết giờ nghỉ dài. Bấm "Bắt đầu" để làm tiếp!');

  } else {
    // Nghỉ ngắn xong -> tự quay lại làm việc
    setMode('work');
    showMessage('💪 Quay lại làm việc nào!');
    start();
  }
}

// Phát tiếng "bíp" bằng Web Audio (không cần tệp âm thanh)
function beep() {
  const audio = new AudioContext();
  const sound = audio.createOscillator();   // bộ tạo âm
  sound.frequency.value = 880;              // cao độ (Hz)
  sound.connect(audio.destination);         // nối ra loa
  sound.start();
  sound.stop(audio.currentTime + 0.5);      // kêu trong 0.5 giây
}

// Đọc số phút từ một ô nhập. Trả về null nếu số không hợp lệ
function readMinutes(input) {
  const value = Number(input.value);
  // Phải là số nguyên (không có phần lẻ) và từ 1 đến giới hạn "max" của ô
  if (Number.isInteger(value) && value >= 1 && value <= Number(input.max)) {
    return value;
  }
  return null;
}

// Lưu cài đặt số phút mới
function saveSettings() {
  const work  = readMinutes(workInput);
  const short = readMinutes(shortInput);
  const long  = readMinutes(longInput);

  // Nếu có ô nào sai thì báo lỗi và không lưu
  if (work === null || short === null || long === null) {
    showMessage('⚠️ Số phút phải là số nguyên, từ 1 đến 120 (nghỉ tối đa 60).');
    return;   // dừng hàm tại đây
  }

  MINUTES = { work: work, short: short, long: long };

  if (timerId === null) {
    // Đồng hồ đang dừng -> áp dụng ngay cho chế độ hiện tại
    setMode(mode);
    showMessage('✅ Đã lưu cài đặt.');
  } else {
    // Đang chạy -> không làm gián đoạn, để phiên sau mới dùng số mới
    showMessage('✅ Đã lưu. Số phút mới sẽ áp dụng từ phiên sau.');
  }
}

// ================================================
// BƯỚC 5: Gắn hàm vào các nút bấm
// ================================================
startBtn.addEventListener('click', function () {
  if (timerId === null) {
    start();    // đang dừng -> chạy
  } else {
    pause();    // đang chạy -> dừng
  }
});

resetBtn.addEventListener('click', function () {
  setMode(mode);   // đặt lại thời gian của chế độ hiện tại
});

modeBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    if (locked) return;   // đang nghỉ dài thì không cho đổi
    hideMessage();
    setMode(btn.dataset.mode);
  });
});

saveBtn.addEventListener('click', saveSettings);

// Hiện màn hình lần đầu
render();
