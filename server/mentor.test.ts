import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_LIMITS, askBrief, askHint, askStudent, cleanAsk, cleanSpec, cleanVerdict, explainPrompt, parseAnswer, parseBrief, rateLimit, recognize, studentPrompt } from './mentor.js';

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

  it('with only the key it uses Gemini through its OpenAI-compatible API', async () => {
    vi.stubEnv('MENTOR_BASE_URL', '');
    vi.stubEnv('MENTOR_MODEL', '');
    vi.stubEnv('MENTOR_API_KEY', 'gemini-key');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"readable":false,"rows":[]}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    await recognize(IMG, SPEC);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(JSON.parse(String(init.body)).model).toBe('gemini-flash-latest');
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
});
