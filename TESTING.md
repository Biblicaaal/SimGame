# Verification

Run `node --test tests/*.test.mjs` from this directory. Start the game with `node preview.mjs` at http://127.0.0.1:4173. The initial 24 tests exercise survival, the day boundary, financial reconciliation, custom scenes, malformed results, cancellation and mocked provider transports. No paid request is needed.

For new releases exercise scenarios A–F in DEVELOPMENT_DIRECTIVE.md. Verify a full restart, a rejected operation and the UI against actual saved balances. Document any unavailable live integrations separately.