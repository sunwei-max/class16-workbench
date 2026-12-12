// 高三16班工作台 Service Worker —— 缓存优先(秒开) + 版本更新自动重载 + 离线兜底
const CACHE = 'g16-workbench-v1-404c24eb';
const ASSETS = ['./index.html','./manifest.json','./icon-192.png','./icon-512.png','./sw.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    /* 缓存优先：命中即秒开，全程零网络。国内访问 GitHub 很慢，网络优先是"每次打开都慢"的根因。
       版本更新不靠 fetch 回源检查，而靠 sw.js 自身变化(CACHE 常量带 BUILD)触发 install→activate→controllerchange→前台 reload。 */
    const cached = await caches.match(e.request)
      || (e.request.mode === 'navigate' ? await caches.match('./index.html') : null);
    if (cached) return cached;
    /* 仅缓存未命中时回源(首次访问 / 新增资源)，并回填供下次秒开 */
    try {
      const net = await fetch(e.request);
      if (net && net.status === 200) {
        const cp = net.clone();
        caches.open(CACHE).then(c => c.put(e.request, cp)).catch(() => {});
        return net;
      }
    } catch (_) {}
    if (e.request.mode === 'navigate') {
      const fb = await caches.match('./index.html');
      if (fb) return fb;
    }
    return new Response('', { status: 504 });
  })());
});
