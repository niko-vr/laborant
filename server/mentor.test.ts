import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_LIMITS, askBrief, askHint, askStudent, cleanAsk, cleanSpec, cleanVerdict, config, explainPrompt, parseAnswer, parseBrief, rateLimit, recognize, studentPrompt } from './mentor.js';

const SPEC = cleanSpec({
  title: 'Проверка закона Гука',
  columns: [
    { key: 'F', label: 'F', unit: 'Н' },
    { key: 'x', label: 'x', unit: 'см' },
    { key: 'k', label: 'k', unit: 'Н/м' },
  ],
  result: { key: 'kmean', label: 'k ср', unit: 'Н/м' },
});
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const stream = (...events: { type: string; [key: string]: unknown }[]) =>
  events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('mentor', () => {
  it('keeps only numbers under known keys, decimal comma ok', () => {
    const r = parseAnswer('```json\n{"readable":true,"rows":[{"trial":null,"values":{"F":"0,98","x":2.5,"evil":1}}],"result":"39"}\n```', SPEC);
    expect(r).toEqual({ readable: true, rows: [{ trial: undefined, values: { F: 0.98, x: 2.5 } }], result: 39 });
    expect(parseAnswer('не могу прочитать', SPEC).readable).toBe(false);
  });

  it('without the key it says it is not configured instead of guessing', async () => {
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 503, message: 'not_configured' });
  });

  it('sends the photo to the configured model and parses its JSON', async () => {
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1/');
    vi.stubEnv('MENTOR_MODEL', 'vision-model');
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"readable":true,"rows":[{"values":{"F":0.98,"x":2.4,"k":41}}],"result":41}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const r = await recognize(IMG, SPEC);
    expect(r.rows[0].values).toEqual({ F: 0.98, x: 2.4, k: 41 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://llm.example/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    expect(String(init.body)).toContain('image_url');
  });

  it('with only the key it uses Astra through its OpenAI-compatible API', async () => {
    vi.stubEnv('MENTOR_BASE_URL', '');
    vi.stubEnv('MENTOR_MODEL', '');
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"readable":false,"rows":[]}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    await recognize(IMG, SPEC);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.pirouter.ai/v1/chat/completions');
    expect(JSON.parse(String(init.body)).model).toBe('openai/gpt-6.3-astra-free');
  });

  it('refuses non-image payloads', async () => {
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'm');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    await expect(recognize('data:text/html;base64,PGgxPg==', SPEC)).rejects.toMatchObject({ status: 400 });
  });

  it('class brief keeps only students from the roster', () => {
    const text = '{"lead":"Сначала Аня: у неё замыкание.","look":[{"name":"Аня","why":"Ключ замкнут накоротко."},{"name":"Аня","why":"повтор"},{"name":"Призрак","why":"его нет"}],"rest":"Борис идёт сам."}';
    expect(parseBrief(text, ['Аня', 'Борис'])).toEqual({
      lead: 'Сначала Аня: у неё замыкание.',
      look: [{ name: 'Аня', why: 'Ключ замкнут накоротко.' }],
      rest: 'Борис идёт сам.',
    });
    expect(() => parseBrief('не json', ['Аня'])).toThrow(/не собрала доклад/);
  });

  it('asks the model for a class brief and does not send a photo', async () => {
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(askBrief(['Аня | в сети'], ['Аня'])).rejects.toMatchObject({ status: 503 });
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'm');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"lead":"Подойди к Ане.","look":[{"name":"Аня","why":"Ошибается в k."}],"rest":""}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const brief = await askBrief(['Аня | в сети | ошибка: k'], ['Аня']);
    expect(brief.look).toEqual([{ name: 'Аня', why: 'Ошибается в k.' }]);
    const body = String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body);
    expect(body).toContain('Аня | в сети');
    expect(body).not.toContain('image_url');
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    await askBrief(['Аня | фото тетради: есть'], ['Аня'], [{ name: 'Аня', image: photo }]);
    const withPhoto = String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body);
    expect(withPhoto).toContain('image_url');
    expect(withPhoto).toContain(photo);
    const hintMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Сверь силу со шкалой.' } }] })));
    vi.stubGlobal('fetch', hintMock);
    expect(await askHint('Аня | приборы: F=1', photo)).toBe('Сверь силу со шкалой.');
    expect(String((hintMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain(photo);
  });

  it('student prompt keeps the step and readings and forbids the final number', () => {
    const ask = cleanAsk({
      place: 'bench',
      title: 'Изучение закона Гука',
      step: 'Сними силу со шкалы динамометра',
      readings: 'F опыт 1=1.2; x опыт 1=4',
      question: 'Какая сила получилась?',
    });
    const prompt = studentPrompt(ask);
    expect(prompt).toContain('только по-русски');
    expect(prompt).toContain('два-три коротких предложения');
    expect(prompt).toContain('Не называй готовое число');
    expect(prompt).toContain('никогда не давай готовый ответ');
    expect(prompt).toContain('Сними силу со шкалы динамометра');
    expect(prompt).toContain('F опыт 1=1.2; x опыт 1=4');
    expect(prompt).toContain('Какая сила получилась?');
    expect(() => cleanAsk({ place: 'bench', title: 'Гук', question: '   ' })).toThrow(/вопрос/);
  });

  it('ask returns 503 without a key and sends the step to the model', async () => {
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(askStudent(cleanAsk({ place: 'lesson', title: 'Фотоэффект', step: 'Красная граница', readings: '', question: 'Почему?' }))).rejects.toMatchObject({
      status: 503,
    });
    vi.stubEnv('MENTOR_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Сравни частоту света с красной границей.' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const text = await askStudent(cleanAsk({ place: 'lesson', title: 'Фотоэффект', step: 'Красная граница', readings: 'ν=5', question: 'Вылетит?' }));
    expect(text).toBe('Сравни частоту света с красной границей.');
    const body = String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body);
    expect(body).toContain('Красная граница');
    expect(body).toContain('ν=5');
  });

  it('tells Gemini the tie is already decided and forbids picking a winner', async () => {
    const fact = cleanVerdict({
      tie: true,
      named: ['Вольтметр на клеммах источника', 'Вольтметр на нагрузке'],
      step: 'Разомкни ключ.',
      lines: ['E = 4,5'],
    });
    const prompt = explainPrompt(fact);
    expect(prompt).toContain('Не выбирай другую ситуацию');
    expect(prompt).toContain('Ничья: да');
    expect(prompt).toContain('Разомкни ключ.');
    expect(prompt).toContain('E = 4,5');
    expect(() => cleanVerdict({ tie: false, named: [] })).toThrow(/вывода/);
  });

  it('per-user limit holds under parallel requests and does not touch other users', async () => {
    const burst = await Promise.allSettled(Array.from({ length: AI_LIMITS.perMinute + 4 }, () => rateLimit('burst-user')));
    expect(burst.filter((r) => r.status === 'fulfilled').length).toBe(AI_LIMITS.perMinute);
    expect(burst.find((r) => r.status === 'rejected')).toMatchObject({ reason: { status: 429 } });
    await expect(rateLimit('other-user')).resolves.toBeUndefined();
  });

  it('defaults MENTOR_WIRE_API to chat and accepts responses', () => {
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'm');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    vi.stubEnv('MENTOR_WIRE_API', '');
    expect(config()?.wire).toBe('chat');
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    expect(config()?.wire).toBe('responses');
  });

  it('reports missing config in chat mode', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'chat');
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 503, message: 'not_configured' });
  });

  it('reports missing config in responses mode', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_API_KEY', '');
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 503, message: 'not_configured' });
  });

  it('chat mode failure returns 502', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'chat');
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'vision-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })));
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 502, message: 'сервис распознавания ответил 503' });
  });

  it('responses mode streams SSE deltas and parses the final JSON', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://relay.example/v1/');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const body = stream(
      { type: 'response.created' },
      { type: 'response.output_text.delta', delta: '{"readable":true,' },
      { type: 'response.output_text.delta', delta: '"rows":[{"values":{"F":0.98,"x":2.4}}],' },
      { type: 'response.output_text.delta', delta: '"result":41}' },
      { type: 'response.completed', response: {} },
    );
    const fetchMock = vi.fn(
      async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const r = await recognize(IMG, SPEC);
    expect(r).toEqual({ readable: true, rows: [{ trial: undefined, values: { F: 0.98, x: 2.4 } }], result: 41 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://relay.example/v1/responses');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe('relay-model');
    expect(sent.stream).toBe(true);
    expect(String(init.body)).toContain('"type":"input_image"');
    expect(String(init.body)).toContain(IMG);
  });

  it('responses mode returns text from several deltas', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://relay.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const body = stream(
      { type: 'response.output_text.delta', delta: 'Сравни ' },
      { type: 'response.output_text.delta', delta: 'частоту ' },
      { type: 'response.output_text.delta', delta: 'света.' },
      { type: 'response.completed', response: {} },
    );
    const fetchMock = vi.fn(
      async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const text = await askStudent(cleanAsk({ place: 'lesson', title: 'Фотоэффект', step: 'Красная граница', readings: 'ν=5', question: 'Вылетит?' }));
    expect(text).toBe('Сравни частоту света.');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://relay.example/v1/responses');
    const sent = JSON.parse(String(init.body));
    expect(sent.input[0].content[0]).toEqual({ type: 'input_text', text: expect.stringContaining('Красная граница') });
  });

  it('responses mode rejects an empty stream', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://relay.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 200, headers: { 'content-type': 'text/event-stream' } })));
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 502, message: 'модель не ответила' });
  });

  it('responses mode rejects a stream that stops before completion', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://relay.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const body = stream({ type: 'response.output_text.delta', delta: 'Сравни ' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })));
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 502, message: 'поток модели оборвался до конца ответа' });
  });

  it('responses mode failure returns 502', async () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://relay.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })));
    await expect(recognize(IMG, SPEC)).rejects.toMatchObject({ status: 502, message: 'сервис распознавания ответил 503' });
  });
});


describe('mentor responses robustness (review fix)', () => {
  const ASK = { place: 'lesson', title: 'Закон Ома', step: 'Меняем R', readings: 'U=4,5 В', question: 'Почему ток меньше?' };
  const env = () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://jarvis.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
  };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

  it('reads output[].content[] output_text when the relay ignores stream:true', async () => {
    env();
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'completed', output: [{ type: 'reasoning', summary: [] }, { type: 'message', content: [{ type: 'output_text', text: 'Посмотри ' }, { type: 'output_text', text: 'на амперметр.' }] }] })));
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Посмотри на амперметр.');
  });

  it('reads the output_text convenience field of a JSON reply', async () => {
    env();
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'completed', output_text: 'Сравни показания.', output: [] })));
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Сравни показания.');
  });

  it('rejects an incomplete JSON reply', async () => {
    env();
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'incomplete', output_text: 'Сравни' })));
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель не закончила ответ' });
  });

  it('takes the text from response.completed when the stream sent no deltas', async () => {
    env();
    const body = stream({ type: 'response.completed', response: { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Подумай про R.' }] }] } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })));
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Подумай про R.');
  });

  it('retries once without temperature when the model rejects it', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unsupported parameter: 'temperature' is not supported with this model." } }, 400))
      .mockResolvedValueOnce(json({ status: 'completed', output_text: 'Ок.' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    const second = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body));
    expect(first.temperature).toBe(0);
    expect('temperature' in second).toBe(false);
    expect((fetchMock.mock.calls[1] as [string, RequestInit])[0]).toBe('https://jarvis.example/v1/responses');
  });

  it('does not retry other 400s and never echoes the key', async () => {
    env();
    const fetchMock = vi.fn(async () => json({ error: { message: 'bad input' } }, 400));
    vi.stubGlobal('fetch', fetchMock);
    const err = await askStudent(cleanAsk(ASK)).catch((e) => e);
    expect(err).toMatchObject({ status: 502, message: 'модель ответила 400' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('turns a network failure into 502 instead of a raw 500', async () => {
    env();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель не ответила' });
  });
});

describe('mentor reasoning effort on the Responses API', () => {
  const ASK = { place: 'lesson', title: 'Закон Ома', step: 'Меняем R', readings: 'U=4,5 В', question: 'Почему ток меньше?' };
  const env = () => {
    vi.stubEnv('MENTOR_WIRE_API', 'responses');
    vi.stubEnv('MENTOR_BASE_URL', 'https://jarvis.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'relay-model');
    vi.stubEnv('MENTOR_API_KEY', 'k');
  };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
  const ok = () => json({ status: 'completed', output_text: 'Ок.' });
  const bodyOf = (fetchMock: ReturnType<typeof vi.fn>, i: number) => JSON.parse(String((fetchMock.mock.calls[i] as [string, RequestInit])[1].body));
  const signalOf = (fetchMock: ReturnType<typeof vi.fn>, i: number) => (fetchMock.mock.calls[i] as [string, RequestInit])[1].signal;

  it('sends reasoning.effort low by default next to model, temperature, stream and input', async () => {
    env();
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    const sent = bodyOf(fetchMock, 0);
    expect(sent.reasoning).toEqual({ effort: 'low' });
    expect(Object.keys(sent).sort()).toEqual(['input', 'model', 'reasoning', 'stream', 'temperature']);
    expect(config()?.effort).toBe('low');
  });

  it('MENTOR_REASONING_EFFORT overrides the effort; an empty value sends no reasoning field', async () => {
    env();
    vi.stubEnv('MENTOR_REASONING_EFFORT', ' Medium ');
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await askStudent(cleanAsk(ASK));
    expect(bodyOf(fetchMock, 0).reasoning).toEqual({ effort: 'medium' });
    vi.stubEnv('MENTOR_REASONING_EFFORT', '');
    await askStudent(cleanAsk(ASK));
    expect('reasoning' in bodyOf(fetchMock, 1)).toBe(false);
    vi.stubEnv('MENTOR_REASONING_EFFORT', 'low; drop table');
    await askStudent(cleanAsk(ASK));
    expect(bodyOf(fetchMock, 2).reasoning).toEqual({ effort: 'low' });
  });

  it('does not send the Responses-style reasoning object on the chat completions wire', async () => {
    env();
    vi.stubEnv('MENTOR_WIRE_API', 'chat');
    const fetchMock = vi.fn(async () => json({ choices: [{ message: { content: 'Ок.' } }] }));
    vi.stubGlobal('fetch', fetchMock);
    await askStudent(cleanAsk(ASK));
    expect('reasoning' in bodyOf(fetchMock, 0)).toBe(false);
    expect(bodyOf(fetchMock, 0).reasoning_effort).toBe('low');
  });

  it('retries once without reasoning when the relay rejects it, keeping temperature', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unsupported parameter: 'reasoning.effort' is not supported with this model." } }, 400))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(bodyOf(fetchMock, 0).reasoning).toEqual({ effort: 'low' });
    expect('reasoning' in bodyOf(fetchMock, 1)).toBe(false);
    expect(bodyOf(fetchMock, 1).temperature).toBe(0);
  });

  it('temperature fallback keeps reasoning; both fallbacks chain and share one timeout signal', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unsupported parameter: 'temperature'." } }, 400))
      .mockResolvedValueOnce(json({ error: { message: 'Invalid value for effort: low' } }, 400))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(bodyOf(fetchMock, 0)).toMatchObject({ temperature: 0, reasoning: { effort: 'low' } });
    expect('temperature' in bodyOf(fetchMock, 1)).toBe(false);
    expect(bodyOf(fetchMock, 1).reasoning).toEqual({ effort: 'low' });
    expect('temperature' in bodyOf(fetchMock, 2)).toBe(false);
    expect('reasoning' in bodyOf(fetchMock, 2)).toBe(false);
    expect(signalOf(fetchMock, 0)).toBeInstanceOf(AbortSignal);
    expect(signalOf(fetchMock, 1)).toBe(signalOf(fetchMock, 0));
    expect(signalOf(fetchMock, 2)).toBe(signalOf(fetchMock, 0));
  });

  it('reasoning first, then temperature also works', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: 'reasoning is not supported' } }, 400))
      .mockResolvedValueOnce(json({ error: { message: 'temperature is not supported' } }, 400))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(Object.keys(bodyOf(fetchMock, 2)).sort()).toEqual(['input', 'model', 'stream']);
  });

  it('gives up after each field was dropped once and reports the 400', async () => {
    env();
    const fetchMock = vi.fn(async () => json({ error: { message: 'temperature and reasoning effort both bad' } }, 400));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель ответила 400' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry a reasoning 400 when reasoning is switched off', async () => {
    env();
    vi.stubEnv('MENTOR_REASONING_EFFORT', '');
    const fetchMock = vi.fn(async () => json({ error: { message: 'reasoning summary unavailable' } }, 400));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель ответила 400' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a timeout during the retry is reported as a timeout', async () => {
    env();
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: 'reasoning.effort unsupported' } }, 400))
      .mockRejectedValueOnce(timeout);
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель не ответила вовремя' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('mentor reasoning_effort on the Chat Completions API', () => {
  const ASK = { place: 'lesson', title: 'Закон Ома', step: 'Меняем R', readings: 'U=4,5 В', question: 'Почему ток меньше?' };
  const env = () => {
    vi.stubEnv('MENTOR_WIRE_API', 'chat');
    vi.stubEnv('MENTOR_BASE_URL', 'https://chat.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'gpt-oss-120b');
    vi.stubEnv('MENTOR_API_KEY', 'k');
  };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
  const ok = (content = 'Ок.') => json({ choices: [{ message: { content } }] });
  const bodyOf = (fetchMock: ReturnType<typeof vi.fn>, i: number) => JSON.parse(String((fetchMock.mock.calls[i] as [string, RequestInit])[1].body));
  const urlOf = (fetchMock: ReturnType<typeof vi.fn>, i: number) => (fetchMock.mock.calls[i] as [string, RequestInit])[0];
  const signalOf = (fetchMock: ReturnType<typeof vi.fn>, i: number) => (fetchMock.mock.calls[i] as [string, RequestInit])[1].signal;

  it('sends top-level reasoning_effort low by default next to model, temperature and messages', async () => {
    env();
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(urlOf(fetchMock, 0)).toBe('https://chat.example/v1/chat/completions');
    const sent = bodyOf(fetchMock, 0);
    expect(sent.reasoning_effort).toBe('low');
    expect(Object.keys(sent).sort()).toEqual(['messages', 'model', 'reasoning_effort', 'temperature']);
  });

  it('MENTOR_REASONING_EFFORT overrides it; an empty value omits reasoning_effort', async () => {
    env();
    vi.stubEnv('MENTOR_REASONING_EFFORT', 'medium');
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await askStudent(cleanAsk(ASK));
    expect(bodyOf(fetchMock, 0).reasoning_effort).toBe('medium');
    vi.stubEnv('MENTOR_REASONING_EFFORT', '');
    await askStudent(cleanAsk(ASK));
    expect('reasoning_effort' in bodyOf(fetchMock, 1)).toBe(false);
    expect(Object.keys(bodyOf(fetchMock, 1)).sort()).toEqual(['messages', 'model', 'temperature']);
  });

  it('photo recognition on the chat wire sends reasoning_effort too', async () => {
    env();
    const fetchMock = vi.fn(async () => ok('{"readable":false,"rows":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await recognize(IMG, SPEC);
    expect(bodyOf(fetchMock, 0)).toMatchObject({ model: 'gpt-oss-120b', temperature: 0, reasoning_effort: 'low' });
  });

  it('drops reasoning_effort on a 400 that mentions it, keeping temperature', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unrecognized request argument supplied: reasoning_effort" } }, 400))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(bodyOf(fetchMock, 0).reasoning_effort).toBe('low');
    expect('reasoning_effort' in bodyOf(fetchMock, 1)).toBe(false);
    expect(bodyOf(fetchMock, 1).temperature).toBe(0);
  });

  it('drops temperature then effort, at most two retries, all on one timeout signal', async () => {
    env();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: "Unsupported parameter: 'temperature'." } }, 400))
      .mockResolvedValueOnce(json({ error: { message: 'Invalid value for effort: low' } }, 400))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).resolves.toBe('Ок.');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect('temperature' in bodyOf(fetchMock, 1)).toBe(false);
    expect(bodyOf(fetchMock, 1).reasoning_effort).toBe('low');
    expect(Object.keys(bodyOf(fetchMock, 2)).sort()).toEqual(['messages', 'model']);
    expect(signalOf(fetchMock, 0)).toBeInstanceOf(AbortSignal);
    expect(signalOf(fetchMock, 1)).toBe(signalOf(fetchMock, 0));
    expect(signalOf(fetchMock, 2)).toBe(signalOf(fetchMock, 0));
  });

  it('gives up after both fields were dropped and reports the 400', async () => {
    env();
    const fetchMock = vi.fn(async () => json({ error: { message: 'temperature and reasoning_effort both bad' } }, 400));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель ответила 400' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry an effort 400 when MENTOR_REASONING_EFFORT is empty', async () => {
    env();
    vi.stubEnv('MENTOR_REASONING_EFFORT', '');
    const fetchMock = vi.fn(async () => json({ error: { message: 'reasoning not available' } }, 400));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askStudent(cleanAsk(ASK))).rejects.toMatchObject({ status: 502, message: 'модель ответила 400' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
