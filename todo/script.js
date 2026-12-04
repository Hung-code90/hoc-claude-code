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

// Các loại nhiệm vụ trong ô sổ xuống
//   value    : tên ngắn để máy lưu (không dấu, không đổi)
//   label    : chữ hiện cho người xem (muốn đổi chữ hay thêm loại thì sửa ở đây)
//   priority : mức ưu tiên, SỐ NHỎ HƠN = QUAN TRỌNG HƠN = XẾP LÊN TRÊN
//   warnBefore: (không bắt buộc) số phút TRƯỚC hạn chót thì chuông bắt đầu nháy đỏ
const CATEGORIES = [
  { value: 'study',    label: '📚 Học tập',          priority: 2 },
  { value: 'work',     label: '💼 Công việc',        priority: 1 },
  { value: 'customer', label: '🤝 Gặp khách hàng',   priority: 1.5, warnBefore: 30 },
  { value: 'home',     label: '🏠 Việc nhà',         priority: 3 },
  { value: 'health',   label: '💪 Sức khỏe',         priority: 4 },
  { value: 'other',    label: '📌 Khác',             priority: 5 },
];
const DEFAULT_CATEGORY = 'other';   // việc mới thêm sẽ mang loại này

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
  const value = todo.category || DEFAULT_CATEGORY;
  const cat = CATEGORIES.find(function (c) { return c.value === value; });
  return (cat && cat.warnBefore) || 0;
}

let todos = [];         // danh sách việc
let filter = 'all';     // đang lọc kiểu nào: 'all' | 'active' | 'done'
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
  scheduleFileWrite();   // nếu đã nối với file dữ liệu thì ghi luôn ra file
}

// Lấy mảng todos ra khi mở trang
function load() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    // JSON.parse: đổi chữ ngược lại thành mảng
    todos = JSON.parse(saved);
  }
}

// ----- FILE DỮ LIỆU (todo-data.json) -----
// localStorage nằm trong trình duyệt, đổi trình duyệt hoặc xóa dữ liệu là mất.
// File .json nằm trên ổ đĩa của bạn, nên lần sau mở lại vẫn còn lịch cũ và lịch tương lai.
// Trình duyệt Chrome / Edge cho phép trang "nối" với 1 file và tự ghi vào đó.
// Trình duyệt khác thì dùng cách tải file về và chọn file lên.

// Trình duyệt này có hỗ trợ cách nối file không?
function canUseFilePicker() {
  return 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
}

// Tạo nội dung file: chữ JSON, thụt dòng 2 dấu cách cho dễ đọc
function buildDataText() {
  const data = {
    app: 'viec-can-lam',                 // tên ứng dụng, để nhận ra đúng file
    version: 1,                          // phiên bản cấu trúc file
    savedAt: new Date().toISOString(),   // lúc lưu
    todos: todos,                        // toàn bộ việc của mọi ngày
  };
  return JSON.stringify(data, null, 2);
}

// Đọc chữ trong file, kiểm tra đúng là dữ liệu Việc cần làm. Trả về mảng việc, hoặc null nếu sai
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
  return list;
}

// Hiện dòng trạng thái file trong panel
function setFileStatus(message) {
  fileStatus.textContent = message;
}

// Gộp nhiều lần lưu liên tiếp: đợi 0,3 giây không có thay đổi mới thì mới ghi file 1 lần
function scheduleFileWrite() {
  if (!fileHandle) return;   // chưa nối file thì thôi
  clearTimeout(fileTimer);
  fileTimer = setTimeout(writeToFile, 300);
}

// Ghi toàn bộ dữ liệu vào file đã nối
// "async / await": chờ máy ghi file xong rồi mới chạy dòng tiếp theo
async function writeToFile() {
  if (!fileHandle) return;
  try {
    const writable = await fileHandle.createWritable();   // mở file để ghi
    await writable.write(buildDataText());               // ghi chữ vào
    await writable.close();                              // đóng file -> lúc này mới thật sự lưu
    setFileStatus('✅ Tự lưu vào "' + fileHandle.name + '" lúc ' + formatClock(Date.now()) + '.');
  } catch (error) {
    fileHandle = null;
    setFileStatus('⚠️ Không ghi được file. Bấm "Lưu ra file" để chọn lại file.');
  }
}

// Nút "💾 Lưu ra file"
async function saveToFile() {
  if (!canUseFilePicker()) {
    downloadDataFile();   // trình duyệt không hỗ trợ: tải file về máy
    return;
  }
  try {
    // Hiện hộp thoại "Lưu thành..." của Windows để bạn chọn chỗ lưu
    fileHandle = await window.showSaveFilePicker({
      suggestedName: 'todo-data.json',
      types: [{ description: 'Dữ liệu Việc cần làm', accept: { 'application/json': ['.json'] } }],
    });
  } catch (error) {
    return;   // bạn bấm Hủy trong hộp thoại thì thôi
  }
  await writeToFile();
}

// Cách dự phòng: tạo file trong bộ nhớ rồi cho trình duyệt tải về
function downloadDataFile() {
  const blob = new Blob([buildDataText()], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'todo-data.json';
  link.click();
  URL.revokeObjectURL(link.href);
  setFileStatus('📥 Đã tải file "todo-data.json" về thư mục Tải xuống. Lần sau bấm "Mở file" để mở lại.');
}

// Nút "📂 Mở file"
async function openFile() {
  if (!canUseFilePicker()) {
    fileInput.click();   // trình duyệt không hỗ trợ: mở hộp chọn file kiểu cũ
    return;
  }
  let handle;
  try {
    const picked = await window.showOpenFilePicker({
      types: [{ description: 'Dữ liệu Việc cần làm', accept: { 'application/json': ['.json'] } }],
    });
    handle = picked[0];
  } catch (error) {
    return;   // bấm Hủy
  }

  // Xin quyền ghi ngay (trình duyệt chỉ cho xin ngay sau khi bạn bấm nút),
  // để từ giờ mỗi thay đổi đều tự lưu vào chính file này
  let canWrite = false;
  try {
    canWrite = (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch (error) {
    canWrite = false;   // không xin được thì vẫn mở để xem (chỉ đọc)
  }

  const file = await handle.getFile();
  const list = parseDataText(await file.text());
  if (!list || !confirmReplace(handle.name)) return;

  fileHandle = canWrite ? handle : null;
  useLoadedTodos(list);
  setFileStatus(fileHandle
    ? '✅ Đã mở "' + handle.name + '". Từ giờ mọi thay đổi tự lưu vào file này.'
    : '📂 Đã mở "' + handle.name + '" (chỉ đọc). Bấm "Lưu ra file" để lưu thay đổi.');
}

// Cách dự phòng: khi chọn xong file trong hộp chọn file kiểu cũ
function openFromFileInput() {
  const file = fileInput.files[0];
  if (!file) return;
  file.text().then(function (text) {
    const list = parseDataText(text);
    if (!list || !confirmReplace(file.name)) return;
    fileHandle = null;
    useLoadedTodos(list);
    setFileStatus('📂 Đã mở "' + file.name + '". Nhớ bấm "Lưu ra file" để cập nhật file.');
  });
  fileInput.value = '';   // xóa lựa chọn để lần sau chọn lại cùng file vẫn được
}

// Hỏi trước khi thay danh sách hiện tại bằng dữ liệu trong file
function confirmReplace(fileName) {
  if (todos.length === 0) return true;   // đang trống thì khỏi hỏi
  return confirm('Thay danh sách hiện tại bằng dữ liệu trong file "' + fileName + '"?\n' +
                 'Các việc đang có trên trang sẽ được thay bằng các việc trong file.');
}

// Dùng danh sách việc vừa đọc từ file
function useLoadedTodos(list) {
  todos = list;
  save();     // cất vào trình duyệt (và ghi lại file nếu đã nối)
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

// Lấy mức ưu tiên của một việc, dựa vào loại của nó
function priorityOf(todo) {
  const value = todo.category || DEFAULT_CATEGORY;
  // find(): tìm trong danh sách loại cái có value trùng với loại của việc
  const cat = CATEGORIES.find(function (c) { return c.value === value; });
  return cat ? cat.priority : 99;   // loại lạ (không có trong danh sách) thì xếp cuối
}

// Tạo ô sổ xuống <select> để chọn loại nhiệm vụ cho một việc
function createCategorySelect(todo) {
  const select = document.createElement('select');
  select.className = 'category';
  select.title = 'Chọn loại nhiệm vụ';

  // Mỗi loại là một lựa chọn <option> trong ô sổ xuống
  CATEGORIES.forEach(function (cat) {
    const option = document.createElement('option');
    option.value = cat.value;
    option.textContent = cat.label;
    select.append(option);
  });

  // Chọn sẵn loại của việc này. Việc cũ chưa có loại thì dùng loại mặc định
  select.value = todo.category || DEFAULT_CATEGORY;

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
//                  [☀️ Ngày của tôi ]
// Bấm vào tên thì mở khung chi tiết. Bấm ngôi sao thì bật/tắt "Quan trọng"
function createTextCell(todo) {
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
  if (tagLine.children.length > 0) body.append(tagLine);   // không có tag thì không thêm dòng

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
  const cat = CATEGORIES.find(function (c) { return c.value === (todo.category || DEFAULT_CATEGORY); });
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

    if (!deadline || done) return;   // chưa đặt hạn hoặc đã xong: chuông ẩn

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

// Màn hình có đủ rộng để xếp 3 cột cạnh nhau không?
// Không đủ (dưới 1360px) thì 2 panel trượt ra đè lên mép màn hình (gọi là "ngăn kéo")
// Con số 1359 phải giống với @media (max-width: 1359px) trong style.css
function isDrawerMode() {
  return window.matchMedia('(max-width: 1359px)').matches;
}

// Mở panel Lịch
function openPanel() {
  // Lịch nhảy về tháng của ngày đang xem
  calYear  = Number(selectedDate.slice(0, 4));
  calMonth = Number(selectedDate.slice(5, 7)) - 1;
  if (isDrawerMode()) closePomo();   // màn hình hẹp: mở Lịch thì đóng Pomodoro cho khỏi đè nhau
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
  // Màn hình hẹp: panel che mất danh sách, nên đóng lại cho bạn thấy việc của ngày vừa chọn
  if (isDrawerMode()) closePanel();
}

// Vẽ lại cả panel (chỉ khi panel đang mở)
function renderPanel() {
  if (sidePanel.hidden) return;
  renderCalendar();
  renderDayList();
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
  if (isDrawerMode()) closePanel();   // màn hình hẹp: mở Pomodoro thì đóng Lịch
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
  });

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

    // Ô tên việc: tên + dòng tag + ngôi sao. Bấm vào tên thì mở khung chi tiết
    const text = createTextCell(todo);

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

    // Ô hạn chót và chuông bên cạnh
    const bell     = createBell(todo);
    const deadline = createDeadlineInput(todo, bell);

    // Việc đã xong: khóa ô Loại và ô Hạn, không cho sửa nữa
    category.disabled = todo.done;
    deadline.disabled = todo.done;

    // Ô tích chọn để chuyển ngày (chỉ việc chưa xong mới có)
    const moveCell = createMoveCell(todo);

    // Lắp 9 phần vào dòng, rồi lắp dòng vào danh sách
    li.append(checkbox, text, category, start, end, deadline, bell, moveCell, del);
    listEl.append(li);
  });

  // Danh sách đang hiện mà trống thì hiện câu nhắc
  emptyEl.hidden = visible.length > 0;
  headEl.hidden = visible.length === 0;   // không có việc thì ẩn dòng tiêu đề cột
  if (dayTodos.length === 0) {
    emptyEl.textContent = 'Chưa có việc nào. Thêm việc đầu tiên nhé! ✍️';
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
}

// ================================================
// BƯỚC 5: Các thao tác với danh sách
// Mỗi thao tác: sửa mảng -> lưu -> vẽ lại
// ================================================

// Thêm việc mới
function addTodo(text) {
  todos.push({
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
  });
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
  saveBtn.textContent = '✅ Đã lưu';
  setTimeout(function () {
    saveBtn.textContent = '💾 Lưu';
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

// Nhấn phím Esc thì đóng cả 2 panel (đồng hồ vẫn chạy)
document.addEventListener('keydown', function (event) {
  if (detailDialog.open) return;   // đang mở khung chi tiết thì Esc chỉ đóng khung đó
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

// Nhắc cách dùng file dữ liệu cho phù hợp với trình duyệt đang dùng
setFileStatus(canUseFilePicker()
  ? 'Chưa nối với file nào. Bấm "Lưu ra file" để tạo file, hoặc "Mở file" để mở file cũ.'
  : 'Trình duyệt này sẽ tải file về và chọn file lên (không tự lưu vào file được).');

// Cứ 10 giây kiểm tra chuông một lần, để tới hạn là chuông tự nháy đỏ
// mà không cần tải lại trang
setInterval(updateBells, 10000);
