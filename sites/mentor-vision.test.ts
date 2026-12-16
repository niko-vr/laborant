import { afterEach, describe, expect, it, vi } from 'vitest';
import * as edge from './mentor-edge.mjs';
import worker from './worker.mjs';

const SPEC = edge.cleanSpec({
  title: 'Закон Гука',
  columns: [
    { key: 'F', label: 'F', unit: 'Н' },
    { key: 'x', label: 'x', unit: 'см' },
  ],
});
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const ASK = { place: 'lesson', title: 'Закон Ома', step: 'Меняем R', readings: 'U=4,5 В', question: 'Почему ток меньше?' };
const VISION = ['MENTOR_VISION_BASE_URL', 'MENTOR_VISION_MODEL', 'MENTOR_VISION_API_KEY', 'MENTOR_VISION_WIRE_API', 'MENTOR_VISION_REASONING_EFFORT'];

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const chatOk = (content = 'Ок.') => json({ choices: [{ message: { content } }] });
const responsesOk = (text = 'Ок.') => json({ status: 'completed', output_text: text });
type Call = [string, RequestInit];
const urlOf = (f: ReturnType<typeof vi.fn>, i: number) => (f.mock.calls[i] as Call)[0];
const bodyOf = (f: ReturnType<typeof vi.fn>, i: number) => JSON.parse(String((f.mock.calls[i] as Call)[1].body));
const authOf = (f: ReturnType<typeof vi.fn>, i: number) => ((f.mock.calls[i] as Call)[1].headers as Record<string, string>).authorization;

/** Main: Cerebras-style chat text model. */
const mainEnv = () => {
  vi.stubEnv('MENTOR_BASE_URL', 'https://text.example/v1');
  vi.stubEnv('MENTOR_MODEL', 'text-model');
  vi.stubEnv('MENTOR_API_KEY', 'text-key');
  vi.stubEnv('MENTOR_WIRE_API', 'chat');
  for (const name of VISION) vi.stubEnv(name, '');
};
/** Vision: Responses relay. */
const visionEnv = () => {
  vi.stubEnv('MENTOR_VISION_BASE_URL', 'https://vision.example/v1/');
  vi.stubEnv('MENTOR_VISION_MODEL', 'vision-model');
  vi.stubEnv('MENTOR_VISION_API_KEY', 'vision-key');
  vi.stubEnv('MENTOR_VISION_WIRE_API', 'responses');
};
// Image calls get a Responses reply, text calls a chat reply; route by host.
const routed = (recognized = '{"readable":true,"rows":[{"values":{"F":1,"x":2}}]}') =>
  vi.fn(async (url: string) => (url.startsWith('https://vision.example') ? responsesOk(recognized) : chatOk(recognized)));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  const g = globalThis as Record<string, unknown>;
  for (const k of ['KEY', 'BASE', 'MODEL', 'WIRE_API', 'VISION_KEY', 'VISION_BASE', 'VISION_MODEL', 'VISION_WIRE_API']) g['__LABORANT_MENTOR_' + k] = '';
  g.__LABORANT_MENTOR_REASONING_EFFORT = undefined;
  g.__LABORANT_MENTOR_VISION_REASONING_EFFORT = undefined;
});

describe('MENTOR_VISION_* unset: behaviour unchanged', () => {
  it('visionConfig() equals config() and photo calls go to the main provider', async () => {
    mainEnv();
    expect(edge.visionConfig()).toEqual(edge.config());
    const f = vi.fn(async () => chatOk('{"readable":false,"rows":[]}'));
    vi.stubGlobal('fetch', f);
    await edge.recognize(IMG, SPEC);
    await edge.askHint('Аня | F=1', IMG);
    await edge.askBrief(['Аня | фото: есть'], ['Аня'], [{ name: 'Аня', image: IMG }]).catch(() => undefined);
    expect(f).toHaveBeenCalledTimes(3);
    for (let i = 0; i < 3; i++) {
      expect(urlOf(f, i)).toBe('https://text.example/v1/chat/completions');
      expect(bodyOf(f, i).model).toBe('text-model');
      expect(bodyOf(f, i).reasoning_effort).toBe('low');
      expect(authOf(f, i)).toBe('Bearer text-key');
    }
  });

  it('with no MENTOR_* at all both configs fall back to the same built-in default', () => {
    for (const name of ['MENTOR_BASE_URL', 'MENTOR_MODEL', 'MENTOR_WIRE_API', ...VISION]) vi.stubEnv(name, '');
    vi.stubEnv('MENTOR_API_KEY', 'only-key');
    expect(edge.visionConfig()).toEqual(edge.config());
    expect(edge.config()).toMatchObject({ base: edge.GEMINI.base, model: edge.GEMINI.model, wire: 'chat', effort: 'low' });
  });

  it('an explicitly empty MENTOR_REASONING_EFFORT also turns reasoning off for photos', () => {
    mainEnv();
    vi.stubEnv('MENTOR_REASONING_EFFORT', '');
    expect(edge.visionConfig()?.effort).toBe('');
  });
});

describe('MENTOR_VISION_* set: image calls use the vision provider, text calls the main one', () => {
  it('recognize() goes to the vision base, model, key and wire', async () => {
    mainEnv();
    visionEnv();
    const f = routed();
    vi.stubGlobal('fetch', f);
    const r = await edge.recognize(IMG, SPEC);
    expect(r.rows[0].values).toEqual({ F: 1, x: 2 });
    expect(urlOf(f, 0)).toBe('https://vision.example/v1/responses');
    expect(authOf(f, 0)).toBe('Bearer vision-key');
    const sent = bodyOf(f, 0);
    expect(sent.model).toBe('vision-model');
    expect(JSON.stringify(sent.input)).toContain('input_image');
  });

  it('askHint with a photo and askBrief with photos use vision; without photos they stay on main', async () => {
    mainEnv();
    visionEnv();
    const f = routed('Сверь шкалу.');
    vi.stubGlobal('fetch', f);
    await edge.askHint('Аня | F=1', IMG);
    expect(urlOf(f, 0)).toBe('https://vision.example/v1/responses');
    expect(bodyOf(f, 0).model).toBe('vision-model');
    await edge.askHint('Аня | F=1');
    expect(urlOf(f, 1)).toBe('https://text.example/v1/chat/completions');
    expect(bodyOf(f, 1).model).toBe('text-model');
    await edge.askBrief(['Аня | фото: есть'], ['Аня'], [{ name: 'Аня', image: IMG }]).catch(() => undefined);
    expect(urlOf(f, 2)).toBe('https://vision.example/v1/responses');
    expect(authOf(f, 2)).toBe('Bearer vision-key');
    await edge.askBrief(['Аня | в сети'], ['Аня']).catch(() => undefined);
    expect(urlOf(f, 3)).toBe('https://text.example/v1/chat/completions');
    expect(authOf(f, 3)).toBe('Bearer text-key');
  });

  it('text-only calls (ask, explain, video scene) keep the main config', async () => {
    mainEnv();
    visionEnv();
    const f = vi.fn(async () => chatOk('Ок.'));
    vi.stubGlobal('fetch', f);
    await edge.askStudent(edge.cleanAsk(ASK));
    await edge.explainVerdict(edge.cleanVerdict({ tie: false, named: ['Аня'], step: null, lines: ['Аня: k=40'] })).catch(() => undefined);
    await edge.askVideoScene(edge.cleanAsk(ASK)).catch(() => undefined);
    expect(f).toHaveBeenCalledTimes(3);
    for (let i = 0; i < f.mock.calls.length; i++) {
      expect(urlOf(f, i)).toBe('https://text.example/v1/chat/completions');
      expect(authOf(f, i)).toBe('Bearer text-key');
      expect(bodyOf(f, i).model).toBe('text-model');
    }
  });

  it('MENTOR_VISION_REASONING_EFFORT applies to photos only', async () => {
    mainEnv();
    vi.stubEnv('MENTOR_VISION_REASONING_EFFORT', 'medium');
    const f = vi.fn(async () => chatOk('{"readable":false,"rows":[]}'));
    vi.stubGlobal('fetch', f);
    await edge.recognize(IMG, SPEC);
    await edge.askStudent(edge.cleanAsk(ASK));
    expect(bodyOf(f, 0).reasoning_effort).toBe('medium');
    expect(bodyOf(f, 1).reasoning_effort).toBe('low');
  });
});

describe('partial MENTOR_VISION_* falls back per field', () => {
  it('only the model set: main base, key and wire, vision model', async () => {
    mainEnv();
    vi.stubEnv('MENTOR_VISION_MODEL', 'llama-vision');
    expect(edge.visionConfig()).toEqual({ ...edge.config(), model: 'llama-vision' });
    const f = vi.fn(async () => chatOk('{"readable":false,"rows":[]}'));
    vi.stubGlobal('fetch', f);
    await edge.recognize(IMG, SPEC);
    expect(urlOf(f, 0)).toBe('https://text.example/v1/chat/completions');
    expect(authOf(f, 0)).toBe('Bearer text-key');
    expect(bodyOf(f, 0).model).toBe('llama-vision');
  });

  it('base and key set, model and wire inherited; whitespace-only counts as unset', () => {
    mainEnv();
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_VISION_BASE_URL', 'https://vision.example/v1/');
    vi.stubEnv('MENTOR_VISION_API_KEY', 'vision-key');
    vi.stubEnv('MENTOR_VISION_MODEL', '   ');
    expect(edge.visionConfig()).toEqual({ base: 'https://vision.example/v1', model: 'text-model', key: 'vision-key', wire: 'responses', effort: 'low' });
  });

  it('only the wire set: vision switches wire, everything else from main', () => {
    mainEnv();
    vi.stubEnv('MENTOR_VISION_WIRE_API', 'responses');
    expect(edge.visionConfig()).toEqual({ ...edge.config(), wire: 'responses' });
    expect(edge.config()?.wire).toBe('chat');
  });
});

describe('400 fallbacks on the vision config', () => {
  it('responses wire: drops temperature then reasoning for a photo', async () => {
    mainEnv();
    visionEnv();
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unsupported parameter: 'temperature'" } }, 400))
      .mockResolvedValueOnce(json({ error: { message: 'reasoning.effort is not supported' } }, 400))
      .mockResolvedValueOnce(responsesOk('{"readable":false,"rows":[]}'));
    vi.stubGlobal('fetch', f);
    await expect(edge.recognize(IMG, SPEC)).resolves.toMatchObject({ readable: false });
    expect(f).toHaveBeenCalledTimes(3);
    expect(urlOf(f, 2)).toBe('https://vision.example/v1/responses');
    expect('temperature' in bodyOf(f, 2)).toBe(false);
    expect('reasoning' in bodyOf(f, 2)).toBe(false);
  });

  it('chat wire: drops reasoning_effort for a photo hint on the vision provider', async () => {
    mainEnv();
    visionEnv();
    vi.stubEnv('MENTOR_VISION_WIRE_API', 'chat');
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: 'Unrecognized request argument supplied: reasoning_effort' } }, 400))
      .mockResolvedValueOnce(chatOk('Сверь шкалу.'));
    vi.stubGlobal('fetch', f);
    await expect(edge.askHint('Аня | F=1', IMG)).resolves.toBe('Сверь шкалу.');
    expect(urlOf(f, 1)).toBe('https://vision.example/v1/chat/completions');
    expect('reasoning_effort' in bodyOf(f, 1)).toBe(false);
    expect(bodyOf(f, 1).temperature).toBe(0);
  });
});

describe('worker passes MENTOR_VISION_* from env into the edge', () => {
  it('/api/check uses the vision env, /api/ask the main env', async () => {
    // Clear process.env so the worker's globalThis path is what the edge reads.
    for (const name of ['MENTOR_BASE_URL', 'MENTOR_MODEL', 'MENTOR_API_KEY', 'MENTOR_WIRE_API', 'MENTOR_REASONING_EFFORT', ...VISION]) {
      vi.stubEnv(name, undefined as unknown as string);
    }
    const env = {
      MENTOR_BASE_URL: 'https://text.example/v1',
      MENTOR_MODEL: 'text-model',
      MENTOR_API_KEY: 'text-key',
      MENTOR_VISION_BASE_URL: 'https://vision.example/v1',
      MENTOR_VISION_MODEL: 'vision-model',
      MENTOR_VISION_API_KEY: 'vision-key',
      MENTOR_VISION_WIRE_API: 'responses',
      MENTOR_VISION_REASONING_EFFORT: 'medium',
    };
    const f = routed('{"readable":false,"rows":[]}');
    vi.stubGlobal('fetch', f);
    const post = (path: string, body: unknown) =>
      new Request('https://site.test' + path, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(body) });
    const check = await worker.fetch(post('/api/check', { image: IMG, spec: SPEC }), env as never);
    expect(check.status).toBe(200);
    expect(urlOf(f, 0)).toBe('https://vision.example/v1/responses');
    expect(authOf(f, 0)).toBe('Bearer vision-key');
    expect(bodyOf(f, 0)).toMatchObject({ model: 'vision-model', reasoning: { effort: 'medium' } });
    const ask = await worker.fetch(post('/api/ask', ASK), env as never);
    expect(ask.status).toBe(200);
    expect(urlOf(f, 1)).toBe('https://text.example/v1/chat/completions');
    expect(authOf(f, 1)).toBe('Bearer text-key');
    expect(bodyOf(f, 1)).toMatchObject({ model: 'text-model', reasoning_effort: 'low' });
  });
});
