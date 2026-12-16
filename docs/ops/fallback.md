# Production fallback and rollback — laborant.freebuff.site

Recorded 2026-12-16 for the defence build of Лаборант.

## Current projects

### New project (target build)

- Site name: **«Лаборант — main 864a75f preview»**
- Site ID: `adaf9218-9be6-456b-942b-73d45d05c1de`
- Commit: `864a75f9eb1ecb1ada8611c0f018634b47e23dce`
- Entry bundle: `assets/index--9PRrRf3.js`
- Preview environment: `dfb9d3e9-00d8-447f-8475-759345df8b3b`
  - URL: `https://main-864a75f-preview-i5aflg-preview.freebuff.site`
  - D1 binding `DB`: `site-1d31231c1d894055a510a79a384c25ed` (`3a8d74c9-67c8-4c77-b38e-c19e54f993fc`)
- Production environment: `e5130b16-c371-4b47-8ee8-920b1581eb6f`
  - URL: `https://main-864a75f-preview-i5aflg.freebuff.site`
  - D1 binding `DB`: `site-1766e110fabb42e3a4b3b312a6d8ca1d` (`826e09dc-6f70-4642-85d0-d8e7b7d0c715`)
  - Deployed and published from the `864a75f` build.
- `https://laborant.freebuff.site` currently serves the same `864a75f` build (`assets/index--9PRrRf3.js`) from the old project's Production environment (last old-project deploy key `laborant-a01a24a-prod-20261216`, 2026-12-16T09:57:53Z).
- Moving the Freebuff address `laborant` from the old project to this new project is done in the Freebuff UI only: **More → Sites → «Лаборант — main 864a75f preview» → Production → Domains**. Release `laborant` from the old site first; a Freebuff address can belong to one site at a time.

### Old project (rollback target)

- Site name: **«Каскад: текстовый проход»**
- Site ID: `3b1f6c9e-2a4d-4e77-9c15-8d0a6b2f4e31`
- Production environment: `69d5136b-7a3d-483a-81f4-b44343109787` — owns the `laborant` subdomain (`https://laborant.freebuff.site`)
- Preview environment: `dec3776c-b6da-465b-b2fb-5c827e57743a` — `https://site-pbtydu-preview.freebuff.site`
- Rollback commit: `353f046`
- Rollback entry bundle: `assets/index-BdpTwDdv.js`

Important: the old project's Production was re-deployed at 2026-12-16T09:57:53Z and now serves the `864a75f` bundle `assets/index--9PRrRf3.js`. The `353f046` bundle `assets/index-BdpTwDdv.js` is not on the live site now. A rollback must therefore redeploy the `353f046` build, not only move the domain.

## Exact rollback steps

If the domain was moved to the new project («Лаборант — main 864a75f preview»):

1. Free the address:
   - Open Freebuff → **More → Sites → «Лаборант — main 864a75f preview» → Production → Domains**.
   - Change or remove its Freebuff address `laborant`. The previous address stops working after the change.
2. Attach the address to the old project:
   - Open **More → Sites → «Каскад: текстовый проход» → Production → Domains**.
   - Set the Freebuff address to `laborant` and save.
3. Restore the old build:
   - In the old project workspace (Каскад), check out commit `353f046`, run `npm ci && npm run build`, and confirm `dist/assets/index-BdpTwDdv.js` exists.
   - Deploy that build to «Каскад: текстовый проход» Production (environment `production`).
   - If the domain was never moved to the new project, skip steps 1–2 and do only this step.
4. Check the result:
   - `https://laborant.freebuff.site/` loads HTML that references `/assets/index-BdpTwDdv.js`.
   - `/assets/index-BdpTwDdv.js` returns 200 with JavaScript content.
   - `/privacy` and `/terms` return 200.
   - `GET /api/check` returns `{"available":false}`.
   - `POST /api/class` returns JSON from the old project Production D1 (`DB`), not 503 `нет базы D1`.

## D1 databases and what data lives in them

Data is not copied between D1 databases. The 48-hour class TTL is in `sites/classdb.mjs` (`TTL_HOURS`).

| Project / environment | Binding | D1 name | D1 id | Data |
| --- | --- | --- | --- | --- |
| Old project Production | `DB` | `site-28432abe484b41f98a67311ceb350d82` | `be46854e-27a1-4824-950f-d0e4f998c206` | Class data of the live domain while it runs on old Production: `classes`, `students`, `hints`, `video_peers`, `video_signals`. Stays here after a domain switch; the new project does not read it. |
| Old project Preview | `DB` | `site-a1d033fdae4f47249072e9fd93f5540d` | `e372bc50-273a-43d2-a5c8-e2728ff24f3e` | Old preview class data only. |
| New project Preview | `DB` | `site-1d31231c1d894055a510a79a384c25ed` | `3a8d74c9-67c8-4c77-b38e-c19e54f993fc` | Preview class data. Tables are created by `ensure()`; no persistent class rows at handoff (smoke classes were deleted). |
| New project Production | `DB` | `site-1766e110fabb42e3a4b3b312a6d8ca1d` | `826e09dc-6f70-4642-85d0-d8e7b7d0c715` | Production class data after the domain points to the new project. Tables are created by `ensure()`; smoke class `GHSMAD` was deleted, so no class rows remain at handoff. |

Class page smoke on 2026-12-16:

- Live domain (old project Production D1): created class `59EEDF` from the class page, `POST /api/teacher {"action":"list"}` returned 200 `{"code":"59EEDF","students":[]}`, then the class was deleted (`{"deleted":true}`).
- New project Production (new Production D1): created class `GHSMAD`, `list` returned 200 `{"code":"GHSMAD","students":[]}`, then deleted (`{"deleted":true}`).

## Mentor key setting on each side

- `MENTOR_API_KEY` is **not set** in Freebuff Sites Secrets on either side: old project Preview/Production and new project Preview/Production all have zero secrets configured.
- On both builds the mentor model is therefore off: `GET /api/check` returns `{"available":false}`, and `POST /api/check`, `/api/ask`, `/api/explain` return HTTP 503 `not_configured`.
- No key value is stored in the repository or in this file.
- To turn the model on for one environment, open **More → Sites → [site] → [Production or Preview] → Secrets** and add `MENTOR_API_KEY`. Preview and Production secrets are separate.
