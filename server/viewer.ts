import { getIdentity } from '../cursor/identity.js';
import { hash, HttpError } from './http.js';

/** Кто открыл приложение (вход через Cursor); в базе храним только хэш его id. */
export async function viewer(request: Request): Promise<string> {
  const identity = await getIdentity(request);
  if (!identity.verified) throw new HttpError(401, 'нужно войти в приложение заново');
  return hash(`viewer:${identity.sub}`).slice(0, 32);
}
