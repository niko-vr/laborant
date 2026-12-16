import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './worker.mjs';

const SAMPLE = JSON.parse(readFileSync(new URL('../src/mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: unknown[];
};
const ASK = {
  place: 'bench',
  title: 'Закон Ома',
  step: 'Двигай ползунок реостата и смотри на амперметр',
  readings: 'U=4.5; R=10',
  question: 'Почему ток падает, когда сопротивление растёт?',
};
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://site.test/api/explain-video', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers },
    body: JSON.stringify(body),
  });
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));

afterEach(() => {
  vi.unstubAllGlobals();
  const g = globalThis as Record<string, unknown>;
  g.__LABORANT_MENTOR_KEY = '';
  g.__LABORANT_MENTOR_BASE = '';
  g.__LABORANT_MENTOR_MODEL = '';
});

describe('маршрут /api/explain-video в воркере', () => {
  it('без секрета отвечает 503, с секретом отдаёт сцену и не раскрывает ключ', async () => {
    const off = await worker.fetch(new Request('https://site.test/api/explain-video'), {});
    expect(await off.json()).toEqual({ available: false });
    const noKey = await worker.fetch(post(ASK), {});
    expect(noKey.status).toBe(503);
    expect(await noKey.json()).toEqual({ error: 'not_configured' });

    const fetchMock = vi.fn(async () => reply(JSON.stringify(SAMPLE)));
    vi.stubGlobal('fetch', fetchMock);
    const ok = await worker.fetch(post(ASK), { MENTOR_API_KEY: 'test-key' });
    expect(ok.status).toBe(200);
    const scene = await ok.json();
    expect(scene.title).toBe(SAMPLE.title);
    expect(scene.steps).toHaveLength(SAMPLE.steps.length);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.pirouter.ai/v1/chat/completions');
    expect(JSON.parse(String(init.body)).model).toBe('openai/gpt-6.3-astra-free');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
  });

  it('при 429 и плохом ответе модели отдаёт JSON-ошибку, а не падает', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 429 })));
    const failed = await worker.fetch(post(ASK), { MENTOR_API_KEY: 'test-key' });
    expect(failed.status).toBe(502);
    const failedText = await failed.text();
    expect(JSON.parse(failedText)).toEqual({ error: 'модель ответила 429' });
    expect(failedText).not.toContain('test-key');

    vi.stubGlobal('fetch', vi.fn(async () => reply('{"title":"x","steps":[]}')));
    const bad = await worker.fetch(post(ASK), { MENTOR_API_KEY: 'test-key' });
    expect(bad.status).toBe(502);
    expect((await bad.json()).error).toMatch(/неверное видео/);

    const outside = await worker.fetch(
      new Request('https://site.test/api/explain-video', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(ASK),
      }),
      { MENTOR_API_KEY: 'test-key' },
    );
    expect(outside.status).toBe(403);
    const invalid = await worker.fetch(post({ place: 'bench', title: 'Ом', question: '' }), { MENTOR_API_KEY: 'test-key' });
    expect(invalid.status).toBe(400);
  });
});
