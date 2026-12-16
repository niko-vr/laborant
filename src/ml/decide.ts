import { SITUATIONS, SITUATION_LABEL, type Situation } from './round';
import { probsOf, type Bundle } from './net';

export type Call = {
  probs: Record<Situation, number>;
  tie: boolean;
  /** Ситуации, которые модель оставила. При ничьей их две или больше. */
  named: Situation[];
  /** Шаг, который разделяет вольтметр на источнике и на нагрузке. */
  step: string | null;
};

const OPEN_KEY = 'Разомкни ключ: у источника будет ЭДС, на нагрузке — около нуля.';

export function decide(bundle: Bundle, raw: number[]): Call {
  const probs = probsOf(bundle, raw);
  const ranked = SITUATIONS.map((name) => ({ name, p: probs[name] })).sort((a, b) => b.p - a.p);
  const tie = ranked[0].p - ranked[1].p < bundle.gap;
  const named = tie ? ranked.filter((row) => ranked[0].p - row.p < bundle.gap).map((row) => row.name) : [ranked[0].name];
  const pair = named.includes('source') && named.includes('load');
  return { probs, tie, named, step: pair ? OPEN_KEY : null };
}

export function callText(call: Call): string {
  if (call.tie) {
    const names = call.named.map((name) => SITUATION_LABEL[name]).join(' или ');
    return call.step ? `Ничья: ${names}. ${call.step}` : `Ничья: ${names}.`;
  }
  return SITUATION_LABEL[call.named[0]];
}
