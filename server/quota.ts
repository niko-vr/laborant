import { sql } from './db.js';
import { HttpError } from './http.js';

/**
 * Счётчик в окне фиксированной длины. Один upsert блокирует строку счётчика,
 * поэтому параллельные запросы не проскакивают мимо лимита.
 */
export async function take(bucket: string, windowSeconds: number, limit: number, message: string) {
  const [{ n }] = await sql<{ n: number }>(
    `insert into quotas (bucket, window_start, n) values ($1, now(), 1)
     on conflict (bucket) do update set
       n = case when quotas.window_start <= now() - make_interval(secs => $2) then 1 else quotas.n + 1 end,
       window_start = case when quotas.window_start <= now() - make_interval(secs => $2) then now() else quotas.window_start end
     returning n`,
    [bucket, windowSeconds],
  );
  if (n > limit) throw new HttpError(429, message);
}

export async function sweepQuotas() {
  await sql(`delete from quotas where window_start < now() - interval '2 days'`);
}
