# Laborant

A browser physics lab for school: virtual lab works, explainers, notebook check and a classroom mode with a mentor.

## Requirements

- Node.js 20+ and npm

## Build and test

```sh
npm ci
npm test         # vitest
npm run build    # type-check, vite build into ./dist, migration check
```

Local dev server: `npm run dev` (http://127.0.0.1:5180). Local `/api/*` routes run from `api/` on PGlite.

## Deploy (Freebuff Sites)

1. `npm ci && npm run build` — static files land in `./dist`.
2. Deploy the manifest `sites-deploy.json` (repo root):
   - entrypoint `worker.mjs` = `sites/worker.mjs` (plus `sites/classdb.mjs`, `sites/mentor-edge.mjs`);
   - `assetsDirectory`: `./dist` (served through `env.ASSETS`);
   - `spa: true`.
3. Bindings and secrets (set in Freebuff, never in git):
   - `MENTOR_API_KEY` — in **Freebuff Secrets**. The worker reads it from `env.MENTOR_API_KEY`. Without it, mentor, handwriting and explain endpoints answer `{ "available": false }` / `503 not_configured`; the rest of the site works.
   - optional `MENTOR_BASE_URL`, `MENTOR_MODEL`, `MENTOR_WIRE_API` (`chat` | `responses`) (env).
   - optional `MENTOR_REASONING_EFFORT` (env): defaults to `low`; set `minimal`/`medium`/`high` to override, or an empty string to send no reasoning field. Sent as `reasoning.effort` on the Responses API and `reasoning_effort` on Chat Completions; if the provider rejects it with a 400, the request is retried once without it.
   - optional separate vision config for requests that carry an image (notebook photo recognition, the class brief with photos, the hint with the student's photo): `MENTOR_VISION_BASE_URL`, `MENTOR_VISION_MODEL`, `MENTOR_VISION_API_KEY` (Secrets), `MENTOR_VISION_WIRE_API`, `MENTOR_VISION_REASONING_EFFORT`. Each one falls back to its `MENTOR_*` counterpart when unset or empty, so with none set every request uses the main config. Text-only requests always use the main config.
   - D1 database bound as `DB` for classroom mode. Without it, classroom routes answer 503; everything else works.

More details (Russian): [PUBLISHING.ru.md](PUBLISHING.ru.md).
