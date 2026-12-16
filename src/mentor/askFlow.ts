import { recordAsk } from './asks';
import { revealPerTick, splitWords } from './askPlan';

/** Клиент ждёт ответ до 90 с: живой наставник иногда отвечает 53 с. */
export const ASK_TIMEOUT_MS = 90_000;
/** Через 15 с ожидания можно показать пример, не отменяя запрос. */
export const ASK_EXAMPLE_AFTER_MS = 15_000;
export const ASK_TICK_MS = 40;
export const ASK_OFF = 'ИИ-наставник не подключён на этом адресе. Шаг на экране можно разобрать и без него.';
export const ASK_EXAMPLE_ANSWER =
  'Пример ответа: начни с того, что видно на экране. Сравни показания приборов с формулой шага и проверь, какие величины уже известны. Если ответ не сходится, вернись к условию и проверь единицы.';

export type AskLine = { id: number; role: 'you' | 'mentor'; text: string; streaming?: boolean };
export type AskStatus = 'idle' | 'thinking' | 'streaming' | 'done' | 'error';
export type AskState = {
  status: AskStatus;
  lines: AskLine[];
  error: string;
  example: boolean;
  canShowExample: boolean;
};

export const initialAskState: AskState = {
  status: 'idle',
  lines: [],
  error: '',
  example: false,
  canShowExample: false,
};

/** Кнопка «Показать пример» видна только во время ожидания и до показа примера. */
export const showExampleButton = (state: AskState) =>
  state.status === 'thinking' && state.canShowExample && !state.example;

export type AskContext = { place: 'lesson' | 'bench'; title: string; step: string; readings: string };

export type AskFlowOptions = {
  onChange: (state: AskState) => void;
  getContext: () => AskContext;
  isReduced: () => boolean;
  fetchImpl?: typeof fetch;
  record?: (text: string) => void;
};

export function createAskFlow(options: AskFlowOptions) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const record = options.record ?? recordAsk;
  let state: AskState = initialAskState;
  let run = 0;
  let id = 0;
  let reveal: ReturnType<typeof setInterval> | null = null;
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let exampleTimer: ReturnType<typeof setTimeout> | null = null;
  let abort: AbortController | null = null;
  let lastQuestion = '';

  const emit = (patch: Partial<AskState>) => {
    state = { ...state, ...patch };
    options.onChange(state);
  };

  const clearTimers = () => {
    if (reveal !== null) {
      clearInterval(reveal);
      reveal = null;
    }
    if (timeout !== null) {
      clearTimeout(timeout);
      timeout = null;
    }
    if (exampleTimer !== null) {
      clearTimeout(exampleTimer);
      exampleTimer = null;
    }
  };

  async function request(text: string) {
    const current = ++run;
    clearTimers();
    abort?.abort();
    const controller = new AbortController();
    abort = controller;
    emit({ status: 'thinking', error: '', example: false, canShowExample: false });
    let timedOut = false;
    timeout = setTimeout(() => {
      if (run !== current) return;
      timedOut = true;
      controller.abort();
    }, ASK_TIMEOUT_MS);
    exampleTimer = setTimeout(() => {
      if (run !== current) return;
      emit({ canShowExample: true });
    }, ASK_EXAMPLE_AFTER_MS);

    try {
      const res = await fetchImpl('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...options.getContext(), question: text }),
        signal: controller.signal,
      });
      if (run !== current) return;
      let data: { text?: string; error?: string } = {};
      try {
        data = (await res.json()) as { text?: string; error?: string };
      } catch {
        // Пустой или нечитаемый ответ — ниже покажем ошибку.
      }
      if (run !== current) return;
      clearTimers();

      if (data.error === 'not_configured' || res.status === 503) {
        emit({ status: 'error', error: ASK_OFF, canShowExample: false });
        return;
      }
      if (!res.ok || !data.text) {
        emit({
          status: 'error',
          error: data.error && data.error !== 'not_configured' ? data.error : 'Наставник не ответил. Попробуй ещё раз.',
          canShowExample: false,
        });
        return;
      }

      record(text);
      const full = data.text;
      const lineId = ++id;
      emit({ example: false, canShowExample: false });
      if (options.isReduced()) {
        emit({ lines: [...state.lines, { id: lineId, role: 'mentor', text: full }], status: 'done' });
        return;
      }

      const words = splitWords(full);
      const perTick = revealPerTick(words.length);
      let shown = Math.min(words.length, perTick);
      emit({
        lines: [...state.lines, { id: lineId, role: 'mentor', text: words.slice(0, shown).join(''), streaming: shown < words.length }],
        status: shown >= words.length ? 'done' : 'streaming',
      });
      if (shown >= words.length) return;
      reveal = setInterval(() => {
        if (run !== current) {
          if (reveal !== null) clearInterval(reveal);
          reveal = null;
          return;
        }
        shown = Math.min(words.length, shown + perTick);
        const next = words.slice(0, shown).join('');
        const finished = shown >= words.length;
        emit({
          lines: state.lines.map((line) => (line.id === lineId ? { ...line, text: next, streaming: !finished } : line)),
          ...(finished ? { status: 'done' as const } : {}),
        });
        if (finished) {
          if (reveal !== null) clearInterval(reveal);
          reveal = null;
        }
      }, ASK_TICK_MS);
    } catch {
      if (run !== current) return;
      clearTimers();
      if (timedOut) {
        emit({ status: 'error', error: 'Наставник долго не отвечает. Попробуй ещё раз.', canShowExample: false });
      } else if (!controller.signal.aborted) {
        emit({ status: 'error', error: 'Нет связи с наставником.', canShowExample: false });
      }
    }
  }

  function send(text: string) {
    lastQuestion = text;
    emit({ lines: [...state.lines, { id: ++id, role: 'you', text }] });
    void request(text);
  }

  function retry() {
    if (!lastQuestion || state.status === 'thinking' || state.status === 'streaming') return;
    void request(lastQuestion);
  }

  function showExample() {
    if (!showExampleButton(state)) return;
    emit({ example: true });
  }

  function dispose() {
    run += 1;
    clearTimers();
    abort?.abort();
  }

  return { getState: () => state, send, retry, showExample, dispose };
}

export type AskFlow = ReturnType<typeof createAskFlow>;
