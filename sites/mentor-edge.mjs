/**
 * Вызов модели Astra без Postgres и без node:crypto.
 * Тексты промптов живут здесь: и Node-маршрут, и воркер Freebuff берут их отсюда.
 */

export class MentorError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const KEY = /^[A-Za-z0-9_]{1,16}$/;
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const MAX_IMAGE = 3_500_000;
export const GEMINI = { base: 'https://api.pirouter.ai/v1', model: 'openai/gpt-6.3-astra-free' };
export const ASTRA = { base: 'https://api.pirouter.ai/v1', model: 'openai/gpt-6.3-astra-free' };

function envOf(name) {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  if (typeof fromProcess === 'string') return fromProcess;
  if (name === 'MENTOR_API_KEY') return globalThis.__LABORANT_MENTOR_KEY ?? '';
  if (name === 'MENTOR_BASE_URL') return globalThis.__LABORANT_MENTOR_BASE ?? '';
  if (name === 'MENTOR_MODEL') return globalThis.__LABORANT_MENTOR_MODEL ?? '';
  if (name === 'MENTOR_WIRE_API') return globalThis.__LABORANT_MENTOR_WIRE_API ?? '';
  if (name === 'MENTOR_VISION_API_KEY') return globalThis.__LABORANT_MENTOR_VISION_KEY ?? '';
  if (name === 'MENTOR_VISION_BASE_URL') return globalThis.__LABORANT_MENTOR_VISION_BASE ?? '';
  if (name === 'MENTOR_VISION_MODEL') return globalThis.__LABORANT_MENTOR_VISION_MODEL ?? '';
  if (name === 'MENTOR_VISION_WIRE_API') return globalThis.__LABORANT_MENTOR_VISION_WIRE_API ?? '';
  return '';
}

const EFFORT = /^[a-z_-]{1,20}$/;

/**
 * Reasoning effort: reasoning.effort on the Responses API, reasoning_effort on Chat Completions. Unset means 'low' (the relay's default High costs
 * 30-90 s per answer); an explicitly empty MENTOR_REASONING_EFFORT means no reasoning field at all.
 */
function reasoningEffort() {
  const fromProcess = typeof process !== 'undefined' ? process.env?.MENTOR_REASONING_EFFORT : undefined;
  const raw = typeof fromProcess === 'string' ? fromProcess : globalThis.__LABORANT_MENTOR_REASONING_EFFORT;
  if (typeof raw !== 'string') return 'low';
  const value = raw.trim().toLowerCase();
  if (!value) return '';
  return EFFORT.test(value) ? value : 'low';
}

function configWith(fallback) {
  const base = envOf('MENTOR_BASE_URL').trim() || fallback.base;
  const model = envOf('MENTOR_MODEL').trim() || fallback.model;
  const key = envOf('MENTOR_API_KEY').trim();
  const wire = envOf('MENTOR_WIRE_API').trim().toLowerCase() === 'responses' ? 'responses' : 'chat';
  return base && model && key ? { base: base.replace(/\/+$/, ''), model, key, wire, effort: reasoningEffort() } : null;
}

/** Vision effort: MENTOR_VISION_REASONING_EFFORT when set and non-empty, otherwise the main effort (including its "empty = off"). */
function visionReasoningEffort() {
  const fromProcess = typeof process !== 'undefined' ? process.env?.MENTOR_VISION_REASONING_EFFORT : undefined;
  const raw = typeof fromProcess === 'string' ? fromProcess : globalThis.__LABORANT_MENTOR_VISION_REASONING_EFFORT;
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!value) return reasoningEffort();
  return EFFORT.test(value) ? value : 'low';
}

/**
 * Config for requests that carry an image. Every MENTOR_VISION_* field falls back to its MENTOR_* counterpart
 * when unset or empty, so with no vision vars this is exactly configWith(fallback).
 */
function visionConfigWith(fallback) {
  const base = envOf('MENTOR_VISION_BASE_URL').trim() || envOf('MENTOR_BASE_URL').trim() || fallback.base;
  const model = envOf('MENTOR_VISION_MODEL').trim() || envOf('MENTOR_MODEL').trim() || fallback.model;
  const key = envOf('MENTOR_VISION_API_KEY').trim() || envOf('MENTOR_API_KEY').trim();
  const wireRaw = envOf('MENTOR_VISION_WIRE_API').trim() || envOf('MENTOR_WIRE_API').trim();
  const wire = wireRaw.toLowerCase() === 'responses' ? 'responses' : 'chat';
  return base && model && key ? { base: base.replace(/\/+$/, ''), model, key, wire, effort: visionReasoningEffort() } : null;
}

export function config() {
  return configWith(GEMINI);
}

export function visionConfig() {
  return visionConfigWith(GEMINI);
}

/** True when chat-style content (string or parts array) includes an image part. */
function hasImage(content) {
  return Array.isArray(content) && content.some((part) => part?.type === 'image_url');
}

function str(v, max, what) {
  if (typeof v !== 'string') throw new MentorError(400, `нет поля ${what}`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!s) throw new MentorError(400, `пустое поле ${what}`);
  if (s.length > max) throw new MentorError(400, `${what}: не длиннее ${max} символов`);
  return s;
}

export function cleanSpec(raw) {
  const s = raw;
  const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  if (!s || !Array.isArray(s.columns) || s.columns.length === 0 || s.columns.length > 12) throw new MentorError(400, 'нет описания таблицы');
  const col = (c) => {
    if (typeof c?.key !== 'string' || !KEY.test(c.key)) throw new MentorError(400, 'неверный столбец');
    return { key: c.key, label: text(c.label, 40), unit: text(c.unit, 16) };
  };
  return { title: text(s.title, 120), trial: s.trial ? text(s.trial, 40) : undefined, columns: s.columns.map(col), result: s.result ? col(s.result) : undefined };
}

export function prompt(spec) {
  const cols = spec.columns.map((c) => `"${c.key}" — столбец «${c.label}${c.unit ? `, ${c.unit}` : ''}»`).join('; ');
  return [
    `На фото — страница школьной тетради по физике, лабораторная «${spec.title}».`,
    `Найди таблицу опытов и перепиши числа из каждой строки. Ключи: ${cols}.`,
    spec.trial ? `Если в строке есть подпись опыта («${spec.trial}»), положи её в "trial".` : '',
    spec.result ? `Отдельно найди итог «${spec.result.label}» (${spec.result.unit}) и положи его в "result".` : '',
    'Десятичную запятую переводи в точку. Ничего не исправляй и не досчитывай: только то, что написано.',
    'Ответь одним JSON без пояснений: {"readable": true|false, "rows": [{"trial": string|null, "values": {ключ: число}}], "result": число|null}.',
    'Если страницу или таблицу не разобрать — {"readable": false, "rows": [], "result": null}.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseAnswer(text, spec) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return { readable: false, rows: [] };
  let raw;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return { readable: false, rows: [] };
  }
  const num = (v) => {
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.').replace(/[^\d.+-eE]/g, '')) : NaN;
    return Number.isFinite(n) ? n : undefined;
  };
  const keys = new Set(spec.columns.map((c) => c.key));
  const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, 12).map((r) => {
    const values = {};
    for (const [k, v] of Object.entries(r?.values ?? {})) {
      const n = num(v);
      if (keys.has(k) && n !== undefined) values[k] = n;
    }
    return { trial: typeof r?.trial === 'string' ? r.trial.slice(0, 40) : undefined, values };
  });
  const result = num(raw.result);
  return { readable: raw.readable !== false && rows.some((r) => Object.keys(r.values).length > 0), rows: rows.filter((r) => Object.keys(r.values).length), result };
}

const clip = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function parseBrief(text, names) {
  const known = new Set(names);
  const m = text.match(/\{[\s\S]*\}/);
  let raw = {};
  if (m) {
    try {
      raw = JSON.parse(m[0]);
    } catch {
      raw = {};
    }
  }
  const seen = new Set();
  const look = (Array.isArray(raw.look) ? raw.look : [])
    .slice(0, 12)
    .map((row) => ({ name: clip(row?.name, 40), why: clip(row?.why, 180) }))
    .filter((row) => known.has(row.name) && row.why && !seen.has(row.name) && seen.add(row.name));
  const lead = clip(raw.lead, 240);
  const rest = clip(raw.rest, 320);
  if (!lead && look.length === 0) throw new MentorError(502, 'модель не собрала доклад');
  return { lead: lead || 'Смотри тех, кто в списке.', look: look.slice(0, 8), rest };
}

export function cleanPage(image) {
  if (typeof image !== 'string' || image.length > MAX_IMAGE || !IMAGE.test(image)) throw new MentorError(400, 'нужна фотография JPEG, PNG или WebP');
  return image;
}

export function briefPrompt(lines, photos) {
  return [
    'Ты менеджер класса на уроке физики. Учитель просит один доклад по всем ученикам сразу.',
    'Каждый ученик дан одной строкой: шаг, ошибка и показания приборов. Если у строки есть пометка «фото тетради», следом в сообщении идёт эта фотография.',
    'Опирайся на показания и на то, что видно на фото. Не добавляй людей, которых нет в списке. Не выдумывай числа, которых нет ни в строке, ни на фото.',
    'В lead — одна фраза, с чего учителю начать. Если у нескольких одна и та же ошибка, назови её здесь.',
    'В look — к кому подойти, по одному короткому why. Тех, кто справляется сам, не дублируй в look: собери их в rest одной фразой.',
    photos.length ? `Фото в этом докладе: ${photos.map((p) => p.name).join(', ')}.` : 'Фото тетрадей в этом докладе нет.',
    'Ответь одним JSON без пояснений: {"lead":"...","look":[{"name":"...","why":"..."}],"rest":"..."}.',
    '',
    ...lines,
  ].join('\n');
}

function messageContent(text, photos) {
  if (!photos.length) return text;
  return [
    { type: 'text', text },
    ...photos.flatMap((p) => [
      { type: 'text', text: `Фото тетради: ${p.name}` },
      { type: 'image_url', image_url: { url: p.image } },
    ]),
  ];
}

function responsesInput(content) {
  if (typeof content === 'string') return [{ role: 'user', content: [{ type: 'input_text', text: content }] }];
  const parts = Array.isArray(content)
    ? content.map((part) => {
        if (part?.type === 'text') return { type: 'input_text', text: part.text };
        if (part?.type === 'image_url') return { type: 'input_image', image_url: part.image_url?.url };
        return part;
      })
    : [{ type: 'input_text', text: String(content ?? '') }];
  return [{ role: 'user', content: parts }];
}

async function readResponsesStream(res) {
  const reader = res.body?.getReader();
  if (!reader) throw new MentorError(502, 'модель не ответила');
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = '';
  let dataLines = [];
  let text = '';
  let terminal = false;

  const dispatch = () => {
    if (!dataLines.length) {
      eventName = '';
      return;
    }
    const raw = dataLines.join('\n');
    dataLines = [];
    const name = eventName;
    eventName = '';
    if (raw === '[DONE]') {
      terminal = true;
      return;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new MentorError(502, 'поток модели повреждён');
    }
    const type = typeof data?.type === 'string' ? data.type : name;
    if (type === 'response.output_text.delta') {
      if (typeof data?.delta === 'string') text += data.delta;
    } else if (type === 'response.completed' || type === 'response.done') {
      if (!text.trim()) text = responsesOutputText(data?.response);
      terminal = true;
    } else if (
      type === 'response.failed' ||
      type === 'response.incomplete' ||
      type === 'response.cancelled' ||
      type === 'response.canceled' ||
      type === 'error'
    ) {
      terminal = true;
      throw new MentorError(502, 'модель не закончила ответ');
    }
  };

  const processLine = (line) => {
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') eventName = value.trim();
    else if (field === 'data') dataLines.push(value);
  };

  try {
    while (!terminal) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while (!terminal && (nl = buffer.indexOf('\n')) >= 0) {
        let line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        processLine(line);
      }
    }
    if (!terminal) {
      buffer += decoder.decode();
      if (buffer) processLine(buffer.endsWith('\r') ? buffer.slice(0, -1) : buffer);
      dispatch();
    }
  } catch (error) {
    if (error instanceof MentorError) throw error;
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new MentorError(502, 'модель не ответила вовремя');
    }
    throw new MentorError(502, 'поток модели оборвался до конца ответа');
  } finally {
    if (terminal) {
      try {
        await reader.cancel();
      } catch {}
    }
  }
  if (!terminal) {
    if (text.trim()) throw new MentorError(502, 'поток модели оборвался до конца ответа');
    throw new MentorError(502, 'модель не ответила');
  }
  if (!text.trim()) throw new MentorError(502, 'модель не ответила');
  return text;
}

/** Text of a finished (non-stream) Responses API object: output_text or output[].content[] of type output_text. */
export function responsesOutputText(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.output_text === 'string' && data.output_text) return data.output_text;
  if (!Array.isArray(data.output)) return '';
  return data.output
    .flatMap((item) => (Array.isArray(item?.content) ? item.content : []))
    .filter((part) => part?.type === 'output_text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

async function responsesJson(res) {
  let data;
  try {
    data = await res.json();
  } catch {
    throw new MentorError(502, 'модель ответила не JSON');
  }
  if (data?.status === 'failed' || data?.status === 'incomplete' || data?.status === 'cancelled' || data?.error) {
    throw new MentorError(502, 'модель не закончила ответ');
  }
  const text = responsesOutputText(data);
  if (!text.trim()) throw new MentorError(502, 'модель не ответила');
  return text;
}

async function responsesText(cfg, content, ms, failMessage) {
  // One timeout covers the first request and every fallback retry.
  const signal = AbortSignal.timeout(ms);
  let withTemperature = true;
  let withReasoning = Boolean(cfg.effort);
  const send = () =>
    fetch(`${cfg.base}/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({
        model: cfg.model,
        ...(withTemperature ? { temperature: 0 } : {}),
        ...(withReasoning ? { reasoning: { effort: cfg.effort } } : {}),
        stream: true,
        input: responsesInput(content),
      }),
      signal,
    });
  let res;
  try {
    res = await send();
    // Reasoning models reject temperature; some relays/models reject reasoning.effort.
    // Each rejected field is dropped at most once (so at most three requests), then we give up.
    while (res.status === 400) {
      const detail = await res.text().catch(() => '');
      if (withTemperature && /temperature/i.test(detail)) withTemperature = false;
      else if (withReasoning && /reasoning|effort/i.test(detail)) withReasoning = false;
      else {
        res = new Response(detail, { status: 400 });
        break;
      }
      res = await send();
    }
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new MentorError(502, 'модель не ответила вовремя');
    }
    throw new MentorError(502, 'модель не ответила');
  }
  if (!res.ok) throw new MentorError(502, `${failMessage} ${res.status}`);
  // Some relays ignore stream:true and answer with one JSON object.
  if (!/text\/event-stream/i.test(res.headers.get('content-type') ?? '')) return responsesJson(res);
  return readResponsesStream(res);
}

/**
 * POST to /chat/completions with temperature 0 and top-level reasoning_effort (when set).
 * Mirrors responsesText: on a 400 that names temperature or reasoning/effort, that field is
 * dropped once and the request repeated (at most two retries), all under one timeout signal.
 */
async function chatCompletions(cfg, messages, ms) {
  const signal = AbortSignal.timeout(ms);
  let withTemperature = true;
  let withEffort = Boolean(cfg.effort);
  const send = () =>
    fetch(`${cfg.base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({
        model: cfg.model,
        ...(withTemperature ? { temperature: 0 } : {}),
        ...(withEffort ? { reasoning_effort: cfg.effort } : {}),
        messages,
      }),
      signal,
    });
  let res = await send();
  while (res.status === 400) {
    const detail = await res.text().catch(() => '');
    if (withTemperature && /temperature/i.test(detail)) withTemperature = false;
    else if (withEffort && /reasoning|effort/i.test(detail)) withEffort = false;
    else return new Response(detail, { status: 400 });
    res = await send();
  }
  return res;
}

async function complete(content, ms, fallback = GEMINI) {
  const cfg = hasImage(content) ? visionConfigWith(fallback) : configWith(fallback);
  if (!cfg) throw new MentorError(503, 'not_configured');
  if (cfg.wire === 'responses') return responsesText(cfg, content, ms, 'модель ответила');
  let res;
  try {
    res = await chatCompletions(cfg, [{ role: 'user', content }], ms);
  } catch {
    throw new MentorError(502, 'модель не ответила');
  }
  if (!res.ok) throw new MentorError(502, `модель ответила ${res.status}`);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new MentorError(502, 'модель ответила не JSON');
  }
  const out = data.choices?.[0]?.message?.content;
  return typeof out === 'string' ? out : '';
}

export async function askBrief(lines, names, photos = []) {
  const text = await complete(messageContent(briefPrompt(lines, photos), photos), 60_000);
  return parseBrief(text, names);
}

export function cleanAsk(raw) {
  const b = raw ?? {};
  if (b.place !== 'lesson' && b.place !== 'bench') throw new MentorError(400, 'нет места');
  const optional = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
  return {
    place: b.place,
    title: str(b.title, 160, 'тема'),
    step: optional(b.step, 500),
    readings: optional(b.readings, 800),
    question: str(b.question, 400, 'вопрос'),
  };
}

export function studentPrompt(ask) {
  return [
    'Ты наставник «Лаборант» на школьном уроке физики. Отвечай только по-русски, два-три коротких предложения.',
    'Помогай наводящими вопросами и подсказками. Не называй готовое число, итог формулы и правильный вариант теста — никогда не давай готовый ответ.',
    'Опирайся только на шаг и показания ниже. Если числа нет в показаниях, не выдумывай его.',
    `Место: ${ask.place === 'lesson' ? 'урок' : 'лабораторный стол'}.`,
    `Тема: ${ask.title}.`,
    ask.step ? `Сейчас на экране: ${ask.step}` : '',
    ask.readings ? `Показания приборов: ${ask.readings}` : 'Показаний приборов пока нет.',
    `Вопрос ученика: ${ask.question}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function explainPrompt(fact) {
  return [
    'Ты говоришь вслух вывод, который уже посчитала локальная модель по тетради. Два или три коротких предложения по-русски.',
    'Не выбирай другую ситуацию и не называй победителя, если вывод — ничья.',
    'Не добавляй чисел, которых нет в строках ниже.',
    fact.tie ? 'Сейчас ничья. Так и скажи. Если ниже есть шаг, назови его.' : 'Назови одну ситуацию из списка, без других версий.',
    `Ничья: ${fact.tie ? 'да' : 'нет'}.`,
    `Ситуации: ${fact.named.join('; ')}.`,
    fact.step ? `Шаг: ${fact.step}` : 'Шага нет.',
    ...fact.lines,
  ].join('\n');
}

export function cleanVerdict(raw) {
  const b = raw ?? {};
  const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
  const named = Array.isArray(b.named) ? b.named.map((name) => text(name, 80)).filter(Boolean).slice(0, 6) : [];
  if (!named.length) throw new MentorError(400, 'нет вывода');
  const lines = Array.isArray(b.lines) ? b.lines.map((line) => text(line, 120)).filter(Boolean).slice(0, 8) : [];
  return { tie: b.tie === true, named, step: text(b.step, 200) || null, lines };
}

export async function explainVerdict(fact) {
  const text = clip(await complete(explainPrompt(fact), 60_000), 420);
  if (!text) throw new MentorError(502, 'модель не ответила');
  return text;
}

export async function askStudent(ask) {
  const text = clip(await complete(studentPrompt(ask), 60_000), 420);
  if (!text) throw new MentorError(502, 'модель не ответила');
  return text;
}

export async function askHint(line, photo) {
  const hint = [
    'Учитель физики просит одну короткую подсказку ученику. Не называй готовое число и не решай работу за него.',
    'Укажи, на что смотреть: шкалу, расхождение тетради с приборами или ошибку на столе. Одно-два предложения.',
    line,
  ].join('\n');
  const photos = photo ? [{ name: 'ученик', image: photo }] : [];
  const text = clip(await complete(messageContent(hint, photos), 60_000), 280);
  if (!text) throw new MentorError(502, 'модель не написала подсказку');
  return text;
}

const VIDEO_BAD = 'модель написала неверное видео';
const VIDEO_KEYS = {
  scene: ['title', 'duration', 'steps'],
  step: ['text', 'formula', 'numbers', 'vectors', 'duration'],
  number: ['label', 'value', 'unit'],
  vector: ['label', 'x', 'y'],
};
const UNSAFE_VIDEO_TEXT = /[<>`]|=>|\$\{|\b(?:script|javascript|canvas|getcontext|eval|alert|fetch|document|window|function|require|import|process|constructor|onerror|onload)\b/i;
/** В формуле можно `<` и `>` (например, «R вольтметра >> R»), остальные запреты те же. */
const UNSAFE_VIDEO_FORMULA = /`|=>|\$\{|\b(?:script|javascript|canvas|getcontext|eval|alert|fetch|document|window|function|require|import|process|constructor|onerror|onload)\b/i;

function onlyKeys(obj, allowed, what) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw new MentorError(502, `${VIDEO_BAD}: лишнее поле ${key} в ${what}`);
  }
}

function videoText(v, max, what, formula = false) {
  if (typeof v !== 'string') throw new MentorError(502, `${VIDEO_BAD}: нет ${what}`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) throw new MentorError(502, `${VIDEO_BAD}: пустое ${what}`);
  if (s.length > max) throw new MentorError(502, `${VIDEO_BAD}: ${what} длиннее ${max} символов`);
  if ((formula ? UNSAFE_VIDEO_FORMULA : UNSAFE_VIDEO_TEXT).test(s)) throw new MentorError(502, `${VIDEO_BAD}: недопустимый текст в ${what}`);
  return s;
}

const finiteNumber = (v, max = 1e9) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;

/** Строгая проверка описания анимации: 2–4 шага, в каждом фраза или формула, числа или векторы, длительность. */
export function parseVideoScene(text) {
  const bad = (why) => {
    throw new MentorError(502, `${VIDEO_BAD}: ${why}`);
  };
  const m = typeof text === 'string' ? text.match(/\{[\s\S]*\}/) : null;
  if (!m) throw new MentorError(502, 'модель не собрала видео');
  let raw;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    throw new MentorError(502, 'модель не собрала видео');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) bad('нужен объект');
  onlyKeys(raw, VIDEO_KEYS.scene, 'сцене');
  const title = videoText(raw.title, 120, 'заголовок');
  if (!Array.isArray(raw.steps) || raw.steps.length < 2 || raw.steps.length > 4) bad('нужно от 2 до 4 шагов');
  const steps = raw.steps.map((s, i) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) bad(`шаг ${i + 1} не объект`);
    onlyKeys(s, VIDEO_KEYS.step, `шаге ${i + 1}`);
    if (s.text !== undefined && typeof s.text !== 'string') bad(`шаг ${i + 1}: text не строка`);
    if (s.formula !== undefined && typeof s.formula !== 'string') bad(`шаг ${i + 1}: formula не строка`);
    const hasText = typeof s.text === 'string' && s.text.trim();
    const hasFormula = typeof s.formula === 'string' && s.formula.trim();
    if (!hasText && !hasFormula) bad(`шаг ${i + 1}: нужна фраза или формула`);
    const numbersRaw = s.numbers === undefined ? [] : s.numbers;
    const vectorsRaw = s.vectors === undefined ? [] : s.vectors;
    if (!Array.isArray(numbersRaw) || numbersRaw.length > 4) bad(`шаг ${i + 1}: неверные числа`);
    if (!Array.isArray(vectorsRaw) || vectorsRaw.length > 4) bad(`шаг ${i + 1}: неверные векторы`);
    if (numbersRaw.length === 0 && vectorsRaw.length === 0) bad(`шаг ${i + 1}: нужны числа или векторы`);
    const numbers = numbersRaw.map((n) => {
      if (!n || typeof n !== 'object' || Array.isArray(n)) bad(`шаг ${i + 1}: число не объект`);
      onlyKeys(n, VIDEO_KEYS.number, `числе шага ${i + 1}`);
      const label = videoText(n.label, 16, `подпись числа в шаге ${i + 1}`);
      if (!finiteNumber(n.value)) bad(`шаг ${i + 1}: неверное значение ${label}`);
      if (n.unit !== undefined && typeof n.unit !== 'string') bad(`шаг ${i + 1}: единица ${label} не строка`);
      const unit = typeof n.unit === 'string' ? n.unit.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim() : '';
      if (unit.length > 12) bad(`шаг ${i + 1}: единица ${label} длиннее 12 символов`);
      if (UNSAFE_VIDEO_TEXT.test(unit)) bad(`шаг ${i + 1}: недопустимый текст в единице ${label}`);
      return { label, value: Math.round(n.value * 1e6) / 1e6, unit };
    });
    const vectors = vectorsRaw.map((v) => {
      if (!v || typeof v !== 'object' || Array.isArray(v)) bad(`шаг ${i + 1}: вектор не объект`);
      onlyKeys(v, VIDEO_KEYS.vector, `векторе шага ${i + 1}`);
      const label = videoText(v.label, 16, `подпись вектора в шаге ${i + 1}`);
      if (!finiteNumber(v.x) || !finiteNumber(v.y)) bad(`шаг ${i + 1}: неверный вектор ${label}`);
      return { label, x: Math.round(v.x * 1e6) / 1e6, y: Math.round(v.y * 1e6) / 1e6 };
    });
    if (!finiteNumber(s.duration, 30) || s.duration < 1) bad(`шаг ${i + 1}: длительность от 1 до 30 секунд`);
    return {
      text: hasText ? videoText(s.text, 240, `текст шага ${i + 1}`) : '',
      ...(hasFormula ? { formula: videoText(s.formula, 120, `формула шага ${i + 1}`, true) } : {}),
      numbers,
      vectors,
      duration: Math.round(s.duration * 10) / 10,
    };
  });
  const total = Math.round(steps.reduce((sum, s) => sum + s.duration, 0) * 10) / 10;
  if (!finiteNumber(raw.duration, 120) || Math.abs(raw.duration - total) > 0.2) bad('общая длительность не равна сумме шагов');
  return { title, duration: total, steps };
}

export function videoPrompt(ask) {
  return [
    'Ты наставник «Лаборант» на школьном уроке физики. Собери короткое объяснение-анимацию по вопросу ученика.',
    'Ответь только по-русски и одним JSON без пояснений и без markdown. В тексте, формуле, подписях и единицах — только обычный текст: без HTML, скриптов, кода и лишних полей.',
    'Схема строго такая: {"title":"...","duration":12,"steps":[{"text":"...","formula":"...","numbers":[{"label":"U","value":4.5,"unit":"В"},{"label":"R","value":10,"unit":"Ом"},{"label":"I","value":0.45,"unit":"А"}],"vectors":[{"label":"F","x":0,"y":1}],"duration":4}]}.',
    'Правила: 2-4 шага; в каждом шаге есть text (одна фраза до 240 символов) или formula (до 120 символов); в каждом шаге есть numbers (1-4 числа) или vectors (1-4 вектора); duration каждого шага от 1 до 30 секунд; общая duration равна сумме duration шагов; заголовок до 120 символов.',
    'Для электрической цепи укажи числа U в вольтах (В), R в омах (Ом) и I в амперах (А) и покажи, как меняется ток при изменении сопротивления. Формула: I = U / R.',
    'Не выдумывай измерений, которых нет в показаниях. Объясняй закон или идею, а не только готовый ответ.',
    `Место: ${ask.place === 'lesson' ? 'урок' : 'лабораторный стол'}.`,
    `Тема: ${ask.title}.`,
    ask.step ? `Сейчас на экране: ${ask.step}` : '',
    ask.readings ? `Показания приборов: ${ask.readings}` : '',
    `Вопрос ученика: ${ask.question}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function askVideoScene(ask) {
  const text = await complete(videoPrompt(ask), 90_000, ASTRA);
  if (!text.trim()) throw new MentorError(502, 'модель не ответила');
  return parseVideoScene(text);
}

export async function recognize(image, spec) {
  const cfg = visionConfig();
  if (!cfg) throw new MentorError(503, 'not_configured');
  if (typeof image !== 'string' || image.length > MAX_IMAGE || !IMAGE.test(image)) throw new MentorError(400, 'нужна фотография JPEG, PNG или WebP до 2,5 МБ');
  if (cfg.wire === 'responses') {
    const text = await responsesText(
      cfg,
      [
        { type: 'text', text: prompt(spec) },
        { type: 'image_url', image_url: { url: image } },
      ],
      45_000,
      'сервис распознавания ответил',
    );
    return parseAnswer(text, spec);
  }
  const res = await chatCompletions(
    cfg,
    [{ role: 'user', content: [{ type: 'text', text: prompt(spec) }, { type: 'image_url', image_url: { url: image } }] }],
    45_000,
  );
  if (!res.ok) throw new MentorError(502, `сервис распознавания ответил ${res.status}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map((p) => p?.text ?? '').join('') : '';
  return parseAnswer(text, spec);
}
