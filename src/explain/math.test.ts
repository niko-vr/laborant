import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COMMANDS, flat, parseMath, symbolsOf } from './math';
import { meaningOf } from './symbols';

describe('parseMath', () => {
  it('keeps word subscripts attached to their letter', () => {
    const n = parseMath('h\\nu = A_{вых} + E_к');
    expect(flat(n)).toBe('hν=Aвых+Eк');
    expect(n.some((x) => x.t === 'sub' && flat(x.sub) === 'вых')).toBe(true);
  });

  it('parses fractions, roots and powers', () => {
    const n = parseMath('T = 2\\pi\\sqrt{\\frac{l}{g}}');
    expect(n.some((x) => x.t === 'sqrt')).toBe(true);
    expect(flat(parseMath('E = \\frac{mv^2}{2}'))).toBe('E=mv2/2');
    expect(flat(parseMath('Частота толчков совпала.'))).toBe('Частота толчков совпала.');
    expect(flat(parseMath('\\frac{q_1 q_2}{r^2}'))).toBe('q1 q2/r2');
  });
});

describe('symbolsOf', () => {
  it('finds letters with their subscripts', () => {
    expect(symbolsOf('h\\nu = A_{вых} + E_к')).toEqual(['h', 'ν', 'A_вых', 'E_к']);
  });

  it('skips functions and cyrillic units', () => {
    expect(symbolsOf('x = A\\sin(\\omega t + \\varphi_0)')).toEqual(['x', 'A', 'ω', 't', 'φ_0']);
    expect(symbolsOf('a\\sin\\theta = \\lambda')).toEqual(['a', 'θ', 'λ']);
    expect(flat(parseMath('a\\sin\\theta'))).toBe('a sin θ');
    expect(symbolsOf('v = 3{,}0\\ м/с')).toEqual(['v']);
  });

  it('reads Δ as its own symbol', () => {
    expect(symbolsOf('Q = \\Delta U + A')).toEqual(['Q', 'Δ', 'U', 'A']);
  });
});

describe('meaningOf', () => {
  it('prefers the lesson glossary and falls back for numbered symbols', () => {
    expect(meaningOf('F', { F: { name: 'фокусное расстояние', unit: 'м' } })?.name).toBe('фокусное расстояние');
    expect(meaningOf('v_1')?.unit).toBe('м/с');
    expect(meaningOf('A_вых')?.name).toMatch(/работа выхода/);
  });
});

describe('mini-TeX coverage', () => {
  it('knows every command used in lessons and labs', () => {
    const FUNCS = new Set(['sin', 'cos', 'tan', 'ln', 'log', 'lg', 'exp']);
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !f.includes('.test.') ? [p] : [];
      });
    const unknown = new Set<string>();
    for (const dir of ['src/explain/topics', 'src/labs', 'src/data', 'src/screens']) {
      for (const f of files(dir)) {
        for (const m of readFileSync(f, 'utf8').matchAll(/\\\\([A-Za-z]{2,})/g)) if (!COMMANDS.has(m[1]) && !FUNCS.has(m[1])) unknown.add(m[1]);
      }
    }
    expect([...unknown]).toEqual([]);
    expect(flat(parseMath("d^{\\prime}"))).toBe('d′');
  });
});
