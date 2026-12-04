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
const CATEGORIES = [
  { value: 'study',  label: '📚 Học tập',   priority: 2 },
  { value: 'work',   label: '💼 Công việc', priority: 1 },
  { value: 'home',   label: '🏠 Việc nhà',  priority: 3 },
  { value: 'health', label: '💪 Sức khỏe',  priority: 4 },
  { value: 'other',  label: '📌 Khác',      priority: 5 },
];
const DEFAULT_CATEGORY = 'other';   // việc mới thêm sẽ mang loại này

let todos = [];         // danh sách việc
let filter = 'all';     // đang lọc kiểu nào: 'all' | 'active' | 'done'
let selectedDate = dateKey(Date.now());   // ngày đang xem, mở trang thì là hôm nay
let moveSelection = [];   // id các việc đang được tích ở cột "Chuyển" (không lưu lại)

// ================================================
// BƯỚC 2: Lấy các phần tử trên trang
// ================================================
const form       = document.getElementById('add-form');
const input      = document.getElementById('new-todo');
const listEl     = document.getElementById('todo-list');
const headEl     = document.getElementById('list-head');
const daySelect  = document.getElementById('day-select');
const summaryEl  = document.getElementById('day-summary');
const saveBtn    = document.getElementById('save-btn');
const moveDate   = document.getElementById('move-date');
const moveBtn    = document.getElementById('move-btn');
const emptyEl    = document.getElementById('empty');
const countEl    = document.getElementById('count');
const clearBtn   = document.getElementById('clear-btn');
const filterBtns = document.querySelectorAll('.filter-btn');

// ================================================
// BƯỚC 3: Lưu và lấy dữ liệu (localStorage)
// localStorage chỉ cất được CHỮ, nên phải đổi mảng thành chữ trước khi cất
// ================================================

// Cất mảng todos vào trình duyệt
function save() {
  // JSON.stringify: đổi mảng thành chữ. Ví dụ: [{...}] -> '[{...}]'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// Lấy mảng todos ra khi mở trang
function load() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    // JSON.parse: đổi chữ ngược lại thành mảng
    todos = JSON.parse(saved);
  }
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

// Vẽ dòng tóm tắt của ngày đang xem, số việc chưa xong tô đỏ
function renderSummary(dayTodos) {
  const c = countDone(dayTodos);
  summaryEl.textContent = '';   // xóa nội dung cũ

  const doneEl = document.createElement('span');
  doneEl.className = 'count-done';
  doneEl.textContent = '✅ ' + c.done + ' việc đã xong';

  const leftEl = document.createElement('span');
  leftEl.className = 'count-left';
  leftEl.textContent = '❌ ' + c.left + ' việc chưa xong';

  summaryEl.append('Ngày ' + formatDate(selectedDate) + ': ', doneEl, '  ·  ', leftEl);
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

// Kiểm tra tất cả chuông trên trang: quá hạn mà chưa xong thì nháy đỏ
// Hàm này chạy sau mỗi lần vẽ, và tự chạy lại mỗi 10 giây (xem BƯỚC 7)
function updateBells() {
  const now = Date.now();
  document.querySelectorAll('.bell').forEach(function (bell) {
    const deadline = Number(bell.dataset.deadline);   // '' -> 0 nghĩa là chưa đặt hạn
    const done = bell.dataset.done === 'true';
    bell.classList.remove('waiting', 'overdue');      // xóa trạng thái cũ
    bell.title = '';

    if (!deadline || done) return;   // chưa đặt hạn hoặc đã xong: chuông ẩn

    if (now > deadline) {
      bell.classList.add('overdue');   // đã quá giờ: nháy đỏ
      bell.title = 'Quá hạn rồi! Làm ngay nhé';
    } else {
      bell.classList.add('waiting');   // chưa tới giờ: hiện mờ
      bell.title = 'Hạn lúc ' + formatClock(deadline);
    }
  });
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

    // Ô tích hoàn thành. Đã tích rồi thì khóa lại, không bỏ tích được
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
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

    // Chữ nội dung. Dùng textContent để chữ người dùng gõ luôn hiện đúng là chữ
    const text = document.createElement('span');
    text.className = 'text';
    text.textContent = todo.text;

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

  // Vẽ lại ô chọn ngày và dòng tóm tắt (vì số việc có thể vừa thay đổi)
  renderDayPicker();
  renderSummary(dayTodos);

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

// ================================================
// BƯỚC 7: Bắt đầu: lấy dữ liệu đã lưu rồi vẽ lên trang
// ================================================
load();
render();

// Cứ 10 giây kiểm tra chuông một lần, để tới hạn là chuông tự nháy đỏ
// mà không cần tải lại trang
setInterval(updateBells, 10000);
