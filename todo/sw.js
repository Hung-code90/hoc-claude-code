// ================================================
// SERVICE WORKER: "người gác cổng" chạy ngầm của app trên điện thoại
// Việc của nó: cất sẵn các tệp của trang để MẤT MẠNG vẫn mở được app.
// Cách làm "mạng trước, kho sau":
//   - Có mạng: lấy tệp mới nhất trên mạng (nên sửa code + git push là điện thoại nhận bản mới),
//     rồi cất một bản vào kho.
//   - Mất mạng: lấy bản đã cất trong kho ra dùng.
// Không đụng tới dữ liệu gửi lên Firebase (khác trang, đi thẳng ra mạng).
// ================================================

const CACHE_NAME = 'viec-can-lam-v2';   // đổi số này khi muốn xóa sạch kho cũ

// Các tệp cần cất sẵn ngay lần đầu mở app
const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.webmanifest',
  './icon.png',
  './icon-192.png',
  './icon-512.png',
  './fonts/roboto-latin.woff2',
  './fonts/roboto-latin-ext.woff2',
  './fonts/roboto-vietnamese.woff2',
];

// Lần đầu cài: cất các tệp vào kho
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) { return cache.addAll(APP_FILES); })
  );
  self.skipWaiting();   // dùng ngay bản mới, không chờ đóng hết các tab cũ
});

// Bản mới bắt đầu chạy: xóa các kho cũ (tên khác CACHE_NAME)
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (name) { return name !== CACHE_NAME; })
                              .map(function (name) { return caches.delete(name); }));
    })
  );
  self.clients.claim();
});

// Mỗi lần trang xin một tệp
self.addEventListener('fetch', function (event) {
  const request = event.request;
  // Chỉ lo các tệp của chính trang này (cùng địa chỉ) và chỉ khi ĐỌC (GET).
  // Yêu cầu tới Firebase / Google thì để trình duyệt tự đi, không cất.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    // cache: 'no-cache' = luôn hỏi máy chủ "có bản mới không?", không dùng bản cũ trình duyệt tự giữ
    fetch(request, { cache: 'no-cache' })
      .then(function (response) {
        // Có mạng: cất một bản sao vào kho rồi đưa cho trang
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        return response;
      })
      .catch(function () {
        // Mất mạng: lấy trong kho (không có thì trả trang chính)
        return caches.match(request).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
  );
});
