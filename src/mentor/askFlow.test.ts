import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ASK_EXAMPLE_AFTER_MS,
  ASK_EXAMPLE_ANSWER,
  ASK_TIMEOUT_MS,
  createAskFlow,
  showExampleButton,
  type AskState,
} from './askFlow';

const CONTEXT = { place: 'lesson' as const, title: 'Закон Ома', step: 'Меняем R', readings: 'U=4,5 В' };

function setup() {
  let state: AskState | undefined;
  let signal: AbortSignal | undefined;
  let resolveFetch: ((res: Response) => void) | undefined;
  const fetchImpl = vi.fn((_url: string, init?: RequestInit) => {
    signal = init?.signal ?? undefined;
    return new Promise<Response>((resolve, reject) => {
      resolveFetch = resolve;
      signal?.addEventListener('abort', () => {
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      });
    });
  });
  const flow = createAskFlow({
    onChange: (next) => {
      state = next;
    },
    getContext: () => CONTEXT,
    isReduced: () => true,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    record: () => undefined,
  });
  return {
    flow,
    fetchImpl,
    getState: () => state!,
    getSignal: () => signal!,
    answer: (text: string) => resolveFetch?.(new Response(JSON.stringify({ text }), { status: 200 })),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('ожидание ответа наставника', () => {
  it('через 15 с показывает кнопку «Показать пример», пример заменяется ответом после 60 с', async () => {
    vi.useFakeTimers();
    const { flow, getState, getSignal, answer } = setup();
    flow.send('Почему ток меньше?');

    expect(ASK_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000);
    expect(ASK_EXAMPLE_AFTER_MS).toBe(15_000);
    expect(getState().status).toBe('thinking');
    expect(showExampleButton(getState())).toBe(false);

    await vi.advanceTimersByTimeAsync(ASK_EXAMPLE_AFTER_MS);
    expect(getState().status).toBe('thinking');
    expect(showExampleButton(getState())).toBe(true);

    flow.showExample();
    expect(getState().example).toBe(true);
    expect(showExampleButton(getState())).toBe(false);
    expect(getSignal().aborted).toBe(false);
    expect(getState().status).toBe('thinking');

    await vi.advanceTimersByTimeAsync(61_000);
    expect(getSignal().aborted).toBe(false);
    answer('Посмотри на амперметр и сравни с расчётом.');
    await vi.advanceTimersByTimeAsync(0);

    const state = getState();
    expect(state.example).toBe(false);
    expect(state.status).toBe('done');
    expect(state.lines.some((line) => line.role === 'mentor' && line.text === 'Посмотри на амперметр и сравни с расчётом.')).toBe(true);
    expect(state.lines.some((line) => line.text === ASK_EXAMPLE_ANSWER)).toBe(false);
  });

  it('не отменяет запрос на 12 с ожидания', async () => {
    vi.useFakeTimers();
    const { flow, getState, getSignal } = setup();
    flow.send('Почему ток меньше?');

    await vi.advanceTimersByTimeAsync(12_000);
    expect(getSignal().aborted).toBe(false);
    expect(getState().status).toBe('thinking');
    expect(getState().error).toBe('');
  });

  it('отменяет запрос только по таймауту 90 с', async () => {
    vi.useFakeTimers();
    const { flow, getState, getSignal } = setup();
    flow.send('Почему ток меньше?');

    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS - 1);
    expect(getSignal().aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(getSignal().aborted).toBe(true);
    expect(getState().status).toBe('error');
    expect(getState().error).toContain('долго не отвечает');
  });
});
