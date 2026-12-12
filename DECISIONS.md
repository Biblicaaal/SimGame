# Development decisions

- Keep native browser modules in dist/ and a dependency-free Node runtime. The local gateway is necessary to keep keys outside browser code. A static host alone can run offline and mock modes.
- Preserve one model request per normal intention. Use a mechanical operation as an alternative to free-form scene deltas when a transaction requires a contract or complex rules. Keep routine simulation local. Never use a paid fallback.
- Use a fixed calendar, integer-minute steps, 06:30 daily settlement and 30-day economic cycles. Reports follow calendar dates. Batch routine activity across whole days and stop on critical events.
- Use a fictional USD accounting unit and linked currency exchange accounts. Monetary values are integer minor units. Interest and taxes round when posted. External counterparties are explicit economic boundaries.
- Stored people, firms, items and locations use stable IDs. A single IndexedDB snapshot simplifies transactional recovery and enables offline use. The cost of replaying the full ledger is a future migration concern.
- Geographic names and approximate settlement coordinates come from GeoNames. Weather, cultural and political context, wages, fictional exchange rates and laws are simulated. Roll a sample or enter any starting place.
- The current development branch preserves the prior GitHub main revision. Local browser QA uses a separate temporary profile without any player accounts.
