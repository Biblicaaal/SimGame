import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, assertState, PRESETS, context } from '../dist/engine.js';
import { manage } from '../dist/commands.js';
import { pack, unpack } from '../dist/saves.js';
import { report, worth, DAY } from '../dist/accounts.js';
const step = (s, ...ops) => ops.reduce((s, op) => manage(s, typeof op === 'string' ? { type: op } : op), s);
const skip = (days) => ({ type: 'advance', minutes: DAY * days });
const start = (cash = 50000) => createGame(undefined, { cash, seed: 123 });
const firm = {
  type: 'found',
  name: 'North Light',
  kind: 'Solar lantern workshop',
  product: 'Lantern',
  input: 'Glass',
};
const forFirm = (type, params = {}) => ({ type, id: 'business-1', ...params });
function staffed() {
  return step(
    start(),
    firm,
    forFirm('fund', { amount: 20000 }),
    forFirm('stock', { units: 8 }),
    forFirm('hire', { role: 'Glassworker', salary: 600 }),
    forFirm('produce'),
    forFirm('delegate'),
  );
}
test('A • remote survival, contacts and shelter carry into the second morning', () => {
  let s = createGame(PRESETS[3]);
  for (const type of ['explore', 'explore', 'talk', 'work', 'forage', 'eat', 'drink', 'shelter', 'sleep'])
    s = applyAction(s, { type, continuous: true });
  const next = step(s, skip(1));
  assert.ok(next.market && next.sheltered && next.needs.health > 0 && next.dayCount >= 1);
  assert.ok(next.people[0].memories.length && next.cash > 800);
  assertState(next);
});
test('B • apply, negotiate, accept, shift, withhold tax, renew rent and promote', () => {
  let s = step(
    start(),
    { type: 'apply', role: 'Botanical illustrator' },
    ...['interview', 'negotiate', 'accept', 'shift'].map((type) => ({ type, id: 'job-1' })),
  );
  assert.throws(() => step(s, { type: 'shift', id: 'job-1' }), /already/);
  const wage = s.jobs[0].wage;
  s = step(s, 'rent', { type: 'routine', key: 'work' }, skip(60));
  assert.ok(s.jobs[0].shifts >= 40 && s.jobs[0].wage > wage);
  assert.ok(s.player.skills.some((x) => x.name === 'Botanical illustrator' && x.hours >= 200));
  assert.equal(s.ledger.filter((x) => x.counter === 'Recurring expense').length, 3);
  assert.ok(report(s, '2026-01').income > 0 && report(s, '2026').expenses > 0);
  assert.ok(s.ledger.some((x) => x.counter === 'Tax expense'));
});
test('C • buy inputs, produce, hire and delegate into a separate account', () => {
  const s = staffed(),
    b = s.businesses[0];
  assert.equal(b.stock, 3);
  assert.equal(b.sold, 5);
  assert.equal(s.accounts[b.account], 20000 + b.revenue - b.costs);
  const next = step(s, skip(1)),
    worker = next.businesses[0].employees[0];
  assert.equal(worker.paid, 600);
  assert.equal(next.accounts['person:' + worker.id], s.accounts['person:' + worker.id] + 600);
  assert.ok(next.businesses[0].sold > b.sold);
  assert.throws(() => step(s, forFirm('draw', { amount: 999999 })));
});
test('D • six months of supply, payroll, rent, relationships, savings, credit and markets', () => {
  const s = step(
    staffed(),
    forFirm('distribute'),
    'rent',
    { type: 'routine', key: 'social' },
    { type: 'transfer', from: 'cash', to: 'savings', amount: 3500 },
    { type: 'loan', amount: 3000 },
    skip(180),
  );
  assert.equal(s.dayCount, 180);
  assert.ok(s.accounts.savings > 3500 && s.debt < 3000);
  assert.ok(
    s.businesses[0].employees[0].paid === 180 * 600 && s.businesses[0].revenue > s.businesses[0].costs,
  );
  assert.ok(s.people[0].memories.length > 20);
  assert.ok(s.history.length > 5);
  assert.ok(s.places[0].economy.technology > 100);
  assert.ok(worth(s) > 50000);
});
test('D • payroll shortfall stops time, pauses delegation and never overdraws', () => {
  const s = staffed(),
    b = s.businesses[0];
  const n = step(s, forFirm('draw', { amount: s.accounts[b.account] }), skip(90));
  assert.equal(n.dayCount, 1);
  assert.equal(n.businesses[0].delegated, false);
  assert.match(n.interruption, /Payroll/);
  assertState(n);
});
test('E • serialize, import, revisit and continue without losing places, people or money', () => {
  const s = step(
    staffed(),
    { type: 'walk', name: 'Market arcade' },
    { type: 'travel', name: 'Kyoto, Japan', biome: 'city' },
  );
  const copy = unpack(JSON.stringify(pack(s)));
  assert.deepEqual(copy, JSON.parse(JSON.stringify(s)));
  const next = step(copy, { type: 'travel', id: 'place-1' });
  assert.equal(next.location.landmark, 'Market arcade');
  assert.equal(next.places.length, 2);
  assert.equal(next.people[0].name, s.people[0].name);
  assert.equal(next.businesses[0].product, 'Lantern');
  assert.ok(context(next, next.people[0].name).relationships[0].memories.length);
});
test('asset ownership, rental receipts, shares and disposal cannot be replayed', () => {
  const s = step(
    start(300000),
    { type: 'buyProperty', name: 'Workshop flat' },
    { type: 'let', id: 'asset-1' },
    { type: 'invest', units: 3 },
    skip(31),
  );
  assert.ok(s.ledger.some((t) => t.counter === 'Rental income'));
  assert.equal(s.shares, 3);
  const n = step(s, { type: 'sellProperty', id: 'asset-1' }, { type: 'divest', units: 3 });
  assert.throws(() => step(n, { type: 'sellProperty', id: 'asset-1' }));
  assert.throws(() => step(n, { type: 'divest', units: 1 }));
});
test('years, aging and succession preserve the estate', () => {
  const s = createGame(undefined, { age: 100, birthday: '01-02', cash: 60000 });
  const n = step(s, skip(365));
  assert.equal(n.needs.health, 0);
  assert.equal(n.dayCount, 1);
  const heir = step(n, { type: 'successor', name: 'Jules' });
  assert.equal(heir.generation, 2);
  assert.equal(heir.cash, n.cash);
  assert.equal(heir.ancestors[0].player.age, 101);
});
test('F • unfamiliar profession and input recipe use common economic rules', () => {
  const s = step(
    start(),
    { type: 'study', subject: 'Kite acoustics' },
    {
      type: 'found',
      kind: 'Wind instrument restoration',
      name: 'Aeolus',
      input: 'Silk',
      product: 'Tuning',
    },
  );
  assert.ok(s.player.qualifications.includes('Kite acoustics'));
  assert.equal(s.businesses[0].input, 'Silk');
  assert.throws(() => step(s, { type: 'produce', id: 'business-2' }), /stock/);
});
test('decade simulation, nominal pay, monthly aggregates and reload stay bounded', () => {
  const n = step(
    start(),
    { type: 'apply', role: 'Bookbinder' },
    { type: 'interview', id: 'job-1' },
    { type: 'accept', id: 'job-1' },
    { type: 'routine', key: 'work' },
    'rent',
    skip(3650),
  );
  assert.equal(n.dayCount, 3650);
  assert.equal(n.player.age, 34);
  assert.ok(n.jobs[0].shifts > 2500);
  assert.ok(n.jobs[0].wage < 10 * n.jobs[0].startWage);
  assert.ok(n.ledger.length > 8000);
  assert.equal(unpack(pack(n)).cash, n.cash);
});
test('missed shifts warn before dismissal, and late-night care covers a full skip', () => {
  let n = step(
    start(),
    { type: 'apply', role: 'Bookbinder' },
    { type: 'interview', id: 'job-1' },
    { type: 'accept', id: 'job-1' },
    skip(7),
  );
  assert.equal(n.dayCount, 3);
  assert.match(n.interruption, /expects/);
  n = step(n, skip(7));
  assert.equal(n.jobs[0].status, 'dismissed');
  const late = start();
  late.elapsed = 1390;
  late.needs.water = 5;
  const continued = step(late, skip(3));
  assert.equal(continued.dayCount, 3);
  assert.ok(continued.needs.health > 50);
});
test('a personal loan conserves NPC cash, records repayments and keeps a lasting memory', () => {
  let s = start();
  for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'talk' });
  const id = s.people[0].id,
    key = 'person:' + id;
  const loan = step(s, { type: 'loan', personId: id, amount: 1000 });
  assert.equal(loan.accounts[key], s.accounts[key] - 1000);
  const paid = step(loan, { type: 'repay', amount: 1000 });
  assert.equal(paid.accounts[key], s.accounts[key]);
  assert.equal(paid.debt, 0);
  assert.ok(paid.people[0].memories.some((m) => m.note.includes('repayment')));
});
test('invalid nested data is rejected before replacing a life', () => {
  const s = staffed();
  for (const change of [
    (n) => (n.needs.unrecognized = 1),
    (n) => (n.player.age = '<bad>'),
    (n) => (n.people[0].placeId = 'unknown'),
    (n) => (n.journal = []),
    (n) => (n.businesses[0].employees[0].salary = -5),
    (n) => (n.routine.work = 'yes'),
    (n) => (n.ledger[0].date = '1970-01-01'),
  ]) {
    const n = structuredClone(s);
    change(n);
    assert.throws(() => unpack(n));
  }
});
test('acquisition, commercial borrowing, repayment and resale conserve equity', () => {
  let s = step(start(300000), 'acquire');
  const original = worth(s);
  assert.equal(s.places[0].listing, null);
  assert.throws(() => step(s, 'acquire'));
  s = step(s, forFirm('credit', { amount: 1500 }));
  assert.equal(worth(s), original);
  assert.throws(() => step(s, forFirm('sellFirm')), /debt/);
  assert.throws(() => step(s, forFirm('draw', { amount: 1 })), /debt/);
  s = step(s, forFirm('fund', { amount: 500 }), skip(180));
  assert.equal(s.businesses[0].liability, 0);
  assert.equal(s.ledger.filter((x) => x.counter === 'Finance expense').length, 6);
  const sold = step(s, forFirm('sellFirm'));
  assert.equal(sold.businesses[0].owner, 'sold');
});
test('bad commercial credit interrupts, then liquidates on second consecutive default', () => {
  let s = step(
    start(200000),
    firm,
    forFirm('credit', { amount: 1200 }),
    forFirm('stock', { units: 10 }),
    skip(180),
  );
  assert.equal(s.dayCount, 30);
  assert.match(s.interruption, /missed/);
  assert.ok(!s.businesses[0].closed);
  s = step(s, skip(30));
  assert.equal(s.dayCount, 60);
  assert.ok(s.businesses[0].bankrupt);
  assert.equal(s.accounts[s.businesses[0].account], 0);
  assert.throws(() => step(s, forFirm('produce')));
});
test('a lasting friendship can become a family, an adopted child ages into an heir', () => {
  let s = applyAction(start(20000000), { type: 'talk' });
  const id = s.people[0].id;
  for (let i = 0; i < 9; i++) s = step(s, { type: 'visit', id });
  s = step(s, ...['Friend', 'Romance', 'Spouse'].map((tie) => ({ type: 'bond', tie, id })), 'rent', {
    type: 'adopt',
    id,
    name: 'Robin',
  });
  assert.ok(s.people[1].ties.includes('Child'));
  s = step(s, skip(3650), skip(3650));
  assert.equal(s.dayCount, 7300, s.interruption);
  assert.equal(s.people[1].age, 20);
  s.needs.health = 0;
  s = step(s, { type: 'successor', id: s.people[1].id });
  assert.equal(s.player.name, 'Robin');
  assert.equal(s.generation, 2);
});
