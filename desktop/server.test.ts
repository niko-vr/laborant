import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { startLabServer } = require('./server.cjs') as {
  startLabServer: (options: { distDir: string }) => Promise<{
    url: string;
    close: () => Promise<void>;
  }>;
};

describe('desktop lab server', () => {
  let distDir = '';
  let server: { url: string; close: () => Promise<void> } | undefined;

  beforeAll(async () => {
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laborant-dist-'));
    fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>Лаборант</title><p>lab</p>');
    fs.writeFileSync(path.join(distDir, 'sw.js'), '/* sw */');
    fs.mkdirSync(path.join(distDir, 'assets'));
    fs.writeFileSync(path.join(distDir, 'assets', 'app.js'), 'console.log(1)');
    server = await startLabServer({ distDir });
  });

  afterAll(async () => {
    if (server) await server.close();
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  it('serves the lab shell', async () => {
    const res = await fetch(server!.url);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Лаборант');
  });

  it('falls back to index.html for client routes', async () => {
    const res = await fetch(new URL('/privacy', server!.url));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Лаборант');
  });

  it('serves built assets', async () => {
    const res = await fetch(new URL('/assets/app.js', server!.url));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('console.log(1)');
  });

  it('marks mentor APIs unavailable without a key', async () => {
    const get = await fetch(new URL('/api/ask', server!.url));
    expect(get.status).toBe(200);
    expect(await get.json()).toEqual({ available: false });
    const post = await fetch(new URL('/api/ask', server!.url), { method: 'POST', body: '{}' });
    expect(post.status).toBe(503);
    expect(await post.json()).toEqual({ error: 'not_configured' });
  });

  it('marks classroom APIs unavailable without D1', async () => {
    const res = await fetch(new URL('/api/class', server!.url), { method: 'POST', body: '{}' });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/D1/);
  });
});
