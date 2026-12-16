import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as check } from '../api/check.js';
import { POST as cls } from '../api/class.js';

afterEach(() => vi.unstubAllEnvs());

const req = (path: string, body: unknown) =>
  new Request(`http://app.local${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(body) });

describe('routes need a signed-in viewer', () => {
  it('refuses photo reading and classes without the identity header once published', async () => {
    vi.stubEnv('CURSOR_APP_ID', 'app_test');
    vi.stubEnv('CURSOR_APP_IDENTITY_ISSUER', 'https://issuer.invalid');
    expect((await check(req('/api/check', { image: '', spec: {} }))).status).toBe(401);
    expect((await cls(req('/api/class', { action: 'create' }))).status).toBe(401);
    expect((await cls(req('/api/class', { action: 'join', code: 'ABCDEF', name: 'Аня' }))).status).toBe(401);
  });
});
