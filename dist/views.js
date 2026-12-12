import { money, clock, BIOMES } from './engine.js';
import { here, prices, hash } from './places.js';
import { dateAt, worth, breakdown, report, DAY } from './accounts.js';
import { propertyPrice, basePay } from './commands.js';
import { PROVIDERS } from './ai.js';
import { npcDialogue, safeSuggestion } from './story.js';
export const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const title = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const icons = {
  Overview: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  Character: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0',
  World: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20q9-10 0-20',
  Relationships: 'M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20q0-6 6-6t6 6M16 5q6 3 0 6M17 14q5 0 5 6',
  Inventory: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5',
  Finances: 'M3 6h18v14H3zM3 6l14-4v4M21 11h-6v4h6',
  Career: 'M3 7h18v13H3zM8 7V3h8v4M3 12q9 4 18 0M12 13v3',
  Businesses: 'M4 10v11h16V10M2 10l3-7h14l3 7q-3 4-5 0q-5 4-10 0q-2 4-5 0M9 21v-6h6v6',
  Properties: 'M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7',
  Investments: 'M3 20h18M4 15l6-7 4 4 7-8M15 4h6v6',
  Calendar: 'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M8 14h2m4 0h2m-8 3h2',
  Journal: 'M5 3h15v18H5zM9 3v18M3 7h4M3 12h4M3 17h4',
  Settings: 'M3 6h10m4 0h4M3 12h4m4 0h10M3 18h10m4 0h4M13 4h4v4h-4zM7 10h4v4H7zM13 16h4v4h-4z',
};
export const views = Object.keys(icons);
export const nav = (view) =>
  views
    .map(
      (x, i) =>
        (({ 0: 'Life', 5: 'Money & work', 10: 'Records' })[i]
          ? '<small>' + { 0: 'Life', 5: 'Money & work', 10: 'Records' }[i] + '</small>'
          : '') +
        '<button data-view="' +
        x +
        '" aria-current="' +
        (view === x ? 'page' : 'false') +
        '"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
        icons[x] +
        '"/></svg>' +
        x +
        '</button>',
    )
    .join('');
export const go = (x, label = x) => '<button data-view="' + x + '">' + esc(label) + '</button>';
const attrs = (o) => esc(JSON.stringify(o));
const button = (label, type, opts = {}, cls = '') =>
  '<button type="button" class="' +
  cls +
  '" data-op="' +
  attrs({ type, ...opts }) +
  '">' +
  esc(label) +
  '</button>';
const intent = (label, type, text, params = {}) =>
  '<button type="button" data-intent="' +
  attrs({ type, text, ...params }) +
  '">' +
  esc(label) +
  '</button>';
const field = (label, key, value = '', type = 'text', min = 1) =>
  '<label>' +
  esc(label) +
  '<input required name="' +
  key +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  (type === 'number' ? 'min="' + min + '" step="1"' : 'maxlength="100"') +
  '></label>';
const usd = (label, value, key = 'amount', min = 0.01) =>
  '<label>' +
  esc(label) +
  '<input type="number" name="' +
  key +
  '" required min="' +
  min +
  '" value="' +
  value +
  '" step=".01" data-usd></label>';
const select = (label, key, entries, selected) =>
  '<label>' +
  label +
  '<select name="' +
  key +
  '">' +
  entries
    .map((x) => {
      const [v, t] = Array.isArray(x) ? x : [x, title(x)];
      return (
        '<option value="' + esc(v) + '" ' + (v === selected ? 'selected' : '') + '>' + esc(t) + '</option>'
      );
    })
    .join('') +
  '</select></label>';
const form = (type, fields, label, opts = {}) =>
  '<form class="fields" data-command="' +
  attrs({ type, ...opts }) +
  '">' +
  fields +
  '<button>' +
  esc(label) +
  '</button></form>';
const block = (heading, html) =>
  '<section class="panel">' + (heading ? '<h3>' + esc(heading) + '</h3>' : '') + html + '</section>';
const actions = (...html) => '<div class="actions">' + html.join('') + '</div>';
const note = (x) => '<p class="small">' + esc(x) + '</p>';
const data = (rows) =>
  rows
    .map(
      ([k, v]) =>
        '<div class="data"><span>' + esc(title(k)) + '</span><strong>' + esc(v) + '</strong></div>',
    )
    .join('');
const stats = (rows) =>
  '<div class="stats">' +
  rows.map(([k, v]) => '<div><small>' + esc(k) + '</small><strong>' + esc(v) + '</strong></div>').join('') +
  '</div>';
const table = (heads, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  heads.map((x) => '<th>' + x + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.map((row) => '<tr>' + row.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
  '</tbody></table></div>';
const details = (heading, html) => '<details><summary>' + esc(heading) + '</summary>' + html + '</details>';
const empty = (msg) => '<p class="muted">' + esc(msg) + '</p>';
const needs = (s, keys) =>
  keys
    .map(
      (k) =>
        '<div class="need"><div class="row"><span>' +
        title(k) +
        '</span><b>' +
        Math.round(s.needs[k]) +
        '</b></div><meter aria-label="' +
        k +
        '" min="0" max="100" low="25" high="75" optimum="' +
        (['stress', 'loneliness'].includes(k) ? 0 : 100) +
        '" value="' +
        s.needs[k] +
        '"></meter></div>',
    )
    .join('');
const chart = (values) => {
  if (values.length < 2) return note('A trend appears after the next valuation.');
  const max = Math.max(...values),
    min = Math.min(...values),
    range = Math.max(1, max - min);
  const points = values
    .map((v, i) => [(i / (values.length - 1)) * 600, 78 - (70 * (v - min)) / range].join(','))
    .join(' ');
  return (
    '<svg class="chart" role="img" aria-label="Net worth, oldest to newest" viewBox="0 0 600 85" preserveAspectRatio="none"><polyline fill="none" stroke="#137868" stroke-width="2" points="' +
    points +
    '"/></svg>' +
    note('Low ' + money(min) + ' · High ' + money(max))
  );
};
export function status(s) {
  const active = s.jobs.filter((j) => j.status === 'employed');
  return (
    [
      ['Local time', dateAt(s.elapsed) + ' · ' + clock(s)],
      ['Location', s.location.name],
      ['Cash', money(s.cash)],
      ['Net worth', money(worth(s))],
      ['Health · Energy', Math.round(s.needs.health) + ' · ' + Math.round(s.needs.energy)],
      ['Work', active[0]?.role || s.businesses.find((b) => !b.closed)?.name || 'Independent'],
    ]
      .map(
        ([k, v]) =>
          '<div><span class="label">' +
          k +
          '</span><strong title="' +
          esc(v) +
          '">' +
          esc(v) +
          '</strong></div>',
      )
      .join('') +
    '<button class="notice-count" data-view="Calendar" title="Calendar and notifications">' +
    s.alerts.length +
    ' alert' +
    (s.alerts.length === 1 ? '' : 's') +
    '</button><button id="newButton">New life</button>'
  );
}
function landscape(s) {
  const key = hash(s.location.name),
    urban = s.market;
  let shapes = '';
  for (let i = 0; i < 25; i++) {
    const x = i * 15 - 7,
      h = 10 + (hash(i + '-' + key) % 54);
    shapes += urban
      ? '<path fill="' +
        (i % 3 ? '#26605d' : '#39756e') +
        '" d="M' +
        x +
        ' 105v-' +
        h +
        'h18v' +
        h +
        'Z"/><path stroke="#dfd299" stroke-dasharray="2 5" stroke-width="4" d="M' +
        (x + 8) +
        ' ' +
        (109 - h) +
        'v' +
        (h - 10) +
        '"/>'
      : '<path fill="#316961" d="M' + x + ' 99l10 -' + h + ' 12 ' + h + 'Z"/>';
  }
  return (
    '<svg viewBox="0 0 340 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="340" height="126" fill="#a9cfbf"/><circle cx="252" cy="37" r="24" fill="#ffe0a0"/><path fill="#79a99c" d="M0 58L44 14 73 36 112 19 200 65 252 56 322 28 340 32V110H0Z"/><path fill="#53897f" d="M0 69L77 43 147 72 190 52 210 59 267 73 340 54V116H0Z"/>' +
    shapes +
    '<path fill="#163e42" d="M0 80Q70 86 145 100L340 83V126H0Z"/><path fill="#609486" d="M135 100L284 88 198 102 340 113V126H110L200 112Z"/><path fill="none" stroke="#275456" stroke-width="1.6" d="M135 24q6-1 9 4 4-6 10-5M156 13q4 0 7 4 3-5 8-4"/></svg>'
  );
}
export function side(s, config) {
  const p = here(s),
    b = prices(s);
  const suggestions = s.suggestions?.filter((x) => safeSuggestion(x.label));
  const choices =
    config.provider !== 'offline' && suggestions?.length
      ? suggestions.map((x) => [x.label, undefined, x.label])
      : s.market
        ? [
            ['Meet a local', 'talk'],
            ['Look for casual work', 'work'],
            ['Get a meal', 'eat'],
            ['Drink water', 'drink'],
          ]
        : [
            ['Follow a trail', 'explore'],
            ['Gather supplies', 'forage'],
            ['Make shelter', 'shelter'],
            ['Drink water', 'drink'],
          ];
  if (s.needs.energy < 25) choices.unshift(['Find a place to rest', 'rest']);
  return (
    '<div class="place">' +
    landscape(s) +
    '<section><div class="kicker">' +
    esc(p.district) +
    ' · ' +
    esc(BIOMES[p.biome].label) +
    '</div><h2>' +
    esc(s.location.landmark) +
    '</h2><small>' +
    esc(s.weather) +
    '</small></section></div>' +
    block(
      'Condition',
      needs(s, ['health', 'energy', 'food', 'water']) +
        '<div class="row small" style="margin-top:10px"><span>' +
        (s.sheltered ? 'Sheltered' : 'No shelter') +
        '</span><button class="link" data-view="Character">All needs →</button></div>',
    ) +
    block(
      'Nearby opportunities',
      choices
        .map(
          ([label, type, text]) =>
            '<button class="choice" data-intent="' +
            attrs({ type, text }) +
            '">' +
            esc(label) +
            '<span>→</span></button>',
        )
        .join(''),
    ) +
    block(
      'Local economy',
      s.market
        ? data([
            ['Casual work', money(b.wage) + '/hr'],
            ['Meal', money(b.food)],
            ['Clean water', money(b.water)],
            ['Room · 30 days', money(b.bed * 3)],
          ])
        : note('No market in reach. Look for a route to a settlement.'),
    ) +
    block(
      'Local contacts',
      s.people
        .filter((p) => p.placeId === s.placeId && p.alive)
        .slice(-4)
        .map(
          (p) =>
            '<button class="choice" data-view="Relationships">' +
            esc(p.name) +
            '<span>' +
            esc(p.role) +
            '</span></button>',
        )
        .join('') || note('You haven’t met anyone here yet.'),
    )
  );
}
function scene(s, e) {
  return (
    '<article class="scene"><div class="scene-top"><span>' +
    esc(e.source) +
    '</span><time>' +
    dateAt(e.time) +
    ' · ' +
    clock({ elapsed: e.time }) +
    '</time></div>' +
    (e.action ? '<div class="intention">' + esc(e.action) + '</div>' : '') +
    '<h2>' +
    esc(e.title) +
    '</h2><p>' +
    esc(e.narrative) +
    '</p>' +
    npcDialogue(s, e.dialogue)
      .map((d) => '<div class="speech"><strong>' + esc(d.speaker) + '</strong>“' + esc(d.text) + '”</div>')
      .join('') +
    '<div class="effects">' +
    e.effects.map((x) => '<span>' + esc(x) + '</span>').join('') +
    '</div></article>'
  );
}
export function journal(s, query = '', limit = 25) {
  const events = s.journal
    .filter((e) =>
      [e.action, e.title, e.narrative, ...npcDialogue(s, e.dialogue).map((d) => d.text)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .reverse();
  return (
    events
      .slice(0, limit)
      .map((e) => scene(s, e))
      .join('') + (events.length > limit ? '<button id="more">Show older entries</button>' : '') ||
    empty('No matching entries.')
  );
}
function people(s) {
  return (
    block('Make contact', actions(intent('Introduce yourself', 'talk'), intent('Explore', 'explore'))) +
    (s.people
      .map((p) => {
        const id = p.id,
          local = p.placeId === s.placeId && p.alive;
        return block(
          p.name + ' · ' + p.role,
          note(
            p.age +
              ' years · ' +
              p.personality +
              ' · ' +
              p.schedule +
              ' · ' +
              (p.alive ? p.ties.join(', ') || 'Acquaintance' : 'Former contact'),
          ) +
            '<p>' +
            esc(p.notes) +
            '</p>' +
            stats([
              ['Trust', p.trust],
              ['Respect', p.bonds.respect],
              ['Affection', p.bonds.affection],
            ]) +
            details(
              'Relationship and history',
              data(Object.entries(p.bonds)) +
                note('Ambition · ' + p.ambition) +
                p.memories
                  .slice(-10)
                  .reverse()
                  .map((m) => note(dateAt(m.at) + ' · ' + m.note))
                  .join(''),
            ) +
            (local
              ? actions(
                  intent('Talk', 'talk', 'Talk with ' + p.name + '.', { personId: id }),
                  button('Spend time', 'visit', { id }),
                  button('Ask for $30', 'loan', { personId: id, amount: 3000 }),
                ) +
                form(
                  'bond',
                  select(
                    'Develop relationship',
                    'tie',
                    ['Friend', 'Mentor', 'Romance', 'Spouse', 'Rival', 'Partner'].filter(
                      (t) => !p.ties.includes(t),
                    ),
                  ) +
                    (s.businesses.length
                      ? select(
                          'Referral business',
                          'businessId',
                          s.businesses.map((b) => [b.id, b.name]),
                        )
                      : ''),
                  'Approach',
                  { id },
                ) +
                (p.ties.includes('Spouse')
                  ? form('adopt', field('Child’s name', 'name'), 'Adopt · $100', { id })
                  : '')
              : note('Unavailable here.')),
        );
      })
      .join('') || empty('No contacts yet.'))
  );
}
function career(s) {
  return (
    block(
      'Find work',
      note(
        'Enable weekday shifts in Calendar before skipping time. Missing five scheduled shifts can end your contract.',
      ) +
        note(
          'Typical pay starts near ' +
            money(basePay(s)) +
            '/hr. Local payroll withholding is ' +
            here(s).tax +
            '%.',
        ) +
        form('apply', field('Occupation', 'role', 'Shop assistant'), 'Apply') +
        form(
          'study',
          field('Course or credential', 'subject', 'Bookkeeping'),
          'Study · ' + money(prices(s).wage * 2),
        ),
    ) +
    (s.jobs
      .map((j) => {
        const choices =
          {
            applied: ['interview'],
            offer: [...(!j.negotiated ? ['negotiate'] : []), 'accept', 'decline'],
            employed: ['shift', 'resign'],
          }[j.status] || [];
        return block(
          j.role + ' · ' + j.status,
          note(j.employer + ' · ' + j.schedule) +
            note(j.duties) +
            stats([
              ['Hourly rate', money(j.wage)],
              ['Shifts', j.shifts],
              ['Performance', j.performance],
            ]) +
            note('Credential required · ' + j.requirement) +
            actions(
              ...choices.map((t) => button(t === 'shift' ? 'Work 6 hours' : title(t), t, { id: j.id })),
            ),
        );
      })
      .join('') || empty('No applications yet. Try a role that interests you.'))
  );
}
function firms(s) {
  const card = (b) => {
    const id = b.id;
    const op = (label, type) => button(label, type, { id });
    return block(
      b.name + ' · ' + b.kind,
      note(
        b.closed
          ? 'Former venture'
          : b.product + ' · ' + b.supplier + ' · ' + (b.delegated ? 'Delegated' : 'Owner managed'),
      ) +
        stats([
          ['Operating cash', money(s.accounts[b.account])],
          ['Revenue', money(b.revenue)],
          ['Expenses', money(b.costs)],
          ['Profit', money(b.revenue - b.costs)],
        ]) +
        (b.closed
          ? ''
          : data([
              ['Input stock', b.stock + ' × ' + b.input],
              ['Sales', b.sold + ' × ' + b.product],
              ['Price', money(b.price)],
              ['Capacity', b.capacity + ' / day'],
              ['Reputation', b.reputation],
              ['Company debt', money(b.liability)],
            ]) +
            form('fund', usd('From wallet · USD', 50), 'Fund business', { id }) +
            form('stock', field('Order inputs', 'units', 6, 'number'), 'Buy supplies', { id }) +
            actions(
              op('Open for 3 hours', 'produce'),
              op(b.delegated ? 'Pause shifts' : 'Delegate daily', 'delegate'),
              op(b.distribute ? 'Stop weekly draws' : 'Enable weekly draws', 'distribute'),
            ) +
            '<h4 style="margin-top:16px">Staff and payroll</h4>' +
            (b.employees
              .filter((x) => x.active)
              .map(
                (x) =>
                  '<div class="data"><span>' +
                  esc(s.people.find((p) => p.id === x.id).name) +
                  ' · ' +
                  esc(x.role) +
                  '<br>' +
                  money(x.salary) +
                  '/shift · ' +
                  money(x.paid) +
                  ' paid</span>' +
                  button('Dismiss', 'dismiss', { id, personId: x.id }) +
                  '</div>',
              )
              .join('') || note('No employees. Staff work and receive pay on delegated days.')) +
            form(
              'hire',
              field('Role', 'role', 'Operator') +
                usd('Pay per shift', Math.ceil(prices(s).wage / 100), 'salary'),
              'Hire',
              { id },
            ) +
            details(
              'Business financing',
              b.liability
                ? note(
                    'Due ' +
                      dateAt(b.creditDue * DAY) +
                      ' · ' +
                      money(Math.min(b.payment, b.liability)) +
                      ' principal plus ' +
                      b.creditRate / 100 +
                      '% interest.',
                  ) + op('Pay off debt', 'settle')
                : note(
                    'Borrow up to ' +
                      money(Math.floor(b.invested * 0.8) + Math.floor(b.revenue * 0.1)) +
                      '. Six monthly installments. Two consecutive missed payments trigger liquidation.',
                  ) + form('credit', usd('Credit in USD', 10), 'Borrow for company', { id }),
            ) +
            details(
              'Pricing, transfers and expansion',
              form('price', usd('Unit price', b.price / 100), 'Set price', { id }) +
                form('draw', usd('Withdraw to wallet', 5), 'Withdraw', { id }) +
                actions(
                  op('Expand · ' + money(b.unitCost * 30), 'expand'),
                  op('Advertise · ' + money(b.unitCost * 5), 'promote'),
                ) +
                note(
                  'Weekly draws leave an operating reserve. Sale returns 75% of equipment cost plus half of stock cost. Liquidation returns 30% plus half of stock cost.',
                ) +
                actions(op('Sell company', 'sellFirm'), op('Liquidate', 'closeFirm')),
            )),
    );
  };
  const offer = here(s).listing;
  return (
    s.businesses.map(card).join('') +
    (offer && s.market
      ? block(
          'For sale · ' + offer.name,
          note('Includes equipment, local reputation and ' + offer.stock + ' units of stock.') +
            button('Acquire · ' + money(offer.cost), 'acquire'),
        )
      : '') +
    block(
      'Establish a business',
      note(
        'Equipment costs ' + money(prices(s).seed) + '. You will also need funds for inputs and wages.',
      ) +
        form(
          'found',
          field('Company name', 'name') +
            field('Industry', 'kind', 'Bakery') +
            field('Product or service', 'product', 'Bread') +
            field('Input per unit', 'input', 'Flour') +
            field('Supplier', 'supplier', 'Local mill'),
          'Register company',
        ),
    )
  );
}
function finances(s, period) {
  const r = report(s, period),
    ac = ['cash', 'bank', 'savings'],
    area = here(s);
  return (
    block(
      'Accounts',
      stats([
        ['Cash', money(s.cash)],
        ['Bank', money(s.accounts.bank)],
        ['Savings', money(s.accounts.savings)],
        ['Debt', money(s.debt)],
      ]) +
        form(
          'transfer',
          select('From', 'from', ac) + select('To', 'to', ac, 'savings') + usd('USD', 1),
          'Transfer',
        ) +
        (area.currency === 'USD'
          ? ''
          : details(
              'Exchange · ' + area.currency,
              note(
                'Holdings ' +
                  ((s.accounts['fx:' + area.currency] || 0) / 100).toFixed(2) +
                  ' ' +
                  area.currency +
                  ' · simulated rate ' +
                  s.fx[area.currency] / 100 +
                  ' per USD',
              ) +
                form('exchange', usd('USD to exchange', 1), 'Buy ' + area.currency, { buy: true }) +
                form('exchange', usd(area.currency + ' to exchange', 1), 'Sell for USD', { buy: false }),
            )),
    ) +
    block(
      'Financial report',
      select(
        'Reporting period',
        'period',
        [
          ['', 'All time'],
          ...[...new Set(s.ledger.flatMap((t) => [t.date.slice(0, 4), t.date.slice(0, 7)]))]
            .reverse()
            .map((x) => [x, x]),
        ],
        period,
      ) +
        stats([
          ['Income', money(r.income)],
          ['Expenses', money(r.expenses)],
          ['Net income', money(r.net)],
          ['Wallet flow', money(r.cashFlow)],
        ]) +
        note(
          'Operating results include businesses. Borrowing, owner transfers and investment purchases are excluded from income.',
        ) +
        details(
          'Net worth · ' + money(worth(s)),
          data(Object.entries(breakdown(s)).map(([k, v]) => [k, money(v)])),
        ) +
        '<h4>Net worth history</h4>' +
        chart([...s.history.slice(-90).map((x) => x.worth), worth(s)]),
    ) +
    block(
      'Credit and spending',
      note(
        'Credit score ' +
          s.credit +
          '/100 · interest ' +
          area.economy.credit / 10 +
          '% every 30 days · 10% repayment due each period.',
      ) +
        (s.debt
          ? form('repay', usd('Debt payment', s.debt / 100), 'Repay') +
            s.loans
              .filter((x) => x.balance)
              .map((x) =>
                note(
                  x.lender +
                    ' · ' +
                    money(x.balance) +
                    ' · ' +
                    x.rate / 100 +
                    '% per ' +
                    x.period +
                    ' days · due ' +
                    dateAt(x.due * DAY),
                ),
              )
              .join('')
          : form('loan', usd('Available credit ' + money(s.credit * 200), 30), 'Borrow')) +
        form(
          'budget',
          usd('Monthly spending target · 0 disables', s.budget / 100, 'amount', 0),
          'Set budget',
        ) +
        (s.budget
          ? note(
              'Monthly spending ' +
                money(report(s, dateAt(s.elapsed).slice(0, 7)).expenses) +
                ' of ' +
                money(s.budget),
            )
          : '') +
        details(
          'Schedule an expense',
          note('First payment is taken immediately.') +
            form(
              'bill',
              field('Description', 'name') +
                usd('Cost', 5) +
                field('Every N days', 'interval', 30, 'number'),
              'Schedule',
            ),
        ),
    ) +
    block(
      'Transactions',
      actions('<button id="csv">Export ledger CSV</button>') +
        table(
          ['Date', 'Entry', 'Amount', 'Cash'],
          s.ledger
            .filter((x) => x.date.startsWith(period))
            .slice(-100)
            .reverse()
            .map((t) => [
              esc(t.date),
              esc(t.label) + '<small>' + esc(t.from) + ' → ' + esc(t.to) + '</small>',
              t.currency === 'USD' ? money(t.amount) : esc(t.currency) + ' ' + (t.amount / 100).toFixed(2),
              money(t.balance),
            ]),
        ) +
        note('Latest 100 entries in the selected period. CSV includes the entire ledger.'),
    )
  );
}
function calendar(s) {
  return (
    block(
      'Advance time',
      note(
        'Long skips can cover meals and rest, work scheduled shifts, and catch up with contacts. Critical events pause the skip. Delegated payroll and bills run at dawn.',
      ) +
        actions(
          ...[
            [60, '1 hour'],
            [DAY, '1 day'],
            [7 * DAY, '1 week'],
            [30 * DAY, '30 days'],
            [180 * DAY, '180 days'],
            [365 * DAY, '1 year'],
          ].map(([minutes, label]) => button(label, 'advance', { minutes })),
        ) +
        form('advance', field('Number of days', 'days', 3, 'number'), 'Advance days') +
        form(
          'advance',
          '<label>Next occurrence<input type="time" name="until" required value="06:30"></label>',
          'Wait until',
          { automate: false },
        ),
    ) +
    block(
      'Routines',
      Object.entries(s.routine)
        .map(
          ([k, on]) =>
            '<div class="data"><span>' +
            {
              care: 'Daily meals and sleep',
              work: 'Weekday shifts during daily care',
              social: 'Weekly social visits',
            }[k] +
            '</span>' +
            button(on ? 'On · disable' : 'Off · enable', 'routine', { key: k }) +
            '</div>',
        )
        .join('') +
        note('Meals use carried supplies first, then cash. Staff wages come from the company account.'),
    ) +
    block(
      'Upcoming payments',
      s.bills
        .filter((x) => x.active)
        .map(
          (x) =>
            '<div class="data"><span>' +
            esc(x.name) +
            ' · ' +
            money(x.amount) +
            '<br>Next ' +
            dateAt(x.due * DAY) +
            '</span>' +
            button('End agreement', 'cancelBill', { id: x.id }) +
            '</div>',
        )
        .join('') +
        s.loans
          .filter((x) => x.balance)
          .map((l) => note('Loan · ' + money(l.balance) + ' outstanding · ' + dateAt(l.due * DAY)))
          .join('') +
        (!s.debt && !s.bills.some((x) => x.active) ? empty('No scheduled personal payments.') : ''),
    ) +
    block(
      'Notifications',
      s.alerts
        .slice(-60)
        .reverse()
        .map(
          (a) =>
            '<div class="data"><span>' +
            dateAt(a.at) +
            '</span><strong class="' +
            (a.critical ? 'neg' : '') +
            '">' +
            esc(a.text) +
            '</strong></div>',
        )
        .join('') || empty('No notifications yet.'),
    )
  );
}
export function settings(s, c, slots, available) {
  const providers = [
    ['openrouter', 'OpenRouter · free router'],
    ['ollama', 'Ollama · installed model'],
    ['openference', 'Openference · promotional DeepSeek'],
    ['offline', 'Offline · explicit rules'],
    ['mock', 'Mock · developer testing'],
  ];
  return (
    block(
      'Storyteller',
      note(
        'Online play sends your intention and relevant fictional records to the selected model. The game checks each scene before saving and can request one correction. Management forms run locally.',
      ) +
        '<form id="providerForm" class="fields">' +
        select('Mode', 'provider', providers, c.provider) +
        '<label id="modelField">Model ID<input name="model" value="' +
        esc(c.model) +
        '"></label><button class="primary">Save narrator</button></form><p id="providerHelp" class="small"></p>' +
        actions('<button id="testProvider">Test selected provider</button>') +
        note(
          s.usage.requests +
            ' model requests for saved turns · ' +
            s.usage.tokens +
            ' reported tokens. Some models omit usage.',
        ) +
        details(
          'Local server configuration',
          note(
            'Start node preview.mjs with OPENROUTER_API_KEY or OPENFERENCE_API_KEY set in its environment. Keys stay on the server. For Ollama, start a local model and enter its exact installed tag. No paid fallback.',
          ) +
            note(
              'Server keys configured · ' +
                (['openrouter', 'openference'].filter((x) => available[x]).join(', ') || 'none'),
            ) +
            '<a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">OpenRouter keys</a>',
        ),
    ) +
    block(
      'Save library',
      note(
        'Autosave and recovery are stored in this browser. Manual slots persist across new lives. Export a copy to move devices.',
      ) +
        ['auto', 'recovery', 'slot 1', 'slot 2', 'slot 3']
          .map((key) => {
            const record = slots.get(key);
            return (
              '<div class="data"><span><b>' +
              title(key) +
              '</b><br>' +
              esc(record?.label || 'Empty') +
              (record ? '<br>' + esc(new Date(record.stamp).toLocaleString()) : '') +
              '</span><div class="actions">' +
              (key.startsWith('slot')
                ? '<button data-save="' + key + '">' + (record ? 'Overwrite' : 'Save') + '</button>'
                : '') +
              (record && key !== 'auto' ? '<button data-load="' + key + '">Load</button>' : '') +
              '</div></div>'
            );
          })
          .join('') +
        actions('<button id="export">Export save</button><button id="import">Import save</button>'),
    ) +
    block(
      'World data',
      '<p class="small">Country reference data adapted from <a href="https://www.geonames.org/export/" target="_blank" rel="noreferrer">GeoNames</a> under CC BY 4.0. Prices, legal systems, local details and personal histories are fictional.</p>',
    )
  );
}
export function page(view, s, period) {
  const p = s.player,
    area = here(s),
    b = prices(s);
  switch (view) {
    case 'Overview':
      return (
        (s.needs.health <= 0
          ? block(
              'Choose a successor',
              form('successor', field('Name of successor', 'name'), 'Continue the estate') +
                actions(
                  ...s.people
                    .filter((x) => x.alive && x.age >= 18 && x.ties.includes('Child'))
                    .map((x) => button('Play as ' + x.name, 'successor', { id: x.id })),
                ),
            )
          : '') +
        scene(s, s.journal.at(-1)) +
        block(
          'Around you',
          note(
            s.location.name +
              ' · ' +
              s.weather +
              ' · ' +
              (s.market ? 'Trading within reach' : 'Remote terrain'),
          ) +
            actions(
              intent('Look around', 'look'),
              intent('Explore', 'explore'),
              intent('Gather supplies', 'forage'),
              intent('Rest', 'rest'),
              intent('Sleep', 'sleep'),
              go('World', 'Travel'),
            ),
        ) +
        block(
          'Today’s responsibilities',
          data([
            ['Active jobs', s.jobs.filter((j) => j.status === 'employed').length],
            ['Operating companies', s.businesses.filter((x) => !x.closed).length],
            ['Scheduled bills', s.bills.filter((x) => x.active).length],
            ['Local reputation', s.reputation],
          ]) +
            actions(
              go('Career', 'Find work'),
              go('Businesses', 'Run a business'),
              go('Calendar', 'Plan ahead'),
            ),
        ) +
        (s.journal.length > 1 ? details('Previous moment', scene(s, s.journal.at(-2))) : '')
      );
    case 'Character':
      return (
        block(
          p.name,
          note(
            p.age +
              ' years · Birthday ' +
              p.birthday +
              ' · ' +
              p.nationality +
              ' · Generation ' +
              s.generation,
          ) +
            data([
              ['Background', p.background],
              ['Personality', p.traits],
              ['Preferences', p.preferences],
              ['Education', p.education],
              ['Qualifications', p.qualifications.join(', ') || 'None'],
              ['Conditions', p.conditions.join(', ') || 'None'],
            ]) +
            actions(
              button('Wash', 'wash'),
              button('Exercise', 'exercise'),
              button('Visit clinic', 'clinic'),
              button('Health insurance · ' + money(b.wage), 'insurance'),
            ),
        ) +
        '<div class="grid">' +
        block('Body and mind', needs(s, Object.keys(s.needs))) +
        block('Attributes', data(Object.entries(p.attributes))) +
        '</div>' +
        block(
          'Skills and achievements',
          data(p.skills.map((x) => [x.name, x.hours + ' h'])) +
            note(p.achievements.join(' · ') || 'Work, study and practice build experience.'),
        ) +
        block(
          'Standing',
          data(Object.entries(s.standing)) +
            actions(
              button('Attend council', 'council'),
              ...(s.legal.some((x) => x.open) ? [button('Settle dispute', 'dispute')] : []),
            ),
        )
      );
    case 'World':
      return (
        block(
          s.location.name,
          note([area.country, area.region, area.district, s.location.landmark].join(' / ')) +
            data([
              ['Environment', b.label],
              ['Climate', area.climate],
              ['Weather', s.weather],
              ['Language', area.language],
              ['Currency', area.currency],
              ['Density', area.density],
              ['Transport', area.transport],
              ['Reputation', s.reputation],
              ['Market demand', area.economy.demand + '%'],
              ['Supply', area.economy.supply + '%'],
              ['Competitors', area.economy.competition],
              ['Visits', area.visits],
            ]) +
            (area.reference
              ? note(
                  'GeoNames reference · ' +
                    area.reference.name +
                    ' · ' +
                    area.reference.lat +
                    '°, ' +
                    area.reference.lon +
                    '° · population ' +
                    area.reference.population.toLocaleString(),
                )
              : '') +
            note(
              'Districts, climate and nearby sites are simulated. Coordinates refer to the reference settlement.',
            ) +
            actions(
              ...[...new Set([...area.sites, ...b.spots])]
                .filter((x) => x !== s.location.landmark)
                .map((name) => button('Walk to ' + name, 'walk', { name })),
              intent('Explore further', 'explore'),
            ),
        ) +
        block(
          'Travel',
          note(
            'A journey takes 8 hours and costs ' +
              money(b.wage * 4) +
              '. Local records persist while you are away.',
          ) +
            form(
              'travel',
              field('Destination, country', 'name') +
                select(
                  'Environment',
                  'biome',
                  Object.entries(BIOMES).map(([k, v]) => [k, v.label]),
                ),
              'Travel',
            ) +
            actions(
              ...s.places
                .filter((p) => p.id !== s.placeId)
                .map((p) => button('Return to ' + p.name, 'travel', { id: p.id })),
            ),
        )
      );
    case 'Relationships':
      return people(s);
    case 'Inventory':
      return block(
        'Possessions',
        table(
          ['Item', 'Quantity', 'Estimate', ''],
          s.inventory.map((i) => [
            esc(i.name),
            i.qty,
            money(i.qty * i.value),
            intent(
              i.id === 'salvage' ? 'Sell' : 'Use',
              { ration: 'eat', bottle: 'drink', salvage: 'sell' }[i.id] || 'custom',
              (i.id === 'salvage' ? 'Sell ' : 'Use ') + i.name + '.',
              { itemId: i.id },
            ),
          ]),
        ) +
          actions(
            intent('Gather materials', 'forage'),
            intent('Find shelter', 'shelter'),
            intent('Eat', 'eat'),
            intent('Drink', 'drink'),
          ),
      );
    case 'Finances':
      return finances(s, period);
    case 'Career':
      return career(s);
    case 'Businesses':
      return firms(s);
    case 'Properties':
      return (
        block(
          'Housing',
          note(
            'Rooms renew every 30 days. Owned buildings receive monthly rent when let and require maintenance.',
          ) +
            actions(button('Rent a room · ' + money(b.bed * 3), 'rent')) +
            form(
              'buyProperty',
              field('Property name', 'name', 'Studio apartment'),
              'Purchase · ' + money(propertyPrice(s)),
            ),
        ) +
        (s.assets
          .map((x) =>
            block(
              x.name + ' · ' + x.owner,
              stats([
                ['Value', money(x.value)],
                ['Condition', x.condition + '%'],
                ['Monthly upkeep', money(x.maintenance)],
                ['Rental income', money(x.rented ? x.rent : 0)],
              ]) +
                note(
                  'Acquired ' + dateAt(x.acquired) + ' · ' + s.places.find((p) => p.id === x.placeId).name,
                ) +
                (x.owner === 'player'
                  ? actions(
                      button(x.rented ? 'End tenancy' : 'Let to tenant', 'let', { id: x.id }),
                      button('Sell property', 'sellProperty', { id: x.id }),
                    )
                  : ''),
            ),
          )
          .join('') || empty('You own no property.'))
      );
    case 'Investments':
      return block(
        'Market index',
        stats([
          ['Unit price', money(s.indexPrice)],
          ['Held', s.shares],
          ['Market value', money(s.shares * s.indexPrice)],
        ]) +
          note('The simulated index tracks regional growth every 30 days. Values can fall.') +
          form('invest', field('Units to buy', 'units', 1, 'number'), 'Buy') +
          (s.shares ? form('divest', field('Units to sell', 'units', 1, 'number'), 'Sell') : ''),
      );
    case 'Calendar':
      return calendar(s);
    case 'Journal':
      return (
        block(
          'Search your history',
          '<input type="search" aria-label="Search journal" id="search" placeholder="Search actions, conversations and outcomes…">',
        ) +
        '<div id="events">' +
        journal(s) +
        '</div>'
      );
  }
}
