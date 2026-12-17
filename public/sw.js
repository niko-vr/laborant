/**
 * Офлайн-оболочка «Лаборант».
 *
 * Стратегии:
 * - API: сначала сеть. Успешный GET-JSON кладётся в запасной кэш; без сети
 *   GET отдаётся из кэша, остальные запросы получают JSON 503.
 * - Статика и оболочка: сначала кэш. Открытые экраны и их ленивые чанки
 *   попадают в кэш при первой загрузке; повторно работают без сети.
 * - Навигация: сначала сеть с таймаутом 3 с. Свежая страница сразу
 *   кладётся в кэш; если сеть не ответила или упала, отдаётся сохранённая
 *   оболочка. Для любого маршрута приложения без точной записи отдаётся
 *   оболочка с канонического адреса «/». Если оболочки нет — offline.html.
 */
const VERSION = 'v2';
const NAVIGATION_TIMEOUT_MS = 3000;
const SHELL_CACHE = `laborant-shell-${VERSION}`;
const ASSET_CACHE = `laborant-assets-${VERSION}`;
const API_CACHE = `laborant-api-${VERSION}`;
const OFFLINE_MARKER = 'laborant-offline-page';

const origin = self.location.origin;
const abs = (path) => new URL(path, origin).href;
// Хостинг отдаёт канонические адреса «/» и «/offline», а /index.html и
// /offline.html отвечает 307-редиректом. Кэшируем только канонические адреса.
const SHELL_KEY = abs('/');
const OFFLINE_KEY = abs('/offline');

const FALLBACK_HTML = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Нет соединения — Лаборант</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#FBF7F0;color:#221F1A;font-family:system-ui,sans-serif;text-align:center}h1{font-size:28px;margin:0 0 12px}p{margin:0 0 8px;line-height:1.5}</style>
</head><body><main><h1>Нет соединения</h1><p>Эта страница ещё не сохранена для работы без интернета.</p><p>Вернись на главный экран или подключись к сети и попробуй снова.</p></main></body></html>`;

const HTML_ASSET_RE = /(?:src|href)=["']([^"']+)["']/g;
const CSS_URL_RE = /url\((['"]?)([^'")]+)\1\)/g;

function sameOrigin(raw, base) {
  try {
    const url = new URL(raw, base ?? origin);
    return url.origin === origin ? url.href : null;
  } catch {
    return null;
  }
}

function htmlAssets(html) {
  const out = new Set();
  for (const match of html.matchAll(HTML_ASSET_RE)) {
    const url = sameOrigin(match[1]);
    if (url && !url.startsWith('data:')) out.add(url);
  }
  return [...out];
}

function cssAssets(css, base) {
  const out = new Set();
  for (const match of css.matchAll(CSS_URL_RE)) {
    const url = sameOrigin(match[2], base);
    if (url && !url.startsWith('data:')) out.add(url);
  }
  return [...out];
}

/** Cache API не принимает ответ, полученный после редиректа. Пересобираем его как обычный 200. */
async function cleanResponse(res) {
  if (!res || !res.redirected) return res;
  const body = await res.arrayBuffer();
  const headers = new Headers(res.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

async function cacheAsset(cache, url) {
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res.ok) return;
  await cache.put(url, (await cleanResponse(res)).clone());
  if (url.split('?')[0].endsWith('.css')) {
    const css = await res.text();
    await Promise.allSettled(cssAssets(css, url).map((asset) => cacheAsset(cache, asset)));
  }
}

async function cacheOfflinePage(shell) {
  // На хостинге с чистыми адресами канонический /offline отдаёт offline.html.
  // На локальном preview /offline может вернуть оболочку SPA, поэтому
  // проверяем маркер страницы и при необходимости берём /offline.html.
  for (const path of ['/offline', '/offline.html']) {
    const res = await fetch(new Request(abs(path), { cache: 'reload' }));
    if (!res.ok) continue;
    const text = await res.clone().text();
    if (!text.includes(OFFLINE_MARKER)) continue;
    await shell.put(OFFLINE_KEY, (await cleanResponse(res)).clone());
    return;
  }
}

async function precacheShell() {
  const shell = await caches.open(SHELL_CACHE);
  const assets = await caches.open(ASSET_CACHE);

  let htmlRes = await fetch(new Request(SHELL_KEY, { cache: 'reload' }));
  if (!htmlRes.ok) htmlRes = await fetch(new Request(abs('/index.html'), { cache: 'reload' }));
  if (!htmlRes.ok) throw new Error(`shell ${htmlRes.status}`);
  const html = await htmlRes.clone().text();
  await shell.put(SHELL_KEY, (await cleanResponse(htmlRes)).clone());

  await cacheOfflinePage(shell);

  await Promise.allSettled(
    htmlAssets(html)
      .filter((url) => url !== SHELL_KEY && url !== OFFLINE_KEY)
      .map((url) => cacheAsset(assets, url)),
  );
}

async function cacheUrls(urls) {
  if (!Array.isArray(urls)) return;
  const assets = await caches.open(ASSET_CACHE);
  await Promise.allSettled(
    urls.map(async (raw) => {
      const url = sameOrigin(raw);
      if (!url) return;
      const parsed = new URL(url);
      if (parsed.pathname.startsWith('/api/') || parsed.pathname === '/sw.js') return;
      if (await assets.match(url)) return;
      await cacheAsset(assets, url);
    }),
  );
}

async function offlineResponse() {
  const shell = await caches.open(SHELL_CACHE);
  const page = await shell.match(OFFLINE_KEY);
  const html = page ? await page.text() : FALLBACK_HTML;
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-laborant-offline': '1',
    },
  });
}

async function fetchWithTimeout(request) {
  let timer;
  try {
    return await Promise.race([
      fetch(request),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('navigation timeout')), NAVIGATION_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function isAppRoute(pathname) {
  const last = pathname.split('/').pop() ?? '';
  return last === '' || !last.includes('.');
}

async function cachedNavigation(shell, request) {
  const url = new URL(request.url);
  const exact = await shell.match(request.url);
  if (exact) return exact;
  if (url.pathname === '/offline' || url.pathname === '/offline.html') return offlineResponse();
  if (url.pathname === '/index.html') {
    return (await shell.match(SHELL_KEY)) ?? offlineResponse();
  }
  if (isAppRoute(url.pathname)) {
    const cachedShell = await shell.match(SHELL_KEY);
    if (cachedShell) return cachedShell;
  }
  return offlineResponse();
}

async function navigationResponse(request) {
  const url = new URL(request.url);
  const key = url.pathname === '/' && url.search === '' ? SHELL_KEY : request.url;
  const shell = await caches.open(SHELL_CACHE);

  try {
    const res = await fetchWithTimeout(request);
    if (res && res.ok) {
      const type = res.headers.get('content-type') || '';
      if (type.includes('text/html')) {
        // Редирект (например, /index.html → /) нельзя вернуть на навигацию и
        // нельзя положить в Cache API: отдаём и кэшируем обычный ответ.
        const clean = await cleanResponse(res);
        await shell.put(key, clean.clone());
        return clean;
      }
      return res;
    }

    if (res) {
      const cached = await shell.match(key);
      if (cached) return cached;
      return res;
    }
    return cachedNavigation(shell, request);
  } catch {
    return cachedNavigation(shell, request);
  }
}

async function apiResponse(request) {
  const isGet = request.method === 'GET';
  const cache = await caches.open(API_CACHE);
  try {
    const res = await fetch(request);
    if (isGet && res && res.ok) {
      const type = res.headers.get('content-type') || '';
      if (type.includes('application/json')) await cache.put(request.url, (await cleanResponse(res)).clone());
    }
    return res;
  } catch {
    if (isGet) {
      const cached = await cache.match(request.url);
      if (cached) return cached;
    }
    return new Response(JSON.stringify({ error: 'нет сети' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}

async function assetResponse(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request.url);
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (request.method === 'GET' && res && res.ok) await cache.put(request.url, (await cleanResponse(res)).clone());
    return res;
  } catch {
    // Чанк или файл не сохранён: страница покажет понятный офлайн-экран.
    return new Response('нет сети', {
      status: 504,
      statusText: 'Offline',
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await precacheShell();
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, ASSET_CACHE, API_CACHE]);
      for (const key of await caches.keys()) {
        if (key.startsWith('laborant-') && !keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'CACHE_URLS') event.waitUntil(cacheUrls(data.urls));
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const url = new URL(request.url);
    if (url.origin === origin && url.pathname.startsWith('/api/')) {
      event.respondWith(apiResponse(request));
    }
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== origin) return;
  if (url.pathname === '/sw.js') return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(apiResponse(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(navigationResponse(request));
    return;
  }
  event.respondWith(assetResponse(request));
});
