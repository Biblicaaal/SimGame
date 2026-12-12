# Verification

From the root run the Node suite with no external provider or package installation.

```sh
node --test tests/*.test.mjs
```

Run the browser suite separately with Playwright and its Chromium browser installed in the development environment.

```sh
node tests/browser.mjs
```

The optional PLAYWRIGHT_PATH variable supplies a Playwright package directory and CHROME_CHANNEL can select an installed Chrome channel such as chrome. QA_DIR can point to an existing screenshot directory. The script uses an isolated temporary profile and an ephemeral loopback port and shuts down its own browser and server. Normal gameplay has no Playwright dependency.

## Coverage

- engine.test.mjs and ai-turn.test.mjs retain 24 baseline cases for scene validation, debt and money, survival and AI routing. The legacy direct engine API can still stop at a checkpoint. The user interface uses continuous mode.
- foundation.test.mjs covers geographic generation, account replay, foreign exchange, duplicate actions, migration, save recovery and turns crossing dawn.
- playthrough.test.mjs covers A through F, including survival, career decisions, payroll, production, a six-month business, asset sales, a ten-year job, a twenty-year family history and estate succession. It checks operating cash and liabilities across credit, disposal and bankruptcy.
- provider.test.mjs exercises mock and server gateway behavior, secret containment, origin checks, network permission errors, timeouts, invalid and truncated JSON, rate limits, mixed-operation rejection, invented gains and replay before network use.
- story.test.mjs checks the exact final user message, removal of prior model prose, follow-up questions, NPC-only speech, conversation limits, repeated responses, correction usage, suggested moves and compatibility with earlier journal entries.
- browser.mjs checks the visible wallet against an actual exported save. It completes the application and hiring forms, schedules 30 days of payroll, restarts both browser and server, compares the entire restored life and checks all 13 views at 1366 and 390 pixels. It also tests manual restoration, a mock turn, import and corrupt import, a concurrent tab and cancelling a delayed response. A scripted two-question exchange checks the displayed speaker, the saved record after a corrected response and draft preservation after two rejected scenes.

## Manual release checks

Play with a real local model or a verified free route when available. Test an ambiguous request, a rejected job, a nonstandard business and a high-stakes transaction. Confirm the journal and financial changes agree. Exercise a provider timeout and retry. Never put real keys in fixtures, logs or screenshots.
