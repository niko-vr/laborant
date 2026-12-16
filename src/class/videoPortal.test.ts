import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Регрессия: у ученика окно видео обрезалось сверху при высоте экрана 800–900 px.
 * Причина — position: fixed внутри карточки класса с transform. Окно звонка
 * обязано выходить из дерева карточки через портал.
 */
const src = readFileSync(new URL('./VideoCall.tsx', import.meta.url), 'utf8');

describe('VideoCall portal', () => {
  it('renders the call window through createPortal into .app or body', () => {
    expect(src).toMatch(/import \{ createPortal \} from 'react-dom'/);
    const wrapper = src.slice(src.indexOf('export function VideoCall('), src.indexOf('function VideoCallDialog('));
    expect(wrapper).toContain('createPortal(<VideoCallDialog');
    expect(wrapper).toContain("document.querySelector('.app') ?? document.body");
  });

  it('keeps a single exported VideoCall entry point', () => {
    expect(src.match(/export function VideoCall\b/g)).toHaveLength(1);
  });
});
