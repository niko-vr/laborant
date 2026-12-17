import { describe, expect, it, vi } from 'vitest';
import { createSwRuntime, MemoryCacheStorage, navigateRequest } from './swHarness';

const ORIGIN = 'https://laborant.test';
const INDEX_HTML = `<!doctype html><html><head>
<link rel="stylesheet" href="/assets/app.css">
<script type="module" src="/assets/app.js"></script>
</head><body><div id="root"></div></body></html>`;

function setup() {
  const state = { online: true, hang: false };
  const calls: string[] = [];
  const server = new Map<string, { body: string; type: string }>([
    ['/index.html', { body: INDEX_HTML, type: 'text/html; charset=utf-8' }],
    ['/', { body: INDEX_HTML, type: 'text/html; charset=utf-8' }],
    ['/offline', { body: '<meta name="laborant-offline-page" content="1"><h1>Нет соединения</h1><p>Эта страница ещё не сохранена для работы без интернета.</p>', type: 'text/html; charset=utf-8' }],
    ['/offline.html', { body: '<meta name="laborant-offline-page" content="1"><h1>Нет соединения</h1><p>Эта страница ещё не сохранена для работы без интернета.</p>', type: 'text/html; charset=utf-8' }],
    ['/assets/app.js', { body: 'console.log("app v1")', type: 'text/javascript' }],
    ['/assets/app.css', { body: '@font-face{src:url("/assets/font.woff2")}', type: 'text/css' }],
    ['/assets/font.woff2', { body: 'font-bytes', type: 'font/woff2' }],
    ['/assets/lazy.js', { body: 'export const lazy = 1', type: 'text/javascript' }],
    ['/privacy', { body: '<!doctype html><title>Политика</title><p>Политика конфиденциальности</p>', type: 'text/html; charset=utf-8' }],
  ]);
  let apiValue = 1;
  const network = async (request: Request): Promise<Response> => {
    if (state.hang) return new Promise<Response>(() => undefined);
    if (!state.online) throw new TypeError('Failed to fetch');
    const url = new URL(request.url);
    calls.push(`${request.method} ${url.pathname}`);
    if (url.pathname === '/api/check') {
      return new Response(JSON.stringify({ available: false, n: apiValue++ }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ ok: true, method: request.method }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    const file = server.get(url.pathname);
    if (!file) return new Response('not found', { status: 404 });
    return new Response(file.body, { status: 200, headers: { 'content-type': file.type } });
  };
  const caches = new MemoryCacheStorage();
  const sw = createSwRuntime({ origin: ORIGIN, fetch: network, caches });
  return {
    sw,
    caches,
    calls,
    setOffline: (value: boolean) => {
      state.online = !value;
    },
    setHang: (value: boolean) => {
      state.hang = value;
    },
    setShell: (html: string) => {
      server.set('/index.html', { body: html, type: 'text/html; charset=utf-8' });
      server.set('/', { body: html, type: 'text/html; charset=utf-8' });
    },
  };
}

describe('офлайн-оболочка: service worker', () => {
  it('на установке кладёт в кэш оболочку, скрипты, стили, шрифты и офлайн-экран', async () => {
    const { sw, caches } = setup();
    await sw.install();
    expect(sw.claimed).toBe(false);
    await sw.activate();
    expect(sw.claimed).toBe(true);

    const shell = await caches.open('laborant-shell-v2');
    const assets = await caches.open('laborant-assets-v2');
    expect([...shell.entries.keys()].sort()).toEqual(
      [`${ORIGIN}/`, `${ORIGIN}/offline`].sort(),
    );
    expect([...assets.entries.keys()].sort()).toEqual(
      [`${ORIGIN}/assets/app.js`, `${ORIGIN}/assets/app.css`, `${ORIGIN}/assets/font.woff2`].sort(),
    );
  });

  it('после первого онлайн-захода отдаёт главную и статику без сети', async () => {
    const { sw, setOffline, calls } = setup();
    await sw.install();
    await sw.activate();
    setOffline(true);
    const before = calls.length;

    const page = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
    expect((await page.response)?.status).toBe(200);
    expect(await (await page.response)?.text()).toContain('/assets/app.js');

    for (const asset of ['/assets/app.js', '/assets/app.css', '/assets/font.woff2']) {
      const hit = await sw.dispatch(new Request(`${ORIGIN}${asset}`));
      const response = await hit.response;
      expect(response?.status).toBe(200);
      expect(await response?.text()).toBeTruthy();
    }
    await Promise.all([page.background]);
    expect(calls.length).toBe(before);
  });

  it('отдаёт оболочку для любого маршрута приложения без точной записи', async () => {
    const { sw, setOffline } = setup();
    await sw.install();
    await sw.activate();
    setOffline(true);

    const missed = await sw.dispatch(navigateRequest(`${ORIGIN}/privacy`));
    const missedResponse = await missed.response;
    expect(missedResponse?.status).toBe(200);
    expect(missedResponse?.redirected).toBe(false);
    expect(missedResponse?.headers.get('x-laborant-offline')).toBeNull();
    expect(await missedResponse?.text()).toContain('/assets/app.js');

    const deep = await sw.dispatch(navigateRequest(`${ORIGIN}/terms?from=home`));
    const deepResponse = await deep.response;
    expect(deepResponse?.status).toBe(200);
    expect(await deepResponse?.text()).toContain('/assets/app.js');

    const offlinePage = await sw.dispatch(navigateRequest(`${ORIGIN}/offline`));
    const offlinePageResponse = await offlinePage.response;
    expect(offlinePageResponse?.status).toBe(200);
    expect(offlinePageResponse?.redirected).toBe(false);
    expect(await offlinePageResponse?.text()).toContain('Нет соединения');

    // Если страницу открыли онлайн, она кэшируется и потом открывается без сети.
    setOffline(false);
    const online = await sw.dispatch(navigateRequest(`${ORIGIN}/privacy`));
    expect((await online.response)?.headers.get('x-laborant-offline')).toBeNull();
    setOffline(true);
    const cached = await sw.dispatch(navigateRequest(`${ORIGIN}/privacy`));
    const cachedResponse = await cached.response;
    expect(cachedResponse?.headers.get('x-laborant-offline')).toBeNull();
    expect(await cachedResponse?.text()).toContain('Политика конфиденциальности');
  });

  it('показывает офлайн-экран, когда оболочки ещё нет в кэше', async () => {
    const { sw, setOffline } = setup();
    await sw.activate();
    setOffline(true);

    const missed = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
    const missedResponse = await missed.response;
    expect(missedResponse?.status).toBe(200);
    expect(missedResponse?.redirected).toBe(false);
    expect(missedResponse?.headers.get('x-laborant-offline')).toBe('1');
    expect(await missedResponse?.text()).toContain('Нет соединения');
  });

  it('держит API сетевым первым, кэширует только GET-JSON и не ломает POST', async () => {
    const { sw, setOffline } = setup();
    await sw.install();
    await sw.activate();
    setOffline(true);
    // Первый GET без сети — без кэша получает честный JSON 503.
    const cold = await sw.dispatch(new Request(`${ORIGIN}/api/check`));
    const coldResponse = await cold.response;
    expect(coldResponse?.status).toBe(503);
    expect(await coldResponse?.json()).toEqual({ error: 'нет сети' });

    setOffline(false);
    const first = await sw.dispatch(new Request(`${ORIGIN}/api/check`));
    expect(await (await first.response)?.json()).toEqual({ available: false, n: 1 });
    // В сети ответ снова берётся с сервера, а не из кэша.
    const second = await sw.dispatch(new Request(`${ORIGIN}/api/check`));
    expect(await (await second.response)?.json()).toEqual({ available: false, n: 2 });

    const post = await sw.dispatch(
      new Request(`${ORIGIN}/api/explain-video`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
    );
    expect(await (await post.response)?.json()).toEqual({ ok: true, method: 'POST' });

    setOffline(true);
    const cachedGet = await sw.dispatch(new Request(`${ORIGIN}/api/check`));
    expect(await (await cachedGet.response)?.json()).toEqual({ available: false, n: 2 });
    const offlinePost = await sw.dispatch(
      new Request(`${ORIGIN}/api/explain-video`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
    );
    const offlinePostResponse = await offlinePost.response;
    expect(offlinePostResponse?.status).toBe(503);
    expect(await offlinePostResponse?.json()).toEqual({ error: 'нет сети' });
  });

  it('отдаёт свежую оболочку с сети при следующей перезагрузке и сохраняет её для офлайна', async () => {
    const { sw, setShell, setOffline } = setup();
    await sw.install();
    await sw.activate();
    setShell('<!doctype html><title>Новая оболочка</title>');

    const fresh = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
    expect(await (await fresh.response)?.text()).toContain('Новая оболочка');
    await fresh.background;

    setOffline(true);
    const cached = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
    expect(await (await cached.response)?.text()).toContain('Новая оболочка');
    await cached.background;
  });

  it('если сеть не ответила за 3 секунды, отдаёт сохранённую оболочку', async () => {
    vi.useFakeTimers();
    try {
      const { sw, setHang } = setup();
      await sw.install();
      await sw.activate();
      setHang(true);

      const page = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
      let settled = false;
      void page.response.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(2999);
      expect(settled).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      const response = await page.response;
      expect(response?.status).toBe(200);
      expect(response?.headers.get('x-laborant-offline')).toBeNull();
      expect(await response?.text()).toContain('/assets/app.js');
    } finally {
      vi.useRealTimers();
    }
  });

  it('отдаёт 504 для чанка, которого нет в кэше, и кэширует ленивый чанк при первой загрузке', async () => {
    const { sw, setOffline } = setup();
    await sw.install();
    await sw.activate();
    setOffline(true);
    const missing = await sw.dispatch(new Request(`${ORIGIN}/assets/lazy.js`));
    expect((await missing.response)?.status).toBe(504);

    setOffline(false);
    const online = await sw.dispatch(new Request(`${ORIGIN}/assets/lazy.js`));
    expect((await online.response)?.status).toBe(200);
    setOffline(true);
    const cached = await sw.dispatch(new Request(`${ORIGIN}/assets/lazy.js`));
    expect((await cached.response)?.status).toBe(200);
  });
});
