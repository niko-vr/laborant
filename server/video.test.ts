import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../api/explain-video.js';
import { askVideoScene, cleanAsk, parseVideoScene, videoPrompt } from './mentor.js';

const SAMPLE = JSON.parse(readFileSync(new URL('../src/mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: { text: string; formula?: string; numbers: unknown[]; vectors: unknown[]; duration: number }[];
};
const ASK = cleanAsk({
  place: 'bench',
  title: 'Закон Ома',
  step: 'Двигай ползунок реостата и смотри на амперметр',
  readings: 'U=4.5; R=10',
  question: 'Почему ток падает, когда сопротивление растёт?',
});
const req = (path: string, body?: unknown) =>
  new Request(`https://site.test${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', origin: 'https://site.test' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('видео-объяснение наставника', () => {
  it('сохранённый пример проходит строгую схему', () => {
    const scene = parseVideoScene(JSON.stringify(SAMPLE));
    expect(scene.title).toBe(SAMPLE.title);
    expect(scene.steps.length).toBeGreaterThanOrEqual(2);
    expect(scene.steps.length).toBeLessThanOrEqual(4);
    expect(scene.duration).toBe(12);
    expect(scene.duration).toBe(scene.steps.reduce((sum, s) => sum + s.duration, 0));
    for (const step of scene.steps) {
      expect(step.text || step.formula).toBeTruthy();
      expect(step.numbers.length + step.vectors.length).toBeGreaterThan(0);
      expect(step.duration).toBeGreaterThanOrEqual(1);
    }
    expect(scene.steps.some((s) => s.numbers.some((n) => n.label === 'R'))).toBe(true);
  });

  it('отклоняет ответ, который нарушает схему', () => {
    const steps = SAMPLE.steps;
    const bad = (patch: Record<string, unknown>) => JSON.stringify({ ...SAMPLE, ...patch });
    expect(() => parseVideoScene('не json')).toThrow(/не собрала видео/);
    expect(() => parseVideoScene(bad({ steps: steps.slice(0, 1) }))).toThrow(/2 до 4/);
    expect(() => parseVideoScene(bad({ steps: [...steps, steps[0], steps[1]] }))).toThrow(/2 до 4/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ text: 'Шаг', numbers: [], vectors: [], duration: 4 }, steps[1]] })),
    ).toThrow(/нужны числа или векторы/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ text: '', formula: '', numbers: steps[0].numbers, vectors: [], duration: 4 }, steps[1]] })),
    ).toThrow(/нужна фраза или формула/);
    expect(() => parseVideoScene(bad({ duration: 5 }))).toThrow(/не равна сумме/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ ...steps[0], duration: 0 }, steps[1], steps[2]] })),
    ).toThrow(/длительность/);
    expect(() =>
      parseVideoScene(
        bad({ steps: [{ ...steps[0], numbers: [{ label: 'U', value: '4.5', unit: 'В' }] }, steps[1], steps[2]] }),
      ),
    ).toThrow(/неверное значение/);
  });

  it('отклоняет лишние поля и кодоподобные строки, а не запускает и не рисует их', () => {
    const steps = SAMPLE.steps;
    const bad = (patch: Record<string, unknown>) => JSON.stringify({ ...SAMPLE, ...patch });
    expect(() => parseVideoScene(bad({ code: 'canvas.getContext("2d").fillRect(0, 0, 9, 9)' }))).toThrow(/лишнее поле/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ ...steps[0], script: 'alert(1)' }, steps[1], steps[2]] })),
    ).toThrow(/лишнее поле/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ ...steps[0], text: '<script>alert(1)</script>' }, steps[1], steps[2]] })),
    ).toThrow(/недопустимый текст/);
    expect(() =>
      parseVideoScene(bad({ steps: [{ ...steps[0], formula: '() => fetch("/x")' }, steps[1], steps[2]] })),
    ).toThrow(/недопустимый текст/);
    expect(() =>
      parseVideoScene(
        bad({ steps: [{ ...steps[0], numbers: [{ label: 'U', value: 4.5, unit: 'В', onClick: 'alert(1)' }] }, steps[1], steps[2]] }),
      ),
    ).toThrow(/лишнее поле/);
  });

  it('спрашивает Astra через MENTOR_API_KEY и возвращает разобранную сцену', async () => {
    vi.stubEnv('MENTOR_BASE_URL', '');
    vi.stubEnv('MENTOR_MODEL', '');
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => reply(`\`\`\`json\n${JSON.stringify(SAMPLE)}\n\`\`\``));
    vi.stubGlobal('fetch', fetchMock);
    const scene = await askVideoScene(ASK);
    expect(scene.steps).toHaveLength(3);
    expect(scene.duration).toBe(12);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.pirouter.ai/v1/chat/completions');
    const body = String(init.body);
    expect(JSON.parse(body).model).toBe('openai/gpt-6.3-astra-free');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    expect(body).toContain(ASK.question);
    expect(body).toContain(ASK.step);
    expect(body).not.toContain('http');
    const prompt = videoPrompt(ASK);
    expect(prompt).toContain('2-4 шага');
    expect(prompt).toContain('duration');
    expect(prompt).toContain('I = U / R');
  });

  it('отклоняет плохой ответ модели и не пишет ключ в ошибку', async () => {
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const broken = JSON.stringify({
      title: 'Плохое видео',
      duration: 4,
      steps: [{ text: 'Один шаг', numbers: [{ label: 'U', value: 4.5, unit: 'В' }], vectors: [], duration: 4 }],
    });
    vi.stubGlobal('fetch', vi.fn(async () => reply(broken)));
    const error = await askVideoScene(ASK).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502 });
    expect(String((error as Error).message)).toMatch(/неверное видео/);
    expect(String((error as Error).message)).not.toContain('test-key');
    vi.stubGlobal('fetch', vi.fn(async () => reply('не json')));
    await expect(askVideoScene(ASK)).rejects.toMatchObject({ status: 502, message: expect.stringMatching(/не собрала видео/) });
  });

  it('путь отказа: 429, обрыв связи и пустой ключ дают понятные ошибки без ключа', async () => {
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 429 })));
    const error = await askVideoScene(ASK).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, message: 'модель ответила 429' });
    expect(String((error as Error).message)).not.toContain('test-key');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    await expect(askVideoScene(ASK)).rejects.toMatchObject({ status: 502, message: 'модель не ответила' });
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(askVideoScene(ASK)).rejects.toMatchObject({ status: 503, message: 'not_configured' });
  });

  it('POST /api/explain-video проверяет запрос, отдаёт сцену и не падает при отказе', async () => {
    vi.stubEnv('MENTOR_BASE_URL', '');
    vi.stubEnv('MENTOR_MODEL', '');
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const invalid = await POST(req('/api/explain-video', { place: 'bench', title: 'Ом', step: 'шаг', question: '  ' }));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toMatch(/вопрос/);

    vi.stubEnv('MENTOR_API_KEY', '');
    expect(await (await GET(req('/api/explain-video'))).json()).toEqual({ available: false });
    const off = await POST(req('/api/explain-video', ASK));
    expect(off.status).toBe(503);
    expect(await off.json()).toEqual({ error: 'not_configured' });

    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    expect(await (await GET(req('/api/explain-video'))).json()).toEqual({ available: true });
    vi.stubGlobal('fetch', vi.fn(async () => reply(JSON.stringify(SAMPLE))));
    const ok = await POST(req('/api/explain-video', ASK));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual(parseVideoScene(JSON.stringify(SAMPLE)));

    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 429 })));
    const failed = await POST(req('/api/explain-video', ASK));
    expect(failed.status).toBe(502);
    const failedText = await failed.text();
    expect(JSON.parse(failedText)).toEqual({ error: 'модель ответила 429' });
    expect(failedText).not.toContain('test-key');

    vi.stubGlobal('fetch', vi.fn(async () => reply('{"title":"x","steps":[]}')));
    const bad = await POST(req('/api/explain-video', ASK));
    expect(bad.status).toBe(502);
    expect((await bad.json()).error).toMatch(/неверное видео/);
  });
});
