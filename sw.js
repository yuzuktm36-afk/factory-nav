const CACHE_NAME = "transport-navi-v3"

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./jama-parser.js",
  "./master-loader.js",
  "./history-manager.js",
  "./data/parts.json",
  "./data/locations.json",
  "./data/workers.json",
  "./images/A01.jpg",
  "./images/B01.jpg",
  "./images/C01.jpg"
];

// アプリの基本ファイルを保存
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );
});

// 古いキャッシュを削除
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
});

// オフライン時は保存済みファイルを使用
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});
