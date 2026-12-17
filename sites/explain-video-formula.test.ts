import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './worker.mjs';

const SAMPLE = JSON.parse(readFileSync(new URL('../src/mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: Record<string, unknown>[];
};
const ASK = {
  place: 'bench',
  title: 'Закон Ома',
  step: 'Двигай ползунок реостата и смотри на амперметр',
  readings: 'U=4.5; R=10',
  question: 'Почему вольтметр подключают параллельно?',
};
const post = () =>
  new Request('https://site.test/api/explain-video', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify(ASK),
  });
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Л41: воркер /api/explain-video и `<`/`>` в формуле', () => {
  const step = SAMPLE.steps[0];

  it('отдаёт 200, когда `>>` стоит в формуле', async () => {
    const volt = {
      ...SAMPLE,
      steps: [{ ...step, formula: 'R вольтметра >> R' }, ...SAMPLE.steps.slice(1)],
    };
    vi.stubGlobal('fetch', vi.fn(async () => reply(JSON.stringify(volt))));
    const ok = await worker.fetch(post(), { MENTOR_API_KEY: 'test-key' });
    expect(ok.status).toBe(200);
    expect((await ok.json()).steps[0].formula).toBe('R вольтметра >> R');
  });

  it('по-прежнему отдаёт 502, когда `>>` стоит в тексте', async () => {
    const inText = {
      ...SAMPLE,
      steps: [{ ...step, text: 'R вольтметра >> R' }, ...SAMPLE.steps.slice(1)],
    };
    vi.stubGlobal('fetch', vi.fn(async () => reply(JSON.stringify(inText))));
    const rejected = await worker.fetch(post(), { MENTOR_API_KEY: 'test-key' });
    expect(rejected.status).toBe(502);
  });
});
