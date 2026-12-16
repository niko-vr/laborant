/**
 * VII-3. Объём тела — подъём воды в мензурке.
 * V₁ = 42 мл, объём цилиндра 18 мл. Цена деления 2 мл.
 * Неполное погружение поднимает воду только на погружённую долю.
 */

export const MENZURKA = { min: 0, max: 100, major: 10, minor: 2 };
export const V1 = 42;
export const V_BODY = 18;
export const VOLUME_TOLERANCE = MENZURKA.minor / 2;

export function clamp01(depth: number) {
  return Math.max(0, Math.min(1, depth));
}

/** Уровень воды, мл. depth = 1 — цилиндр вошёл целиком. */
export function levelVolume(depth: number, v1 = V1, vbody = V_BODY) {
  return Math.round((v1 + vbody * clamp01(depth)) * 10) / 10;
}

export function bodyVolume(vbody = V_BODY) {
  return vbody;
}
