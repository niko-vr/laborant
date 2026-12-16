import {
  AMMETER_LIMIT,
  LAMP_CIRCUIT,
  ammeterAcrossResistor,
  ammeterAcrossTerminals,
  meterTouchesCircuit,
  voltmeterOnSource,
  voltmeterSeriesTarget,
  voltmeterSpansJunctions,
  type Circuit,
  type Placed,
  type Solution,
} from './solver';

export type Finding =
  | 'source-short'
  | 'ammeter-parallel'
  | 'ammeter-overload'
  | 'ammeter-reversed'
  | 'voltmeter-series'
  | 'voltmeter-wrong-place'
  | 'voltmeter-reversed';

export type Limits = { ammeterMax: number; circuit: Circuit; labId?: string };
const LAMP_LIMITS: Limits = { ammeterMax: AMMETER_LIMIT, circuit: LAMP_CIRCUIT };

const num = (v: number) => String(v).replace('.', ',');

export function explain(f: Finding, parts: Placed[], limits: Limits = LAMP_LIMITS): { title: string; body: string } {
  const loadOf = parts.some((p) => p.id === 'lamp')
    ? 'лампы'
    : parts.some((p) => p.id === 'rheostat')
      ? 'реостата'
      : parts.some((p) => p.id === 'resistor')
        ? 'резистора'
        : 'резисторов';
  const labId = limits.labId;
  const voltmeterPlace =
    labId === 'viii-6'
      ? 'параллельно колодкам A и B: один провод к A, другой к B'
      : labId === 'x-4'
        ? 'параллельно источнику: «+» к «+», «−» к «−»'
        : 'параллельно участку: два его провода идут к двум концам R₁, R₂ или обоих сразу';
  switch (f) {
    case 'source-short':
      return {
        title: 'Короткое замыкание',
        body: `«+» и «−» источника соединены в обход ${loadOf}. Убери лишний провод и включи нагрузку в цепь.`,
      };
    case 'ammeter-parallel':
      return {
        title: 'Амперметр включён параллельно',
        body: `Амперметр включают последовательно: один его провод — в разрыв цепи, второй — к следующему прибору. Сейчас ток идёт через него в обход ${loadOf}. Переставь провода амперметра в разрыв ветви.`,
      };
    case 'ammeter-overload':
      return {
        title: 'Стрелка ушла за предел шкалы',
        body: `Ток больше предела амперметра — ${num(limits.ammeterMax)} А. Проверь, что амперметр стоит последовательно, и выбери подходящий предел шкалы.`,
      };
    case 'ammeter-reversed':
      return {
        title: 'Стрелка ушла левее нуля',
        body: 'Ток входит в амперметр через клемму «−». Поменяй местами два его провода — стрелка пойдёт вправо.',
      };
    case 'voltmeter-series':
      return {
        title: 'Вольтметр стоит последовательно',
        body: `Его сопротивление очень велико, поэтому ток почти не идёт. Вольтметр включают ${voltmeterPlace}. Переставь его провода и замкни цепь снова.`,
      };
    case 'voltmeter-wrong-place':
      return {
        title: 'Вольтметр не на том участке',
        body: `Вольтметр измеряет напряжение только на том участке, к концам которого он подключён. Поставь его ${voltmeterPlace}.`,
      };
    case 'voltmeter-reversed':
      return {
        title: 'Стрелка вольтметра ушла левее нуля',
        body: '«+» вольтметра подключён к «−» источника. Поменяй местами два его провода — стрелка пойдёт вправо.',
      };
  }
}

export function diagnose(parts: Placed[], s: Solution, limits: Limits = LAMP_LIMITS): Finding | null {
  const has = (id: string) => parts.some((p) => p.id === id);
  if (!has('source')) return null;
  const a = s.ammeter ?? 0;
  const v = s.voltmeter ?? 0;
  const { emf, internalR } = limits.circuit;
  const loadCurrent = has('lamp')
    ? s.lamp
    : has('rheostat')
      ? s.rheostat
      : has('resistor')
        ? s.resistor
        : has('r1') && has('r2')
          ? s.r1
          : null;
  const keyClosed = parts.find((p) => p.id === 'key')?.closed ?? true;
  const labId = limits.labId;

  // Правило соединения приборов для VIII-5 и VIII-6: амперметр — только последовательно.
  // Проверяем геометрию раньше перегрузки, чтобы не говорить «за шкалой» про неверное включение.
  if (labId === 'viii-5' || labId === 'viii-6') {
    if (has('ammeter') && (ammeterAcrossResistor(s, 'r1') || ammeterAcrossResistor(s, 'r2'))) return 'ammeter-parallel';
    if (labId === 'viii-6' && has('ammeter') && ammeterAcrossTerminals(s, 'source:+', 'source:-')) return 'ammeter-parallel';
  }

  if (Math.abs(a) > limits.ammeterMax) {
    if (loadCurrent !== null && Math.abs(loadCurrent) < 0.01) return 'ammeter-parallel';
    return 'ammeter-overload';
  }
  if (s.source > (0.8 * emf) / internalR) return 'source-short';
  if (a < -0.004) return 'ammeter-reversed';
  if (has('voltmeter') && keyClosed && !voltmeterOnSource(s) && Math.abs(a) < 0.005 && v > 0.5 * emf) return 'voltmeter-series';
  // Правило соединения вольтметра: он стоит параллельно нужному участку, а не где угодно.
  if (keyClosed && has('voltmeter') && meterTouchesCircuit(s, 'voltmeter')) {
    if (labId === 'viii-5' && voltmeterSeriesTarget(s) === null) return 'voltmeter-wrong-place';
    if (labId === 'viii-6' && !voltmeterSpansJunctions(s)) return 'voltmeter-wrong-place';
  }
  if (v < -0.05) return 'voltmeter-reversed';
  return null;
}
