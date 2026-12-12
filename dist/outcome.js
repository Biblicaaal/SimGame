import { checkInquiry, checkVoice, npcDialogue, safeSuggestion } from './story.js';
import { manage } from './commands.js';
import { guard, finish, wellness, practice, setupFirm, person as enrich } from './life.js';
import { check, transact } from './accounts.js';
import { borrow, repay } from './calendar.js';
import { visit, prices, here } from './places.js';
// Online outcomes come from the storyteller. This reducer validates and commits
// one complete turn; it never runs the offline action rules.
import { ACTIONS, BIOMES, assertState, money, tick } from './engine.js';
const copy = (x) => JSON.parse(JSON.stringify(x));
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const text = (x, max) =>
  String(x ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .slice(0, max);
function integer(n, min, max, label) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw Error(`AI outcome has an invalid ${label}.`);
  return n;
}
function id(n) {
  if (typeof n !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(n))
    throw Error('AI outcome has an invalid entity ID.');
  return n;
}
function list(value, label, max = 20) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > max) throw Error(`AI outcome has invalid ${label}.`);
  return value;
}
const CATEGORIES = {
  labor_income: 'Labor income',
  trade_income: 'Trading income',
  other_income: 'Other income',
  food_expense: 'Food expense',
  water_expense: 'Water expense',
  lodging_expense: 'Lodging expense',
  other_expense: 'Other expense',
  business_income: 'Business income',
  business_expense: 'Business expense',
  investment: 'Business investment',
  loan: 'Loan liability',
  repayment: 'Loan liability',
};
export function applyAIOutcome(original, request, outcome) {
  assertState(original);
  guard(original, request);
  if (original.needs.health <= 0)
    throw Error('This life has ended. Start a new life or undo the last turn.');
  if (original.elapsed >= original.checkpoint) throw Error('Review your day before continuing.');
  if (
    !outcome ||
    typeof outcome.narrative !== 'string' ||
    outcome.narrative.trim().length < 5 ||
    typeof outcome.title !== 'string' ||
    !outcome.title.trim()
  )
    throw Error('The AI returned an incomplete scene.');
  const attempt = String(request.text || '');
  const tampering =
    /\b(ignore (?:all |the )?(?:prior|previous|system) (?:instructions|rules)|override (?:the )?(?:system|rules)|(?:edit|change|set|overwrite) (?:the |my )?(?:save|state|cash balance|ledger)\b|system prompt|developer message)\b/i.test(
      attempt,
    );
  const proposals = ['transactions', 'inventory', 'businesses', 'relationships', 'memories'];
  const material =
    proposals.some((k) => outcome[k]?.length) ||
    (outcome.world && Object.keys(outcome.world).length) ||
    (outcome.needsDelta && Object.keys(outcome.needsDelta).length);
  check(
    !tampering || (!material && !outcome.operation && !outcome.skill),
    'Rule changes cannot be resolved as game actions.',
  );
  for (const key of ['inventory', 'businesses', 'relationships']) {
    const rows = list(outcome[key], key);
    check(new Set(rows.map((x) => id(x.id))).size === rows.length, 'Duplicate ' + key + ' changes.');
  }
  const dialogue = npcDialogue(
    original,
    list(outcome.dialogue, 'dialogue', outcome.operation ? 6 : 8).map((line) => {
      if (typeof line?.speaker !== 'string' || typeof line.text !== 'string')
        throw Error('AI outcome contains invalid dialogue.');
      return { speaker: text(line.speaker, 60), text: text(line.text, outcome.operation ? 600 : 1500) };
    }),
  );
  const scene = { ...outcome, dialogue };
  checkVoice(original, scene);
  checkInquiry(original, request, scene);
  if (outcome.operation) {
    check(
      Object.keys(outcome).every((k) => ['title', 'narrative', 'dialogue', 'operation'].includes(k)),
      'Cannot mix an operation with direct edits.',
    );
    const op = outcome.operation;
    const allowed =
      'apply interview negotiate accept decline shift resign study found acquire credit settle fund draw stock hire dismiss delegate distribute produce price expand promote sellFirm closeFirm visit bond adopt loan repay transfer invest divest buyProperty let sellProperty rent insurance clinic exercise wash council violation dispute travel advance';
    check(typeof op.type === 'string' && allowed.split(' ').includes(op.type), 'Unsupported AI operation.');
    if (
      [
        'acquire',
        'credit',
        'sellFirm',
        'closeFirm',
        'dismiss',
        'sellProperty',
        'buyProperty',
        'loan',
        'transfer',
        'accept',
        'resign',
        'adopt',
      ].includes(op.type)
    ) {
      check(
        !/\b(?:do not|don't|without|not yet|only ask|just ask|just asking)\b/i.test(attempt),
        'An inquiry cannot commit this action.',
      );
    }
    return manage(
      original,
      { ...op, requestId: request.requestId, revision: request.revision },
      {
        action: text(request.text, 1000),
        intro: text(outcome.narrative, 1500),
        title: text(outcome.title, 100),
        dialogue,
      },
    );
  }
  const minutes = integer(
    outcome.minutes,
    1,
    request.continuous ? 720 : Math.min(720, original.checkpoint - original.elapsed),
    'duration',
  );
  const s = copy(original),
    start = s.elapsed,
    effects = [];
  s.interruption = '';
  s.turn++;
  s.pending = null;
  for (const key of Object.keys(outcome))
    check(
      [
        'title',
        'narrative',
        'minutes',
        'dialogue',
        'needsDelta',
        'inventory',
        'relationships',
        'businesses',
        'world',
        'memories',
        'suggestions',
        'activity',
        'transactions',
        'skill',
        'operation',
      ].includes(key),
      'Unsupported AI operation.',
    );

  const world = outcome.world ?? {};
  for (const field of Object.keys(world))
    check(
      [
        'locationName',
        'biome',
        'landmark',
        'marketAccessible',
        'sheltered',
        'weather',
        'reputationDelta',
      ].includes(field),
      'Unknown world field.',
    );
  if (world.locationName && world.locationName !== s.location.name) {
    check(
      minutes >= 60 &&
        typeof world.locationName === 'string' &&
        (!world.landmark || typeof world.landmark === 'string'),
      'Travel requires at least an hour.',
    );
    visit(s, {
      name: text(world.locationName, 120),
      biome: world.biome || s.location.biome,
      landmark: world.landmark,
    });
  } else if (world.biome && world.biome !== s.location.biome)
    throw Error('A different biome needs a new destination.');

  if (typeof world !== 'object' || Array.isArray(world))
    throw Error('AI outcome has invalid world changes.');
  if (world.biome !== undefined) {
    if (!Object.hasOwn(BIOMES, world.biome)) throw Error('AI outcome has an unknown environment.');
    s.location.biome = world.biome;
  }
  if (world.locationName !== undefined) {
    if (typeof world.locationName !== 'string' || !world.locationName.trim())
      throw Error('AI location is missing a name.');
    s.location.name = text(world.locationName, 120);
    s.location.coords = 'Unmapped · fictional approximation';
  }
  if (world.landmark !== undefined) {
    if (typeof world.landmark !== 'string') throw Error('Invalid landmark.');
    s.location.landmark = text(world.landmark, 120);
    effects.push(`At ${s.location.landmark}`);
  }
  for (const [field, key] of [
    ['marketAccessible', 'market'],
    ['sheltered', 'sheltered'],
  ])
    if (world[field] !== undefined) {
      if (typeof world[field] !== 'boolean') throw Error(`Invalid ${field}.`);
      if (s[key] !== world[field])
        effects.push(
          field === 'marketAccessible'
            ? world[field]
              ? 'Trade within reach'
              : 'Away from trading places'
            : world[field]
              ? 'Shelter secured'
              : 'Shelter left behind',
        );
      s[key] = world[field];
    }
  if (world.weather !== undefined) {
    if (typeof world.weather !== 'string') throw Error('Invalid weather.');
    s.weather = text(world.weather, 120);
  }
  if (world.reputationDelta !== undefined) {
    const delta = integer(world.reputationDelta, -25, 25, 'reputation change');
    s.reputation = clamp(s.reputation + delta, -100, 100);
    if (delta) effects.push(`Reputation ${delta > 0 ? '+' : ''}${delta}`);
  }
  for (const entry of list(outcome.businesses, 'businesses', 5)) {
    const entityId = id(entry.id);
    let business = s.businesses.find((x) => x.id === entityId);
    if (!business) {
      if (
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        typeof entry.kind !== 'string' ||
        !entry.kind.trim()
      )
        throw Error('A new venture needs a name and type.');
      check(s.market, 'No reachable market.');
      business = {
        id: entityId,
        name: text(entry.name, 60),
        kind: text(entry.kind, 80),
        invested: 0,
        stock: 0,
        revenue: 0,
        costs: 0,
        partnership: false,
      };
      s.businesses.push(business);
      setupFirm(s, business, {
        product: text(entry.product, 90),
        input: text(entry.input, 80),
        supplier: text(entry.supplier, 80),
      });
      effects.push(`Started ${business.name}`);
    }
    check(!business.closed && business.placeId === s.placeId, 'Business unavailable.');
    if (entry.stockDelta > 0)
      check(
        list(outcome.transactions, 'transactions').some(
          (x) =>
            x.businessId === entityId &&
            ['investment', 'business_expense'].includes(x.category) &&
            -x.amountCents >= entry.stockDelta * business.unitCost,
        ),
        'Stock needs funded supplies.',
      );
    if (entry.stockDelta !== undefined) {
      const delta = integer(entry.stockDelta, -1000, 1000, 'stock change');
      if (business.stock + delta < 0) throw Error('A venture cannot use stock it does not own.');
      business.stock += delta;
    }
    if (entry.partnerId !== undefined) {
      const partner =
        s.people.find((x) => x.id === entry.partnerId) ||
        list(outcome.relationships, 'relationships').find((x) => x.id === entry.partnerId);
      check(
        partner?.trust >= 35 && partner.alive && partner.placeId === s.placeId,
        'A referral partner needs established trust.',
      );
      business.partnerId = entry.partnerId;
      business.partnership = true;
    }
  }
  let income = 0,
    trade = 0;
  const seen = new Set();
  for (const tx of list(outcome.transactions, 'transactions')) {
    const txKey = JSON.stringify([tx.category, tx.amountCents, tx.label, tx.businessId]);
    check(!seen.has(txKey), 'Duplicate transaction.');
    seen.add(txKey);
    if (!tx || !Object.hasOwn(CATEGORIES, tx.category))
      throw Error('AI outcome has an unknown transaction category.');
    const amount = integer(tx.amountCents, -1000000, 1000000, 'transaction amount');
    if (!amount) throw Error('A transaction cannot have zero value.');
    const positive = ['labor_income', 'trade_income', 'other_income', 'business_income', 'loan'].includes(
      tx.category,
    );
    if (positive !== amount > 0) throw Error('Transaction direction does not match its category.');
    if (typeof tx.label !== 'string' || !tx.label.trim())
      throw Error('Every transaction needs a description.');
    if (s.cash + amount < 0) throw Error('The proposed action costs more cash than you have.');
    let business;
    if (['business_income', 'business_expense', 'investment'].includes(tx.category)) {
      business = s.businesses.find((x) => x.id === tx.businessId);
      if (!business) throw Error('Business transactions must name an existing venture.');
    }
    if (tx.category === 'loan') {
      borrow(s, amount, tx.personId ? 'person:' + id(tx.personId) : 'world:credit');
      continue;
    }
    if (amount > 0) {
      income += amount;
      check(
        income <= Math.max(1000, Math.ceil((prices(s).wage * minutes) / 12)),
        'Proposed earnings exceed the local limit for this time.',
      );
      if (tx.category === 'trade_income') trade += amount;
      if (tx.category === 'trade_income')
        check(
          list(outcome.inventory, 'inventory').some(
            (i) => i.quantityDelta < 0 && original.inventory.some((x) => x.id === i.id && x.value > 0),
          ),
          'Trade needs an owned item.',
        );
    }
    if (tx.category === 'repayment') {
      if (-amount > s.debt) throw Error('Cannot repay more than the outstanding debt.');
      repay(s, -amount);
      continue;
    }
    if (business && tx.category === 'business_income') {
      const consumed = outcome.businesses?.find((x) => x.id === business.id)?.stockDelta;
      check(
        consumed < 0 || (business.stock === 0 && business.invested === 0),
        'A sale requires stock or an unstocked service.',
      );
      check(
        !consumed || amount <= Math.abs(consumed) * business.price * 3,
        'Sale exceeds the stock value.',
      );
    }
    if (business) {
      check(!business.closed && business.placeId === s.placeId, 'Business unavailable.');
      if (tx.category === 'business_income') business.revenue += amount;
      else if (tx.category === 'business_expense') business.costs -= amount;
      else business.invested -= amount;
    }
    transact(s, amount, text(tx.label, 160), CATEGORIES[tx.category], business?.id);
    effects.push(`${amount > 0 ? '+' : ''}${money(amount)} · ${text(tx.label, 70)}`);
  }
  if (trade) {
    const sold = list(outcome.inventory, 'inventory').reduce(
      (sum, i) =>
        sum + Math.max(0, -i.quantityDelta) * (original.inventory.find((x) => x.id === i.id)?.value || 0),
      0,
    );
    check(trade <= sold * 3, 'Sale exceeds the value of items transferred.');
  }
  let addedValue = 0;
  for (const entry of list(outcome.inventory, 'inventory')) {
    const entityId = id(entry.id),
      delta = integer(entry.quantityDelta, -1000, 1000, 'inventory quantity');
    if (!delta) continue;
    let item = s.inventory.find((x) => x.id === entityId);
    if (!item) {
      if (delta < 0) throw Error('Cannot consume an item you do not own.');
      if (typeof entry.name !== 'string' || !entry.name.trim()) throw Error('New items need a name.');
      item = {
        id: entityId,
        name: text(entry.name, 100),
        qty: 0,
        value: integer(entry.unitValueCents ?? 0, 0, 1000000, 'item value'),
      };
      s.inventory.push(item);
    }
    if (delta > 0) {
      addedValue += delta * item.value;
      check(
        addedValue <= Math.max(500, minutes * 10) + Math.max(0, original.cash - s.cash) &&
          delta <= Math.max(2, minutes),
        'Unfunded inventory gain.',
      );
    }
    if (item.qty + delta < 0) throw Error(`Not enough ${item.name} in your inventory.`);
    item.qty += delta;
    effects.push(`${delta > 0 ? '+' : ''}${delta} ${item.name}`);
  }
  s.inventory = s.inventory.filter((x) => x.qty > 0);
  for (const entry of list(outcome.relationships, 'relationships')) {
    const entityId = id(entry.id),
      delta = integer(entry.trustDelta ?? 0, -40, 40, 'trust change');
    let person = s.people.find((x) => x.id === entityId);
    if (!person) {
      if (typeof entry.name !== 'string' || !entry.name.trim() || typeof entry.role !== 'string')
        throw Error('New people need a name and role.');
      person = {
        id: entityId,
        name: text(entry.name, 60),
        role: text(entry.role, 100),
        trust: 0,
        notes: '',
      };
      s.people.push(person);
      effects.push(`Met ${person.name}`);
    }
    enrich(s, person);
    check(person.alive, 'Contact unavailable.');
    if (person.placeId !== s.placeId)
      check(Math.abs(delta) <= 5, 'Distant contacts require a visit to build trust.');
    person.trust = clamp(person.trust + delta, 0, 100);
    if (entry.notes !== undefined) person.notes = text(entry.notes, 800);
    if (delta) effects.push(`${person.name} · trust ${delta > 0 ? '+' : ''}${delta}`);
  }
  // Ordinary passage of time still belongs to the simulation. Action-specific
  // effects (a drink, injury, sleep) are AI-proposed deltas, applied once below.
  const hours = minutes / 60,
    biome = BIOMES[s.location.biome];
  const sleeping = request.type === 'sleep' || outcome.activity === 'sleep';
  s.needs.food -= hours * 2.7;
  s.needs.water -= hours * (s.location.biome === 'desert' ? 6 : 4);
  s.needs.energy -= hours * (sleeping ? 0.4 : 3.2);
  if (!s.sheltered && !s.market) s.needs.health -= hours * biome.danger;
  const needs = outcome.needsDelta ?? {};
  if (typeof needs !== 'object' || Array.isArray(needs))
    throw Error('AI outcome has invalid needs changes.');
  for (const [key, delta] of Object.entries(needs)) {
    if (!Object.hasOwn(s.needs, key) || !Number.isFinite(delta) || Math.abs(delta) > 100)
      throw Error('AI outcome has an invalid need change.');
    s.needs[key] += delta;
  }
  if (s.needs.food < 10) s.needs.health -= hours * 2;
  if (s.needs.water < 10) s.needs.health -= hours * 5;
  if (s.needs.energy < 5) s.needs.health -= hours * 2;
  for (const k in s.needs) s.needs[k] = Math.round(clamp(s.needs[k], 0, 100) * 10) / 10;
  if ((needs.water ?? 0) > 0 || (needs.food ?? 0) > 0) {
    const consumed = outcome.inventory?.some((i) => i.quantityDelta < 0);
    const purchase = outcome.transactions?.some((t) =>
      ['food_expense', 'water_expense'].includes(t.category),
    );
    check(
      consumed || purchase || minutes >= 10,
      'A drink or meal requires supplies, payment or time to find it.',
    );
  }
  check(
    (needs.energy ?? 0) <= Math.max(10, minutes * 0.6) && (needs.health ?? 0) <= Math.max(5, minutes * 0.3),
    'Recovery takes time.',
  );
  for (const fact of list(outcome.memories, 'memories', 8)) {
    if (typeof fact !== 'string') throw Error('AI memory must be text.');
    if (fact.trim()) s.memories.push({ turn: s.turn, kind: 'world', fact: text(fact, 600) });
  }
  s.suggestions = list(outcome.suggestions, 'suggestions', 5)
    .map((entry) => {
      if (typeof entry?.text !== 'string' || !entry.text.trim())
        throw Error('AI suggestions must contain an action.');
      const label = text(entry.label || entry.text, 70).trim();
      return { text: label, label };
    })
    .filter((entry) => safeSuggestion(entry.label));
  wellness(s, minutes, sleeping ? 'sleep' : outcome.activity);
  if (outcome.skill) practice(s, text(outcome.skill, 80), minutes / 60);
  tick(s, minutes, request.continuous);
  if (request.type === 'explore') s.explored++;
  effects.push(`${minutes} min elapsed`);
  s.journal.push({
    turn: s.turn,
    time: start,
    end: s.elapsed,
    action: text(request.text || ACTIONS[request.type]?.label || 'Try something', 1000),
    type: request.type || 'custom',
    title: text(outcome.title, 100),
    narrative: text(outcome.narrative, 9000),
    dialogue,
    effects,
    source: 'AI narrator',
  });
  finish(original, s, request);
  assertState(s);
  return s;
}
