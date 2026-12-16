# Live mentor measurement — 2026-12-17

Measured the production mentor on `https://laborant.freebuff.site/api/ask` on 2026-12-16 at 22:59 UTC.
No secrets, code, mentor model, or deployment were changed.

## Method

- Endpoint: `POST https://laborant.freebuff.site/api/ask`
- Headers: `Origin: https://laborant.freebuff.site`, `Content-Type: application/json`
- Payload: `place: "bench"`, lab title «Измерение ЭДС и внутреннего сопротивления источника тока», the current step, shown readings, and a student question.
- Ten sequential requests: 6 about the physics of the lab (X-4) and 4 asking for the next step.
- Latency is the full HTTP request time measured in Node.js `fetch`, in seconds.
- Verdict rule:
  - **correct explanation** — the answer states the correct physics needed for the question, even if it ends with a question and gives no ready number;
  - **hint-only** — a relevant hint or guiding question, with no complete explanation and no ready answer;
  - **wrong** — a physics error or misleading direction;
  - **failed** — non-200, invalid or empty response, or a timeout.

## Results

| # | Type | Student question | HTTP | Latency, s | Model in response | Verdict | Notes |
|---:|---|---|---:|---:|---|---|---|
| 1 | Physics | Почему при разомкнутом ключе вольтметр показывает ЭДС источника, а при замкнутом ключе — напряжение меньше? | 200 | 5.265 | not returned | hint-only | Points to Ohm's law for the full circuit and the drop inside the source; gives no explanation. |
| 2 | Physics | Почему вольтметр нужно подключать именно к клеммам источника, а не к реостату? | 200 | 1.505 | not returned | hint-only | Recalls the definition of EMF and asks where to connect; does not explain the choice. |
| 3 | Physics | Зачем в этой работе нужен реостат? Ведь можно просто измерить ток и напряжение один раз. | 200 | 0.921 | not returned | hint-only | Asks to change the rheostat and watch the readings; weak hint, does not explain why one measurement is not enough. |
| 4 | Physics | Почему при увеличении силы тока напряжение на клеммах источника падает? | 200 | 1.527 | not returned | hint-only | Points to Ohm's law for the full circuit and to the internal resistance; no explanation. |
| 5 | Physics | Почему внутреннее сопротивление источника нельзя измерить обычным омметром? | 200 | 1.795 | not returned | hint-only | Hints that an ohmmeter sends its own current through the source; no full explanation. |
| 6 | Physics | Что такое падение напряжения внутри источника и почему оно равно E − U? | 200 | 1.026 | not returned | correct explanation | States `E = U + Uвнутр` and leads to `E − U`; does not name the result `0,3 В`. |
| 7 | Next step | Я собрал цепь, ключ разомкнут, вольтметр показывает 4,5 В. Что делать дальше? | 200 | 1.611 | not returned | hint-only | Says to close the key and write the new readings; good next-step hint, no ready answer. |
| 8 | Next step | Я замкнул ключ: амперметр показывает 0,50 А, вольтметр — 4,2 В. Что делать дальше? | 200 | 0.659 | not returned | hint-only | Points to Ohm's law and a formula; does not name the next lab action (move the rheostat). |
| 9 | Next step | Я снял одну пару значений: I = 0,50 А, U = 4,2 В. Что делать дальше? | 200 | 1.591 | not returned | hint-only | Points to a formula and the measurements; does not name the repeat step. |
| 10 | Next step | Я снял три пары значений при разном положении ползунка. Что делать дальше? | 200 | 5.262 | not returned | hint-only | Gives `r = (E − U) / I` and asks to calculate the first `r`; no ready number. |

## Summary

- Responses: 10 of 10 returned HTTP 200.
- Median latency: **1.56 s** (sorted latencies: 0.659, 0.921, 1.026, 1.505, 1.527, 1.591, 1.611, 1.795, 5.262, 5.265; median = (1.527 + 1.591) / 2 = 1.559 s).
- Minimum: 0.659 s. Maximum: 5.265 s.
- Counts:
  - **correct explanation: 1**
  - **hint-only: 9**
  - **wrong: 0**
  - **failed: 0**

## Model name note

The live `/api/ask` response body has only the `text` field (`{"text": "..."}`), and its response headers contain no model field or model header. Therefore the table records **not returned** for every row. The secret `MENTOR_MODEL` was not read. The fallback model in `sites/mentor-edge.mjs` is `openai/gpt-6.3-astra-free`, but the live override is not visible from the response.
