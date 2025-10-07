// Service Worker - 清理旧缓存并避免CSS被错误处理
const CACHE_VERSION = 'v1';
const CACHE_NAME = `project-manager-${CACHE_VERSION}`;

// 安装阶段
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// 激活阶段 - 清理旧缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((cacheName) => cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      );
    }).then(() => self.clients.claim())
  );
});

// 不拦截任何请求,让浏览器正常处理
self.addEventListener('fetch', (event) => {
  // 让所有请求直接通过,不做任何缓存
  return;
});
