# Elsewhere — A Life, Unwritten

A browser prototype of an open-ended narrative and financial life simulator. Online play uses an AI game master to resolve the player's actual attempt, describe scenes, speak for NPCs, and propose structured changes in one request. The simulation validates and commits the complete turn. Preset actions run only in explicitly selected Offline mode.

## Run and test

With Node.js 20 or newer, run `node preview.mjs` and open http://127.0.0.1:4173. No installation or build step is required.

Run `node --test tests/engine.test.mjs tests/ai-turn.test.mjs` for 24 automated tests.

## Online play

Open Narrator, choose a provider, and enter your own API key. Every action, including suggested buttons, goes to the AI before any state changes. Online play does not classify text into fixed offline actions or apply preset wages, durations, NPC replies, or automatic outpost discoveries. The AI can propose custom actions, new NPCs, discoveries, items, negotiations, and business types. Its latest scene supplies contextual next-action suggestions.

The result contains narration, elapsed minutes, transactions, action-specific need changes, inventory, relationships, ventures, world changes, memories, and suggestions. The reducer validates affordability, integer-cent accounting, inventory ownership, debt changes, schema bounds, and time remaining. It commits all changes together; API failures, invalid replies, and cancellation leave the original turn untouched. No offline fallback runs. Ordinary time decay, exposure, daily interest, and accounting invariants stay in the engine.

The provider/model preference persists locally. Keys remain only in tab memory, are never included in saves, and must be re-entered after reload. An AI-selected game asks to reconnect instead of silently switching to offline. Requests go directly to the provider with fictional game context. Browser/CORS restrictions and provider availability can affect requests.

## Providers

- OpenRouter: `openrouter/free` or a catalog ID ending in `:free`; no paid fallback. Published no-purchase tier: 50 requests/day and 20/minute. Each turn now uses one request, typed or suggested. Tests and failed requests also consume quota. Keys: https://openrouter.ai/keys. Terms: https://openrouter.ai/collections/free-models.
- Openference: `DeepSeek-V4.1-Flash-1017-Free` with SSE streaming. Requires a plan or $1 credit balance. Its guide lists January 31, 2027 as the last free day; other pages list earlier dates, so verify live terms. The separately named uncensored model is paid and is not called. Terms: https://openference.com/free-ai-api.
- Offline: explicit deterministic testing mode with simple keywords and four business presets. It does not improvise arbitrary conversations.

Provider research checked December 11, 2026. No unlimited or permanent free hosted inference is promised. Automated adapter tests and local browser QA use simulated HTTP responses. Live inference requires your own key. A shared production narrator should use server-held credentials, authentication, and per-user quotas.

## Game and saves

Start with $8, a ration, and water. The first checkpoint is 24 hours from 06:30 to the next dawn. Review the day or continue the sandbox; there is no win condition. Arbitrary named starts use seven environment types. Surprise me chooses from twelve varied places. Geography, prices, and currencies are fictional approximations rather than live geographic or financial data.

Journal, ledger, ventures, people, inventory, memories, and suggestions share one state in browser localStorage for the current origin. Existing v1 saves remain compatible. Export/import JSON to move lives between local and hosted versions; export the ledger as CSV. One-turn undo is available. Export important saves before clearing browser data.

## Source

- dist/turn.js: exclusive online/offline routing and cancellation checks.
- dist/ai.js: free-provider adapter, SSE parser, outcome prompt, and legacy pending-scene recovery.
- dist/outcome.js: atomic online validation and updates. Transactions create running balances, business accounts, and loan/repayment debt changes.
- dist/engine.js: state, save validation, context, dawn progression, and isolated offline engine.
- dist/narrator-preference.js: provider/model persistence without keys.
- dist/app.js: UI, saving, import/export, and controls.
- dist/index.html and dist/style.css: responsive interface and schematic terrain. Optional Google Fonts have system fallbacks.

Every request includes current structured state, recent events/transactions, and the latest 30 durable story facts. All history stays in the save. AI continuity and realism can still be imperfect. New mechanics beyond the outcome schema need further development. Complex contracts, hiring, property, tax, and realistic regional economies remain future work; asset values and aggregate 5% daily debt interest are prototype simplifications.

Validation covers online priority, single-request turns, custom actions, monetary and inventory consistency, business and loan accounts, cancellation, quota failures, unchanged state on error, narrator preference on reload, and the original offline day loop.
