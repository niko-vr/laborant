# Production — Каскад

Production is prepared but deliberately **not deployed and not published**.

- Site: `950b3e74-8f60-4b2b-b477-af72d7d3b9df`
- URL: `https://site-en5a0m.freebuff.site`
- Auth: не требуется. Комнаты анонимные: вход по коду и гостевое участие работают без аккаунта Freebuff. OIDC-регистрация проекта может остаться в Sites, Worker её не использует.
- Origin: изменяющие запросы проверяются по `APP_ORIGIN`, который передаёт Sites.
- Database: D1 binding `DB` created
- Realtime: `realtime: true` in `sites-deploy.json`; the binding is attached on deploy
- Build: current `dist/` and `worker/dist/index.js`; manifest `sites-deploy.json`

When Niko says go, the only remaining action is to deploy this prepared manifest to
production and publish that environment; no build, schema or configuration step is
required first. The database schema is created on the first request.

The model key is not part of this preparation. When it arrives, set
`MENTOR_BASE_URL`, `MENTOR_MODEL` and `MENTOR_API_KEY` as server-side secrets and
restart nothing: the Worker reads them per request.
