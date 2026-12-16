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
  g.__LABORANT_MENTOR_WIRE_API = '';
  g.__LABORANT_MENTOR_REASONING_EFFORT = undefined;
  g.__LABORANT_MENTOR_VISION_KEY = '';
  g.__LABORANT_MENTOR_VISION_BASE = '';
  g.__LABORANT_MENTOR_VISION_MODEL = '';
  g.__LABORANT_MENTOR_VISION_WIRE_API = '';
  g.__LABORANT_MENTOR_VISION_REASONING_EFFORT = undefined;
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

describe('MENTOR_REASONING_EFFORT в воркере', () => {
  it('по умолчанию low, значение из env переопределяет, пустая строка выключает поле', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: 'completed', output_text: JSON.stringify(SAMPLE) }), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const base = { MENTOR_API_KEY: 'test-key', MENTOR_WIRE_API: 'responses' };
    const sent = (i: number) => JSON.parse(String((fetchMock.mock.calls[i] as unknown as [string, RequestInit])[1].body));
    expect((await worker.fetch(post(ASK), base)).status).toBe(200);
    expect(sent(0).reasoning).toEqual({ effort: 'low' });
    expect((await worker.fetch(post(ASK), { ...base, MENTOR_REASONING_EFFORT: 'medium' })).status).toBe(200);
    expect(sent(1).reasoning).toEqual({ effort: 'medium' });
    expect((await worker.fetch(post(ASK), { ...base, MENTOR_REASONING_EFFORT: '' })).status).toBe(200);
    expect('reasoning' in sent(2)).toBe(false);
    expect((await worker.fetch(post(ASK), base)).status).toBe(200);
    expect(sent(3).reasoning).toEqual({ effort: 'low' });
  });
});
