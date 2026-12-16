/** Короткие реплики Лаборанта, которые он говорит сам (без запроса к модели). */

export type MentorSpeech = { kind: 'fault' | 'done' | 'idle'; text: string };

/** Бездействие на столе, после которого Лаборант спрашивает «Нужна подсказка?». */
export const IDLE_MS = 120_000;

export const IDLE_SPEECH: MentorSpeech = { kind: 'idle', text: 'Нужна подсказка?' };

const WHY: Record<string, string> = {
  'x-4': 'вольтметр стоит на клеммах источника, а ток идёт через ключ, амперметр и реостат',
  'viii-3': 'лампа, ключ и амперметр соединены последовательно, поэтому ток через них один и тот же',
  'viii-4': 'амперметр и резистор в одной цепи, а вольтметр подключён параллельно резистору',
  'viii-5': 'R₁ и R₂ соединены последовательно, поэтому ток через них одинаковый',
  'viii-6': 'R₁ и R₂ включены параллельно между колодками A и B',
};

/** Наводящий вопрос при ошибке решателя: готового ответа и собранной цепи нет. */
export function faultSpeech(fault: string): MentorSpeech {
  const title = fault.trim().replace(/[.!?]+$/, '');
  return {
    kind: 'fault',
    text: `«${title}». Как думаешь, какую клемму или прибор стоит проверить первым?`,
  };
}

/** Короткая похвала и объяснение, почему цепь работает. */
export function doneSpeech(labId: string): MentorSpeech {
  const why = WHY[labId];
  if (!why) {
    return {
      kind: 'done',
      text: 'Отлично! Данных достаточно: показания сняты верно. Нажми «Проверить тетрадь».',
    };
  }
  return {
    kind: 'done',
    text: `Отлично! Цепь собрана верно: ${why}. Данных достаточно — нажми «Проверить тетрадь».`,
  };
}

/** Что сказать по текущему состоянию стола: ошибка важнее готового результата. */
export function characterLine(fault: string | null, ready: boolean, labId: string): MentorSpeech | null {
  if (fault) return faultSpeech(fault);
  if (ready) return doneSpeech(labId);
  return null;
}
