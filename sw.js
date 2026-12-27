// 高三16班工作台 Service Worker —— 缓存优先(秒开) + 分层缓存 + 版本更新自动重载 + 离线兜底
const CACHE = 'g16-workbench-v1-shell-72f8ee8d';
const ASSET = 'g16-workbench-v1-assets-v1';
const SHELL = ['./index.html','./manifest.json','./icon-192.png','./icon-512.png','./sw.js'];
const ASSETS = ['./data-72f8ee8d.js','./app-72f8ee8d.js','./pdf-lib.js'];
self.addEventListener('install', e => {
  /* 壳随 BUILD 更新；pdf-lib.js(551K) 与未变资源留在 ASSET 长期缓存，跨版本零下载 */
  e.waitUntil((async () => {
    const cs = await caches.open(CACHE), ca = await caches.open(ASSET);
    await Promise.all([cs.addAll(SHELL), ...ASSETS.map(async u => { if (!(await ca.match(u))) await ca.add(u); })]);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k.startsWith('g16-workbench-v1-shell-') && k !== CACHE).map(k => caches.delete(k)));
    const ca = await caches.open(ASSET);
    const keep = ASSETS.map(u => new URL(u, location.origin).href);
    const reqs = await ca.keys();
    await Promise.all(reqs.filter(r => !keep.includes(r.url)).map(r => ca.delete(r)));
    await self.clients.claim();
  })());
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
        const target = ASSETS.some(u => new URL(u, location.origin).href === e.request.url) ? ASSET : CACHE;
        caches.open(target).then(c => c.put(e.request, cp)).catch(() => {});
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
