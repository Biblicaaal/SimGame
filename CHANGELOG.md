# Changes

## 2026-12-12 · Narrator and player dialogue

- Separated the submitted move from background records and removed the example scene that models were repeating.
- Reserved dialogue for NPCs. Nearby suggestions now submit the visible label, with no hidden speech.
- Added checks for repeated passages and for questions turning into payments, work or other commitments. The game can request one corrected scene. A second failure leaves the draft and save intact.

## 2026-12-12 · Lifetime simulation branch

- Preserved the directive, audit and ongoing development instructions in version control.
- Added schema 2, v1 migration, checksummed saves, manual slots, backup recovery, export and conflict protection.
- Added a country and settlement directory, persistent place history, character attributes, skills, memories, relationships, family and succession.
- Added a calendar, routines, employment contracts, secured credit, salary withholding, business production and payroll, investments, property, simulated exchange rates and bank transfers.
- Added custom businesses, acquisitions, advertising, delegated supply and sales, optional weekly owner draws and creditor liquidation.
- Replaced the original day-limited interface with a management desk and 13 working views.
- Moved provider keys to the loopback server. Added local-model and deterministic mock options, structured operations, replay checks, usage counters and a ban on mixed operations.
- Balanced long-run raises and missed shifts after simulation testing. Added 28 automated cases to the original 24 and a separate Chrome integration run.

- Fixed misleading narrator diagnostics, tested network denial and malformed responses separately and raised the OpenRouter scene output allowance. Verified a live free-model turn in a disposable game.

## Baseline · 211f51e

- One-day browser simulation, AI-first scene resolution, manual offline actions, one local save and simple cash accounting.
