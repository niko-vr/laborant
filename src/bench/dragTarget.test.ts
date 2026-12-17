import { describe, expect, it } from 'vitest';
import { pointInBox, pointOverTray, type Box } from './dragTarget';

// Геометрия экрана ноутбука 1024×600: стол слева, комплект справа внизу.
const TABLE_LAPTOP: Box = { left: 264, top: 227, right: 626, bottom: 586 };
const TRAY_LAPTOP: Box = { left: 640, top: 467, right: 1000, bottom: 586 };

// Телефон 390×844: комплект под столом во всю ширину.
const TABLE_PHONE: Box = { left: 16, top: 221, right: 374, bottom: 520 };
const TRAY_PHONE: Box = { left: 16, top: 560, right: 374, bottom: 650 };

describe('перетаскивание прибора: стол и комплект', () => {
  it('1024×600: нижняя часть стола не считается комплектом (прибор не улетает обратно)', () => {
    // Раньше проверялся только Y, и любой отпуск ниже верха комплекта удалял прибор.
    expect(pointOverTray(430, 480, TRAY_LAPTOP)).toBe(false);
    expect(pointOverTray(330, 520, TRAY_LAPTOP)).toBe(false);
    expect(pointOverTray(626, 550, TRAY_LAPTOP)).toBe(false);
    // Над столом — по-прежнему можно бросить прибор на стол.
    expect(pointInBox(430, 480, TABLE_LAPTOP)).toBe(true);
    expect(pointInBox(330, 520, TABLE_LAPTOP)).toBe(true);
  });

  it('1024×600: сам комплект и запас 6 px сверху ловят возврат прибора', () => {
    expect(pointOverTray(683, 544, TRAY_LAPTOP)).toBe(true);
    expect(pointOverTray(650, 465, TRAY_LAPTOP)).toBe(true);
    expect(pointOverTray(650, 458, TRAY_LAPTOP)).toBe(false);
    expect(pointOverTray(1004, 544, TRAY_LAPTOP)).toBe(false);
  });

  it('390×844: комплект под столом ловит возврат по всей ширине', () => {
    expect(pointOverTray(200, 600, TRAY_PHONE)).toBe(true);
    expect(pointOverTray(200, 556, TRAY_PHONE)).toBe(true);
    expect(pointOverTray(200, 500, TRAY_PHONE)).toBe(false);
    expect(pointInBox(200, 500, TABLE_PHONE)).toBe(true);
  });

  it('бросок из комплекта на стол на 1024×600 попадает в стол', () => {
    expect(pointInBox(430, 350, TABLE_LAPTOP)).toBe(true);
    expect(pointInBox(0, 350, TABLE_LAPTOP)).toBe(false);
    expect(pointInBox(430, 350, null)).toBe(false);
  });
});
