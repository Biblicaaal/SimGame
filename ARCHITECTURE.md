# Architecture

Audited baseline 211f51e runs as native JavaScript modules served by Node, with no package installation. dist/ contains the application source. engine.js creates a v1 life, runs deterministic actions and validates saves. turn.js routes AI attempts through ai.js and outcome.js. app.js currently renders and persists a complete life.

Keep the boundaries between authoritative serializable state, mechanical rules, untrusted storyteller proposals, historical records and derived displays. A rejected action must leave every boundary unchanged. The local server is the intended boundary for future provider secrets.