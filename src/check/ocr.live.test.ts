import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recognizeDigits } from './ocr';

const X4 = {
  columns: [
    { key: 'E', digits: 1 },
    { key: 'I', digits: 2 },
    { key: 'U', digits: 1 },
  ],
  derived: [{ key: 'r', digits: 2 }],
  minRows: 2,
};

describe('recognizeDigits', () => {
  it('читает печатную таблицу X-4 с запятыми', async () => {
    const buf = readFileSync(new URL('./fixtures/x4-digits.png', import.meta.url));
    const image = `data:image/png;base64,${buf.toString('base64')}`;
    const page = await recognizeDigits(image, X4);
    expect(page.readable).toBe(true);
    expect(page.rows[0].values).toMatchObject({ E: 4.5, I: 0.75, U: 4.1, r: 0.53 });
    expect(page.rows[1].values).toMatchObject({ E: 4.5, I: 0.6, U: 4.2, r: 0.5 });
  }, 120_000);
});
