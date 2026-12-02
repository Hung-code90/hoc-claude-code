// ================================================
// BƯỚC 1: Dữ liệu
// "todos" là một MẢNG (danh sách). Mỗi việc là một "đồ vật" có 3 thông tin:
//   id   : số riêng để phân biệt các việc
//   text : nội dung việc
//   done : true = đã xong, false = chưa xong
// Ví dụ: [ { id: 1, text: 'Học bài', done: false } ]
// ================================================
const STORAGE_KEY = 'todos';   // tên "ngăn kéo" để cất dữ liệu trong trình duyệt

let todos = [];         // danh sách việc
let filter = 'all';     // đang lọc kiểu nào: 'all' | 'active' | 'done'

// ================================================
// BƯỚC 2: Lấy các phần tử trên trang
// ================================================
const form       = document.getElementById('add-form');
const input      = document.getElementById('new-todo');
const listEl     = document.getElementById('todo-list');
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

// ================================================
// BƯỚC 4: Vẽ danh sách lên trang
// Mỗi lần dữ liệu thay đổi, ta xóa hết danh sách cũ và vẽ lại từ đầu
// ================================================
function render() {
  listEl.innerHTML = '';   // xóa sạch danh sách cũ trên trang

  // Chọn ra những việc cần hiện, tùy theo nút lọc đang chọn
  const visible = todos.filter(function (todo) {
    if (filter === 'active') return !todo.done;   // chỉ việc chưa xong
    if (filter === 'done')   return todo.done;    // chỉ việc đã xong
    return true;                                  // 'all': hiện hết
  });

  // Với mỗi việc, tạo một dòng <li> và gắn vào danh sách
  visible.forEach(function (todo) {
    const li = document.createElement('li');      // tạo dòng mới
    if (todo.done) li.classList.add('done');      // đã xong thì gắn class "done" để CSS gạch ngang

    // Ô tích
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = todo.done;
    checkbox.addEventListener('change', function () {
      toggleTodo(todo.id);
    });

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

    // Lắp 3 phần vào dòng, rồi lắp dòng vào danh sách
    li.append(checkbox, text, del);
    listEl.append(li);
  });

  // Danh sách đang hiện mà trống thì hiện câu nhắc
  emptyEl.hidden = visible.length > 0;
  if (todos.length === 0) {
    emptyEl.textContent = 'Chưa có việc nào. Thêm việc đầu tiên nhé! ✍️';
  } else {
    emptyEl.textContent = 'Không có việc nào ở mục này.';
  }

  // Đếm số việc chưa xong
  const left = todos.filter(function (todo) { return !todo.done; }).length;
  countEl.textContent = 'Còn ' + left + ' việc chưa xong';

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
  });
  save();
  render();
}

// Đổi trạng thái xong / chưa xong
function toggleTodo(id) {
  todos.forEach(function (todo) {
    if (todo.id === id) {
      todo.done = !todo.done;   // dấu ! nghĩa là "ngược lại": true <-> false
    }
  });
  save();
  render();
}

// Xóa một việc: giữ lại tất cả các việc có id KHÁC id cần xóa
function deleteTodo(id) {
  todos = todos.filter(function (todo) { return todo.id !== id; });
  save();
  render();
}

// Xóa tất cả việc đã xong: chỉ giữ lại việc chưa xong
function clearDone() {
  todos = todos.filter(function (todo) { return !todo.done; });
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

// ================================================
// BƯỚC 7: Bắt đầu: lấy dữ liệu đã lưu rồi vẽ lên trang
// ================================================
load();
render();
