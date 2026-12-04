// ================================================
// BƯỚC 1: Dữ liệu
// "todos" là một MẢNG (danh sách). Mỗi việc là một "đồ vật" có 3 thông tin:
//   id   : số riêng để phân biệt các việc
//   text : nội dung việc
//   done : true = đã xong, false = chưa xong
//   startedAt  : thời điểm thêm việc (giờ bắt đầu)
//   finishedAt : thời điểm tích xong (giờ kết thúc), null nếu chưa xong
//   category   : loại nhiệm vụ, ví dụ 'study' (Học tập)
//   date       : ngày của việc, dạng 'năm-tháng-ngày', ví dụ '2026-12-02'
//   deadline   : hạn chót trong ngày đó, dạng 'giờ:phút', ví dụ '17:30' (null = chưa đặt)
// Ví dụ: [ { id: 1, text: 'Học bài', done: false, startedAt: 1700000000000, finishedAt: null } ]
// (Thời điểm được lưu dạng số mili giây, lấy bằng Date.now())
// ================================================
const STORAGE_KEY = 'todos';   // tên "ngăn kéo" để cất dữ liệu trong trình duyệt

const CATEGORIES_KEY = 'categories';   // "ngăn kéo" cất danh sách loại nhiệm vụ

// Các loại nhiệm vụ có sẵn lúc đầu. Bạn thêm / sửa / xếp lại được trong mục ⚙️ Cài đặt
//   value     : tên ngắn để máy lưu (không đổi)
//   label     : chữ hiện cho người xem
//   warnBefore: số phút TRƯỚC hạn chót thì chuông bắt đầu nháy đỏ (0 = tới hạn mới nháy)
// THỨ TỰ trong danh sách chính là thứ tự ưu tiên: loại đứng TRÊN được xếp lên TRÊN
const DEFAULT_CATEGORIES = [
  { value: 'work',     label: '💼 Công việc',      warnBefore: 0 },
  { value: 'customer', label: '🤝 Gặp khách hàng', warnBefore: 30 },
  { value: 'study',    label: '📚 Học tập',        warnBefore: 0 },
  { value: 'home',     label: '🏠 Việc nhà',       warnBefore: 0 },
  { value: 'health',   label: '💪 Sức khỏe',       warnBefore: 0 },
  { value: 'other',    label: '📌 Khác',           warnBefore: 0 },
];
const DEFAULT_CATEGORY = 'other';   // việc mới thêm sẽ mang loại này (loại này không xóa được)
// Danh sách loại đang dùng. Chép từng loại ra bản mới để sửa không ảnh hưởng danh sách gốc
let categories = DEFAULT_CATEGORIES.map(function (c) { return Object.assign({}, c); });

// Tìm loại theo tên ngắn. Không thấy thì trả về undefined
function findCategory(value) {
  return categories.find(function (c) { return c.value === value; });
}

// Các tag đánh dấu, giống nhãn dán lên việc. Mỗi tag là một trường đúng/sai (true/false) của việc
//   key   : tên trường lưu trong việc, ví dụ todo.myDay = true
//   label : chữ hiện cho người xem
//   name  : tên ngắn hiện trên ô lưới dưới lịch
//   color : màu vòng tròn biểu tượng trên ô lưới
//   icon  : hình vẽ <svg> trắng bên trong vòng tròn (chữ cố định do mình viết)
const TAGS = [
  { key: 'myDay',     label: '☀️ Ngày của tôi',     name: 'Ngày của tôi', color: '#3b7bbf',
    icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
  { key: 'important', label: '⭐ Quan trọng',       name: 'Quan trọng',   color: '#f0a020',
    icon: '<path fill="white" d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>' },
  { key: 'planned',   label: '📅 Đã lên kế hoạch',  name: 'Kế hoạch',     color: '#d9534f',
    icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
];
// Ô "Tất cả" (bỏ lọc) đứng đầu lưới
const TAG_ALL = { key: null, label: '📋 Tất cả việc', name: 'Tất cả', color: '#444',
  icon: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>' };

// Chuông báo quá hạn: cứ bấy nhiêu mili giây kêu "tít tít" một lần (2000 = 2 giây)
const ALARM_INTERVAL = 2000;

// Lấy số phút báo trước của một việc (theo loại). Loại thường thì 0 = tới hạn mới nháy
function warnMinutesOf(todo) {
  const cat = findCategory(todo.category || DEFAULT_CATEGORY);
  return (cat && cat.warnBefore) || 0;
}

let todos = [];         // danh sách việc
let filter = 'all';     // đang lọc kiểu nào: 'all' | 'active' | 'done'
let tagFilter = null;   // đang lọc theo tag nào: null = không lọc, hoặc 'myDay' | 'important' | 'planned'
let selectedDate = dateKey(Date.now());   // ngày đang xem, mở trang thì là hôm nay
let moveId = null;         // id của việc đang mở hộp "Chuyển sang ngày khác" (null = chưa mở)

// Side panel Lịch: đang hiện tháng nào (tháng đếm từ 0: 0 = tháng 1, 11 = tháng 12)
let calYear  = Number(selectedDate.slice(0, 4));
let calMonth = Number(selectedDate.slice(5, 7)) - 1;

// File dữ liệu: "tay cầm" của file đã nối (null = chưa nối file nào)
let fileHandle = null;
let fileTimer  = null;   // dùng để gộp nhiều lần lưu liên tiếp thành 1 lần ghi file

// Đồng hồ Pomodoro (cột phải). Các tên đều bắt đầu bằng "pomo" để không trùng với phần việc cần làm
let pomoMinutes = { work: 25, short: 5, long: 15 };   // số phút mỗi chế độ (đổi được trong ô cài đặt)
const POMO_SESSIONS_BEFORE_LONG = 4;                   // làm xong 4 phiên thì được nghỉ dài
// Tên chế độ hiện trên đồng hồ thu gọn của tờ ghi chú (giống chữ trên 3 nút chế độ)
const POMO_MODE_LABELS = { work: '🍅 Làm việc', short: '☕ Nghỉ ngắn', long: '🚶 Nghỉ dài' };
let pomoMode = 'work';                    // chế độ hiện tại: 'work' | 'short' | 'long'
let pomoSecondsLeft = pomoMinutes.work * 60;
let pomoTimerId = null;                   // mã của bộ đếm (null = đang dừng)
let pomoCompleted = 0;                    // số phiên làm việc đã xong
let pomoLocked = false;                   // true = đang nghỉ dài, khóa nút chuyển chế độ

const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAY_FULL  = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// ================================================
// BƯỚC 2: Lấy các phần tử trên trang
// ================================================
const form       = document.getElementById('add-form');
const input      = document.getElementById('new-todo');
const listEl     = document.getElementById('todo-list');
const headEl     = document.getElementById('list-head');
const daySelect  = document.getElementById('day-select');
const daySelectDisplay = document.getElementById('day-select-display');
const saveBtn    = document.getElementById('save-btn');
const saveLabel  = document.getElementById('save-label');
const emptyEl    = document.getElementById('empty');
const countEl    = document.getElementById('count');
const clearBtn   = document.getElementById('clear-btn');
const filterBtns = document.querySelectorAll('.filter-btn');
const voiceBtn   = document.getElementById('voice-btn');   // nút 🎤 nói để thêm việc
const voiceMsgEl = document.getElementById('voice-msg');   // dòng báo của giọng nói

// Các phần tử của side panel Lịch
const panelBtn    = document.getElementById('panel-btn');
const sidePanel   = document.getElementById('side-panel');
const panelClose  = document.getElementById('panel-close');
const calTitle    = document.getElementById('cal-title');
const calGrid     = document.getElementById('cal-grid');
const calPrev     = document.getElementById('cal-prev');
const calNext     = document.getElementById('cal-next');
const dayListEl   = document.getElementById('day-list');
const fileSaveBtn = document.getElementById('file-save-btn');
const fileOpenBtn = document.getElementById('file-open-btn');
const fileStatus  = document.getElementById('file-status');
const fileInput   = document.getElementById('file-input');
const fileDefaultBtn   = document.getElementById('file-default-btn');
const fileDefaultLabel = document.getElementById('file-default-label');
const syncForm          = document.getElementById('sync-form');        // mục ☁️ Đồng bộ trong Cài đặt
const syncEmailInput    = document.getElementById('sync-email');
const syncPasswordInput = document.getElementById('sync-password');
const syncAccountEl     = document.getElementById('sync-account');
const syncUserEl        = document.getElementById('sync-user');
const syncNowBtn        = document.getElementById('sync-now-btn');
const syncLogoutBtn     = document.getElementById('sync-logout-btn');
const syncStatusEl      = document.getElementById('sync-status');
const tagListEl        = document.getElementById('tag-list');
const tagFilterNote    = document.getElementById('tag-filter-note');
const tagFilterText    = document.getElementById('tag-filter-text');
const tagFilterClear   = document.getElementById('tag-filter-clear');

// Khung Cài đặt
const setupBtn    = document.getElementById('setup-btn');
const setupDialog = document.getElementById('setup-dialog');
const setupClose  = document.getElementById('setup-close');
const catListEl   = document.getElementById('cat-list');
const catForm     = document.getElementById('cat-form');
const catName     = document.getElementById('cat-name');

// Tờ ghi chú việc gấp (chỉ hiện khi thu nhỏ cửa sổ)
const noteClockEl = document.getElementById('note-clock');
const noteSubEl   = document.getElementById('note-sub');
const noteListEl  = document.getElementById('note-list');
const noteEmptyEl = document.getElementById('note-empty');
const noteFootEl  = document.getElementById('note-foot');
const URGENT_MINUTES = 60;   // còn dưới bấy nhiêu phút tới hạn thì coi là việc GẤP
const miniBtn    = document.getElementById('mini-btn');
const noteMaxBtn = document.getElementById('note-max-btn');
const WINDOW_KEY = 'windowBeforeMini';   // "ngăn kéo" nhớ vị trí và cỡ cửa sổ trước khi thu nhỏ

// Các phần tử của hộp "Chuyển sang ngày khác" (bấm nút mũi tên ở cột Chuyển)
const moveDialog = document.getElementById('move-dialog');
const moveTaskEl = document.getElementById('move-task');
const moveDate   = document.getElementById('move-date');
const moveDeadline = document.getElementById('move-deadline');
const moveWarnEl = document.getElementById('move-warn');
const moveOkBtn  = document.getElementById('move-ok');
const moveCancel = document.getElementById('move-cancel');
const moveClose  = document.getElementById('move-close');

// Các phần tử của đồng hồ Pomodoro thu gọn trên tờ ghi chú việc gấp
const notePomoEl      = document.getElementById('note-pomo');
const notePomoModeEl  = document.getElementById('note-pomo-mode');
const notePomoTimeEl  = document.getElementById('note-pomo-time');
const notePomoCountEl = document.getElementById('note-pomo-count');
const notePomoStart   = document.getElementById('note-pomo-start');
const notePomoReset   = document.getElementById('note-pomo-reset');
const notePomoMsgEl   = document.getElementById('note-pomo-message');

// Các phần tử của panel đồng hồ Pomodoro
const pomoBtn        = document.getElementById('pomo-btn');
const pomoPanel      = document.getElementById('pomo-panel');
const pomoClose      = document.getElementById('pomo-close');
const pomoModeBtns   = document.querySelectorAll('.pomo-mode-btn');
const pomoTimeEl     = document.getElementById('pomo-time');
const pomoStartBtn   = document.getElementById('pomo-start-btn');
const pomoResetBtn   = document.getElementById('pomo-reset-btn');
const pomoCountEl    = document.getElementById('pomo-count');
const pomoMessageEl  = document.getElementById('pomo-message');
const pomoWorkInput  = document.getElementById('pomo-work-min');
const pomoShortInput = document.getElementById('pomo-short-min');
const pomoLongInput  = document.getElementById('pomo-long-min');
const pomoSaveBtn    = document.getElementById('pomo-save-btn');

// Khung chi tiết công việc
const detailDialog = document.getElementById('detail-dialog');
const detailClose  = document.getElementById('detail-close');
const detailName   = document.getElementById('detail-name');
const detailInfo   = document.getElementById('detail-info');
const detailNote   = document.getElementById('detail-note');
const detailLock   = document.getElementById('detail-lock');
const tagBtns      = document.querySelectorAll('.tag-btn');
let detailId = null;   // id của việc đang mở trong khung chi tiết (null = chưa mở)

// ================================================
// BƯỚC 3: Lưu và lấy dữ liệu (localStorage)
// localStorage chỉ cất được CHỮ, nên phải đổi mảng thành chữ trước khi cất
// ================================================

// Cất mảng todos vào trình duyệt
function save() {
  syncStamp();   // đánh dấu việc nào vừa đổi để gửi lên kho đồng bộ (xem phần ĐỒNG BỘ)
  // JSON.stringify: đổi mảng thành chữ. Ví dụ: [{...}] -> '[{...}]'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  scheduleFileWrite();   // nếu đã nối với file mặc định thì ghi luôn ra file
}

// Cất danh sách loại nhiệm vụ (sau khi sửa trong mục Cài đặt)
function saveCategories() {
  syncStamp();
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  scheduleFileWrite();
}

// Lấy mảng todos và danh sách loại ra khi mở trang
function load() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    // JSON.parse: đổi chữ ngược lại thành mảng
    todos = JSON.parse(saved);
  }
  const savedCats = localStorage.getItem(CATEGORIES_KEY);
  if (savedCats && isValidCategories(JSON.parse(savedCats))) {
    categories = JSON.parse(savedCats);
  }
}

// Kiểm tra một danh sách loại có dùng được không: phải là mảng, mỗi loại có value và label,
// và phải còn loại mặc định "Khác"
function isValidCategories(list) {
  return Array.isArray(list) && list.length > 0 &&
    list.every(function (c) { return c && typeof c.value === 'string' && typeof c.label === 'string'; }) &&
    list.some(function (c) { return c.value === DEFAULT_CATEGORY; });
}

// ----- FILE DỮ LIỆU -----
// localStorage nằm trong trình duyệt, đổi trình duyệt hoặc xóa dữ liệu là mất.
// File .json nằm trên ổ đĩa của bạn, nên lần sau mở lại vẫn còn lịch cũ và lịch tương lai.
//
// Có 2 kiểu file:
//   1. FILE MẶC ĐỊNH: chọn 1 lần. Mọi thay đổi TỰ LƯU liên tục vào file này,
//      và mỗi lần mở trang thì đọc file này TRƯỚC TIÊN.
//   2. BẢN RIÊNG: bấm "Lưu bản riêng" để chụp lại dữ liệu lúc này ra một file khác,
//      bấm "Mở bản riêng" để mở lại một bản đã lưu.
//
// Chỉ Chrome / Edge cho phép trang tự ghi vào file. Trình duyệt khác thì
// dữ liệu tự lưu trong trình duyệt, và "Lưu bản riêng" sẽ tải file về.

// Trình duyệt này có hỗ trợ cách nối file không?
function canUseFilePicker() {
  return 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
}

const FILE_TYPES = [{ description: 'Dữ liệu Việc cần làm', accept: { 'application/json': ['.json'] } }];

// Tạo nội dung file: chữ JSON, thụt dòng 2 dấu cách cho dễ đọc
function buildDataText() {
  const data = {
    app: 'viec-can-lam',                 // tên ứng dụng, để nhận ra đúng file
    version: 2,                          // phiên bản cấu trúc file (2 = có thêm danh sách loại)
    savedAt: new Date().toISOString(),   // lúc lưu
    categories: categories,              // các loại nhiệm vụ và thứ tự ưu tiên
    todos: todos,                        // toàn bộ việc của mọi ngày
  };
  return JSON.stringify(data, null, 2);
}

// Đọc chữ trong file, kiểm tra đúng là dữ liệu Việc cần làm.
// Trả về { todos, categories } (categories = null nếu file cũ chưa có), hoặc null nếu file sai
function parseDataText(text) {
  let data;
  try {
    data = JSON.parse(text);   // try/catch: nếu chữ không phải JSON thì nhảy vào catch, không làm hỏng trang
  } catch (error) {
    alert('File này không đúng định dạng JSON.');
    return null;
  }
  const list = Array.isArray(data) ? data : data.todos;   // chấp nhận cả file chỉ có mảng
  const ok = Array.isArray(list) && list.every(function (t) {
    return t && t.id && typeof t.text === 'string';       // mỗi việc phải có id và chữ
  });
  if (!ok) {
    alert('File này không phải dữ liệu Việc cần làm.');
    return null;
  }
  const cats = (data && isValidCategories(data.categories)) ? data.categories : null;
  return { todos: list, categories: cats };
}

// Hiện dòng trạng thái file trong khung Cài đặt
function setFileStatus(message) {
  fileStatus.textContent = message;
}

// Gộp nhiều lần lưu liên tiếp: đợi 0,3 giây không có thay đổi mới thì mới ghi file 1 lần
function scheduleFileWrite() {
  if (!fileHandle) return;   // chưa nối file mặc định thì thôi
  clearTimeout(fileTimer);
  fileTimer = setTimeout(writeToFile, 300);
}

// Ghi toàn bộ dữ liệu vào một file
// "async / await": chờ máy ghi file xong rồi mới chạy dòng tiếp theo
async function writeDataTo(handle) {
  const writable = await handle.createWritable();   // mở file để ghi
  await writable.write(buildDataText());           // ghi chữ vào
  await writable.close();                          // đóng file -> lúc này mới thật sự lưu
}

// Ghi vào file mặc định (tự chạy sau mỗi thay đổi)
async function writeToFile() {
  if (!fileHandle) return;
  try {
    await writeDataTo(fileHandle);
    setFileStatus('✅ Tự lưu vào file mặc định "' + fileHandle.name + '" lúc ' + formatClock(Date.now()) + '.');
  } catch (error) {
    fileHandle = null;
    setFileStatus('⚠️ Không ghi được file mặc định. Bấm nút phía trên để chọn lại.');
    showDefaultButton('Chọn lại file mặc định');
  }
}

// ----- Cất "tay cầm" của file mặc định vào IndexedDB -----
// IndexedDB là một "tủ đồ" khác trong trình duyệt, cất được cả tay cầm file (localStorage thì không).
// Nhờ vậy lần sau mở trang, ta biết file mặc định là file nào mà không phải chọn lại.
const DB_NAME  = 'viec-can-lam';
const DB_STORE = 'files';
const DB_KEY   = 'defaultFile';

// Mở "tủ đồ". new Promise: gói việc phải chờ lại để dùng được với await
function openDb() {
  return new Promise(function (resolve, reject) {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = function () {      // lần đầu: tạo ngăn "files"
      request.result.createObjectStore(DB_STORE);
    };
    request.onsuccess = function () { resolve(request.result); };
    request.onerror   = function () { reject(request.error); };
  });
}

// Lấy đồ trong tủ ra (không có thì được undefined)
async function dbGet(key) {
  const db = await openDb();
  return new Promise(function (resolve, reject) {
    const request = db.transaction(DB_STORE).objectStore(DB_STORE).get(key);
    request.onsuccess = function () { resolve(request.result); };
    request.onerror   = function () { reject(request.error); };
  });
}

// Cất đồ vào tủ
async function dbSet(key, value) {
  const db = await openDb();
  return new Promise(function (resolve, reject) {
    const request = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).put(value, key);
    request.onsuccess = function () { resolve(); };
    request.onerror   = function () { reject(request.error); };
  });
}

// Hiện nút file mặc định với chữ cho trước
function showDefaultButton(label) {
  fileDefaultLabel.textContent = label;
  fileDefaultBtn.hidden = false;
}

// Tay cầm của file mặc định đã nhớ nhưng CHƯA được phép đọc/ghi
// (trình duyệt bắt bạn bấm 1 cái để cho phép). null = không có
let pendingHandle = null;

// Mở trang: tìm file mặc định đã chọn lần trước và đọc nó TRƯỚC TIÊN
async function initDefaultFile() {
  if (!canUseFilePicker()) {
    setFileStatus('Trình duyệt này không tự ghi vào file được: dữ liệu tự lưu trong trình duyệt. ' +
                  'Dùng "Lưu bản riêng" để tải file về, "Mở bản riêng" để mở lại.');
    return;
  }
  let handle = null;
  try {
    handle = await dbGet(DB_KEY);
  } catch (error) {
    handle = null;
  }
  if (!handle) {
    showDefaultButton('Chọn file mặc định');
    setFileStatus('Chưa có file mặc định. Bấm "Chọn file mặc định" để dữ liệu tự lưu liên tục vào 1 file.');
    return;
  }
  // Hỏi trình duyệt: trang đã được phép đọc/ghi file này chưa?
  const permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission === 'granted') {
    await useDefaultFile(handle);
  } else {
    // Chưa được phép: cần bạn bấm nút 1 lần
    pendingHandle = handle;
    showDefaultButton('Mở file mặc định "' + handle.name + '"');
    setFileStatus('🔒 Trình duyệt cần bạn cho phép. Bấm nút phía trên để mở file mặc định.');
    openSetup();   // mục File dữ liệu nằm trong khung Cài đặt: mở ra để bạn thấy nút cho phép
  }
}

// Đọc file mặc định rồi nối vào: từ giờ mọi thay đổi tự lưu vào đây
async function useDefaultFile(handle) {
  const file = await handle.getFile();
  const text = await file.text();
  fileHandle = handle;
  showDefaultButton('Đổi file mặc định');

  // Đang bật đồng bộ ☁️: KHO TRÊN MẠNG là bản chính, file chỉ là BẢN SAO LƯU.
  // Không được lấy dữ liệu trong file đè lên danh sách: file có thể cũ hơn (chưa có việc thêm trên
  // điện thoại), đè lên sẽ làm mất việc đó và còn gửi lệnh xóa lên kho. Chỉ ghi dữ liệu hiện tại vào file.
  if (syncAuth) {
    await writeToFile();
    setFileStatus('✅ File mặc định "' + handle.name + '" là bản sao lưu (đang bật đồng bộ ☁️ nên dữ liệu chính ' +
                  'lấy từ kho trên mạng). Mọi thay đổi vẫn tự lưu vào file này.');
    return;
  }

  if (text.trim() === '') {
    // File mới tinh, chưa có gì: ghi dữ liệu đang có trên trang vào
    await writeToFile();
    return;
  }
  const data = parseDataText(text);
  if (!data) {
    fileHandle = null;   // file hỏng: không ghi đè lên, để bạn tự kiểm tra
    setFileStatus('⚠️ File mặc định "' + handle.name + '" bị lỗi. Bấm nút phía trên để chọn file khác.');
    return;
  }
  useLoadedData(data);   // dùng dữ liệu trong file (lưu lại vào trình duyệt và file)
  setFileStatus('✅ Đã mở file mặc định "' + handle.name + '". Mọi thay đổi tự lưu vào file này.');
}

// Nút file mặc định: "Chọn file mặc định" / "Mở file mặc định ..." / "Đổi file mặc định"
async function onDefaultFileClick() {
  // Trường hợp 1: đã nhớ file nhưng chưa được phép -> xin phép rồi mở
  if (pendingHandle) {
    const handle = pendingHandle;
    let permission = 'denied';
    try {
      permission = await handle.requestPermission({ mode: 'readwrite' });
    } catch (error) {
      permission = 'denied';
    }
    if (permission !== 'granted') {
      setFileStatus('⚠️ Chưa được phép mở file. Bấm lại nút và chọn "Cho phép" (Allow).');
      return;
    }
    pendingHandle = null;
    try {
      await useDefaultFile(handle);
    } catch (error) {
      setFileStatus('⚠️ Không mở được file (có thể đã bị xóa hoặc đổi tên). Bấm nút để chọn file khác.');
      showDefaultButton('Chọn file mặc định');
    }
    return;
  }

  // Trường hợp 2: chọn file mặc định mới (hoặc đổi sang file khác)
  let handle;
  try {
    handle = await window.showSaveFilePicker({ suggestedName: 'todo-data.json', types: FILE_TYPES });
  } catch (error) {
    return;   // bấm Hủy
  }

  // File chọn đã có dữ liệu sẵn? Hỏi dùng dữ liệu nào
  let data = null;
  try {
    const text = await (await handle.getFile()).text();
    if (text.trim() !== '') data = parseDataText(text);
  } catch (error) {
    data = null;
  }
  const useFileData = data && confirm('File "' + handle.name + '" đã có ' + data.todos.length + ' việc.\n' +
    'OK = mở dữ liệu trong file này.\nHủy = ghi đè file bằng dữ liệu đang có trên trang.');

  await dbSet(DB_KEY, handle);   // nhớ file này cho những lần mở trang sau
  fileHandle = handle;
  showDefaultButton('Đổi file mặc định');
  if (useFileData) {
    useLoadedData(data);
    setFileStatus('✅ Đã mở file mặc định "' + handle.name + '". Mọi thay đổi tự lưu vào file này.');
  } else {
    await writeToFile();
  }
}

// Ngày giờ hiện tại để đặt tên bản riêng. Ví dụ: "2026-12-04_15h30"
function stampForFileName() {
  const now = new Date();
  return dateKey(now.getTime()) + '_' +
         String(now.getHours()).padStart(2, '0') + 'h' + String(now.getMinutes()).padStart(2, '0');
}

// Nút "Lưu bản riêng": lưu dữ liệu lúc này ra MỘT FILE KHÁC (không đổi file mặc định)
async function saveToFile() {
  const name = 'todo-ban-rieng_' + stampForFileName() + '.json';
  if (!canUseFilePicker()) {
    downloadDataFile(name);   // trình duyệt không hỗ trợ: tải file về máy
    return;
  }
  let handle;
  try {
    // Hiện hộp thoại "Lưu thành..." của Windows để bạn chọn chỗ lưu
    handle = await window.showSaveFilePicker({ suggestedName: name, types: FILE_TYPES });
  } catch (error) {
    return;   // bạn bấm Hủy trong hộp thoại thì thôi
  }
  try {
    await writeDataTo(handle);
    setFileStatus('✅ Đã lưu bản riêng "' + handle.name + '". Bấm "Mở bản riêng" để mở lại.');
  } catch (error) {
    setFileStatus('⚠️ Không lưu được bản riêng.');
  }
}

// Cách dự phòng: tạo file trong bộ nhớ rồi cho trình duyệt tải về
function downloadDataFile(name) {
  const blob = new Blob([buildDataText()], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
  setFileStatus('📥 Đã tải "' + name + '" về thư mục Tải xuống. Bấm "Mở bản riêng" để mở lại.');
}

// Nút "Mở bản riêng": đọc một file đã lưu riêng rồi dùng dữ liệu trong đó
async function openFile() {
  if (!canUseFilePicker()) {
    fileInput.click();   // trình duyệt không hỗ trợ: mở hộp chọn file kiểu cũ
    return;
  }
  let handle;
  try {
    const picked = await window.showOpenFilePicker({ types: FILE_TYPES });
    handle = picked[0];
  } catch (error) {
    return;   // bấm Hủy
  }
  const file = await handle.getFile();
  const data = parseDataText(await file.text());
  if (!data || !confirmReplace(handle.name)) return;
  useLoadedData(data);
  setFileStatus('📂 Đã mở bản riêng "' + handle.name + '".' +
    (fileHandle ? ' Dữ liệu này đang tự lưu vào file mặc định "' + fileHandle.name + '".' : ''));
}

// Cách dự phòng: khi chọn xong file trong hộp chọn file kiểu cũ
function openFromFileInput() {
  const file = fileInput.files[0];
  if (!file) return;
  file.text().then(function (text) {
    const data = parseDataText(text);
    if (!data || !confirmReplace(file.name)) return;
    useLoadedData(data);
    setFileStatus('📂 Đã mở bản riêng "' + file.name + '".');
  });
  fileInput.value = '';   // xóa lựa chọn để lần sau chọn lại cùng file vẫn được
}

// Hỏi trước khi thay danh sách hiện tại bằng dữ liệu trong file
function confirmReplace(fileName) {
  if (todos.length === 0) return true;   // đang trống thì khỏi hỏi
  return confirm('Mở dữ liệu trong file "' + fileName + '"?\n' +
                 'Các việc đang có trên trang sẽ được thay bằng các việc trong file.\n' +
                 '(Muốn giữ dữ liệu hiện tại thì Hủy, rồi bấm "Lưu bản riêng" trước.)');
}

// Dùng dữ liệu vừa đọc từ file: việc + loại (nếu file có)
function useLoadedData(data) {
  todos = data.todos;
  if (data.categories) {
    categories = data.categories;
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  }
  save();     // cất vào trình duyệt (và ghi lại file mặc định nếu đã nối)
  render();
}

// ----- ĐỒNG BỘ QUA FIREBASE (các hàm tiền tố sync) -----
// Firebase Realtime Database = một "kho chung trên mạng" của Google. Máy tính và điện thoại
// cùng đăng nhập 1 tài khoản, cùng đọc / ghi vào kho đó, nên thấy chung một danh sách việc.
// Không cần thư viện: đăng nhập và gửi dữ liệu bằng fetch, nghe thay đổi bằng EventSource.
//
// Dữ liệu trên mây:  users / <mã tài khoản> / todos / <id việc>  = 1 việc
//                    users / <mã tài khoản> / categories          = { list, updatedAt }
//
// LUẬT TRỘN: mỗi việc có updatedAt = lúc sửa gần nhất. Hai máy cùng có 1 việc thì
// bản nào updatedAt MỚI HƠN thì thắng. Việc bị xóa để lại "bia mộ" { deleted: true, updatedAt }
// để máy kia biết mà xóa theo (nếu không, máy kia sẽ gửi việc đó lên lại).

// 2 thông tin của dự án Firebase (lấy theo HUONG-DAN-DIEN-THOAI.md). Để trống = chưa cài đồng bộ
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCXNdc_VITmfKWibXqkQPjN2G1z6oSZ-vE',   // "Web API Key" (công khai được, an toàn nhờ Rules + mật khẩu)
  databaseURL: 'https://first-todo-project-3d068-default-rtdb.asia-southeast1.firebasedatabase.app',   // kho ở Singapore
};
const SYNC_AUTH_KEY  = 'syncAuth';    // "ngăn kéo" nhớ tài khoản đã đăng nhập (KHÔNG có mật khẩu)
const SYNC_STATE_KEY = 'syncState';   // "ngăn kéo" nhớ bản chụp, bia mộ, hàng chờ gửi

let syncAuth = null;          // { uid, email, refreshToken } hoặc null = chưa đăng nhập
let syncIdToken = null;       // "vé vào kho", hết hạn sau 1 giờ
let syncTokenExpires = 0;     // lúc vé hết hạn
let syncStream = null;        // đường nghe thay đổi trực tiếp (EventSource)
let syncTimer = null;         // gom nhiều thay đổi thành 1 lần gửi
let syncRetryTimer = null;    // hẹn giờ nối lại khi mất kết nối
let syncUploading = false;
let renderPending = false;    // có dữ liệu mới nhưng đang gõ dở: chờ rời ô rồi mới vẽ lại

// Trạng thái đồng bộ (cất trong localStorage để tắt trang vẫn nhớ)
let syncState = {
  snapshot: {},        // bản chụp từng việc lần trước: { id: chữ JSON của việc (không có updatedAt) }
  deleted: {},         // bia mộ: { id: lúc xóa }
  pending: {},         // hàng chờ gửi lên mây: { id: việc hoặc bia mộ }
  catsBody: null,      // bản chụp danh sách loại
  catsUpdatedAt: 0,    // lúc sửa danh sách loại gần nhất
  catsPending: false,  // danh sách loại đang chờ gửi
};

// Đã điền 2 thông tin Firebase chưa?
function syncConfigured() {
  return FIREBASE_CONFIG.apiKey !== '' && FIREBASE_CONFIG.databaseURL !== '';
}

// Lúc sửa gần nhất của một việc (việc cũ chưa có updatedAt thì lấy giờ bắt đầu)
function syncTimeOf(todo) {
  return todo.updatedAt || todo.startedAt || todo.id || 0;
}

// Chữ JSON của một việc, bỏ updatedAt ra (để so xem việc có đổi gì không)
function syncBodyOf(todo) {
  const copy = Object.assign({}, todo);
  delete copy.updatedAt;
  return JSON.stringify(copy);
}

function syncSaveState() {
  localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(syncState));
}

// Mở trang: đọc trạng thái đồng bộ. Lần đầu tiên thì chụp lại danh sách hiện có (không coi là "vừa sửa")
function syncInit() {
  const savedState = localStorage.getItem(SYNC_STATE_KEY);
  if (savedState) {
    syncState = Object.assign(syncState, JSON.parse(savedState));
  } else {
    todos.forEach(function (t) { syncState.snapshot[t.id] = syncBodyOf(t); });
    syncState.catsBody = JSON.stringify(categories);
    syncSaveState();
  }
  const savedAuth = localStorage.getItem(SYNC_AUTH_KEY);
  if (savedAuth) syncAuth = JSON.parse(savedAuth);
}

// CHỖ DUY NHẤT đánh dấu thay đổi (save() gọi hàm này).
// So từng việc với bản chụp lần trước: việc mới / đã đổi -> ghi updatedAt = bây giờ;
// việc biến mất -> để lại bia mộ. Nhờ vậy không phải sửa từng hàm thêm / xóa / tích / chuyển ngày.
function syncStamp() {
  const now = Date.now();
  const seen = {};
  todos.forEach(function (t) {
    seen[t.id] = true;
    const body = syncBodyOf(t);
    if (syncState.snapshot[t.id] !== body) {
      t.updatedAt = now;
      syncState.snapshot[t.id] = body;
      delete syncState.deleted[t.id];
      if (syncAuth) syncState.pending[t.id] = t;
    }
  });
  Object.keys(syncState.snapshot).forEach(function (id) {
    if (seen[id]) return;
    delete syncState.snapshot[id];
    syncState.deleted[id] = now;
    if (syncAuth) syncState.pending[id] = { id: Number(id), deleted: true, updatedAt: now };
  });
  const catsBody = JSON.stringify(categories);
  if (syncState.catsBody !== catsBody) {
    syncState.catsBody = catsBody;
    syncState.catsUpdatedAt = now;
    if (syncAuth) syncState.catsPending = true;
  }
  syncSaveState();
  syncSchedule();
}

// Việc nhận từ mây: Firebase không cất ô trống (null), nên điền lại giá trị dự phòng
function syncNormalize(remote) {
  return Object.assign({
    done: false, startedAt: null, finishedAt: null, category: DEFAULT_CATEGORY,
    deadline: null, myDay: false, important: false, planned: false, note: '', alarmMuted: false,
  }, remote, { id: Number(remote.id) });
}

// TRỘN các việc nhận từ mây vào danh sách. remoteMap = { id: việc hoặc bia mộ }.
// fullList = true: đây là TOÀN BỘ kho (lần đầu nối) -> việc chỉ có ở máy này thì gửi lên.
// Trả về true nếu danh sách trên máy này có đổi
function syncMerge(remoteMap, fullList) {
  let changed = false;
  const localById = {};
  todos.forEach(function (t) { localById[t.id] = t; });

  Object.keys(remoteMap || {}).forEach(function (id) {
    const remote = remoteMap[id];
    if (!remote) return;
    const local = localById[id];
    const localTime  = local ? syncTimeOf(local) : (syncState.deleted[id] || -1);
    const remoteTime = remote.updatedAt || 0;

    if (remoteTime > localTime) {
      // Bản trên mây mới hơn: dùng bản trên mây
      if (remote.deleted) {
        if (local) {
          todos = todos.filter(function (t) { return String(t.id) !== id; });
          changed = true;
        }
        delete syncState.snapshot[id];
        syncState.deleted[id] = remoteTime;
      } else {
        const todo = syncNormalize(remote);
        if (local) {
          todos[todos.indexOf(local)] = todo;
        } else {
          todos.push(todo);
        }
        syncState.snapshot[id] = syncBodyOf(todo);
        delete syncState.deleted[id];
        changed = true;
      }
      delete syncState.pending[id];
    } else if (localTime > remoteTime) {
      // Bản ở máy này mới hơn: gửi lên
      syncState.pending[id] = local || { id: Number(id), deleted: true, updatedAt: syncState.deleted[id] };
    }
  });

  if (fullList) {
    // Việc / bia mộ chỉ có ở máy này: gửi lên
    todos.forEach(function (t) {
      if (!remoteMap || !remoteMap[t.id]) syncState.pending[t.id] = t;
    });
    Object.keys(syncState.deleted).forEach(function (id) {
      if (!remoteMap || !remoteMap[id]) {
        syncState.pending[id] = { id: Number(id), deleted: true, updatedAt: syncState.deleted[id] };
      }
    });
  }
  return changed;
}

// Trộn danh sách loại: bản nào mới hơn thì thắng. Trả về true nếu loại trên máy này có đổi
function syncMergeCategories(remote) {
  if (remote && remote.updatedAt > syncState.catsUpdatedAt && isValidCategories(remote.list)) {
    categories = remote.list;
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    syncState.catsBody = JSON.stringify(categories);
    syncState.catsUpdatedAt = remote.updatedAt;
    syncState.catsPending = false;
    return true;
  }
  if (!remote || syncState.catsUpdatedAt > remote.updatedAt) syncState.catsPending = true;
  return false;
}

// Có dữ liệu mới từ mây: cất lại, vẽ lại, gửi phần máy này mới hơn
function syncAfterMerge(changed) {
  syncSaveState();
  if (changed) {
    save();          // cất vào trình duyệt + file mặc định (không tạo thay đổi mới vì bản chụp đã khớp)
    renderSoon();
  }
  syncSetStatus('✅ Đã đồng bộ lúc ' + formatClock(Date.now()) + '.');
  syncSchedule();
}

// Vẽ lại, nhưng nếu đang gõ trong ô của danh sách / đang mở hộp thoại thì chờ xong mới vẽ (để không mất con trỏ)
function renderSoon() {
  const active = document.activeElement;
  const typing = active && active.closest && active.closest('#todo-list');
  if (typing || detailDialog.open || moveDialog.open) {
    renderPending = true;
    return;
  }
  renderPending = false;
  render();
}

// ----- Đăng nhập (Firebase Authentication, gọi thẳng bằng fetch) -----

// Đổi mã lỗi tiếng Anh của Firebase thành câu tiếng Việt
function syncErrorText(code) {
  const messages = {
    EMAIL_NOT_FOUND: 'Không có tài khoản với email này.',
    INVALID_PASSWORD: 'Sai mật khẩu.',
    INVALID_LOGIN_CREDENTIALS: 'Sai email hoặc mật khẩu.',
    INVALID_EMAIL: 'Email viết chưa đúng.',
    USER_DISABLED: 'Tài khoản đã bị khóa.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Thử sai nhiều lần quá, đợi vài phút rồi thử lại.',
    TOKEN_EXPIRED: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.',
    INVALID_REFRESH_TOKEN: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.',
  };
  const key = String(code || '').split(' ')[0];
  return messages[key] || ('Lỗi: ' + code);
}

// Đăng nhập bằng email + mật khẩu. Mật khẩu chỉ gửi đi 1 lần, không cất lại ở đâu cả
async function syncSignIn(email, password) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' +
                               FIREBASE_CONFIG.apiKey, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, password: password, returnSecureToken: true }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(syncErrorText(data.error && data.error.message));
  syncAuth = { uid: data.localId, email: data.email, refreshToken: data.refreshToken };
  syncIdToken = data.idToken;
  syncTokenExpires = Date.now() + (Number(data.expiresIn) - 60) * 1000;
  localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify(syncAuth));
}

// Lấy "vé vào kho" còn hạn (hết hạn thì xin vé mới bằng refreshToken, không cần mật khẩu)
async function syncGetToken() {
  if (syncIdToken && Date.now() < syncTokenExpires) return syncIdToken;
  const response = await fetch('https://securetoken.googleapis.com/v1/token?key=' + FIREBASE_CONFIG.apiKey, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(syncAuth.refreshToken),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(syncErrorText(data.error && data.error.message));
    error.authFailed = response.status === 400;   // refreshToken hỏng / hết hạn: phải đăng nhập lại
    throw error;
  }
  syncIdToken = data.id_token;
  syncTokenExpires = Date.now() + (Number(data.expires_in) - 60) * 1000;
  syncAuth.refreshToken = data.refresh_token;
  localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify(syncAuth));
  return syncIdToken;
}

// Địa chỉ ngăn kho của tài khoản này. Ví dụ: https://.../users/abc123.json?auth=<vé>
async function syncUrl() {
  const token = await syncGetToken();
  return FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '') + '/users/' + syncAuth.uid + '.json?auth=' + token;
}

// ----- Nghe thay đổi trực tiếp (EventSource = đường nghe một chiều, có sẵn trong trình duyệt) -----
let syncConnectCount = 0;   // đếm số lần nối, để lần nối cũ (đang chờ dở) biết mình đã bị thay và tự bỏ
let syncLastEventAt = 0;    // lúc nhận tin gần nhất từ kho (kể cả tin "keep-alive" Firebase gửi ~30 giây/lần)
let syncRenewTimer = null;  // hẹn giờ nối lại trước khi "vé vào kho" hết hạn

async function syncConnect() {
  syncDisconnect();
  if (!syncConfigured() || !syncAuth) return;
  if (!navigator.onLine) {
    syncSetStatus('📴 Mất mạng. Thay đổi được giữ lại, có mạng sẽ tự gửi.');
    return;
  }
  const myCount = ++syncConnectCount;
  syncSetStatus('⏳ Đang nối với kho đồng bộ...');
  let url;
  try {
    url = await syncUrl();
  } catch (error) {
    if (myCount !== syncConnectCount) return;
    syncHandleError(error);
    // Chưa nối được (ví dụ vừa mở khóa điện thoại, mạng chưa kịp lên): 10 giây sau thử lại
    if (syncAuth) syncRetryTimer = setTimeout(syncConnect, 10000);
    return;
  }
  if (myCount !== syncConnectCount) return;   // trong lúc chờ đã có lần nối mới hơn: bỏ lần này
  const stream = new EventSource(url);
  syncStream = stream;
  syncLastEventAt = Date.now();
  // Nối lại 1 lần trước khi vé hết hạn (vé sống 1 giờ), khỏi chờ kho tự đóng đường nghe
  syncRenewTimer = setTimeout(syncConnect, Math.max(60000, syncTokenExpires - Date.now()));

  // Firebase gửi 2 loại tin: "put" (thay cả một chỗ) và "patch" (sửa vài ô trong một chỗ)
  stream.addEventListener('put', function (event) {
    syncLastEventAt = Date.now();
    const message = JSON.parse(event.data);
    syncHandleChange(message.path, message.data, 'put');
  });
  stream.addEventListener('patch', function (event) {
    syncLastEventAt = Date.now();
    const message = JSON.parse(event.data);
    syncHandleChange(message.path, message.data, 'patch');
  });
  // Tin "vẫn còn sống" (không có dữ liệu): chỉ ghi lại giờ để biết đường nghe chưa đứt
  stream.addEventListener('keep-alive', function () {
    syncLastEventAt = Date.now();
  });
  // Vé hết hạn: xin vé mới rồi nối lại
  stream.addEventListener('auth_revoked', function () {
    syncIdToken = null;
    syncConnect();
  });
  // Bị từ chối (sai Rules / tài khoản khác)
  stream.addEventListener('cancel', function () {
    syncSetStatus('⚠️ Kho từ chối đọc dữ liệu. Kiểm tra lại mục Rules trong Firebase.');
    syncDisconnect();
  });
  // Rớt kết nối: đợi 5 giây rồi nối lại (vé mới nếu cần)
  stream.onerror = function () {
    if (syncStream !== stream) return;
    syncDisconnect();
    syncSetStatus('📴 Mất kết nối với kho. Đang thử nối lại...');
    syncRetryTimer = setTimeout(syncConnect, 5000);
  };
}

function syncDisconnect() {
  clearTimeout(syncRetryTimer);
  clearTimeout(syncRenewTimer);
  syncRetryTimer = null;
  if (syncStream) {
    syncStream.close();
    syncStream = null;
  }
}

// "Người canh": cứ 20 giây xem đường nghe còn sống không. Quá 75 giây không có tin nào
// (Firebase gửi keep-alive khoảng 30 giây/lần) thì coi như đã đứt im lặng -> nối lại.
// Hay gặp khi điện thoại tắt màn hình / chuyển app khác rồi mở lại.
function syncWatchdog() {
  if (!syncConfigured() || !syncAuth || !navigator.onLine || document.hidden) return;
  if (syncRetryTimer && !syncStream) return;   // đang chờ thử lại rồi
  if (!syncStream || syncStream.readyState === 2 || Date.now() - syncLastEventAt > 75000) {
    syncConnect();
  }
}

// Xử lý một tin thay đổi. path = chỗ bị đổi, ví dụ '/' (cả kho), '/todos/123', '/categories'
function syncHandleChange(path, data, kind) {
  // Gom về dạng { 'đường/dẫn/đầy/đủ': dữ liệu } cho dễ xử lý
  const base = path.replace(/^\/+|\/+$/g, '');
  const items = {};
  if (kind === 'patch') {
    Object.keys(data || {}).forEach(function (key) { items[(base ? base + '/' : '') + key] = data[key]; });
  } else {
    items[base] = data;
  }

  let changed = false;
  let needFullPull = false;
  Object.keys(items).forEach(function (fullPath) {
    const parts = fullPath === '' ? [] : fullPath.split('/');
    const value = items[fullPath];
    if (parts.length === 0) {                                   // cả kho (lần đầu nối)
      changed = syncMerge((value && value.todos) || {}, true) || changed;
      changed = syncMergeCategories(value && value.categories) || changed;
    } else if (parts[0] === 'todos' && parts.length === 1) {    // cả ngăn todos
      changed = syncMerge(value || {}, false) || changed;
    } else if (parts[0] === 'todos' && parts.length === 2) {    // một việc
      const one = {};
      one[parts[1]] = value;
      changed = syncMerge(one, false) || changed;
    } else if (parts[0] === 'categories' && parts.length === 1) {
      changed = syncMergeCategories(value) || changed;
    } else {
      needFullPull = true;                                      // đổi lẻ một ô sâu bên trong: đọc lại cả kho
    }
  });
  if (needFullPull) {
    syncConnect();   // nối lại: Firebase sẽ gửi lại toàn bộ kho
    return;
  }
  syncAfterMerge(changed);
}

// ----- Gửi thay đổi lên mây -----

// Gom các thay đổi trong 1 giây rồi gửi 1 lần
function syncSchedule() {
  if (!syncConfigured() || !syncAuth) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncUpload, 1000);
}

async function syncUpload() {
  if (!syncConfigured() || !syncAuth || syncUploading) return;
  const ids = Object.keys(syncState.pending);
  if (ids.length === 0 && !syncState.catsPending) return;
  if (!navigator.onLine) {
    syncSetStatus('📴 Mất mạng. ' + ids.length + ' thay đổi đang chờ, có mạng sẽ tự gửi.');
    return;
  }
  // Gửi nhiều chỗ trong 1 lần: { 'todos/123': việc, 'todos/456': bia mộ, 'categories': {...} }
  const body = {};
  const sent = {};
  ids.forEach(function (id) {
    body['todos/' + id] = syncState.pending[id];
    sent[id] = syncState.pending[id].updatedAt;
  });
  const sendCats = syncState.catsPending;
  if (sendCats) body.categories = { list: categories, updatedAt: syncState.catsUpdatedAt };

  syncUploading = true;
  try {
    const response = await fetch(await syncUrl(), { method: 'PATCH', body: JSON.stringify(body) });
    if (!response.ok) throw new Error('Kho trả lỗi ' + response.status);
    // Gửi xong: bỏ khỏi hàng chờ (trừ việc vừa bị sửa tiếp trong lúc đang gửi)
    ids.forEach(function (id) {
      const item = syncState.pending[id];
      if (item && item.updatedAt === sent[id]) delete syncState.pending[id];
    });
    if (sendCats) syncState.catsPending = false;
    syncSaveState();
    syncSetStatus('✅ Đã đồng bộ lúc ' + formatClock(Date.now()) + '.');
  } catch (error) {
    syncHandleError(error);
  } finally {
    syncUploading = false;
  }
  if (Object.keys(syncState.pending).length > 0 && navigator.onLine && syncAuth) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncUpload, 5000);   // còn việc chờ (sửa trong lúc gửi, hoặc lỗi): thử lại sau 5 giây
  }
}

function syncHandleError(error) {
  if (error.authFailed) {
    syncSignOut();
    syncSetStatus('⚠️ ' + error.message);
    return;
  }
  syncSetStatus(navigator.onLine ? '⚠️ Chưa đồng bộ được: ' + error.message : '📴 Mất mạng, có mạng sẽ tự gửi.');
}

// Đăng xuất: ngắt khỏi kho, dữ liệu trên máy này vẫn giữ nguyên
function syncSignOut() {
  syncDisconnect();
  clearTimeout(syncTimer);
  syncAuth = null;
  syncIdToken = null;
  localStorage.removeItem(SYNC_AUTH_KEY);
  syncState.pending = {};
  syncState.catsPending = false;
  syncSaveState();
  syncRenderSetup();
}

// ----- Mục "☁️ Đồng bộ" trong khung Cài đặt -----
function syncSetStatus(message) {
  syncStatusEl.textContent = message;
}

function syncRenderSetup() {
  const loggedIn = Boolean(syncAuth);
  syncForm.hidden = loggedIn || !syncConfigured();
  syncAccountEl.hidden = !loggedIn;
  if (loggedIn) syncUserEl.textContent = '👤 ' + syncAuth.email;
  if (!syncConfigured()) {
    syncSetStatus('Chưa cài Firebase. Làm theo tệp HUONG-DAN-DIEN-THOAI.md rồi điền FIREBASE_CONFIG trong script.js.');
  } else if (!loggedIn) {
    syncSetStatus('Đăng nhập cùng 1 tài khoản trên máy tính và điện thoại để thấy chung danh sách việc.');
  }
}

async function syncOnLogin(event) {
  event.preventDefault();
  const email = syncEmailInput.value.trim();
  const password = syncPasswordInput.value;
  if (email === '' || password === '') {
    syncSetStatus('Nhập email và mật khẩu.');
    return;
  }
  syncSetStatus('⏳ Đang đăng nhập...');
  try {
    await syncSignIn(email, password);
  } catch (error) {
    syncSetStatus('⚠️ ' + (navigator.onLine ? error.message : 'Mất mạng, chưa đăng nhập được.'));
    return;
  }
  syncPasswordInput.value = '';   // xóa mật khẩu khỏi ô ngay
  syncRenderSetup();
  syncConnect();   // nối kho: nhận toàn bộ kho, trộn với việc trên máy này, gửi phần còn thiếu
}

// ----- Các hàm về NGÀY -----

// Đổi thời điểm thành "mã ngày" dạng 'năm-tháng-ngày'. Ví dụ: '2026-12-02'
// Viết năm trước để khi sắp xếp theo chữ cái thì cũng đúng thứ tự ngày
function dateKey(timestamp) {
  const d = new Date(timestamp);
  return d.getFullYear() + '-' +
         String(d.getMonth() + 1).padStart(2, '0') + '-' +   // tháng đếm từ 0 nên phải +1
         String(d.getDate()).padStart(2, '0');
}

// Đổi mã ngày '2026-12-02' thành kiểu Việt Nam '02/12/2026'
function formatDate(key) {
  const parts = key.split('-');   // tách thành ['2026', '12', '02']
  return parts[2] + '/' + parts[1] + '/' + parts[0];
}

// Tìm ngày hôm sau của một mã ngày. Ví dụ: '2026-12-31' -> '2027-01-01'
function nextDay(key) {
  const d = new Date(key + 'T00:00');   // 0 giờ của ngày đó
  d.setDate(d.getDate() + 1);           // cộng 1 ngày (tự lo chuyện sang tháng, sang năm)
  return dateKey(d.getTime());
}

// Lấy ngày của một việc. Việc cũ chưa có "date" thì tính từ giờ bắt đầu
function getDate(todo) {
  return todo.date || dateKey(todo.startedAt || todo.id);
}

// Lấy các việc thuộc một ngày
function todosOfDate(key) {
  return todos.filter(function (todo) { return getDate(todo) === key; });
}

// Đếm số việc đã xong và chưa xong trong một nhóm việc
function countDone(list) {
  const done = list.filter(function (todo) { return todo.done; }).length;
  return { done: done, left: list.length - done };
}

// Vẽ lại ô sổ xuống chọn ngày. Mỗi ngày ghi kèm số việc xong / chưa xong
// Tạo dấu tròn trạng thái (giống ảnh mẫu):
//   'done' = tròn xanh lá có dấu tích trắng,  'left' = tròn đỏ có dấu X trắng
// size = cỡ dấu tính bằng điểm ảnh. Hình vẽ bằng <svg> (chữ cố định do mình viết)
function createStatusIcon(kind, size) {
  const icon = document.createElement('span');
  icon.className = 'status-icon';
  const color = kind === 'done' ? '#3a9d6b' : '#d9534f';
  const mark  = kind === 'done'
    ? '<path d="m6.5 12.5 3.5 3.5 7.5-8"/>'      // dấu tích
    : '<path d="M8 8l8 8M16 8l-8 8"/>';          // dấu X
  icon.innerHTML = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="12" fill="' + color + '"/>' +
    '<g fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + mark + '</g></svg>';
  return icon;
}

function renderDayPicker() {
  const today = dateKey(Date.now());

  // Gom tất cả các ngày có việc, luôn có cả hôm nay và ngày đang xem
  const dates = [today];
  todos.forEach(function (todo) {
    const d = getDate(todo);
    if (!dates.includes(d)) dates.push(d);
  });
  if (!dates.includes(selectedDate)) dates.push(selectedDate);

  dates.sort();      // xếp từ cũ đến mới
  dates.reverse();   // đảo lại: mới nhất lên đầu

  daySelect.innerHTML = '';   // xóa các lựa chọn cũ
  dates.forEach(function (key) {
    const c = countDone(todosOfDate(key));
    const option = document.createElement('option');
    option.value = key;
    // Chữ trong danh sách sổ xuống (thẻ <option> không vẽ được dấu tròn nên chỉ có chữ)
    option.textContent = (key === today ? 'Hôm nay, ' : '') + formatDate(key) +
                         ' — ' + c.done + ' xong, ' + c.left + ' chưa xong';
    if (c.left > 0) {
      option.style.color = '#d9534f';   // ngày còn việc chưa xong thì chữ màu đỏ
    }
    daySelect.append(option);
  });
  daySelect.value = selectedDate;   // chọn sẵn ngày đang xem

  // Lớp hiển thị đè lên ô chọn: "Hôm nay, 04/12/2026 — (xanh) 1 xong, (đỏ) 0 chưa xong"
  const c = countDone(todosOfDate(selectedDate));
  daySelectDisplay.innerHTML = '';
  daySelectDisplay.append(
    (selectedDate === today ? 'Hôm nay, ' : '') + formatDate(selectedDate) + ' — ',
    createStatusIcon('done', 16), ' ' + c.done + ' xong, ',
    createStatusIcon('left', 16), ' ' + c.left + ' chưa xong'
  );
}

// ----- Các hàm về GIỜ -----

// Đổi thời điểm (số mili giây) thành giờ dạng "HH:mm". Ví dụ: "09:05"
// Chưa có thời điểm (null) thì trả về dấu gạch "—"
function formatClock(timestamp) {
  if (!timestamp) return '—';
  const d = new Date(timestamp);   // đổi số thành ngày giờ
  return String(d.getHours()).padStart(2, '0') + ':' +
         String(d.getMinutes()).padStart(2, '0');
}

// Tạo một ô giờ <span> cho cột Bắt đầu hoặc Kết thúc
function createTimeCell(timestamp, extraClass) {
  const cell = document.createElement('span');
  cell.className = 'time ' + extraClass;
  cell.textContent = formatClock(timestamp);
  if (timestamp) {
    // Rê chuột vào sẽ hiện đầy đủ cả ngày, ví dụ "14:30:05 2/12/2026"
    cell.title = new Date(timestamp).toLocaleString('vi-VN');
  }
  return cell;
}

// Lấy mức ưu tiên của một việc = vị trí loại của nó trong danh sách (0 = trên cùng = quan trọng nhất)
function priorityOf(todo) {
  const value = todo.category || DEFAULT_CATEGORY;
  // findIndex(): tìm VỊ TRÍ của loại có value trùng với loại của việc (không thấy thì trả về -1)
  const index = categories.findIndex(function (c) { return c.value === value; });
  return index === -1 ? 999 : index;   // loại lạ (không có trong danh sách) thì xếp cuối
}

// Tạo ô sổ xuống <select> để chọn loại nhiệm vụ cho một việc
function createCategorySelect(todo) {
  const select = document.createElement('select');
  select.className = 'category';
  select.title = 'Chọn loại nhiệm vụ';

  // Mỗi loại là một lựa chọn <option> trong ô sổ xuống
  categories.forEach(function (cat) {
    const option = document.createElement('option');
    option.value = cat.value;
    option.textContent = cat.label;
    select.append(option);
  });

  // Chọn sẵn loại của việc này. Việc cũ chưa có loại, hoặc loại đã bị xóa, thì dùng loại mặc định
  select.value = findCategory(todo.category) ? todo.category : DEFAULT_CATEGORY;

  // Khi người dùng chọn loại khác
  select.addEventListener('change', function () {
    setCategory(todo.id, select.value);
  });
  return select;
}

// ----- Các hàm về HẠN CHÓT và CHUÔNG -----

// Đổi hạn của một việc thành thời điểm (số mili giây) để so sánh với bây giờ
// Ví dụ: ngày '2026-12-02' + hạn '17:30' -> thời điểm 17:30 ngày 02/12/2026
function deadlineTime(todo) {
  if (!todo.deadline) return null;   // chưa đặt hạn
  return new Date(getDate(todo) + 'T' + todo.deadline).getTime();
}

// Tạo ô chuông 🔔. Ghi sẵn hạn và trạng thái vào chuông để updateBells() đọc
function createBell(todo) {
  const bell = document.createElement('span');
  bell.className = 'bell';
  bell.textContent = '🔔';
  bell.dataset.deadline = deadlineTime(todo) || '';
  bell.dataset.done = todo.done;
  bell.dataset.warn = warnMinutesOf(todo);   // số phút báo trước (Gặp khách hàng = 30)
  bell.dataset.id = todo.id;                 // để biết chuông này của việc nào
  // Chuông đang kêu "tít tít": bấm vào thì tắt tiếng (không mở khung chi tiết)
  bell.addEventListener('click', function (event) {
    if (!bell.classList.contains('ringing')) return;   // chuông không kêu: bấm như bấm tên việc
    event.stopPropagation();
    muteAlarm(todo.id);
  });
  return bell;
}

// Tạo ô chọn giờ hạn chót cho một việc. Đổi giờ thì cập nhật luôn chuông bên cạnh
function createDeadlineInput(todo, bell) {
  const input = document.createElement('input');
  input.type = 'time';                 // ô chọn giờ có sẵn của trình duyệt
  input.className = 'deadline';
  input.title = 'Hạn chót: đến giờ này phải xong';
  input.value = todo.deadline || '';
  input.addEventListener('change', function () {
    const changed = setDeadline(todo.id, input.value);
    bell.dataset.deadline = deadlineTime(changed) || '';
    updateBells();
  });
  return input;
}

// ----- Ô TÊN VIỆC, TAG và KHUNG CHI TIẾT -----

// Tạo ô tên việc:  [tên việc       ] [☆]
//                  [🔔 16:00  ☀️ Ngày của tôi ]
// Bấm vào tên thì mở khung chi tiết. Bấm ngôi sao thì bật/tắt "Quan trọng"
function createTextCell(todo, bell) {
  const cell = document.createElement('div');
  cell.className = 'text';

  // Phần bấm được: tên việc và dòng tag bên dưới
  const body = document.createElement('div');
  body.className = 'text-body';
  body.title = 'Bấm để xem chi tiết và ghi chú';
  body.addEventListener('click', function () {
    openDetail(todo.id);
  });

  // Tên việc. Dùng textContent để chữ người dùng gõ luôn hiện đúng là chữ
  const title = document.createElement('span');
  title.className = 'text-title';
  title.textContent = todo.text;
  body.append(title);

  // Dòng tag nhỏ: chỉ hiện những tag đang bật, thêm 📝 nếu có ghi chú
  const tagLine = document.createElement('span');
  tagLine.className = 'tag-line';
  TAGS.forEach(function (tag) {
    if (tag.key === 'important') return;   // "Quan trọng" đã có ngôi sao bên phải rồi
    if (todo[tag.key]) addTagChip(tagLine, tag.label);
  });
  if (todo.note) addTagChip(tagLine, '📝 Có ghi chú');
  tagLine.prepend(bell);   // chuông đứng đầu dòng (chỉ hiện khi việc có hạn và chưa xong)
  body.append(tagLine);

  // Ngôi sao Quan trọng: ☆ rỗng = tắt, ★ đặc = bật
  const star = document.createElement('button');
  star.className = 'star-btn';
  star.classList.toggle('on', Boolean(todo.important));
  star.textContent = todo.important ? '★' : '☆';
  star.title = todo.important ? 'Bỏ đánh dấu Quan trọng' : 'Đánh dấu Quan trọng';
  star.disabled = todo.done;   // việc đã xong thì khóa
  star.addEventListener('click', function () {
    toggleTag(todo.id, 'important');
  });

  cell.append(body, star);
  return cell;
}

// Thêm một "nhãn" nhỏ vào dòng tag
function addTagChip(tagLine, label) {
  const chip = document.createElement('span');
  chip.className = 'tag-chip';
  chip.textContent = label;
  tagLine.append(chip);
}

// Bật/tắt một tag của việc (key là 'myDay', 'important' hoặc 'planned')
function toggleTag(id, key) {
  const todo = todos.find(function (t) { return t.id === id; });
  if (!todo || todo.done) return;   // việc đã xong thì không cho đổi
  todo[key] = !todo[key];           // đang bật thì tắt, đang tắt thì bật
  save();
  render();
  if (detailDialog.open) renderDetail();   // khung chi tiết đang mở thì vẽ lại luôn
}

// Mở khung chi tiết của một việc
function openDetail(id) {
  detailId = id;
  renderDetail();
  detailDialog.showModal();   // showModal(): hiện hộp thoại ở giữa, làm mờ phía sau
}

// Điền thông tin của việc đang mở vào khung chi tiết
function renderDetail() {
  const todo = todos.find(function (t) { return t.id === detailId; });
  if (!todo) return;

  detailName.value = todo.text;
  detailName.disabled = todo.done;   // việc đã xong thì không đổi tên được

  // Bảng thông tin: mỗi dòng gồm tên (dt) và giá trị (dd)
  const cat = findCategory(todo.category || DEFAULT_CATEGORY);
  detailInfo.textContent = '';
  addDetailRow('Trạng thái', todo.done ? '✅ Đã xong' : '❌ Chưa xong');
  addDetailRow('Ngày', formatDate(getDate(todo)));
  addDetailRow('Loại', cat ? cat.label : '—');
  addDetailRow('Bắt đầu', formatClock(todo.startedAt || todo.id));
  addDetailRow('Kết thúc', formatClock(todo.finishedAt));
  addDetailRow('Hạn', todo.deadline || '—');

  // Tô đậm các tag đang bật
  tagBtns.forEach(function (btn) {
    btn.classList.toggle('on', Boolean(todo[btn.dataset.tag]));
    btn.disabled = todo.done;
  });

  detailNote.value = todo.note || '';   // việc cũ chưa có ghi chú thì để trống
  detailLock.hidden = !todo.done;
}

// Thêm một dòng vào bảng thông tin của khung chi tiết
function addDetailRow(name, value) {
  const dt = document.createElement('dt');
  dt.textContent = name;
  const dd = document.createElement('dd');
  dd.textContent = value;
  detailInfo.append(dt, dd);
}

// ----- MỤC CÀI ĐẶT: loại nhiệm vụ và thứ tự ưu tiên -----

// Mở khung Cài đặt
function openSetup() {
  renderSetup();
  setupDialog.showModal();
}

// Vẽ danh sách loại trong khung Cài đặt. Mỗi dòng:
//   1.  [💼 Công việc    ]  ⏰[0]  ▲ ▼ 🗑️
function renderSetup() {
  catListEl.innerHTML = '';
  categories.forEach(function (cat, index) {
    const li = document.createElement('li');
    li.className = 'cat-row';

    // Ô tên loại: sửa xong (rời ô hoặc nhấn Enter) thì lưu
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'cat-label';
    nameInput.maxLength = 30;
    nameInput.value = cat.label;
    nameInput.title = 'Sửa tên loại';
    nameInput.addEventListener('change', function () {
      renameCategory(index, nameInput.value);
    });

    // Ô số phút báo trước hạn
    const warnInput = document.createElement('input');
    warnInput.type = 'number';
    warnInput.className = 'cat-warn';
    warnInput.min = 0;
    warnInput.max = 240;
    warnInput.value = cat.warnBefore || 0;
    warnInput.title = 'Số phút trước hạn thì chuông nháy đỏ (0 = tới hạn mới nháy)';
    warnInput.addEventListener('change', function () {
      setCategoryWarn(index, warnInput.value);
    });
    const warnLabel = document.createElement('label');
    warnLabel.className = 'cat-warn-label';
    warnLabel.append('⏰', warnInput);

    // Nút lên / xuống để đổi thứ tự ưu tiên
    const upBtn = createSetupButton('▲', 'Ưu tiên hơn (đưa lên)', index === 0, function () {
      moveCategory(index, -1);
    });
    const downBtn = createSetupButton('▼', 'Ưu tiên kém hơn (đưa xuống)', index === categories.length - 1, function () {
      moveCategory(index, 1);
    });
    // Nút xóa. Loại mặc định "Khác" không xóa được
    const isDefault = cat.value === DEFAULT_CATEGORY;
    const delBtn = createSetupButton('🗑️', isDefault ? 'Loại mặc định, không xóa được' : 'Xóa loại này', isDefault, function () {
      deleteCategory(index);
    });

    li.append(nameInput, warnLabel, upBtn, downBtn, delBtn);
    catListEl.append(li);
  });
}

// Tạo một nút nhỏ trong khung Cài đặt
function createSetupButton(text, title, disabled, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cat-btn';
  btn.textContent = text;
  btn.title = title;
  btn.disabled = disabled;
  btn.addEventListener('click', onClick);
  return btn;
}

// Sau mỗi thay đổi loại: lưu -> vẽ lại danh sách việc -> vẽ lại khung Cài đặt
function afterCategoryChange() {
  saveCategories();
  render();
  renderSetup();
}

// Đổi chỗ loại ở vị trí index với loại bên trên (step = -1) hoặc bên dưới (step = 1)
function moveCategory(index, step) {
  const target = index + step;
  if (target < 0 || target >= categories.length) return;
  const temp = categories[index];          // đổi chỗ 2 phần tử, giống đổi chỗ 2 bạn ngồi cạnh nhau
  categories[index] = categories[target];
  categories[target] = temp;
  afterCategoryChange();
}

// Đổi tên loại. Để trống thì giữ tên cũ
function renameCategory(index, label) {
  const text = label.trim();
  if (text !== '') categories[index].label = text;
  afterCategoryChange();
}

// Đổi số phút báo trước của loại (chỉ nhận số nguyên từ 0 đến 240)
function setCategoryWarn(index, value) {
  const minutes = Number(value);
  if (Number.isInteger(minutes) && minutes >= 0 && minutes <= 240) {
    categories[index].warnBefore = minutes;
  }
  afterCategoryChange();
}

// Xóa một loại. Các việc đang mang loại đó chuyển sang loại "Khác"
function deleteCategory(index) {
  const cat = categories[index];
  if (cat.value === DEFAULT_CATEGORY) return;
  const used = todos.filter(function (todo) { return todo.category === cat.value; });
  const message = 'Xóa loại "' + cat.label + '"?' +
    (used.length > 0 ? '\n' + used.length + ' việc đang mang loại này sẽ chuyển sang "' + findCategory(DEFAULT_CATEGORY).label + '".' : '');
  if (!confirm(message)) return;

  used.forEach(function (todo) { todo.category = DEFAULT_CATEGORY; });
  categories.splice(index, 1);   // splice: cắt bỏ 1 phần tử ở vị trí index
  save();
  afterCategoryChange();
}

// Thêm loại mới vào CUỐI danh sách (ưu tiên thấp nhất, bấm ▲ để đưa lên)
function addCategory(label) {
  categories.push({
    value: 'cat-' + Date.now(),   // tên ngắn riêng cho máy, không trùng
    label: label,
    warnBefore: 0,
  });
  afterCategoryChange();
}

// ----- GHI CHÚ VIỆC GẤP (cửa sổ nhỏ dưới 1000px) -----

// Đổi số phút thành chữ dễ đọc. Ví dụ: 25 -> "25 phút", 90 -> "1 giờ 30 phút"
function formatMinutes(minutes) {
  if (minutes < 60) return minutes + ' phút';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h + ' giờ' + (m > 0 ? ' ' + m + ' phút' : '');
}

// Lấy các việc gấp: việc HÔM NAY, chưa xong, có hạn, và
// còn dưới URGENT_MINUTES phút (hoặc dưới số phút báo trước của loại, nếu lớn hơn) hoặc đã quá hạn.
// Xếp việc tới hạn sớm nhất lên trên
function urgentTodos() {
  const now = Date.now();
  return todosOfDate(dateKey(now)).filter(function (todo) {
    if (todo.done || !todo.deadline) return false;
    const limit = Math.max(URGENT_MINUTES, warnMinutesOf(todo)) * 60 * 1000;
    return deadlineTime(todo) - now <= limit;
  }).sort(function (a, b) {
    return deadlineTime(a) - deadlineTime(b);
  });
}

// Vẽ tờ ghi chú
function renderNote() {
  const now = Date.now();
  const list = urgentTodos();

  noteClockEl.textContent = formatClock(now);
  noteSubEl.textContent = 'Việc hôm nay còn dưới ' + URGENT_MINUTES + ' phút tới hạn hoặc đã quá hạn';
  noteListEl.innerHTML = '';
  noteEmptyEl.hidden = list.length > 0;

  list.forEach(function (todo) {
    const li = document.createElement('li');
    const minutesLeft = Math.round((deadlineTime(todo) - now) / 60000);   // âm = đã quá hạn
    const late = minutesLeft < 0;
    if (late) li.classList.add('late');

    // Ô tích tròn: tích là xong (vẫn hỏi lại như ở danh sách chính)
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'done-check';
    checkbox.title = 'Tích khi làm xong';
    checkbox.addEventListener('change', function () {
      completeTodo(todo.id, checkbox);
    });

    // Tên việc + dòng nhỏ: "🔔 16:00 · còn 25 phút". Bấm vào thì mở khung chi tiết
    const body = document.createElement('div');
    body.className = 'note-body';
    body.title = 'Bấm để xem chi tiết';
    body.addEventListener('click', function () {
      openDetail(todo.id);
    });
    const title = document.createElement('span');
    title.className = 'note-title';
    title.textContent = todo.text;
    const info = document.createElement('span');
    info.className = 'note-info';
    const ringing = isAlarmRinging(todo, now);
    const icon = (late && todo.alarmMuted) ? '🔕 ' : '🔔 ';
    info.textContent = icon + todo.deadline + ' · ' +
      (late ? 'quá hạn ' + formatMinutes(-minutesLeft) : 'còn ' + formatMinutes(minutesLeft)) +
      (ringing ? ' 🔊' : '');
    if (ringing) {
      // Đang kêu: bấm vào nhãn đỏ thì tắt tiếng (không mở khung chi tiết)
      info.classList.add('ringing');
      info.title = 'Bấm để tắt tiếng';
      info.addEventListener('click', function (event) {
        event.stopPropagation();
        muteAlarm(todo.id);
      });
    }
    body.append(title, info);

    li.append(checkbox, body);
    noteListEl.append(li);
  });

  // Dòng cuối: hôm nay còn bao nhiêu việc, và nhắc cách xem đầy đủ
  const left = countDone(todosOfDate(dateKey(now))).left;
  noteFootEl.textContent = 'Hôm nay còn ' + left + ' việc chưa xong · Phóng to cửa sổ để xem đầy đủ';
}

// ----- NÚT THU NHỎ / PHÓNG TO CỬA SỔ -----
// window.resizeTo / moveTo: đổi cỡ và dời cửa sổ. Trình duyệt CHỈ cho làm việc này với
// cửa sổ riêng (như ứng dụng mở từ lối tắt "Việc cần làm"), không cho với tab thường.

// Thu nhỏ: rộng 1/4 màn hình, cao hết màn hình, nép sát mép phải -> tự hiện tờ ghi chú việc gấp
function shrinkToNote() {
  // Nhớ cỡ và vị trí hiện tại để lát nữa phóng to về đúng như cũ
  localStorage.setItem(WINDOW_KEY, JSON.stringify({
    x: window.screenX, y: window.screenY, w: window.outerWidth, h: window.outerHeight,
  }));
  const width  = Math.max(360, Math.round(screen.availWidth / 4));   // 1/4 bề ngang, ít nhất 360px
  const height = screen.availHeight;
  const left   = (screen.availLeft || 0) + screen.availWidth - width;  // sát mép phải
  const top    = screen.availTop || 0;
  resizeWindow(left, top, width, height);
}

// Phóng to: về lại cỡ trước khi thu nhỏ. Không nhớ được (hoặc cỡ cũ quá nhỏ) thì phóng hết màn hình
function restoreWindow() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(WINDOW_KEY));
  } catch (error) {
    saved = null;
  }
  if (saved && saved.w >= 1000) {
    resizeWindow(saved.x, saved.y, saved.w, saved.h);
  } else {
    resizeWindow(screen.availLeft || 0, screen.availTop || 0, screen.availWidth, screen.availHeight);
  }
}

// Đổi cỡ rồi dời cửa sổ. Sau 0,4 giây kiểm tra: cỡ không đổi = trình duyệt không cho phép
function resizeWindow(left, top, width, height) {
  const before = window.outerWidth;
  window.resizeTo(width, height);
  window.moveTo(left, top);
  setTimeout(function () {
    if (window.outerWidth === before && before !== width) {
      alert('Trình duyệt không cho trang tự đổi cỡ cửa sổ khi mở trong tab thường.\n' +
            'Hãy mở bằng biểu tượng "Việc cần làm" trên Desktop (cửa sổ riêng) rồi bấm lại nút này.');
    }
  }, 400);
}

// Kiểm tra tất cả chuông trên trang: quá hạn mà chưa xong thì nháy đỏ
// Hàm này chạy sau mỗi lần vẽ, và tự chạy lại mỗi 10 giây (xem BƯỚC 7)
function updateBells() {
  const now = Date.now();
  document.querySelectorAll('.bell').forEach(function (bell) {
    const deadline = Number(bell.dataset.deadline);   // '' -> 0 nghĩa là chưa đặt hạn
    const done = bell.dataset.done === 'true';
    const warnMs = Number(bell.dataset.warn || 0) * 60 * 1000;   // đổi phút ra mili giây
    bell.classList.remove('waiting', 'overdue', 'ringing');      // xóa trạng thái cũ
    bell.title = '';
    bell.textContent = '🔔';

    if (!deadline || done) return;   // chưa đặt hạn hoặc đã xong: chuông ẩn

    bell.textContent = '🔔 ' + formatClock(deadline);   // hiện kèm giờ hạn, ví dụ "🔔 16:00"

    if (now > deadline) {
      bell.classList.add('overdue');   // đã quá giờ: nháy đỏ (nháy mãi, kể cả khi đã tắt tiếng)
      const todo = todos.find(function (t) { return t.id === Number(bell.dataset.id); });
      if (todo && isAlarmRinging(todo, now)) {
        bell.classList.add('ringing');                  // đang kêu: bấm được để tắt
        bell.textContent = '🔔 ' + formatClock(deadline) + ' 🔊';
        bell.title = 'Quá hạn rồi! Đang kêu tít tít. Bấm vào chuông để tắt tiếng';
      } else if (todo && todo.alarmMuted) {
        bell.textContent = '🔕 ' + formatClock(deadline);   // đã tắt tiếng nhưng vẫn nháy
        bell.title = 'Quá hạn rồi! (đã tắt tiếng)';
      } else {
        bell.title = 'Quá hạn rồi! Làm ngay nhé';
      }
    } else if (warnMs > 0 && now > deadline - warnMs) {
      bell.classList.add('overdue');   // Gặp khách hàng: còn dưới 30 phút cũng nháy đỏ
      bell.title = 'Còn dưới ' + (warnMs / 60000) + ' phút là tới hạn lúc ' + formatClock(deadline) + '! Chuẩn bị đi nhé';
    } else {
      bell.classList.add('waiting');   // chưa tới giờ: hiện mờ
      bell.title = 'Hạn lúc ' + formatClock(deadline);
    }
  });
}

// ----- CHUÔNG BÁO ĐỘNG KHI QUÁ HẠN (tiếng "tít tít") -----
// Việc HÔM NAY, chưa xong, đã quá hạn và chưa bị tắt tiếng thì kêu.
// Bấm vào chuông (hoặc nhãn đỏ trên tờ ghi chú) thì todo.alarmMuted = true:
// tắt tiếng hẳn, không kêu lại nữa, nhưng chuông VẪN NHÁY ĐỎ.
// Đổi hạn hoặc chuyển việc sang ngày mới thì bật tiếng lại cho hạn mới.

let alarmAudio = null;   // "bộ phát âm thanh" dùng chung (Web Audio có sẵn, không cần tệp âm thanh)

// Việc này có đang phải kêu không?
function isAlarmRinging(todo, now) {
  const deadline = deadlineTime(todo);
  return !todo.done && !todo.alarmMuted && Boolean(deadline) &&
    now > deadline && getDate(todo) === dateKey(now);
}

// Trình duyệt chỉ cho phát tiếng SAU KHI bạn đã bấm vào trang ít nhất 1 lần.
// Nên lần bấm đầu tiên vào trang sẽ "mở khóa" bộ phát âm thanh
function unlockAlarmAudio() {
  if (alarmAudio === null) alarmAudio = new AudioContext();
  if (alarmAudio.state === 'suspended') alarmAudio.resume();
}

// Kêu "tít tít": 2 tiếng bíp ngắn liền nhau
function alarmBeep() {
  if (alarmAudio === null || alarmAudio.state !== 'running') return;   // chưa mở khóa thì thôi
  [0, 0.2].forEach(function (startAt) {
    const sound = alarmAudio.createOscillator();
    sound.frequency.value = 1200;                        // cao hơn tiếng Pomodoro cho dễ phân biệt
    sound.connect(alarmAudio.destination);
    sound.start(alarmAudio.currentTime + startAt);
    sound.stop(alarmAudio.currentTime + startAt + 0.12); // mỗi tiếng dài 0,12 giây
  });
}

// Chạy mỗi ALARM_INTERVAL: còn việc nào phải kêu thì kêu
function checkAlarm() {
  const now = Date.now();
  const ringing = todos.some(function (todo) { return isAlarmRinging(todo, now); });
  if (ringing) alarmBeep();
}

// Tắt tiếng chuông của 1 việc (lưu lại, mở lại trang cũng không kêu nữa)
function muteAlarm(id) {
  const todo = todos.find(function (t) { return t.id === id; });
  if (!todo) return;
  todo.alarmMuted = true;
  save();
  updateBells();   // chỉ cập nhật chuông, không vẽ lại cả danh sách
  renderNote();
}

// ----- NGÀY LỄ VIỆT NAM (tô màu riêng trên lịch tháng) -----
// Ngày lễ theo DƯƠNG lịch: năm nào cũng đúng ngày đó. Dạng 'tháng-ngày'
const VN_HOLIDAYS_SOLAR = {
  '01-01': 'Tết Dương lịch',
  '04-30': 'Ngày Giải phóng miền Nam',
  '05-01': 'Ngày Quốc tế Lao động',
  '09-02': 'Quốc khánh',
};
const VN_TIME_ZONE = 7;     // Việt Nam ở múi giờ UTC+7 (âm lịch Việt Nam tính theo múi giờ này)
const holidayCache = {};    // nhớ ngày lễ của từng năm, khỏi tính lại. Ví dụ holidayCache[2026]

// Ngày lễ theo ÂM lịch (Tết, Giỗ Tổ) rơi vào ngày dương khác nhau mỗi năm,
// nên phải đổi âm -> dương. Các hàm dưới đây là cách tính âm lịch Việt Nam
// (thuật toán của Hồ Ngọc Đức, dựa trên vị trí Mặt Trăng và Mặt Trời), tự viết, không dùng thư viện.
// "Số ngày Julius" (jd) = đếm ngày liên tục từ rất lâu trước đây, để cộng trừ ngày cho dễ.

// Ngày dương -> số ngày Julius
function lunarJdFromDate(dd, mm, yy) {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  return dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) -
    Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

// Số ngày Julius -> [ngày, tháng, năm] dương lịch
function lunarJdToDate(jd) {
  const a = jd + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((b * 146097) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = b * 100 + d - 4800 + Math.floor(m / 10);
  return [day, month, year];
}

// Ngày có trăng non (ngày mùng 1 âm lịch) thứ k, tính từ 01/01/1900
function lunarNewMoonDay(k) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 = jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  let deltaT;
  if (T < -11) {
    deltaT = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltaT = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  return Math.floor(jd1 + C1 - deltaT + 0.5 + VN_TIME_ZONE / 24);
}

// Vị trí Mặt Trời trên đường đi của nó (chia làm 12 phần, trả về 0..11) vào một ngày
function lunarSunLongitude(jd) {
  const T = (jd - 2451545.5 - VN_TIME_ZONE / 24) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - Math.PI * 2 * Math.floor(L / (Math.PI * 2));   // đưa về trong 1 vòng
  return Math.floor((L / Math.PI) * 6);
}

// Ngày bắt đầu tháng 11 âm lịch của năm yy (tháng có ngày Đông chí)
function lunarMonth11(yy) {
  const off = lunarJdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = lunarNewMoonDay(k);
  if (lunarSunLongitude(nm) >= 9) nm = lunarNewMoonDay(k - 1);
  return nm;
}

// Năm âm lịch có tháng nhuận: tìm xem tháng nhuận nằm ở vị trí thứ mấy sau tháng 11
function lunarLeapMonthOffset(a11) {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = lunarSunLongitude(lunarNewMoonDay(k + i));
  do {
    last = arc;
    i = i + 1;
    arc = lunarSunLongitude(lunarNewMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

// Đổi ngày ÂM (tháng thường, không nhuận) -> ngày DƯƠNG. Trả về khóa 'YYYY-MM-DD'
// Ví dụ: lunarToSolar(1, 1, 2026) -> '2026-02-17' (mùng 1 Tết Bính Ngọ)
function lunarToSolar(lunarDay, lunarMonth, lunarYear) {
  let a11;
  let b11;
  if (lunarMonth < 11) {
    a11 = lunarMonth11(lunarYear - 1);
    b11 = lunarMonth11(lunarYear);
  } else {
    a11 = lunarMonth11(lunarYear);
    b11 = lunarMonth11(lunarYear + 1);
  }
  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let off = lunarMonth - 11;
  if (off < 0) off = off + 12;
  if (b11 - a11 > 365) {                       // năm có tháng nhuận
    const leapOff = lunarLeapMonthOffset(a11);
    if (off >= leapOff) off = off + 1;          // tháng nhuận nằm trước -> lùi thêm 1 tháng
  }
  const d = lunarJdToDate(lunarNewMoonDay(k + off) + lunarDay - 1);
  return dateKey(new Date(d[2], d[1] - 1, d[0]).getTime());
}

// Cộng / trừ số ngày vào một khóa ngày. Ví dụ: addDays('2026-02-17', -1) -> '2026-02-16'
function addDays(key, days) {
  const d = new Date(key + 'T00:00');
  d.setDate(d.getDate() + days);
  return dateKey(d.getTime());
}

// Tất cả ngày lễ của một năm dương lịch: { '2026-02-17': 'Tết Nguyên Đán (mùng 1)', ... }
function holidaysOfYear(year) {
  if (holidayCache[year]) return holidayCache[year];   // đã tính rồi thì dùng lại

  const list = {};
  Object.keys(VN_HOLIDAYS_SOLAR).forEach(function (monthDay) {
    list[year + '-' + monthDay] = VN_HOLIDAYS_SOLAR[monthDay];
  });

  // Tết Nguyên Đán: giao thừa (ngày cuối năm âm) + mùng 1, 2, 3 tháng Giêng
  const tet = lunarToSolar(1, 1, year);
  list[addDays(tet, -1)] = 'Tết Nguyên Đán (giao thừa)';
  list[tet]              = 'Tết Nguyên Đán (mùng 1)';
  list[addDays(tet, 1)]  = 'Tết Nguyên Đán (mùng 2)';
  list[addDays(tet, 2)]  = 'Tết Nguyên Đán (mùng 3)';

  // Giỗ Tổ Hùng Vương: mùng 10 tháng 3 âm lịch
  list[lunarToSolar(10, 3, year)] = 'Giỗ Tổ Hùng Vương (10/3 âm lịch)';

  holidayCache[year] = list;
  return list;
}

// Tên ngày lễ của một ngày, không phải ngày lễ thì trả về null
function holidayName(key) {
  return holidaysOfYear(Number(key.slice(0, 4)))[key] || null;
}

// ----- SIDE PANEL "LỊCH CÁC NGÀY" -----

// Giao diện có 3 cỡ, tùy độ rộng cửa sổ (các con số phải giống @media trong style.css):
//   1. Từ 1360px : 3 cột  Lịch | Việc cần làm | Pomodoro
//   2. 1000-1359px: Lịch dính liền khung việc, Pomodoro là cột hẹp hơn đứng cạnh (không đè lên khung việc)
//   3. Dưới 1000px: chỉ hiện tờ GHI CHÚ các việc gấp sắp tới hạn (xem phần GHI CHÚ VIỆC GẤP)
// Hàm này cho biết cửa sổ có đang ở cỡ vừa không (dưới 1360px)
function isDrawerMode() {
  return window.matchMedia('(max-width: 1359px)').matches;
}

// Đang chạy trên ĐIỆN THOẠI không? (màn hình nhỏ + bấm bằng ngón tay)
// Phải khớp với @media "(max-width: 999px) and (pointer: coarse)" trong style.css.
// Trên điện thoại, Lịch và Pomodoro là ngăn kéo phủ lên trang, mỗi lúc chỉ mở 1 cái.
function isPhone() {
  return window.matchMedia('(max-width: 999px) and (pointer: coarse)').matches;
}

// Mở panel Lịch
function openPanel() {
  // Lịch nhảy về tháng của ngày đang xem
  calYear  = Number(selectedDate.slice(0, 4));
  calMonth = Number(selectedDate.slice(5, 7)) - 1;
  if (isPhone()) closePomo();   // điện thoại: đóng ngăn kéo Pomodoro để 2 ngăn kéo không chồng lên nhau
  sidePanel.hidden = false;
  renderPanel();
}

// Đóng panel Lịch
function closePanel() {
  sidePanel.hidden = true;
}

// Chọn một ngày từ panel (ô lịch hoặc danh sách ngày) -> xem việc của ngày đó
function selectDate(key) {
  selectedDate = key;
  if (isPhone()) closePanel();   // điện thoại: chọn ngày xong thì cất ngăn kéo Lịch để thấy danh sách việc
  render();
}

// Vẽ lại cả panel (chỉ khi panel đang mở)
function renderPanel() {
  if (sidePanel.hidden) return;
  renderCalendar();
  renderTagList();
  renderDayList();
}

// Vẽ các tag dưới lịch thành 4 ô xếp lưới 2 cột:
//   [ (biểu tượng)        2 ]
//   [ Ngày của tôi          ]
// Số góc phải = số việc có tag đó trong ngày đang xem. Bấm vào thì chỉ xem các việc có tag đó
function renderTagList() {
  const dayTodos = todosOfDate(selectedDate);
  tagListEl.innerHTML = '';

  // Ô đầu "Tất cả" để bỏ lọc, rồi tới từng tag
  const tiles = [TAG_ALL].concat(TAGS);
  tiles.forEach(function (tag) {
    const count = tag.key === null
      ? dayTodos.length
      : dayTodos.filter(function (todo) { return todo[tag.key]; }).length;

    const tile = document.createElement('button');
    tile.className = 'tag-tile';
    if (tagFilter === tag.key) tile.classList.add('selected');   // tag đang chọn: viền tím xanh

    // Hàng trên: vòng tròn biểu tượng (trái) và con số (phải)
    const top = document.createElement('span');
    top.className = 'tag-tile-top';
    const icon = document.createElement('span');
    icon.className = 'tag-icon';
    icon.style.background = tag.color;
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="white" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + tag.icon + '</svg>';
    const num = document.createElement('span');
    num.className = 'tag-count';
    num.textContent = count;
    top.append(icon, num);

    // Hàng dưới: tên tag
    const name = document.createElement('span');
    name.className = 'tag-name';
    name.textContent = tag.name;
    tile.append(top, name);

    tile.title = tag.key === null
      ? 'Xem tất cả việc của ngày ' + formatDate(selectedDate)
      : tag.label + ': chỉ xem các việc có tag này. Khi đang chọn tag, việc mới thêm sẽ tự có tag này';
    tile.addEventListener('click', function () {
      selectTag(tag.key);
    });
    tagListEl.append(tile);
  });
}

// Chọn một tag để lọc (bấm lại tag đang chọn thì bỏ lọc)
function selectTag(key) {
  tagFilter = (tagFilter === key) ? null : key;
  render();
}

// Lấy chữ của một tag. Ví dụ: 'important' -> '⭐ Quan trọng'
function tagLabel(key) {
  const tag = TAGS.find(function (t) { return t.key === key; });
  return tag ? tag.label : '';
}

// Vẽ lịch của tháng calMonth / năm calYear
function renderCalendar() {
  const today = dateKey(Date.now());
  calTitle.textContent = 'Tháng ' + (calMonth + 1) + '/' + calYear;
  calGrid.innerHTML = '';

  // Hàng tên thứ, bắt đầu từ Thứ Hai: T2 T3 T4 T5 T6 T7 CN
  [1, 2, 3, 4, 5, 6, 0].forEach(function (i) {
    const head = document.createElement('span');
    head.className = 'cal-weekday';
    head.textContent = WEEKDAY_SHORT[i];
    calGrid.append(head);
  });

  // Ngày 1 của tháng rơi vào thứ mấy? Thêm ô trống phía trước cho đúng cột
  const firstDay = new Date(calYear, calMonth, 1);
  const blanks = (firstDay.getDay() + 6) % 7;   // đổi CN=0..T7=6 thành T2=0..CN=6
  for (let i = 0; i < blanks; i++) {
    calGrid.append(document.createElement('span'));
  }

  // Tháng này có bao nhiêu ngày? (ngày 0 của tháng sau = ngày cuối của tháng này)
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(new Date(calYear, calMonth, day).getTime());
    const c = countDone(todosOfDate(key));

    const cell = document.createElement('button');
    cell.className = 'cal-day';
    cell.textContent = day;
    if (key === today) cell.classList.add('today');
    if (key === selectedDate) cell.classList.add('selected');
    const holiday = holidayName(key);
    if (holiday) cell.classList.add('holiday');   // ngày lễ Việt Nam: tô màu riêng
    if (c.left > 0) {
      cell.classList.add('has-left');       // còn việc chưa xong: chấm đỏ
    } else if (c.done > 0) {
      cell.classList.add('all-done');       // xong hết: chấm xanh lá
    }
    cell.title = (holiday ? '🎉 ' + holiday + '\n' : '') + formatDate(key) + (c.done + c.left > 0
      ? ' — ✅ ' + c.done + ' xong, ❌ ' + c.left + ' chưa xong'
      : ' — chưa có việc');
    cell.addEventListener('click', function () {
      selectDate(key);
    });
    calGrid.append(cell);
  }
}

// Vẽ danh sách các ngày có việc, chia 3 nhóm: Sắp tới / Hôm nay / Đã qua
function renderDayList() {
  const today = dateKey(Date.now());
  dayListEl.innerHTML = '';

  // Gom các ngày có việc (không trùng)
  const dates = [];
  todos.forEach(function (todo) {
    const d = getDate(todo);
    if (!dates.includes(d)) dates.push(d);
  });
  dates.sort();   // cũ -> mới

  const future = dates.filter(function (d) { return d > today; });           // sắp tới: gần nhất lên trước
  const past   = dates.filter(function (d) { return d < today; }).reverse(); // đã qua: mới nhất lên trước
  const hasToday = dates.includes(today);

  if (dates.length === 0) {
    dayListEl.textContent = 'Chưa có ngày nào có việc.';
    return;
  }
  addDayGroup('📆 Sắp tới', future);
  addDayGroup('⭐ Hôm nay', hasToday ? [today] : []);
  addDayGroup('🕘 Đã qua', past);
}

// Vẽ một nhóm ngày (bỏ qua nếu nhóm trống)
function addDayGroup(title, dates) {
  if (dates.length === 0) return;
  const heading = document.createElement('div');
  heading.className = 'day-group';
  heading.textContent = title;
  dayListEl.append(heading);
  dates.forEach(function (key) {
    dayListEl.append(createDayItem(key));
  });
}

// Tạo một ô ngày trong danh sách: thứ + ngày, số việc, và tên tối đa 3 việc
function createDayItem(key) {
  const list = todosOfDate(key);
  const c = countDone(list);
  const weekday = WEEKDAY_FULL[new Date(key + 'T00:00').getDay()];

  const item = document.createElement('button');
  item.className = 'day-item';
  if (key === selectedDate) item.classList.add('selected');

  const date = document.createElement('span');
  date.className = 'day-date';
  date.textContent = weekday + ', ' + formatDate(key);

  const counts = document.createElement('span');
  counts.className = 'day-counts';
  const doneEl = document.createElement('span');
  doneEl.className = 'count-done';
  doneEl.append(createStatusIcon('done', 15), ' ' + c.done);
  const leftEl = document.createElement('span');
  leftEl.className = 'count-left';
  leftEl.append(createStatusIcon('left', 15), ' ' + c.left);
  counts.append(doneEl, ' ', leftEl);

  // Tên vài việc đầu tiên, việc đã xong thì gạch ngang
  const tasks = document.createElement('div');
  tasks.className = 'day-tasks';
  list.slice(0, 3).forEach(function (todo) {
    const line = document.createElement('div');
    if (todo.done) {
      line.append(createStatusIcon('done', 11), ' ' + todo.text);   // việc xong: dấu tròn xanh nhỏ
    } else {
      line.textContent = '○ ' + todo.text;
    }
    if (todo.done) line.className = 'task-done';
    tasks.append(line);
  });
  if (list.length > 3) {
    const more = document.createElement('div');
    more.textContent = '+ ' + (list.length - 3) + ' việc nữa';
    tasks.append(more);
  }

  item.append(date, counts, tasks);
  item.addEventListener('click', function () {
    selectDate(key);
  });
  return item;
}

// ----- ĐỒNG HỒ POMODORO (cột phải) -----

// Mở / đóng panel Pomodoro. Đóng panel thì đồng hồ VẪN CHẠY, nút ⏱ trên khung hiện số phút còn lại
function openPomo() {
  if (isPhone()) closePanel();   // điện thoại: mỗi lúc chỉ mở 1 ngăn kéo
  pomoPanel.hidden = false;
}
function closePomo() {
  pomoPanel.hidden = true;
}

// Đổi số giây thành "mm:ss". Ví dụ: 90 -> "01:30"
function pomoFormat(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// Cập nhật mọi thứ của đồng hồ trên màn hình
function pomoRender() {
  const text = pomoFormat(pomoSecondsLeft);
  const running = pomoTimerId !== null;

  pomoTimeEl.textContent = text;
  pomoPanel.classList.remove('work', 'short', 'long');
  pomoPanel.classList.add(pomoMode);                   // đổi màu theo chế độ
  pomoCountEl.textContent = 'Đã hoàn thành: ' + pomoCompleted + ' 🍅';
  pomoStartBtn.textContent = running ? 'Tạm dừng' : 'Bắt đầu';

  // Tô đậm nút chế độ đang chọn, khóa nút khi đang nghỉ dài
  pomoModeBtns.forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.mode === pomoMode);
    btn.disabled = pomoLocked;
  });

  // Nút ⏱ trên khung chính và tiêu đề tab: hiện số phút khi đồng hồ đang chạy
  pomoBtn.textContent = running ? '⏱ ' + text : '⏱ Pomodoro';
  pomoBtn.classList.toggle('running', running);
  document.title = running ? text + ' - Việc cần làm' : 'Việc cần làm';

  // Đồng hồ thu gọn trên tờ ghi chú việc gấp: cùng số giờ, cùng màu chế độ
  notePomoTimeEl.textContent = text;
  notePomoModeEl.textContent = POMO_MODE_LABELS[pomoMode];
  notePomoCountEl.textContent = 'Đã xong: ' + pomoCompleted + ' 🍅';
  notePomoStart.textContent = running ? 'Tạm dừng' : 'Bắt đầu';
  notePomoEl.classList.remove('work', 'short', 'long');
  notePomoEl.classList.add(pomoMode);
}

// Chạy mỗi 1 giây khi đồng hồ đang chạy
function pomoTick() {
  pomoSecondsLeft = pomoSecondsLeft - 1;
  if (pomoSecondsLeft <= 0) {
    pomoFinish();
  } else {
    pomoRender();
  }
}

// Bắt đầu đếm: cứ 1000 mili giây (1 giây) gọi pomoTick một lần
function pomoStart() {
  if (pomoTimerId !== null) return;   // đang chạy rồi thì thôi
  pomoTimerId = setInterval(pomoTick, 1000);
  pomoRender();
}

// Tạm dừng
function pomoPause() {
  clearInterval(pomoTimerId);
  pomoTimerId = null;
  pomoRender();
}

// Chuyển sang chế độ khác và đặt lại thời gian
function pomoSetMode(mode) {
  clearInterval(pomoTimerId);
  pomoTimerId = null;
  pomoMode = mode;
  pomoSecondsLeft = pomoMinutes[mode] * 60;
  pomoRender();
}

// Hiện / ẩn dòng thông báo
// Thông báo hiện ở CẢ panel lớn và đồng hồ thu gọn trên tờ ghi chú
function pomoShowMessage(text) {
  pomoMessageEl.textContent = text;
  pomoMessageEl.hidden = false;
  notePomoMsgEl.textContent = text;
  notePomoMsgEl.hidden = false;
}
function pomoHideMessage() {
  pomoMessageEl.hidden = true;
  notePomoMsgEl.hidden = true;
}

// Khi hết giờ
function pomoFinish() {
  pomoBeep();
  if (pomoMode === 'work') {
    pomoCompleted = pomoCompleted + 1;
    if (pomoCompleted % POMO_SESSIONS_BEFORE_LONG === 0) {
      // Đủ 4 phiên: báo thành công, nghỉ dài và khóa nút chuyển chế độ
      pomoLocked = true;
      pomoSetMode('long');
      pomoShowMessage('🎉 Thành công! Bạn đã hoàn thành ' + pomoCompleted + ' phiên. Hãy đứng dậy đi lại đi! 🚶');
    } else {
      pomoSetMode('short');
      pomoShowMessage('☕ Xong 1 phiên! Nghỉ ngắn một chút nhé.');
    }
    pomoStart();   // tự chạy giờ nghỉ
  } else if (pomoMode === 'long') {
    // Nghỉ dài xong: mở khóa, chờ bạn tự bấm Bắt đầu
    pomoLocked = false;
    pomoSetMode('work');
    pomoShowMessage('💪 Hết giờ nghỉ dài. Bấm "Bắt đầu" để làm tiếp!');
  } else {
    // Nghỉ ngắn xong: về chế độ làm việc, chờ bạn tự bấm Bắt đầu phiên tiếp theo
    pomoSetMode('work');
    pomoShowMessage('💪 Hết giờ nghỉ. Bấm "Bắt đầu" để làm phiên tiếp theo!');
  }
  openPomo();   // hết giờ thì mở panel ra cho bạn thấy thông báo
}

// Tiếng "bíp" bằng Web Audio (không cần tệp âm thanh)
function pomoBeep() {
  const audio = new AudioContext();
  const sound = audio.createOscillator();
  sound.frequency.value = 880;              // cao độ (Hz)
  sound.connect(audio.destination);         // nối ra loa
  sound.start();
  sound.stop(audio.currentTime + 0.5);      // kêu 0,5 giây
}

// Đọc số phút trong một ô nhập. Sai thì trả về null
function pomoReadMinutes(inputEl) {
  const value = Number(inputEl.value);
  if (Number.isInteger(value) && value >= 1 && value <= Number(inputEl.max)) {
    return value;
  }
  return null;
}

// Nút "Lưu cài đặt"
function pomoSaveSettings() {
  const work  = pomoReadMinutes(pomoWorkInput);
  const short = pomoReadMinutes(pomoShortInput);
  const long  = pomoReadMinutes(pomoLongInput);
  if (work === null || short === null || long === null) {
    pomoShowMessage('⚠️ Số phút phải là số nguyên, từ 1 đến 120 (nghỉ tối đa 60).');
    return;
  }
  pomoMinutes = { work: work, short: short, long: long };
  if (pomoTimerId === null) {
    pomoSetMode(pomoMode);   // đang dừng: áp dụng ngay
    pomoShowMessage('✅ Đã lưu cài đặt.');
  } else {
    pomoShowMessage('✅ Đã lưu. Số phút mới áp dụng từ phiên sau.');
  }
}

// ----- NHẬP BẰNG GIỌNG NÓI (các hàm tiền tố voice) -----
// Trình duyệt có sẵn "bộ nghe giọng nói" (Web Speech API), không cần thư viện.
// Chrome / Edge gửi tiếng nói lên máy chủ để đổi thành chữ, nên cần có mạng.
// Nói xong, voiceParse() đọc câu để tìm NGÀY, GIỜ HẠN và chữ "quan trọng",
// phần còn lại là tên việc. Ví dụ:
//   "Gọi khách hàng lúc 3 giờ chiều ngày mai"
//   -> tên "Gọi khách hàng", ngày mai, hạn 15:00

// Bộ nghe giọng nói (Chrome / Edge gọi là webkitSpeechRecognition). Không có thì = undefined
const VoiceRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let voiceRec = null;        // bộ nghe đang chạy (null = đang không nghe)
let voiceMsgTimer = null;   // hẹn giờ ẩn dòng báo

// Số đọc bằng chữ -> số
const VOICE_NUMBER_WORDS = {
  'một': 1, 'hai': 2, 'ba': 3, 'bốn': 4, 'năm': 5, 'sáu': 6, 'bảy': 7, 'tám': 8, 'chín': 9,
  'mười': 10, 'mười một': 11, 'mười hai': 12,
};
// "thứ ..." -> số thứ trong tuần của JavaScript (0 = Chủ nhật, 1 = Thứ Hai ... 6 = Thứ Bảy)
const VOICE_WEEKDAYS = {
  'hai': 1, '2': 1, 'ba': 2, '3': 2, 'tư': 3, 'bốn': 3, '4': 3,
  'năm': 4, '5': 4, 'sáu': 5, '6': 5, 'bảy': 6, '7': 6,
};
// Mẫu tìm chữ (biểu thức chính quy). VOICE_B / VOICE_E: phía trước / phía sau không dính chữ cái hay số,
// để "ba" không khớp nhầm vào giữa chữ "bao". \p{L} = mọi chữ cái, kể cả chữ có dấu
const VOICE_B = '(?<![\\p{L}\\d])';
const VOICE_E = '(?![\\p{L}\\d])';
const VOICE_NUM = '(\\d{1,2}|mười một|mười hai|mười|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)';

// Đổi "3" hoặc "ba" thành số 3
function voiceNumber(word) {
  return /^\d+$/.test(word) ? Number(word) : VOICE_NUMBER_WORDS[word];
}

// Tạo mã ngày từ ngày / tháng / năm nghe được. Thiếu tháng thì lấy tháng này (đã qua thì tháng sau),
// thiếu năm thì lấy năm nay (đã qua thì năm sau). Ngày không có thật (31/2) thì trả về null
function voiceMakeDate(day, month, year, todayKey) {
  const today = new Date(todayKey + 'T00:00');
  let m = month || (today.getMonth() + 1);
  let y = year || today.getFullYear();
  let d = new Date(y, m - 1, day);
  if (!month && d < today) d = new Date(y, m, day);              // ngày này tháng này đã qua -> tháng sau
  if (month && !year && d < today) d = new Date(y + 1, m - 1, day);   // đã qua trong năm nay -> năm sau
  if (d.getDate() !== day) return null;                          // ví dụ 31/2: JavaScript tự nhảy sang tháng 3
  return dateKey(d.getTime());
}

// Đọc câu nói, trả về { text, date, deadline, important }
//   date: mã ngày 'YYYY-MM-DD' hoặc null (không nói ngày)
//   deadline: 'HH:mm' hoặc null (không nói giờ)
function voiceParse(spoken, todayKey) {
  let work  = spoken;                   // câu gốc (giữ chữ hoa), cụm nào hiểu rồi thì xóa đi
  let lower = spoken.toLowerCase();     // bản chữ thường để tìm cho dễ (dài bằng câu gốc)
  const result = { text: '', date: null, deadline: null, important: false };

  // Tìm một mẫu trong câu. Thấy thì thay cụm đó bằng dấu cách (ở cả 2 bản) và trả về kết quả tìm
  function cut(pattern) {
    const match = new RegExp(VOICE_B + pattern + VOICE_E, 'u').exec(lower);
    if (!match) return null;
    const blank = ' '.repeat(match[0].length);
    work  = work.slice(0, match.index)  + blank + work.slice(match.index + match[0].length);
    lower = lower.slice(0, match.index) + blank + lower.slice(match.index + match[0].length);
    return match;
  }

  // 1. "quan trọng" -> bật ⭐
  if (cut('quan trọng')) result.important = true;

  // 2. GIỜ: "lúc 3 giờ chiều", "3 giờ 30", "3 giờ rưỡi", "4 giờ kém 15", "15h", "15:30", "8 giờ tối mai"
  let m = cut('(?:(?:vào|lúc|trước|hạn)\\s+)*' + VOICE_NUM + '\\s*(?:giờ|h|:)' +
              '(?:\\s*(?:(\\d{1,2})(?:\\s*phút)?|(rưỡi)|kém\\s+(\\d{1,2})(?:\\s*phút)?))?' +
              '(?:\\s+(sáng|trưa|chiều|tối|đêm)(?:\\s+(nay|mai))?)?');
  if (m) {
    let hour = voiceNumber(m[1]);
    let minute = 0;
    if (m[2]) minute = Number(m[2]);
    if (m[3]) minute = 30;                                   // "rưỡi" = 30 phút
    if (m[4]) { hour = hour - 1; minute = 60 - Number(m[4]); }   // "4 giờ kém 15" = 3:45
    const period = m[5];
    if (period === 'trưa' && hour <= 3) hour += 12;          // 1 giờ trưa = 13:00
    if ((period === 'chiều' || period === 'tối') && hour < 12) hour += 12;
    if (period === 'đêm' && hour >= 8 && hour < 12) hour += 12;   // 11 giờ đêm = 23:00
    if (!period && hour >= 1 && hour <= 6) hour += 12;       // không nói buổi: "3 giờ" hiểu là 15:00 (giờ làm việc)
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      result.deadline = String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
    }
    if (m[6] === 'nay') result.date = todayKey;
    if (m[6] === 'mai') result.date = addDays(todayKey, 1);
  }

  // 3. NGÀY (chỉ lấy cụm đầu tiên tìm thấy)
  if (!result.date && (m = cut('(?:sáng|trưa|chiều|tối|đêm)\\s+(nay|mai)'))) {        // "tối nay", "sáng mai"
    result.date = m[1] === 'nay' ? todayKey : addDays(todayKey, 1);
  }
  if (!result.date && cut('(?:vào\\s+)?(?:ngày\\s+kia|ngày\\s+mốt|mốt)')) {
    result.date = addDays(todayKey, 2);
  }
  // "ngày mai", hoặc chữ "mai" VIẾT THƯỜNG ở cuối câu ("Mai" viết hoa là tên người: "Gọi chị Mai")
  if (!result.date && (cut('(?:vào\\s+)?ngày\\s+mai') ||
                       (/(^|\s)mai\s*[.!?]?\s*$/u.test(work) && cut('mai(?=\\s*[.!?]?\\s*$)')))) {
    result.date = addDays(todayKey, 1);
  }
  if (!result.date && cut('(?:trong\\s+)?hôm\\s+nay')) {
    result.date = todayKey;
  }
  if (!result.date && (m = cut('(?:vào\\s+)?(?:(chủ\\s+nhật)|thứ\\s+(hai|ba|tư|bốn|năm|sáu|bảy|[2-7]))' +
                               '(?:\\s+(tuần\\s+sau|tuần\\s+tới|tuần\\s+này))?'))) {
    const target = m[1] ? 0 : VOICE_WEEKDAYS[m[2]];
    const todayWd = new Date(todayKey + 'T00:00').getDay();
    if (m[3] && m[3].indexOf('này') === -1) {
      // "thứ hai tuần sau": tuần ở Việt Nam bắt đầu từ Thứ Hai
      const nextMonday = addDays(todayKey, 7 - (todayWd + 6) % 7);
      result.date = addDays(nextMonday, (target + 6) % 7);
    } else {
      result.date = addDays(todayKey, (target - todayWd + 7) % 7);   // ngày đó sắp tới (hôm nay đúng thứ đó thì là hôm nay)
    }
  }
  // "20/12", "ngày 15 tháng 12", "15 tháng 12 năm 2027" (tìm trước mẫu "ngày 15" để "ngày 20/12" không bị cắt đôi)
  if (!result.date && (m = cut('(?:vào\\s+)?(?:(?:ngày|mùng|mồng)\\s+)?(\\d{1,2})\\s*(?:/|tháng)\\s*(\\d{1,2})(?:\\s*(?:/|năm)\\s*(\\d{4}))?'))) {
    result.date = voiceMakeDate(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0, todayKey);
  }
  // "ngày 15", "mùng 3" (tháng này, đã qua thì tháng sau)
  if (!result.date && (m = cut('(?:vào\\s+)?(?:ngày|mùng|mồng)\\s+(\\d{1,2})'))) {
    result.date = voiceMakeDate(Number(m[1]), 0, 0, todayKey);
  }

  // 4. Dọn tên việc: bỏ khoảng trắng thừa, các chữ nối bị bỏ lơ lửng ở đầu / cuối, dấu câu
  let text = work.replace(/\s+/g, ' ').trim();
  text = text.replace(/^(nhắc tôi|nhắc mình|nhắc|thêm việc|thêm)\s+/iu, '');
  let before;
  do {
    before = text;
    text = text.replace(/[\s,.;:!?-]+$/u, '').replace(/^[\s,.;:!?-]+/u, '');
    text = text.replace(/(^|\s)(vào|lúc|trước|hạn|ngày|là|nhé|nha|và)$/iu, '');
  } while (text !== before);
  result.text = text.charAt(0).toUpperCase() + text.slice(1);   // viết hoa chữ đầu
  return result;
}

// Hiện dòng báo dưới ô nhập, tự ẩn sau 8 giây
function voiceShowMessage(text, isError) {
  voiceMsgEl.textContent = text;
  voiceMsgEl.classList.toggle('error', !!isError);
  voiceMsgEl.hidden = false;
  clearTimeout(voiceMsgTimer);
  voiceMsgTimer = setTimeout(function () { voiceMsgEl.hidden = true; }, 8000);
}

// Bấm nút 🎤: bắt đầu nghe. Đang nghe mà bấm lần nữa thì dừng
function voiceStart() {
  if (voiceRec) {
    voiceRec.stop();
    return;
  }
  const rec = new VoiceRecognition();
  rec.lang = 'vi-VN';          // nghe tiếng Việt
  rec.interimResults = true;   // đang nói thì đưa chữ ra dần dần
  let finalText = '';
  let hadError = false;

  // Nghe được tới đâu thì hiện chữ trong ô nhập tới đó
  rec.onresult = function (event) {
    let text = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      text += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    input.value = text;
    if (isFinal) finalText = text;
  };

  rec.onerror = function (event) {
    hadError = true;
    const messages = {
      'not-allowed': '🎤 Chưa được phép dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ trang → cho phép Micro.',
      'service-not-allowed': '🎤 Trình duyệt chặn nhận giọng nói. Hãy mở trang bằng Chrome hoặc Edge.',
      'no-speech': '🎤 Không nghe thấy gì. Bấm 🎤 rồi nói lại nhé.',
      'audio-capture': '🎤 Không tìm thấy micro.',
      'network': '🎤 Nhận giọng nói cần có mạng Internet.',
    };
    if (event.error !== 'aborted') {
      voiceShowMessage(messages[event.error] || ('🎤 Không nhận được giọng nói (' + event.error + ').'), true);
    }
  };

  // Nghe xong (tự dừng khi bạn ngừng nói): thêm việc
  rec.onend = function () {
    voiceRec = null;
    voiceBtn.classList.remove('listening');
    if (finalText.trim() !== '') {
      voiceFinish(finalText);
    } else if (!hadError) {
      voiceMsgEl.hidden = true;
    }
  };

  voiceRec = rec;
  voiceBtn.classList.add('listening');
  voiceShowMessage('🎤 Đang nghe... Nói tên việc, có thể kèm ngày giờ. Ví dụ: "Gọi khách lúc 3 giờ chiều mai".');
  try {
    rec.start();
  } catch (error) {
    voiceRec = null;
    voiceBtn.classList.remove('listening');
    voiceShowMessage('🎤 Không bật được micro.', true);
  }
}

// Đã có câu nói hoàn chỉnh: hiểu câu rồi thêm việc, báo lại đã thêm gì
function voiceFinish(spoken) {
  const parsed = voiceParse(spoken, dateKey(Date.now()));
  if (parsed.text === '') {
    input.value = spoken;
    voiceShowMessage('🎤 Chưa nghe rõ tên việc. Sửa trong ô rồi bấm Thêm nhé.', true);
    return;
  }
  addTodo(parsed.text, { date: parsed.date, deadline: parsed.deadline, important: parsed.important });
  input.value = '';

  const date = parsed.date || selectedDate;
  let message = '✅ Đã thêm "' + parsed.text + '" — ' +
                WEEKDAY_FULL[new Date(date + 'T00:00').getDay()] + ' ' + formatDate(date).slice(0, 5);
  if (parsed.deadline) message += ', hạn ' + parsed.deadline;
  if (parsed.important) message += ', ⭐ quan trọng';
  if (date !== selectedDate) message += ' (đang xem ngày khác: chọn ngày đó để thấy việc)';
  voiceShowMessage(message);
}

// ================================================
// BƯỚC 4: Vẽ danh sách lên trang
// Mỗi lần dữ liệu thay đổi, ta xóa hết danh sách cũ và vẽ lại từ đầu
// ================================================
function render() {
  listEl.innerHTML = '';   // xóa sạch danh sách cũ trên trang

  // Chỉ lấy các việc của ngày đang xem
  const dayTodos = todosOfDate(selectedDate);

  // Trong ngày đó, chọn ra những việc cần hiện, tùy theo nút lọc đang chọn
  const visible = dayTodos.filter(function (todo) {
    if (filter === 'active') return !todo.done;   // chỉ việc chưa xong
    if (filter === 'done')   return todo.done;    // chỉ việc đã xong
    return true;                                  // 'all': hiện hết
  }).filter(function (todo) {
    return tagFilter === null || todo[tagFilter];   // đang chọn tag thì chỉ giữ việc có tag đó
  });

  // Dòng báo đang lọc theo tag
  tagFilterNote.hidden = tagFilter === null;
  tagFilterText.textContent = tagFilter === null ? '' : 'Đang xem các việc có tag ' + tagLabel(tagFilter);

  // Xếp theo mức ưu tiên của loại: Công việc -> Học tập -> Việc nhà -> Sức khỏe -> Khác
  // sort() so sánh từng cặp việc a, b: kết quả âm thì a lên trước, dương thì b lên trước
  // Hai việc cùng loại thì giữ nguyên thứ tự cũ (việc thêm trước nằm trên)
  visible.sort(function (a, b) {
    return priorityOf(a) - priorityOf(b);
  });

  // Với mỗi việc, tạo một dòng <li> và gắn vào danh sách
  visible.forEach(function (todo) {
    const li = document.createElement('li');      // tạo dòng mới
    if (todo.done) li.classList.add('done');      // đã xong thì gắn class "done" để CSS gạch ngang

    // Ô tích hoàn thành (hình tròn). Đã tích rồi thì khóa lại, không bỏ tích được
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'done-check';
    checkbox.checked = todo.done;
    if (todo.done) {
      checkbox.disabled = true;
      checkbox.title = 'Đã hoàn thành, không thể bỏ tích';
    } else {
      checkbox.title = 'Tích khi làm xong (tích rồi sẽ không bỏ được)';
      checkbox.addEventListener('change', function () {
        completeTodo(todo.id, checkbox);
      });
    }

    // Chuông báo hạn. Chuông nằm ở dòng nhỏ DƯỚI tên việc (cạnh các tag)
    const bell = createBell(todo);

    // Ô tên việc: tên + dòng tag (có chuông) + ngôi sao. Bấm vào tên thì mở khung chi tiết
    const text = createTextCell(todo, bell);

    // Nút xóa
    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.textContent = '🗑️';
    del.title = 'Xóa việc này';
    del.addEventListener('click', function () {
      deleteTodo(todo.id);
    });

    // 2 cột giờ. Việc cũ (thêm trước khi có tính năng này) chưa có startedAt,
    // nên dùng tạm id, vì id cũng chính là thời điểm lúc thêm việc
    const start = createTimeCell(todo.startedAt || todo.id, 'start');
    const end   = createTimeCell(todo.finishedAt, 'end');

    // Ô sổ xuống chọn loại
    const category = createCategorySelect(todo);

    // Ô hạn chót. Đổi giờ thì chuông dưới tên việc cập nhật theo
    const deadline = createDeadlineInput(todo, bell);

    // Việc đã xong: khóa ô Loại và ô Hạn, không cho sửa nữa
    category.disabled = todo.done;
    deadline.disabled = todo.done;

    // Nút mũi tên để chuyển việc sang ngày khác (chỉ việc chưa xong mới có)
    const moveCell = createMoveCell(todo);

    // Lắp 8 phần vào dòng, rồi lắp dòng vào danh sách
    li.append(checkbox, text, category, start, end, deadline, moveCell, del);
    listEl.append(li);
  });

  // Danh sách đang hiện mà trống thì hiện câu nhắc
  emptyEl.hidden = visible.length > 0;
  headEl.hidden = visible.length === 0;   // không có việc thì ẩn dòng tiêu đề cột
  if (dayTodos.length === 0) {
    emptyEl.textContent = 'Chưa có việc nào. Thêm việc đầu tiên nhé! ✍️';
  } else if (tagFilter !== null) {
    emptyEl.textContent = 'Không có việc nào có tag ' + tagLabel(tagFilter) + '.';
  } else {
    emptyEl.textContent = 'Không có việc nào ở mục này.';
  }

  // Đếm số việc chưa xong của ngày đang xem
  const left = countDone(dayTodos).left;
  countEl.textContent = 'Còn ' + left + ' việc chưa xong';

  // Vẽ lại ô chọn ngày (vì số việc có thể vừa thay đổi)
  renderDayPicker();

  // Bật hoặc tắt chuông nháy đỏ cho các việc vừa vẽ
  updateBells();

  // Tô đậm nút lọc đang chọn
  filterBtns.forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });

  // Side panel: lịch nhảy đến tháng của ngày đang xem, rồi vẽ lại
  calYear  = Number(selectedDate.slice(0, 4));
  calMonth = Number(selectedDate.slice(5, 7)) - 1;
  renderPanel();

  // Vẽ lại tờ ghi chú việc gấp (dùng khi cửa sổ thu nhỏ)
  renderNote();
}

// ================================================
// BƯỚC 5: Các thao tác với danh sách
// Mỗi thao tác: sửa mảng -> lưu -> vẽ lại
// ================================================

// Thêm việc mới. "extra" (không bắt buộc) = { date, deadline, important } khi thêm bằng giọng nói:
// ngày, giờ hạn và ⭐ nghe được trong câu nói. Bấm nút Thêm thì không có extra
function addTodo(text, extra) {
  extra = extra || {};
  const todo = {
    id: Date.now(),   // dùng thời điểm hiện tại (tính bằng mili giây) làm số riêng
    text: text,
    done: false,
    startedAt: Date.now(),   // ghi lại giờ bắt đầu
    finishedAt: null,        // chưa xong nên chưa có giờ kết thúc
    category: DEFAULT_CATEGORY,
    date: extra.date || selectedDate,   // việc thuộc ngày đang xem (hoặc ngày nói trong câu)
    deadline: extra.deadline || null,   // chưa đặt hạn chót (hoặc giờ nói trong câu)
    myDay: false,            // các tag đánh dấu, lúc đầu đều tắt
    important: !!extra.important,
    planned: false,
    note: '',                // ghi chú, lúc đầu trống
  };
  // Đang chọn một tag (ở panel Lịch) thì việc mới thêm tự mang tag đó
  if (tagFilter !== null) todo[tagFilter] = true;
  todos.push(todo);
  save();
  render();
}

// Đánh dấu một việc là đã xong. CHỈ đi một chiều: chưa xong -> xong
// Hỏi lại trước, vì tích rồi sẽ không bỏ tích được nữa
function completeTodo(id, checkbox) {
  const todo = todos.find(function (t) { return t.id === id; });
  if (!todo || todo.done) return;   // đã xong rồi thì không làm gì

  const ok = confirm('Đánh dấu "' + todo.text + '" là đã xong?\nTích rồi sẽ không bỏ tích được nữa.');
  if (!ok) {
    checkbox.checked = false;   // bấm Hủy -> trả ô tích về như cũ
    return;
  }

  todo.done = true;
  todo.finishedAt = Date.now();   // ghi giờ kết thúc
  save();
  render();
}

// Tạo ô của cột "Chuyển". Việc chưa xong: có nút MŨI TÊN, bấm vào thì hiện hộp chọn ngày
// Việc đã xong: để trống (vẫn giữ chỗ cho các cột thẳng hàng)
function createMoveCell(todo) {
  const cell = document.createElement('span');
  cell.className = 'move-col';
  if (todo.done) return cell;

  const btn = document.createElement('button');
  btn.className = 'move-arrow';
  btn.title = 'Chuyển việc này sang ngày khác';
  // Hình mũi tên vẽ bằng <svg> (chữ cố định do mình viết, không phải chữ người dùng nhập)
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
    'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  btn.addEventListener('click', function () {
    openMoveDialog(todo.id);
  });
  cell.append(btn);
  return cell;
}

// Đổi loại nhiệm vụ của một việc
function setCategory(id, category) {
  todos.forEach(function (todo) {
    if (todo.id === id && !todo.done) {   // việc đã xong thì không cho đổi
      todo.category = category;
    }
  });
  save();
  render();
}

// Đặt hạn chót cho một việc. value là '17:30', hoặc '' nếu xóa hạn
// Không gọi render() để ô giờ không bị vẽ lại khi bạn đang chỉnh dở
function setDeadline(id, value) {
  const todo = todos.find(function (t) { return t.id === id; });
  if (todo.done) return todo;   // việc đã xong thì không cho đổi
  todo.deadline = value || null;
  todo.alarmMuted = false;   // hạn mới: quá hạn mới thì lại kêu
  save();
  return todo;
}

// Mở hộp "Chuyển sang ngày khác" cho 1 việc. Ô ngày điền sẵn ngày hôm sau
function openMoveDialog(id) {
  const todo = todos.find(function (t) { return t.id === id; });
  if (!todo || todo.done) return;   // việc đã xong thì không chuyển
  moveId = id;
  moveTaskEl.textContent = todo.text;              // tên việc (chữ người dùng nhập -> textContent)
  moveDate.value = nextDay(todo.date || selectedDate);
  moveDeadline.value = todo.deadline || '';        // điền sẵn hạn cũ, sửa được
  moveWarnEl.hidden = true;
  moveDialog.showModal();
}

// Bấm OK: chuyển việc sang ngày trong ô moveDate. Giờ bắt đầu, loại, hạn chót giữ nguyên
function confirmMove() {
  const todo = todos.find(function (t) { return t.id === moveId; });
  if (!todo) {
    moveDialog.close();
    return;
  }
  const target = moveDate.value;   // ví dụ '2026-12-05'

  // Chưa chọn ngày, hoặc chọn đúng ngày cũ thì nhắc, không đóng hộp
  if (!target || target === (todo.date || selectedDate)) {
    moveWarnEl.textContent = '⚠️ Hãy chọn một ngày khác với ngày hiện tại của việc.';
    moveWarnEl.hidden = false;
    return;
  }

  todo.date = target;   // đổi ngày của việc
  todo.deadline = moveDeadline.value || null;   // hạn mới ở ngày mới (trống = không đặt hạn)
  todo.alarmMuted = false;                      // ngày mới, hạn mới: chuông bật tiếng lại
  save();
  moveDialog.close();
  selectedDate = target;   // chuyển sang xem ngày mới để thấy ngay việc vừa chuyển
  render();
}

// Xóa một việc: giữ lại tất cả các việc có id KHÁC id cần xóa
function deleteTodo(id) {
  todos = todos.filter(function (todo) { return todo.id !== id; });
  save();
  render();
}

// Xóa tất cả việc đã xong CỦA NGÀY ĐANG XEM (ngày khác giữ nguyên)
function clearDone() {
  todos = todos.filter(function (todo) {
    const isThisDay = getDate(todo) === selectedDate;
    return !(todo.done && isThisDay);   // bỏ đi việc vừa "đã xong" vừa "thuộc ngày này"
  });
  save();
  render();
}

// ================================================
// BƯỚC 6: Gắn hàm vào các nút
// ================================================

// Khi bấm "Thêm" hoặc nhấn Enter trong ô nhập
form.addEventListener('submit', function (event) {
  event.preventDefault();          // chặn trang tự tải lại (việc mặc định của form)
  const text = input.value.trim(); // trim(): bỏ khoảng trắng thừa ở 2 đầu
  if (text === '') return;         // ô trống thì không thêm
  addTodo(text);
  input.value = '';                // xóa ô nhập để gõ việc tiếp theo
  input.focus();                   // đặt con trỏ lại vào ô nhập
});

filterBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    filter = btn.dataset.filter;
    render();
  });
});

clearBtn.addEventListener('click', clearDone);

// Nút 🎤: bấm để nói, bấm lần nữa để dừng
voiceBtn.addEventListener('click', voiceStart);

// Chọn ngày khác trong ô sổ xuống -> hiện các việc của ngày đó
daySelect.addEventListener('change', function () {
  selectedDate = daySelect.value;
  render();
});

// Hộp "Chuyển sang ngày khác": OK thì chuyển, Hủy / ✕ thì đóng
moveOkBtn.addEventListener('click', confirmMove);
moveCancel.addEventListener('click', function () {
  moveDialog.close();
});
moveClose.addEventListener('click', function () {
  moveDialog.close();
});
// Đang ở ô ngày mà nhấn Enter cũng như bấm OK
moveDate.addEventListener('keydown', function (event) {
  if (event.key === 'Enter') confirmMove();
});
moveDeadline.addEventListener('keydown', function (event) {
  if (event.key === 'Enter') confirmMove();
});

// Nút Lưu: cất ngay vào trình duyệt và báo "Đã lưu" trong 1,5 giây
// (Mỗi thao tác cũng đã tự lưu, nút này để bạn chắc chắn và thấy được)
saveBtn.addEventListener('click', function () {
  save();
  saveLabel.textContent = 'Đã lưu ✓';     // chỉ đổi chữ, giữ nguyên biểu tượng
  saveBtn.classList.add('saved');         // nút chuyển màu xanh lá trong chốc lát
  setTimeout(function () {
    saveLabel.textContent = 'Lưu';
    saveBtn.classList.remove('saved');
  }, 1500);
});

// ----- Side panel Lịch -----
panelBtn.addEventListener('click', function () {
  if (sidePanel.hidden) {
    openPanel();
  } else {
    closePanel();
  }
});
panelClose.addEventListener('click', closePanel);

// Nút "✕ Bỏ lọc" trên dòng báo đang lọc tag
tagFilterClear.addEventListener('click', function () {
  tagFilter = null;
  render();
});

// Nhấn phím Esc thì đóng cả 2 panel (đồng hồ vẫn chạy)
document.addEventListener('keydown', function (event) {
  if (detailDialog.open || setupDialog.open || moveDialog.open) return;   // đang mở hộp thoại thì Esc chỉ đóng hộp thoại đó
  if (event.key === 'Escape') {
    closePanel();
    closePomo();
  }
});

// Nút ‹ › đổi tháng. new Date tự lo chuyện tháng -1 thành tháng 12 năm trước
calPrev.addEventListener('click', function () {
  const d = new Date(calYear, calMonth - 1, 1);
  calYear = d.getFullYear();
  calMonth = d.getMonth();
  renderCalendar();
});
calNext.addEventListener('click', function () {
  const d = new Date(calYear, calMonth + 1, 1);
  calYear = d.getFullYear();
  calMonth = d.getMonth();
  renderCalendar();
});

// ----- File dữ liệu -----
fileDefaultBtn.addEventListener('click', onDefaultFileClick);
fileSaveBtn.addEventListener('click', saveToFile);
fileOpenBtn.addEventListener('click', openFile);
fileInput.addEventListener('change', openFromFileInput);

// ----- Đồng bộ ☁️ -----
syncForm.addEventListener('submit', syncOnLogin);
syncNowBtn.addEventListener('click', function () {
  syncConnect();   // nối lại: nhận toàn bộ kho, trộn, gửi phần còn thiếu
});
syncLogoutBtn.addEventListener('click', function () {
  if (confirm('Đăng xuất khỏi đồng bộ?\nViệc trên máy này vẫn còn, chỉ không gửi / nhận với máy khác nữa.')) {
    syncSignOut();
  }
});
// Có mạng lại: nối kho và gửi các thay đổi đang chờ. Mất mạng: báo cho biết
window.addEventListener('online', syncConnect);
// Mở lại app (sau khi tắt màn hình / chuyển app khác): nối lại kho để nhận ngay mọi thay đổi đã bỏ lỡ
// và gửi các thay đổi đang chờ. Firebase gửi lại toàn bộ kho, trộn theo luật "mới hơn thắng"
document.addEventListener('visibilitychange', function () {
  if (!document.hidden) syncConnect();
});
setInterval(syncWatchdog, 20000);   // người canh đường nghe (xem syncWatchdog)
window.addEventListener('offline', function () {
  syncSetStatus('📴 Mất mạng. Thay đổi được giữ lại, có mạng sẽ tự gửi.');
});
// Rời khỏi ô đang gõ trong danh sách: nếu có dữ liệu mới từ máy khác đang chờ thì vẽ lại bây giờ
document.addEventListener('focusout', function () {
  if (renderPending) setTimeout(renderSoon, 0);
});

// ----- Đồng hồ Pomodoro -----
pomoBtn.addEventListener('click', function () {
  if (pomoPanel.hidden) {
    openPomo();
  } else {
    closePomo();
  }
});
pomoClose.addEventListener('click', closePomo);

pomoStartBtn.addEventListener('click', function () {
  if (pomoTimerId === null) {
    pomoStart();
  } else {
    pomoPause();
  }
});

pomoResetBtn.addEventListener('click', function () {
  pomoSetMode(pomoMode);   // đặt lại thời gian của chế độ hiện tại
});

// 3 nút chế độ chỉ để BÁO đang ở chế độ nào, bấm vào KHÔNG đổi chế độ.
// Đồng hồ tự chuyển: hết giờ làm việc -> nghỉ, hết giờ nghỉ -> làm việc (xem pomoFinish).
// Nhờ vậy lỡ tay bấm "Nghỉ ngắn" thì đồng hồ chính vẫn đếm tiếp bình thường.
pomoModeBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    if (btn.dataset.mode === pomoMode) return;   // bấm đúng chế độ đang chạy thì thôi
    if (pomoMode === 'work') {
      pomoShowMessage('⏳ Làm xong phiên này (hết giờ) thì đồng hồ mới tự chuyển sang nghỉ.');
    } else {
      pomoShowMessage('⏳ Đang nghỉ. Hết giờ nghỉ thì mới bắt đầu được phiên làm việc tiếp theo.');
    }
  });
});

pomoSaveBtn.addEventListener('click', pomoSaveSettings);

// 2 nút của đồng hồ thu gọn trên tờ ghi chú: làm y như 2 nút của panel lớn
notePomoStart.addEventListener('click', function () {
  pomoStartBtn.click();
});
notePomoReset.addEventListener('click', function () {
  pomoResetBtn.click();
});

// ----- Khung chi tiết công việc -----
detailClose.addEventListener('click', function () {
  detailDialog.close();
});

// Đóng khung (bằng ✕ hoặc phím Esc) thì vẽ lại danh sách để dòng tag / 📝 cập nhật
detailDialog.addEventListener('close', function () {
  detailId = null;
  render();
});

// Đổi tên việc (chạy khi gõ xong và rời ô, hoặc nhấn Enter)
detailName.addEventListener('change', function () {
  const todo = todos.find(function (t) { return t.id === detailId; });
  const text = detailName.value.trim();
  if (!todo || todo.done) return;
  if (text === '') {
    detailName.value = todo.text;   // không cho để tên trống: trả lại tên cũ
    return;
  }
  todo.text = text;
  save();
  render();
});

// Ghi chú: gõ tới đâu lưu tới đó (chưa vẽ lại danh sách để khỏi mất con trỏ)
detailNote.addEventListener('input', function () {
  const todo = todos.find(function (t) { return t.id === detailId; });
  if (!todo) return;
  todo.note = detailNote.value;
  save();
});

// ----- Nút thu nhỏ (cạnh nút ⚙️) và nút phóng to (trên tờ ghi chú) -----
miniBtn.addEventListener('click', shrinkToNote);
noteMaxBtn.addEventListener('click', restoreWindow);

// ----- Khung Cài đặt -----
setupBtn.addEventListener('click', openSetup);
setupClose.addEventListener('click', function () {
  setupDialog.close();
});
catForm.addEventListener('submit', function (event) {
  event.preventDefault();   // không cho trang tải lại
  const label = catName.value.trim();
  if (label === '') return;
  addCategory(label);
  catName.value = '';
  catName.focus();
});

// 3 nút tag trong khung chi tiết
tagBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    toggleTag(detailId, btn.dataset.tag);
  });
});

// ================================================
// BƯỚC 7: Bắt đầu: lấy dữ liệu đã lưu rồi vẽ lên trang
// ================================================
load();
syncInit();     // đọc trạng thái đồng bộ (phải chạy trước lần save() đầu tiên)
render();
pomoRender();   // vẽ đồng hồ lần đầu (25:00)

// Trình duyệt có bộ nghe giọng nói thì mới hiện nút 🎤
if (VoiceRecognition) voiceBtn.hidden = false;

// Điện thoại: chuyển nút 🎤 ra ngoài khung việc, để CSS đặt nó nổi ở GIỮA ĐÁY màn hình
// (ngay trên thanh Home, ngón cái bấm được khi đang đi đường).
// Phải chuyển ra ngoài vì khung việc có "container-type", nút nằm trong đó không dính được vào đáy màn hình
if (isPhone()) document.body.appendChild(voiceBtn);

// Lịch luôn hiện, dính liền danh sách việc (bấm nút 📅 Lịch để ẩn).
// Điện thoại thì không: Lịch là ngăn kéo, bấm nút 📅 Lịch mới mở
if (!isPhone()) openPanel();

// App điện thoại: đăng ký "người gác cổng" sw.js để mất mạng vẫn mở được app.
// Chỉ chạy khi trang mở qua mạng (http/https), mở thẳng file (file://) thì bỏ qua
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  navigator.serviceWorker.register('sw.js').catch(function () {});
}

// Tìm và đọc file mặc định TRƯỚC TIÊN (nếu đã chọn từ lần trước)
initDefaultFile();

// Đồng bộ ☁️: đã đăng nhập từ lần trước thì nối kho luôn (nhận việc mới từ máy khác)
syncRenderSetup();
syncConnect();

// Cứ 10 giây kiểm tra chuông một lần, để tới hạn là chuông tự nháy đỏ
// mà không cần tải lại trang
setInterval(updateBells, 10000);
setInterval(renderNote, 10000);   // tờ ghi chú cũng tự cập nhật số phút còn lại

// Chuông báo động quá hạn: cứ 2 giây kiểm tra, có việc quá hạn chưa tắt tiếng thì kêu "tít tít".
// Lần bấm đầu tiên vào trang sẽ mở khóa âm thanh (trình duyệt bắt buộc như vậy)
document.addEventListener('pointerdown', unlockAlarmAudio);
document.addEventListener('keydown', unlockAlarmAudio);
setInterval(checkAlarm, ALARM_INTERVAL);
