import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { build } from 'vite';
import { Home } from '../screens/Home';
import { OfflineScreen } from './OfflineScreen';
import { Work } from '../screens/Work';
import { labById } from '../labs/registry';
import { createSwRuntime, MemoryCacheStorage, navigateRequest } from './swHarness';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const ORIGIN = 'https://laborant.test';

type ManifestEntry = { file: string; imports?: string[]; dynamicImports?: string[]; css?: string[] };
type BuildFile = { body: Buffer; type: string };

let outDir = '';
let manifest: Record<string, ManifestEntry> = {};
let files = new Map<string, BuildFile>();

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
};

async function collect(dir: string) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (item.name === '.vite') continue;
    const full = join(dir, item.name);
    if (item.isDirectory()) {
      await collect(full);
      continue;
    }
    const path = '/' + relative(outDir, full).replaceAll('\\', '/');
    const ext = path.slice(path.lastIndexOf('.'));
    files.set(path, { body: await readFile(full), type: MIME[ext] ?? 'application/octet-stream' });
  }
}

beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'laborant-offline-'));
  await build({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.ts'),
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true, manifest: true },
  });
  manifest = JSON.parse(await readFile(join(outDir, '.vite/manifest.json'), 'utf8')) as Record<string, ManifestEntry>;
  await collect(outDir);
}, 90_000);

afterAll(async () => {
  if (outDir) await rm(outDir, { recursive: true, force: true });
});

/** Ссылки на скрипты, стили и шрифты из HTML-оболочки. */
function pageAssets(html: string): string[] {
  return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
}

describe('офлайн-превью приложения', () => {
  it('загружает приложение один раз, открывает работу, затем без сети перезагружает главную и эту работу', async () => {
    let offline = false;
    const network = async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      if (offline) throw new TypeError('Failed to fetch');
      if (url.pathname.startsWith('/api/')) {
        const body = request.method === 'GET' ? { available: false } : { error: 'not_configured' };
        return new Response(JSON.stringify(body), {
          status: request.method === 'GET' ? 200 : 503,
          headers: { 'content-type': 'application/json' },
        });
      }
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = files.get(path);
      if (file) return new Response(file.body, { status: 200, headers: { 'content-type': file.type } });
      if (!path.includes('.')) {
        const index = files.get('/index.html')!;
        return new Response(index.body, { status: 200, headers: { 'content-type': index.type } });
      }
      return new Response('not found', { status: 404 });
    };

    const caches = new MemoryCacheStorage();
    const sw = createSwRuntime({ origin: ORIGIN, fetch: network, caches });

    // 1. Первый онлайн-заход: браузер получает HTML и его скрипты/стили до включения service worker.
    const indexFile = files.get('/index.html')!;
    const firstHtml = indexFile.body.toString('utf8');
    expect(firstHtml).toContain(manifest['index.html'].file);
    for (const asset of pageAssets(firstHtml)) {
      const response = await network(new Request(`${ORIGIN}${asset}`));
      expect(response.status).toBe(200);
    }

    // 2. Регистрируем service worker: установка кладёт оболочку и её статику в кэш.
    await sw.install();
    await sw.activate();
    expect(sw.claimed).toBe(true);

    // 3. Пользователь открывает работу X № 4. Ленивые чанки идут через service worker и кэшируются.
    async function openChunk(key: string): Promise<string[]> {
      const urls = new Set<string>();
      const visit = (moduleKey: string) => {
        const entry = manifest[moduleKey];
        if (!entry) return;
        urls.add(`/${entry.file}`);
        for (const css of entry.css ?? []) urls.add(`/${css}`);
        for (const imp of entry.imports ?? []) visit(imp);
      };
      visit(key);
      for (const url of urls) {
        const hit = await sw.dispatch(new Request(`${ORIGIN}${url}`));
        expect((await hit.response)?.status).toBe(200);
        await hit.background;
      }
      return [...urls];
    }

    const workChunks = await openChunk('src/screens/Work.tsx');
    expect(workChunks).toContain(`/${manifest['src/screens/Work.tsx'].file}`);
    expect(workChunks).toContain(`/${manifest['src/screens/Intro.tsx'].file}`);
    expect(workChunks).toContain(`/${manifest['src/explain/registry.ts'].file}`);

    // 4. Сеть пропала. Перезагружаем приложение: HTML и чанки должны прийти из кэша.
    offline = true;
    const reload = await sw.dispatch(navigateRequest(`${ORIGIN}/`));
    const reloadResponse = await reload.response;
    expect(reloadResponse?.status).toBe(200);
    expect(reloadResponse?.headers.get('x-laborant-offline')).toBeNull();
    const offlineHtml = await reloadResponse!.text();
    expect(offlineHtml).toContain(manifest['index.html'].file);
    await reload.background;

    for (const asset of pageAssets(offlineHtml)) {
      const hit = await sw.dispatch(new Request(`${ORIGIN}${asset}`));
      expect((await hit.response)?.status).toBe(200);
    }
    for (const chunk of workChunks) {
      const hit = await sw.dispatch(new Request(`${ORIGIN}${chunk}`));
      expect((await hit.response)?.status).toBe(200);
    }

    // 5. Главный экран и открытая работа по-прежнему рендерятся.
    const mainHtml = renderToStaticMarkup(
      <Home
        grade="X"
        setGrade={() => undefined}
        done={{}}
        onOpen={() => undefined}
        back={false}
        tab="labs"
        setTab={() => undefined}
        onExplain={() => undefined}
        hints={[]}
      />,
    );
    expect(mainHtml).toContain('Лабораторные работы');
    expect(mainHtml).toContain('Измерение ЭДС и внутреннего сопротивления источника тока');

    const lab = labById('x-4');
    expect(lab).toBeDefined();
    // Bench использует useLayoutEffect, поэтому в серверном рендере React пишет предупреждение.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let workHtml = '';
    try {
      workHtml = renderToStaticMarkup(
        <Work
          lab={lab!}
          state={lab!.initial}
          setState={() => undefined}
          log={() => undefined}
          readings={[]}
          onBack={() => undefined}
          onDone={() => undefined}
          onExplain={() => undefined}
          back={false}
        />,
      );
    } finally {
      consoleError.mockRestore();
    }
    expect(workHtml).toContain('Измерение ЭДС');
    expect(workHtml).toContain('Ход работы');
    expect(workHtml).toContain('data-lab="x-4"');
  });

  it('без сети поднимает оболочку для неоткрытого маршрута и показывает офлайн-экран, когда оболочки нет', async () => {
    let offline = false;
    const network = async (request: Request): Promise<Response> => {
      if (offline) throw new TypeError('Failed to fetch');
      const url = new URL(request.url);
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = files.get(path);
      if (file) return new Response(file.body, { status: 200, headers: { 'content-type': file.type } });
      if (!path.includes('.')) {
        const index = files.get('/index.html')!;
        return new Response(index.body, { status: 200, headers: { 'content-type': index.type } });
      }
      return new Response('not found', { status: 404 });
    };
    const caches = new MemoryCacheStorage();
    const sw = createSwRuntime({ origin: ORIGIN, fetch: network, caches });
    await sw.install();
    await sw.activate();
    offline = true;

    // Любой маршрут приложения без точной записи получает сохранённую оболочку.
    const privacy = await sw.dispatch(navigateRequest(`${ORIGIN}/privacy`));
    const response = await privacy.response;
    expect(response?.status).toBe(200);
    expect(response?.headers.get('x-laborant-offline')).toBeNull();
    expect(await response!.text()).toContain(manifest['index.html'].file);

    const offlinePage = await sw.dispatch(navigateRequest(`${ORIGIN}/offline`));
    const offlinePageResponse = await offlinePage.response;
    expect(offlinePageResponse?.status).toBe(200);
    const offlineHtml = await offlinePageResponse!.text();
    expect(offlineHtml).toContain('Нет соединения');
    expect(offlineHtml).toContain('не сохранена для работы без интернета');
    expect(offlineHtml).toContain('На главный экран');

    // Без сохранённой оболочки остаётся встроенный офлайн-экран.
    await caches.delete('laborant-shell-v2');
    const missed = await sw.dispatch(navigateRequest(`${ORIGIN}/privacy`));
    const missedResponse = await missed.response;
    expect(missedResponse?.status).toBe(200);
    expect(missedResponse?.headers.get('x-laborant-offline')).toBe('1');
    const fallback = await missedResponse!.text();
    expect(fallback).toContain('Нет соединения');
    expect(fallback).toContain('не сохранена для работы без интернета');
    const screen = renderToStaticMarkup(<OfflineScreen />);
    expect(screen).toContain('Нет соединения');
    expect(screen).toContain('не сохранена для работы без интернета');
  });
});
