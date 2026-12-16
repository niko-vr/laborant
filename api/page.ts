import { savePage } from '../server/classroom.js';
import { body, handle, json, sameSite } from '../server/http.js';
import { MAX_IMAGE } from '../server/mentor.js';

/** Фото тетради ученика — один раз, для доклада наставника. В частый снимок стола не входит. */
export const POST = handle(async (request) => {
  sameSite(request);
  const b = await body<{ token?: unknown; image?: unknown }>(request, MAX_IMAGE + 2_000);
  return json(await savePage(b.token, b.image));
});
