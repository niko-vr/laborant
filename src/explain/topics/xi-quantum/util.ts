/** Детерминированный «шум»: одно и то же число для одного и того же n. */
export const hash01 = (n: number) => {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/** Линейный конгруэнтный генератор: воспроизводимая последовательность. */
export const lcg = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Приближённый цвет монохроматического света, λ в нм. За пределами видимой области — приглушённые цвета. */
export function wavelengthColor(nm: number): string {
  if (nm < 380) return '#7C5CFF';
  if (nm > 750) return '#A0463A';
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm < 440) {
    r = (440 - nm) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = (510 - nm) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = (645 - nm) / 65;
  } else {
    r = 1;
  }
  const edge = nm < 420 ? 0.45 + (0.55 * (nm - 380)) / 40 : nm > 700 ? 0.45 + (0.55 * (750 - nm)) / 50 : 1;
  const ch = (v: number) => Math.round(255 * Math.pow(v * edge, 0.8));
  return `rgb(${ch(r)},${ch(g)},${ch(b)})`;
}

/** Постоянная Планка в эВ·с, умноженная на 10¹⁴: энергия фотона частоты 10¹⁴ Гц, эВ. */
export const H_EV_PER_1E14 = 0.4135667;
/** Длина волны в нм для частоты в единицах 10¹⁴ Гц. */
export const lambdaNm = (nu14: number) => 2997.92458 / nu14;
