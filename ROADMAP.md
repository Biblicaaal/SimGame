# Roadmap

## Integrated and tested

The original application was audited at 211f51e. V2 includes a persistent character, geography, contacts, needs, financial accounts, employment, businesses, properties, a market index, daily simulation, succession, 13 management views and save recovery. See TESTING.md for scenarios exercised. Being present here indicates a working first implementation.

## Next improvements in priority order

1. Move long historical windows into indexed transaction and event stores without losing atomic snapshots, migration, exports, stale-tab protection or undo. Benchmark multi-decade games.
2. Test live free and local narrators with configured credentials or an installed model. Improve schema repair and narrative consistency using redacted test fixtures. Maintain AI-first routing.
3. Add multiple suppliers, replacement inventory, stock valuation and role schedules. Reconcile the legacy owner-operated posting path with business bank accounts.
4. Deepen travel, biology, contextual wages, NPC decisions and family continuity. Model travel time and local currency settlements.
5. Expand existing civic and legal interactions, education and investment instruments. Continue keyboard, small-screen and long-session usability testing.

The full acceptance brief remains in DEVELOPMENT_DIRECTIVE.md. These priorities describe follow-up depth and verification.
