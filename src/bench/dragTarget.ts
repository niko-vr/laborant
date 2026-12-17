/** Прямоугольник в координатах окна (как getBoundingClientRect). */
export type Box = { left: number; top: number; right: number; bottom: number };

/** Точка внутри прямоугольника. */
export function pointInBox(x: number, y: number, box: Box | null | undefined): boolean {
  return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/**
 * Курсор над комплектом. На широком экране стол и комплект стоят рядом,
 * поэтому одной вертикали мало: проверяем и X, и Y (с запасом сверху).
 */
export function pointOverTray(x: number, y: number, tray: Box | null | undefined, pad = 6): boolean {
  return !!tray && x >= tray.left && x <= tray.right && y >= tray.top - pad && y <= tray.bottom + pad;
}
