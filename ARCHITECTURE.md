# Runtime architecture

Node serves the source tree under dist/ on loopback. No runtime packages, background timers or remote database are required. The browser owns one authoritative life. All elapsed time is simulated from January 1, 2026 at 06:30, using a fixed calendar without time zones.

## Turn processing

1. app.js captures a unique request ID and the current turn. The interface locks pending actions and accepts cancellation until the narrator returns.
2. turn.js checks replay and stale revisions. Explicit offline play alone uses engine.js keyword resolution. Other attempts use ai.js and an untrusted structured response. preview.mjs supplies server-only provider credentials, request size and origin checks, model restrictions, timeout and transient retries.
3. outcome.js applies validated scene deltas or one management operation. The two cannot be mixed. commands.js validates ownership, funds, people, business state, obligations and eligibility on a cloned state. Its result supplies actual mechanical outcomes for a narrated operation. Direct UI forms use the same command layer.
4. calendar.js advances time and processes daily wages, household costs, payroll, supplies, sales, missed obligations, interest, assets, monthly changes, aging and critical interruptions. life.js adds skills, personal memories, relationship changes, event deltas and rolling summaries. places.js preserves discovered locations. engine.js constructs a bounded recent history and prioritizes entities related to the attempt.
5. accounts.js records integer amounts, date, counterparty accounts, category and entity. Transfers within the tracked system conserve value. Accounts prefixed with world represent the external economy. Replaying entries must reproduce every tracked balance. Foreign exchanges use two linked legs and simulated rates. Loans are liabilities. Revenue, profit, wallet flow and net worth have different definitions.
6. engine.js and life.js validate the resulting records. saves.js writes an envelope with metadata, serialized state and a corruption checksum. A single IndexedDB transaction compares a revision and updates autosave and recovery together. app.js then displays the committed result using views.js. Errors retain the last committed state.

## Narrator context and dialogue

The final user message contains the submitted action alone. Earlier messages carry the rules, a compact snapshot and a neutral prompt for the next move. Context includes recent event titles and effects, the latest exchange with NPCs, durable facts and relevant entities. The prompt omits full scene transcripts and sample stories. Suggested moves send only their visible label.

story.js checks for player speech, repeated passages and inappropriate effects on conversational turns. These checks never choose a result for the player. An invalid story can trigger one corrected generation with the same input and original state. Neither draft is persisted until the full turn passes validation. Transport errors and invalid JSON do not trigger this content retry. Successful turns count both requests if a correction was needed. Earlier saves retain their original journal and finances. The renderer and narrator context both exclude dialogue rows labeled as the player.

## Persistence

The database is named elsewhere-life. Its lives store contains auto, recovery, revision and three manual slots as used. Broken autosaves are kept separately during recovery. The legacy localStorage keys elsewhere.save.v1 and elsewhere.undo.v1 are read as migration candidates. The original entries are retained. v1 migrates to schema 2 before play. A checksum detects accidental changes and provides no authentication.

Narrator preferences are stored separately. Only provider and model labels are saved. No provider keys are included in the save. Browser persistence has finite capacity. One life currently includes the full transaction and journal histories.

## Source boundaries

- engine.js provides the v1-compatible scene API, migration, checks and storyteller context. The UI passes continuous mode so crossing dawn does not truncate a turn.
- places.js and the generated countries.js and cities.js power geographic starts. See CREDITS.md for sources and geographic limitations.
- commands.js, accounts.js, calendar.js and life.js share mechanical rules. Limit direct scene deltas to supported low-level events and use commands for contracts and owned assets.
- Views must render escaped values from current state. The simulator is single-player and client-side. Never trust local records as a multiplayer or real-money authority.
