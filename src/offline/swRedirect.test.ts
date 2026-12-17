import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createSwRuntime, MemoryCacheStorage, navigateRequest } from './swHarness';

const APP_HTML = `<!doctype html><html><head>
<link rel="stylesheet" href="/assets/app.css">
<script type="module" src="/assets/app.js"></script>
</head><body><div id="root">Лаборант</div></body></html>`;

const OFFLINE_HTML = `<!doctype html><html><head>
<meta name="laborant-offline-page" content="1">
<title>Нет соединения — Лаборант</title>
</head><body><h1>Нет соединения</h1><p>Эта страница ещё не сохранена для работы без интернета.</p></body></html>`;

type Host = {
  origin: string;
  calls: string[];
  server: Server;
  close: () => Promise<void>;
};

async function startHost(): Promise<Host> {
  const calls: string[] = [];
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://host.test').pathname;
    calls.push(path);
    if (path === '/index.html') {
      res.writeHead(307, { location: '/' });
      res.end();
      return;
    }
    if (path === '/offline.html') {
      res.writeHead(307, { location: '/offline' });
      res.end();
      return;
    }
    if (path === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(APP_HTML);
      return;
    }
    if (path === '/offline') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(OFFLINE_HTML);
      return;
    }
    if (path === '/assets/app.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      res.end('console.log("app")');
      return;
    }
    if (path === '/assets/app.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end('body{margin:0}');
      return;
    }
    if (path === '/privacy' || path === '/terms') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(APP_HTML);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    calls,
    server,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const hosts: Host[] = [];

afterEach(async () => {
  await Promise.all(hosts.splice(0).map((host) => host.close()));
});

describe('офлайн-оболочка на хостинге с редиректами и чистыми адресами', () => {
  it('ставится без ошибок редиректа и перезагружает глубокий маршрут без сети', async () => {
    const host = await startHost();
    hosts.push(host);
    const state = { online: true };
    const network = async (request: Request): Promise<Response> => {
      if (!state.online) throw new TypeError('Failed to fetch');
      return fetch(request.url, {
        method: request.method,
        headers: request.headers,
        redirect: 'follow',
      });
    };
    const caches = new MemoryCacheStorage();
    const sw = createSwRuntime({ origin: host.origin, fetch: network, caches });

    await sw.install();
    await sw.activate();

    const shell = await caches.open('laborant-shell-v2');
    expect([...shell.entries.keys()].sort()).toEqual([`${host.origin}/`, `${host.origin}/offline`].sort());
    const cachedShell = await shell.match(`${host.origin}/`);
    expect(cachedShell?.redirected).toBe(false);

    // Онлайн открываем глубокий маршрут, затем перезагружаем его без сети.
    const warm = await sw.dispatch(navigateRequest(`${host.origin}/privacy`));
    const warmResponse = await warm.response;
    expect(warmResponse?.status).toBe(200);
    expect(warmResponse?.redirected).toBe(false);
    expect(await warmResponse?.text()).toContain('Лаборант');

    state.online = false;
    const callsBefore = host.calls.length;
    const reload = await sw.dispatch(navigateRequest(`${host.origin}/privacy`));
    const reloadResponse = await reload.response;
    expect(reloadResponse?.status).toBe(200);
    expect(reloadResponse?.redirected).toBe(false);
    expect(reloadResponse?.headers.get('x-laborant-offline')).toBeNull();
    const reloadHtml = (await reloadResponse?.text()) ?? '';
    expect(reloadHtml).toContain('/assets/app.js');
    expect(reloadHtml).toContain('Лаборант');

    // Любой другой маршрут приложения без точной записи тоже поднимает оболочку.
    const coldDeep = await sw.dispatch(navigateRequest(`${host.origin}/terms?from=offline`));
    const coldDeepResponse = await coldDeep.response;
    expect(coldDeepResponse?.status).toBe(200);
    expect(coldDeepResponse?.redirected).toBe(false);
    expect(await coldDeepResponse?.text()).toContain('/assets/app.js');

    // Офлайн-страница отдаётся с канонического адреса и не является редиректом.
    const offline = await sw.dispatch(navigateRequest(`${host.origin}/offline`));
    const offlineResponse = await offline.response;
    expect(offlineResponse?.status).toBe(200);
    expect(offlineResponse?.redirected).toBe(false);
    expect(await offlineResponse?.text()).toContain('Нет соединения');

    expect(host.calls.length).toBe(callsBefore);
  });
});
