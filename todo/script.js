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
const TAGS = [
  { key: 'myDay',     label: '☀️ Ngày của tôi' },
  { key: 'important', label: '⭐ Quan trọng' },
  { key: 'planned',   label: '📅 Đã lên kế hoạch' },
];

// Lấy số phút báo trước của một việc (theo loại). Loại thường thì 0 = tới hạn mới nháy
function warnMinutesOf(todo) {
  const cat = findCategory(todo.category || DEFAULT_CATEGORY);
  return (cat && cat.warnBefore) || 0;
}

let todos = [];         // danh sách việc
let filter = 'all';     // đang lọc kiểu nào: 'all' | 'active' | 'done'
let tagFilter = null;   // đang lọc theo tag nào: null = không lọc, hoặc 'myDay' | 'important' | 'planned'
let selectedDate = dateKey(Date.now());   // ngày đang xem, mở trang thì là hôm nay
let moveSelection = [];   // id các việc đang được tích ở cột "Chuyển" (không lưu lại)

// Side panel Lịch: đang hiện tháng nào (tháng đếm từ 0: 0 = tháng 1, 11 = tháng 12)
let calYear  = Number(selectedDate.slice(0, 4));
let calMonth = Number(selectedDate.slice(5, 7)) - 1;

// File dữ liệu: "tay cầm" của file đã nối (null = chưa nối file nào)
let fileHandle = null;
let fileTimer  = null;   // dùng để gộp nhiều lần lưu liên tiếp thành 1 lần ghi file

// Đồng hồ Pomodoro (cột phải). Các tên đều bắt đầu bằng "pomo" để không trùng với phần việc cần làm
let pomoMinutes = { work: 25, short: 5, long: 15 };   // số phút mỗi chế độ (đổi được trong ô cài đặt)
const POMO_SESSIONS_BEFORE_LONG = 4;                   // làm xong 4 phiên thì được nghỉ dài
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
const saveBtn    = document.getElementById('save-btn');
const saveLabel  = document.getElementById('save-label');
const moveDate   = document.getElementById('move-date');
const moveBtn    = document.getElementById('move-btn');
const emptyEl    = document.getElementById('empty');
const countEl    = document.getElementById('count');
const clearBtn   = document.getElementById('clear-btn');
const filterBtns = document.querySelectorAll('.filter-btn');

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
  // JSON.stringify: đổi mảng thành chữ. Ví dụ: [{...}] -> '[{...}]'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  scheduleFileWrite();   // nếu đã nối với file mặc định thì ghi luôn ra file
}

// Cất danh sách loại nhiệm vụ (sau khi sửa trong mục Cài đặt)
function saveCategories() {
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

// Hiện dòng trạng thái file trong panel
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
  }
}

// Đọc file mặc định rồi nối vào: từ giờ mọi thay đổi tự lưu vào đây
async function useDefaultFile(handle) {
  const file = await handle.getFile();
  const text = await file.text();
  fileHandle = handle;
  showDefaultButton('Đổi file mặc định');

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
    option.textContent = (key === today ? 'Hôm nay, ' : '') + formatDate(key) +
                         ' — ✅ ' + c.done + ' xong, ❌ ' + c.left + ' chưa xong';
    if (c.left > 0) {
      option.style.color = '#d9534f';   // ngày còn việc chưa xong thì chữ màu đỏ
    }
    daySelect.append(option);
  });
  daySelect.value = selectedDate;   // chọn sẵn ngày đang xem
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
    info.textContent = '🔔 ' + todo.deadline + ' · ' +
      (late ? 'quá hạn ' + formatMinutes(-minutesLeft) : 'còn ' + formatMinutes(minutesLeft));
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
    bell.classList.remove('waiting', 'overdue');      // xóa trạng thái cũ
    bell.title = '';
    bell.textContent = '🔔';

    if (!deadline || done) return;   // chưa đặt hạn hoặc đã xong: chuông ẩn

    bell.textContent = '🔔 ' + formatClock(deadline);   // hiện kèm giờ hạn, ví dụ "🔔 16:00"

    if (now > deadline) {
      bell.classList.add('overdue');   // đã quá giờ: nháy đỏ
      bell.title = 'Quá hạn rồi! Làm ngay nhé';
    } else if (warnMs > 0 && now > deadline - warnMs) {
      bell.classList.add('overdue');   // Gặp khách hàng: còn dưới 30 phút cũng nháy đỏ
      bell.title = 'Còn dưới ' + (warnMs / 60000) + ' phút là tới hạn lúc ' + formatClock(deadline) + '! Chuẩn bị đi nhé';
    } else {
      bell.classList.add('waiting');   // chưa tới giờ: hiện mờ
      bell.title = 'Hạn lúc ' + formatClock(deadline);
    }
  });
}

// ----- SIDE PANEL "LỊCH CÁC NGÀY" -----

// Giao diện có 3 cỡ, tùy độ rộng cửa sổ (các con số phải giống @media trong style.css):
//   1. Từ 1360px : 3 cột  Lịch | Việc cần làm | Pomodoro
//   2. 1000-1359px: Lịch dính liền khung việc, Pomodoro trượt ra bên phải (gọi là "ngăn kéo")
//   3. Dưới 1000px: chỉ hiện tờ GHI CHÚ các việc gấp sắp tới hạn (xem phần GHI CHÚ VIỆC GẤP)
// Hàm này cho biết Pomodoro có đang là ngăn kéo không
function isDrawerMode() {
  return window.matchMedia('(max-width: 1359px)').matches;
}

// Mở panel Lịch
function openPanel() {
  // Lịch nhảy về tháng của ngày đang xem
  calYear  = Number(selectedDate.slice(0, 4));
  calMonth = Number(selectedDate.slice(5, 7)) - 1;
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
  render();
}

// Vẽ lại cả panel (chỉ khi panel đang mở)
function renderPanel() {
  if (sidePanel.hidden) return;
  renderCalendar();
  renderTagList();
  renderDayList();
}

// Vẽ danh sách tag dưới lịch:  ☀️ Ngày của tôi ........ 2
// Số bên phải = số việc có tag đó trong ngày đang xem. Bấm vào thì chỉ xem các việc có tag đó
function renderTagList() {
  const dayTodos = todosOfDate(selectedDate);
  tagListEl.innerHTML = '';

  // Dòng đầu "Tất cả việc" để bỏ lọc, rồi tới từng tag
  const rows = [{ key: null, label: '📋 Tất cả việc' }].concat(TAGS);
  rows.forEach(function (tag) {
    const count = tag.key === null
      ? dayTodos.length
      : dayTodos.filter(function (todo) { return todo[tag.key]; }).length;

    const row = document.createElement('button');
    row.className = 'tag-row';
    if (tagFilter === tag.key) row.classList.add('selected');   // tag đang chọn: tô đậm

    const name = document.createElement('span');
    name.textContent = tag.label;
    const num = document.createElement('span');
    num.className = 'tag-count';
    num.textContent = count;
    row.append(name, num);

    row.title = tag.key === null
      ? 'Xem tất cả việc của ngày ' + formatDate(selectedDate)
      : 'Chỉ xem các việc có tag này. Khi đang chọn tag, việc mới thêm sẽ tự có tag này';
    row.addEventListener('click', function () {
      selectTag(tag.key);
    });
    tagListEl.append(row);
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
    if (c.left > 0) {
      cell.classList.add('has-left');       // còn việc chưa xong: chấm đỏ
    } else if (c.done > 0) {
      cell.classList.add('all-done');       // xong hết: chấm xanh lá
    }
    cell.title = formatDate(key) + (c.done + c.left > 0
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
  doneEl.textContent = '✅ ' + c.done;
  const leftEl = document.createElement('span');
  leftEl.className = 'count-left';
  leftEl.textContent = '❌ ' + c.left;
  counts.append(doneEl, ' ', leftEl);

  // Tên vài việc đầu tiên, việc đã xong thì gạch ngang
  const tasks = document.createElement('div');
  tasks.className = 'day-tasks';
  list.slice(0, 3).forEach(function (todo) {
    const line = document.createElement('div');
    line.textContent = (todo.done ? '✓ ' : '○ ') + todo.text;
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
function pomoShowMessage(text) {
  pomoMessageEl.textContent = text;
  pomoMessageEl.hidden = false;
}
function pomoHideMessage() {
  pomoMessageEl.hidden = true;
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

    // Ô tích chọn để chuyển ngày (chỉ việc chưa xong mới có)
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

  // Hàng "Chuyển việc chưa xong": mỗi khi đổi ngày đang xem,
  // ô ngày đích tự điền sẵn ngày hôm sau (bạn vẫn đổi được sang ngày khác)
  if (moveDate.dataset.forDate !== selectedDate) {
    moveDate.value = nextDay(selectedDate);
    moveDate.dataset.forDate = selectedDate;   // ghi nhớ đã điền cho ngày nào
  }

  // Chỉ giữ lại những việc được chọn mà vẫn thuộc ngày này và chưa xong
  // (đổi ngày đang xem, hoặc việc vừa được tích xong, thì tự bỏ chọn)
  moveSelection = moveSelection.filter(function (id) {
    return dayTodos.some(function (todo) { return todo.id === id && !todo.done; });
  });
  updateMoveButton();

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

// Thêm việc mới
function addTodo(text) {
  const todo = {
    id: Date.now(),   // dùng thời điểm hiện tại (tính bằng mili giây) làm số riêng
    text: text,
    done: false,
    startedAt: Date.now(),   // ghi lại giờ bắt đầu
    finishedAt: null,        // chưa xong nên chưa có giờ kết thúc
    category: DEFAULT_CATEGORY,
    date: selectedDate,      // việc thuộc ngày đang xem
    deadline: null,          // chưa đặt hạn chót
    myDay: false,            // các tag đánh dấu, lúc đầu đều tắt
    important: false,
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

// Tạo ô của cột "Chuyển". Việc chưa xong: có ô tích màu tím xanh để chọn chuyển ngày
// Việc đã xong: để trống (vẫn giữ chỗ cho các cột thẳng hàng)
function createMoveCell(todo) {
  const cell = document.createElement('span');
  cell.className = 'move-col';
  if (todo.done) return cell;

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'move-check';
  check.title = 'Chọn để chuyển việc này sang ngày khác';
  check.checked = moveSelection.includes(todo.id);
  check.addEventListener('change', function () {
    if (check.checked) {
      moveSelection.push(todo.id);   // thêm vào danh sách chọn
    } else {
      moveSelection = moveSelection.filter(function (id) { return id !== todo.id; });   // bỏ ra
    }
    updateMoveButton();
  });
  cell.append(check);
  return cell;
}

// Nút ➡️ Chuyển chỉ bấm được khi có ít nhất 1 việc được chọn
function updateMoveButton() {
  moveBtn.disabled = moveSelection.length === 0;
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
  save();
  return todo;
}

// Chuyển các việc ĐÃ CHỌN ở cột "Chuyển" sang ngày trong ô moveDate
// Việc không chọn và việc đã xong thì ở lại. Giờ bắt đầu, loại, hạn chót giữ nguyên
function moveSelected() {
  const target = moveDate.value;   // ví dụ '2026-12-03'

  // Chưa chọn ngày, hoặc chọn đúng ngày đang xem thì không làm gì
  if (!target || target === selectedDate) {
    flashButton(moveBtn, '⚠️ Chọn ngày khác', '➡️ Chuyển');
    return;
  }

  let moved = 0;   // đếm số việc đã chuyển
  todos.forEach(function (todo) {
    if (moveSelection.includes(todo.id) && !todo.done) {
      todo.date = target;   // đổi ngày của việc
      moved = moved + 1;
    }
  });
  moveSelection = [];   // chuyển xong thì bỏ chọn hết
  save();

  selectedDate = target;   // chuyển sang xem ngày mới để thấy ngay các việc vừa chuyển
  render();
  flashButton(moveBtn, '✅ Đã chuyển ' + moved + ' việc', '➡️ Chuyển');
}

// Đổi chữ trên nút trong 2 giây để báo kết quả, rồi trả lại chữ cũ
function flashButton(button, message, original) {
  button.textContent = message;
  setTimeout(function () {
    button.textContent = original;
  }, 2000);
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

// Chọn ngày khác trong ô sổ xuống -> hiện các việc của ngày đó
daySelect.addEventListener('change', function () {
  selectedDate = daySelect.value;
  render();
});

// Nút Chuyển: đưa các việc đã chọn sang ngày trong ô ngày
moveBtn.addEventListener('click', moveSelected);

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
  if (detailDialog.open || setupDialog.open) return;   // đang mở hộp thoại thì Esc chỉ đóng hộp thoại đó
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
render();
pomoRender();   // vẽ đồng hồ lần đầu (25:00)

// Lịch luôn hiện, dính liền danh sách việc (bấm nút 📅 Lịch để ẩn)
openPanel();

// Tìm và đọc file mặc định TRƯỚC TIÊN (nếu đã chọn từ lần trước)
initDefaultFile();

// Cứ 10 giây kiểm tra chuông một lần, để tới hạn là chuông tự nháy đỏ
// mà không cần tải lại trang
setInterval(updateBells, 10000);
setInterval(renderNote, 10000);   // tờ ghi chú cũng tự cập nhật số phút còn lại
