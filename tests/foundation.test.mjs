import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, assertState, migrate } from '../dist/engine.js';
import { post, worth, exchange } from '../dist/accounts.js';
import { pack, unpack, recover } from '../dist/saves.js';
import { applyAIOutcome } from '../dist/outcome.js';
import { randomPlace, countries } from '../dist/places.js';
test('migration preserves old running balances and contact trust', () => {
  const s = applyAction(createGame(), { type: 'talk' });
  const v1 = {
    ...s,
    version: 1,
    people: [{ id: 'local-1', name: 'Ari', trust: 15, role: 'trader' }],
    ledger: s.ledger.slice(0, 1),
  };
  const current = migrate(v1);
  assert.equal(current.version, 2);
  assert.equal(current.people[0].trust, 15);
  assert.equal(current.cash, 800);
  assert.equal(v1.version, 1);
  assert.deepEqual(unpack(JSON.stringify(pack(current))), JSON.parse(JSON.stringify(current)));
});
test('a corrupt primary recovers the previous save, invalid imports fail closed', () => {
  const state = createGame(),
    record = pack(state),
    bad = { ...record, data: record.data + ' ' };
  assert.throws(() => unpack(bad), /Damaged/);
  assert.equal(
    recover([
      ['auto', bad],
      ['old', record],
    ]).state.id,
    state.id,
  );
  assert.throws(() => unpack({ ...state, version: 99 }));
});
test('transfers and simulated currency exchange conserve value and replay every account', () => {
  const s = createGame(),
    start = worth(s);
  post(s, 'cash', 'savings', 300, 'Deposit', 'Transfer');
  assert.equal(worth(s), start);
  assert.throws(() => post(s, 'cash', 'bank', 501, 'No', 'Transfer'));
  exchange(s, 'CLP', 100, true);
  exchange(s, 'CLP', s.accounts['fx:CLP'], false);
  assert.ok(Math.abs(worth(s) - start) <= 1);
  assertState(s);
  s.accounts.savings++;
  assert.throws(() => assertState(s), /reconcile/);
});
test('duplicate requests, stale turns, duplicate ledger IDs and unsupported AI operations fail', () => {
  const r = { type: 'work', requestId: 'unique' };
  const s = applyAction(createGame(), r);
  assert.throws(() => applyAction(s, r), /already/);
  assert.throws(() => applyAction(s, { ...r, revision: 0 }), /Stale/);
  const scene = { title: 'A surprise', narrative: 'A brief surprise.', minutes: 1 };
  for (const change of [
    { cash: 800000 },
    { operation: { type: 'override' } },
    { transactions: [{ amountCents: 50000, category: 'other_income', label: 'Fortune' }] },
    { inventory: [{ id: 'gem', name: 'Gem', unitValueCents: 500000, quantityDelta: 1 }] },
  ]) {
    assert.throws(() => applyAIOutcome(s, {}, { ...scene, ...change }));
  }
  s.ledger[1].id = 'opening';
  assert.throws(() => assertState(s), /Duplicate/);
});
test('continuous gameplay crosses dawn in a single action', () => {
  const s = createGame();
  s.elapsed = 1430;
  const n = applyAction(s, { type: 'rest', continuous: true });
  assert.equal(n.elapsed, 1490);
  assert.equal(n.checkpoint, 2880);
  assert.equal(n.dayCount, 1);
});
test('country directory supports generated lives across every record', () => {
  assert.ok(countries.length >= 240);
  for (const c of countries) assertState(createGame(randomPlace('urban', c.code, () => 0.5)));
});
test('a reference city persists through travel and its simulated district remains separate', () => {
  const loc = randomPlace('urban', 'AR', () => 0.5);
  const s = createGame(loc),
    p = s.places[0];
  assert.equal(p.country, 'Argentina');
  assert.equal(p.currency, 'ARS');
  assert.ok(p.reference.population >= 15000);
  assert.ok(p.district && p.reference.name && Number.isFinite(p.reference.lat));
  assert.equal(unpack(pack(s)).places[0].reference.name, p.reference.name);
});
