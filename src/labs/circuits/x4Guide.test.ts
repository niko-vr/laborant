import { describe, expect, it } from 'vitest';
import type { End, PartKind, Placed, Wire } from '../../circuit/solver';
import type { Reading } from '../types';
import { nextX4Hint, type X4State } from './x4Guide';

const end = (part: PartKind, term: string): End => ({ part, term });

const wire = (id: string, a: End, b: End): Wire => ({ id, a, b });

describe('X-4: порядок подсказок демо-пути', () => {
  it('ведёт по шагам: приборы → провода → вольтметр → ЭДС → два опыта → проверка', () => {
    let state: X4State = { parts: [], wires: [] };
    let hint = nextX4Hint(state, []);

    const partOrder: PartKind[] = ['source', 'key', 'ammeter', 'voltmeter', 'rheostat'];
    for (const id of partOrder) {
      expect(hint.guide.stage).toBe('parts');
      expect(hint.guide.focus).toEqual({ kind: 'tray', part: id });
      expect(hint.text).toContain('Поставь на стол');
      const placed: Placed = {
        id,
        x: 0,
        y: 0,
        closed: id === 'key' ? false : undefined,
        pos: id === 'rheostat' ? 1 : undefined,
      };
      state = { ...state, parts: [...state.parts, placed] };
      hint = nextX4Hint(state, []);
    }

    const wireOrder: [End, End, 'series' | 'voltmeter'][] = [
      [end('source', '+'), end('key', 'a'), 'series'],
      [end('key', 'b'), end('ammeter', '+'), 'series'],
      [end('ammeter', '-'), end('rheostat', 'a'), 'series'],
      [end('rheostat', 'b'), end('source', '-'), 'series'],
      [end('voltmeter', '+'), end('source', '+'), 'voltmeter'],
      [end('voltmeter', '-'), end('source', '-'), 'voltmeter'],
    ];
    wireOrder.forEach(([a, b, stage], i) => {
      expect(hint.guide.stage).toBe(stage);
      expect(hint.guide.focus).toEqual({ kind: 'terminals', ends: [a, b] });
      expect(hint.guide.stageNumber).toBe(stage === 'series' ? 2 : 3);
      state = { ...state, wires: [...state.wires, wire(`w${i}`, a, b)] };
      hint = nextX4Hint(state, []);
    });

    // Все провода на месте, ключ разомкнут: вольтметр показывает ЭДС, её надо дождаться.
    expect(hint.guide.stage).toBe('emf');
    expect(hint.guide.focus).toEqual({ kind: 'part', part: 'voltmeter' });
    expect(hint.text).toContain('Подожди секунду');

    const emf: Reading[] = [{ key: 'E', value: 4.5 }];
    hint = nextX4Hint(state, emf);
    expect(hint.guide.stage).toBe('trial1');
    expect(hint.guide.focus).toEqual({ kind: 'part', part: 'key' });
    expect(hint.text).toContain('Замкни ключ');

    state = { ...state, parts: state.parts.map((p) => (p.id === 'key' ? { ...p, closed: true } : p)) };
    hint = nextX4Hint(state, emf);
    expect(hint.guide.stage).toBe('trial1');
    expect(hint.text).toContain('Стрелки движутся');

    const firstTrial: Reading[] = [
      ...emf,
      { key: 'I', value: 0.43, trial: 'R=10' },
      { key: 'U', value: 4.28, trial: 'R=10' },
    ];
    hint = nextX4Hint(state, firstTrial);
    expect(hint.guide.stage).toBe('trial2');
    expect(hint.guide.focus).toEqual({ kind: 'slider' });
    expect(hint.text).toContain('Сдвинь ползунок реостата');

    const enough: Reading[] = [
      ...firstTrial,
      { key: 'I', value: 0.55, trial: 'R=8' },
      { key: 'U', value: 4.2, trial: 'R=8' },
    ];
    hint = nextX4Hint(state, enough);
    expect(hint.guide.stage).toBe('check');
    expect(hint.guide.focus).toEqual({ kind: 'check' });
    expect(hint.ready).toBe(true);
    expect(hint.text).toContain('Проверить тетрадь');

    const bad = nextX4Hint(state, enough, 'Короткое замыкание');
    expect(bad.ready).toBe(false);
    expect(bad.text).toBe('Ошибка: Короткое замыкание. Исправь соединение — и можно продолжать.');
    expect(bad.guide.focus).toEqual({ kind: 'check' });
    expect(bad.guide.stageNumber).toBe(7);
  });
});
