// Base unit is a USD game cent. Foreign subaccounts hold minor currency units.
export const DAY = 1440;
export const dateAt = (minutes) =>
  new Date(Date.UTC(2026, 0, 1, 6, 30) + minutes * 60000).toISOString().slice(0, 10);
export const sum = (items, fn) => items.reduce((n, x) => n + fn(x), 0);
export const bound = (x, a = 0, b = 100) => Math.min(b, Math.max(x, a));
export function check(condition, reason) {
  if (!condition) throw Error(reason);
}
export function integer(x, min = 0, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(x) && x >= min && x <= max, 'Invalid amount or duration.');
  return x;
}
export const account = (s, id) => (id === 'cash' ? s.cash : s.accounts[id]);
const external = (id) => id.startsWith('world:');
function move(accounts, from, to, value) {
  check(from !== to && !(external(from) && external(to)), 'Invalid payment route.');
  for (const id of [from, to]) {
    if (external(id)) continue;
    check(Object.hasOwn(accounts, id), 'Unknown account.');
    const next = accounts[id] + (id === to ? value : -value);
    check(next >= 0, 'Insufficient funds in ' + id + '.');
    accounts[id] = integer(next);
  }
}
export function post(s, from, to, value, label, counter, entity = '', currency = 'USD') {
  integer(value, 1);
  const book = { cash: s.cash, ...s.accounts };
  move(book, from, to, value);
  s.cash = book.cash;
  delete book.cash;
  s.accounts = book;
  const sign = from === 'cash' || external(to) ? -1 : 1;
  const tx = {
    id: 'entry-' + s.ledger.length,
    time: s.elapsed,
    date: dateAt(s.elapsed),
    from,
    to,
    value,
    amount: value * sign,
    currency,
    entity,
    label,
    counter,
    balance: s.cash,
  };
  s.ledger.push(tx);
  return tx;
}
export function transact(s, amount, label, counter, entity = '', other = 'world:' + counter) {
  return post(
    s,
    ...(amount > 0 ? [other, 'cash'] : ['cash', other]),
    Math.abs(amount),
    label,
    counter,
    entity,
  );
}
export function checkBooks(s) {
  check(
    s.accounts &&
      Object.hasOwn(s.accounts, 'bank') &&
      Object.hasOwn(s.accounts, 'savings') &&
      !Object.hasOwn(s.accounts, 'cash'),
    'Invalid accounts.',
  );
  const replay = { cash: 0 },
    ids = new Set();
  for (const k of Object.keys(s.accounts)) {
    check(
      ['bank', 'savings'].includes(k) ||
        /^fx:[A-Z]{3}$/.test(k) ||
        s.businesses.some((b) => 'firm:' + b.id === k) ||
        s.people.some((p) => 'person:' + p.id === k),
      'Unknown account.',
    );
    replay[k] = 0;
  }
  let last = 0;
  for (const tx of s.ledger) {
    check(typeof tx.id === 'string' && !ids.has(tx.id), 'Duplicate ledger entry.');
    ids.add(tx.id);
    const { from, to, value, currency } = tx;
    check(
      typeof tx.label === 'string' &&
        typeof tx.counter === 'string' &&
        typeof from === 'string' &&
        typeof to === 'string',
      'Invalid ledger.',
    );
    last = integer(tx.time, last, s.elapsed);
    check(tx.date === dateAt(tx.time), 'Invalid transaction date.');
    const foreign = [from, to].find((k) => k.startsWith('fx:'));
    check(
      currency === (foreign ? foreign.slice(3) : 'USD') &&
        (!foreign || [from, to].includes('world:exchange')),
      'Invalid currency.',
    );
    integer(value, tx.id === 'opening' ? 0 : 1);
    move(replay, from, to, value);
    check(
      tx.amount === value * (from === 'cash' || external(to) ? -1 : 1) && tx.balance === replay.cash,
      'Ledger does not reconcile.',
    );
  }
  for (const [k, v] of Object.entries(replay))
    check(account(s, k) === v, 'Balance does not reconcile for ' + k + '.');
}
export function breakdown(s) {
  return {
    cash: s.cash,
    bank: s.accounts.bank,
    savings: s.accounts.savings,
    foreign: sum(
      Object.entries(s.accounts).filter(([k]) => k.startsWith('fx:')),
      ([k, v]) => Math.floor((v * 100) / s.fx[k.slice(3)]),
    ),
    inventory: sum(s.inventory, (x) => x.value * x.qty),
    businesses: sum(s.businesses, (b) =>
      b.closed ? 0 : b.invested + s.accounts['firm:' + b.id] - b.liability,
    ),
    property: sum(s.assets, (a) => (a.owner === 'player' ? a.value : 0)),
    investments: s.shares * s.indexPrice,
    liabilities: -s.debt,
  };
}
export const worth = (s) => sum(Object.values(breakdown(s)), (x) => x);
export function report(s, period = '') {
  const entries = s.ledger.filter((t) => t.date.startsWith(period) && t.currency === 'USD');
  const income = sum(
    entries.filter((t) => t.counter.endsWith('income')),
    (t) => t.value,
  );
  const expenses = sum(
    entries.filter((t) => t.counter.endsWith('expense')),
    (t) => t.value,
  );
  return {
    income,
    expenses,
    net: income - expenses,
    cashFlow: sum(
      entries.filter((t) => t.from === 'cash' || t.to === 'cash'),
      (t) => t.amount,
    ),
    entries,
  };
}
export function exchange(s, currency, amount, buy) {
  check(currency !== 'USD' && Object.hasOwn(s.fx, currency), 'Unknown currency.');
  const id = 'fx:' + currency,
    rate = s.fx[currency];
  s.accounts[id] ??= 0;
  const out = integer(Math.floor(amount * (buy ? rate / 100 : 100 / rate)), 1);
  const pair = 'exchange-' + s.ledger.length;
  post(
    s,
    buy ? 'cash' : id,
    'world:exchange',
    amount,
    'Exchange out',
    'Exchange',
    pair,
    buy ? 'USD' : currency,
  );
  post(
    s,
    'world:exchange',
    buy ? id : 'cash',
    out,
    'Exchange in',
    'Exchange',
    pair,
    buy ? currency : 'USD',
  );
}
