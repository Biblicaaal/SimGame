import { BIOMES, PRESETS, prices, here } from './places.js';
import { checkVoice, npcDialogue } from './story.js';
import { transact, check, dateAt, worth } from './accounts.js';
import { guard, initialize, validateLife, finish, wellness, practice, person as enrich } from './life.js';
import { borrow, repay, closeDay } from './calendar.js';
export { BIOMES, PRESETS };
export const VERSION = 2;
export const ACTIONS = {
  look: { label: 'Look around', minutes: 15 },
  explore: { label: 'Explore the area', minutes: 60 },
  talk: { label: 'Talk to someone', minutes: 25 },
  work: { label: 'Find casual work', minutes: 180 },
  eat: { label: 'Eat a meal', minutes: 30 },
  drink: { label: 'Find drinking water', minutes: 15 },
  rest: { label: 'Rest for an hour', minutes: 60 },
  sleep: { label: 'Sleep for eight hours', minutes: 480 },
  forage: { label: 'Gather useful supplies', minutes: 90 },
  shelter: { label: 'Find shelter', minutes: 90 },
  sell: { label: 'Sell gathered supplies', minutes: 45 },
  business: { label: 'Start a microbusiness', minutes: 120 },
  operate: { label: 'Run your business', minutes: 180 },
  borrow: { label: 'Ask for a small loan', minutes: 30 },
  repay: { label: 'Repay your loan', minutes: 15 },
  wait: { label: 'Wait for an hour', minutes: 60 },
  custom: { label: 'Try something', minutes: 30 },
};
const clone = (x) => JSON.parse(JSON.stringify(x));
const bounded = (x, a, b) => Math.max(a, Math.min(b, x));
const clean = (x, n = 400) =>
  String(x ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .slice(0, n);
export const money = (c) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(c / 100);
export function clock(s) {
  let t = (390 + s.elapsed) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
export const day = (s) => Math.floor(s.elapsed / 1440) + 1;
export function createGame(location = PRESETS[0], options = {}) {
  const biome = Object.hasOwn(BIOMES, location.biome) ? location.biome : 'city',
    b = BIOMES[biome];
  const s = {
    version: VERSION,
    id: globalThis.crypto?.randomUUID?.() || String(Date.now()),
    location: {
      code: location.code || '',
      anchor: location.anchor || null,
      name: clean(location.name, 120) || 'An unnamed place',
      biome,
      landmark: clean(location.landmark || b.spots[0], 120),
      coords: clean(location.coords || 'Unmapped · fictional approximation', 100),
    },
    elapsed: 0,
    checkpoint: 1440,
    cash: options.cash ?? 800,
    debt: 0,
    needs: { health: 88, energy: 74, food: 58, water: 52 },
    reputation: 0,
    inventory: [
      { id: 'ration', name: 'Wrapped ration', qty: 1, value: 150 },
      { id: 'bottle', name: 'Water bottle', qty: 1, value: 100 },
    ],
    market: b.market,
    sheltered: false,
    explored: 0,
    people: [],
    businesses: [],
    ledger: [],
    memories: [],
    journal: [],
    turn: 0,
    seed: options.seed ?? 42,
    flags: {},
    pending: null,
  };
  s.ledger.push({
    id: 'opening',
    time: 0,
    label: 'What was in your pocket',
    amount: s.cash,
    counter: 'Opening equity',
    balance: s.cash,
  });
  s.journal.push({
    turn: 0,
    time: 0,
    action: null,
    title: 'A life, unwritten',
    narrative: `You wake up at ${s.location.landmark}, somewhere in ${s.location.name}. You have ${money(s.cash)}, a little food, and no plan.\n\n${b.scene}`,
    dialogue: [],
    effects: [money(s.cash) + ' in your pocket', b.weather],
    source: 'World seed',
  });
  initialize(s, options);
  s.journal[0].effects[1] = s.weather;
  assertState(s);
  return s;
}
function rng(s) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function addItem(s, id, name, qty, value) {
  let i = s.inventory.find((x) => x.id === id);
  if (i) i.qty += qty;
  else s.inventory.push({ id, name, qty, value });
  s.inventory = s.inventory.filter((x) => x.qty > 0);
}
function take(s, id) {
  const i = s.inventory.find((x) => x.id === id && x.qty > 0);
  if (!i) return false;
  i.qty--;
  s.inventory = s.inventory.filter((x) => x.qty > 0);
  return true;
}
export function parseAction(text) {
  const t = String(text).toLowerCase();
  if (/repay|pay.*loan/.test(t)) return 'repay';
  if (/borrow|loan/.test(t)) return 'borrow';
  if (
    /start|open|set up|launch|create/.test(t) &&
    /business|shop|stall|company|service|stand|cafe|café/.test(t)
  )
    return 'business';
  if (/run|operate|serve customers/.test(t) && /business|stall|shop|customers/.test(t)) return 'operate';
  if (/sell|trade.*suppl/.test(t)) return 'sell';
  if (/sleep|overnight/.test(t)) return 'sleep';
  if (/shelter|build.*hut|camp/.test(t)) return 'shelter';
  if (/rest|nap|sit down/.test(t)) return 'rest';
  if (/eat|food|meal|breakfast|lunch|dinner/.test(t)) return 'eat';
  if (/drink|water|thirst/.test(t)) return 'drink';
  if (/forage|gather|collect|scavenge|fish/.test(t)) return 'forage';
  if (/work|job|earn|help.*unload/.test(t)) return 'work';
  if (/speak|talk|ask|greet|chat|negotiate/.test(t)) return 'talk';
  if (/walk|explore|travel|head|follow|go to|toward|search/.test(t)) return 'explore';
  if (/look|observe|inspect/.test(t)) return 'look';
  if (/wait/.test(t)) return 'wait';
  return 'custom';
}
export function applyAction(original, request) {
  guard(original, request);
  if (original.needs.health <= 0)
    throw Error('This life has ended. Start a new life or undo the last turn.');
  if (original.elapsed >= original.checkpoint) throw Error('Review your day before continuing.');
  const s = clone(original);
  s.interruption = '';
  const type = Object.hasOwn(ACTIONS, request.type) ? request.type : 'custom',
    b = prices(s);
  let minutes =
      type === 'wait' && !request.continuous
        ? Math.min(60, s.checkpoint - s.elapsed)
        : ACTIONS[type].minutes,
    details = [],
    dialogue = [],
    title = ACTIONS[type].label,
    narrative = '',
    effects = [],
    start = s.elapsed;
  if (!request.continuous && minutes > s.checkpoint - s.elapsed)
    throw Error(
      `Only ${s.checkpoint - s.elapsed} minutes remain in this day. Try a shorter action or wait until dawn.`,
    );
  const fail = (why) => {
    minutes = 15;
    details.push(why);
  };
  const person = () => {
    let p = s.people.find(
      (x) => x.placeId === s.placeId && x.alive && (!request.personId || x.id === request.personId),
    );
    if (!p) {
      check(!request.personId, 'This contact is unavailable.');
      p = {
        id: 'local-' + s.turn,
        name: b.npc,
        role: b.role,
        trust: 8,
        notes: 'You met while finding your feet.',
      };
      s.people.push(p);
      enrich(s, p);
    }
    return p;
  };
  const hour = ((390 + s.elapsed) % 1440) / 60,
    night = hour < 6 || hour >= 22;
  s.turn++;
  switch (type) {
    case 'look':
      details.push(
        `You take stock of ${s.location.landmark}. Nearby: ${b.spots.join(', ')}. ${s.market ? 'There are people to meet and a small informal economy.' : 'There is no reachable market yet. Exploring may reveal a route to people.'}`,
      );
      break;
    case 'explore':
      s.explored++;
      s.location.landmark = b.spots[s.explored % b.spots.length];
      if (!s.market && s.explored >= 2) {
        s.market = true;
        details.push(
          'Beyond the rough terrain, you discover a small staffed outpost. Supplies, casual work, and trade are now accessible.',
        );
        effects.push('Outpost discovered');
        person();
      } else
        details.push(
          `You make your way to ${s.location.landmark}. ${s.market ? 'You notice deliveries, small stalls, and people with work to be done.' : 'The terrain offers no easy shortcuts. A faint sign of human activity gives you a direction to investigate.'}`,
        );
      break;
    case 'talk':
      if (!s.market) {
        fail('You call out, but no one answers. Find a settlement or outpost first.');
        break;
      }
      {
        const p = person();
        p.trust = bounded(p.trust + 7, 0, 100);
        s.reputation = bounded(s.reputation + 1, -100, 100);
        dialogue.push({
          speaker: p.name,
          text: `I can point you toward delivery work. It pays ${money(b.wage)} an hour. Build a little trust here, and we can talk about something bigger.`,
        });
        details.push(
          `You introduce yourself to ${p.name}, the ${p.role}. You trade stories and learn how people make a living here.`,
        );
        effects.push(`${p.name} · trust +7`);
      }
      break;
    case 'work':
      if (!s.market) {
        fail('There is no employer within reach. Explore for a route to an outpost first.');
        break;
      }
      if (night) {
        fail('The work desk is closed for the night. Rest or wait until morning.');
        break;
      }
      if (s.needs.energy < 15) {
        fail('You are too exhausted for a full shift. Rest first.');
        break;
      }
      {
        let earned = Math.round(b.wage * 3 * (1 + Math.max(0, s.reputation) / 200));
        transact(s, earned, 'Casual shift · unloading and deliveries', 'Labor income');
        s.needs.energy -= 14;
        s.reputation = bounded(s.reputation + 3, -100, 100);
        const p = person();
        p.trust = bounded(p.trust + 4, 0, 100);
        details.push(
          `Three hours of hauling and deliveries earn you ${money(earned)}. It is tiring, ordinary work. For the first time today, someone knows you will show up.`,
        );
        effects.push(`Earned ${money(earned)}`);
      }
      break;
    case 'eat':
      if (take(s, 'ration')) {
        s.needs.food += 36;
        details.push(
          'You unwrap your ration and eat slowly. It is small, but it settles the hollow feeling in your stomach.',
        );
        effects.push('Used 1 ration');
      } else if (s.market && s.cash >= b.food) {
        transact(s, -b.food, 'A hot meal', 'Food expense');
        s.needs.food += 50;
        details.push(
          `You buy a simple meal for ${money(b.food)}. For a while, the next decision feels easier.`,
        );
      } else
        fail(
          s.market
            ? 'You cannot afford a meal. Try gathering food or finding work.'
            : 'You have no food left. Gather supplies, or find a settlement.',
        );
      break;
    case 'drink':
      if (take(s, 'bottle')) {
        s.needs.water += 45;
        details.push('You drink from the bottle, saving the last mouthful until the end.');
        effects.push('Used 1 water bottle');
      } else if (s.market && s.cash >= b.water) {
        transact(s, -b.water, 'Clean drinking water', 'Water expense');
        s.needs.water += 60;
        details.push('You buy clean water and drink in the shade.');
      } else fail('You need a clean water supply. Gathering can help you find supplies.');
      break;
    case 'forage':
      {
        const n = 1 + Math.floor(rng(s) * 2);
        addItem(s, 'salvage', 'Useful salvaged materials', n, 350);
        if (rng(s) > 0.3) {
          addItem(s, 'ration', 'Sealed food ration', 1, 150);
          effects.push('+1 ration');
        }
        if (rng(s) > 0.3) {
          addItem(s, 'bottle', 'Sealed water bottle', 1, 100);
          effects.push('+1 water bottle');
        }
        s.needs.energy -= 8;
        details.push(
          `${s.market ? 'You sort reusable material around the loading area with permission.' : 'You search for usable supplies along the trail, keeping clear of unknown plants and unsafe water.'} You find ${n} bundle${n > 1 ? 's' : ''} of salvage${s.market ? ' that could be sold.' : ' and traces of an old supply cache.'}`,
        );
        effects.push(`+${n} salvage`);
      }
      break;
    case 'shelter':
      s.sheltered = true;
      s.needs.energy -= 8;
      details.push(
        'You find a protected corner and improve it with what is at hand. It is basic, but it cuts the exposure and gives you a place to rest.',
      );
      effects.push('Shelter secured');
      break;
    case 'rest':
      s.needs.energy += 31;
      details.push(
        `You spend an hour resting ${s.sheltered ? 'in your shelter' : 'in the best cover you can find'}. The world carries on without asking anything of you.`,
      );
      break;
    case 'sleep':
      if (!s.sheltered && s.market && s.cash >= b.bed) {
        transact(s, -b.bed, 'One night · basic bed', 'Lodging expense');
        s.sheltered = true;
        details.push(`You pay ${money(b.bed)} for a basic bed. A door that closes feels like a luxury.`);
      } else
        details.push(
          s.sheltered
            ? 'You settle into your makeshift shelter for the night.'
            : 'You sleep in the open. The rest is broken and the weather gets through.',
        );
      s.needs.energy += s.sheltered ? 95 : 50;
      if (s.sheltered) s.needs.health += 6;
      break;
    case 'sell':
      if (!s.market) {
        fail('No buyer is nearby. Find a settlement or outpost.');
        break;
      }
      {
        const i = s.inventory.find((x) => x.id === 'salvage');
        if (!i) {
          fail('You have no salvage to sell. Gather materials first.');
          break;
        }
        let income = i.qty * i.value;
        transact(s, income, 'Salvage sale', 'Trading income');
        s.inventory = s.inventory.filter((x) => x.id !== 'salvage');
        details.push(
          `A trader weighs your bundles and offers ${money(income)}. You accept; the materials change hands.`,
        );
        effects.push(`Sold ${i.qty} salvage`);
      }
      break;
    case 'borrow':
      if (
        !s.market ||
        !s.people.some(
          (p) =>
            p.placeId === s.placeId &&
            p.alive &&
            (!request.personId || p.id === request.personId) &&
            p.trust >= 20,
        )
      ) {
        fail('A personal loan needs trust. Talk to a local and prove reliable through work first.');
        break;
      }
      if (s.debt) {
        fail('You already have an outstanding loan. Repay it before borrowing again.');
        break;
      }
      const lender = s.people.find(
        (p) =>
          p.placeId === s.placeId &&
          p.alive &&
          (!request.personId || p.id === request.personId) &&
          p.trust >= 20,
      );
      borrow(s, 3000, 'person:' + lender.id, true);
      details.push(
        `${lender.name} lends you $30.00. The debt accrues 5% at dawn for the first 30 days, then switches to monthly installments. Borrowed cash is not income.`,
      );
      effects.push('Debt +$30.00');
      break;
    case 'repay':
      if (!s.debt) {
        fail('You have no loan to repay.');
        break;
      }
      if (s.cash < s.debt) {
        fail(`You need ${money(s.debt)} to clear this loan.`);
        break;
      }
      repay(s, s.debt);
      details.push(
        'You count out the repayment. The debt is gone, and your word carries a little more weight.',
      );
      break;
    case 'business':
      if (!s.market) {
        fail('A microbusiness needs access to customers. Find a settlement first.');
        break;
      }

      if (s.cash < b.seed) {
        fail(
          `You need ${money(b.seed)} for tools and initial stock. Find work, sell supplies, or arrange a loan.`,
        );
        break;
      }
      {
        const kind = clean(request.kind || 'Trading stand', 80);
        const biz = {
          id: `business-${s.turn}`,
          name: clean(request.name || `Your ${kind.toLowerCase()}`, 60),
          kind,
          invested: b.seed,
          stock: 6,
          revenue: 0,
          costs: 0,
          partnership: false,
        };
        transact(s, -b.seed, `${biz.name} · tools and initial stock`, 'Business investment');
        s.businesses.push(biz);
        details.push(
          `You set up ${biz.name}, a ${kind.toLowerCase()}. ${money(b.seed)} buys a modest set of tools and initial supplies. Nothing earns itself: you will need to open for customers.`,
        );
        effects.push('New business · 6 stock');
      }
      break;
    case 'operate':
      {
        const biz = s.businesses.find(
          (x) =>
            (!request.businessId || x.id === request.businessId) && !x.closed && x.placeId === s.placeId,
        );
        if (!biz) {
          fail('You do not own a business yet.');
          break;
        }
        if (s.needs.energy < 15) {
          fail('You are too exhausted to serve customers for a full shift. Rest first.');
          break;
        }
        if (night) {
          fail('There are too few customers at this hour. Open after dawn.');
          break;
        }
        const cost = Math.round(b.seed * 0.13),
          units = 2 + Math.floor(rng(s) * 4),
          price = Math.round(b.wage * 0.72),
          revenue = units * price;
        if (s.cash < cost) {
          fail(`You need ${money(cost)} for operating supplies.`);
          break;
        }
        transact(s, -cost, `${biz.name} · operating supplies`, 'Business expense');
        transact(s, revenue, `${biz.name} · ${units} customers`, 'Business income');
        biz.costs += cost;
        biz.revenue += revenue;
        biz.stock = Math.max(0, biz.stock - units) + 2;
        const partner = s.people.find((x) => x.placeId === s.placeId && x.alive && x.trust >= 40);
        if (partner && !biz.partnership) {
          biz.partnerId = partner.id;
          biz.partnership = true;
          effects.push(partner.name + ' becomes a referral partner');
        }
        if (biz.partnership) {
          let bonus = Math.round(revenue * 0.1);
          transact(s, bonus, `${biz.name} · partner referrals`, 'Business income');
          biz.revenue += bonus;
        }
        s.needs.energy -= 12;
        s.reputation = bounded(s.reputation + 2, -100, 100);
        details.push(
          `You open ${biz.name} for three hours. ${units} customers bring in ${money(revenue)} against ${money(cost)} in supply costs.${biz.partnership ? ' Your referral partner sends a little more work your way.' : ''}`,
        );
        effects.push(`Operating profit ${money(revenue - cost)}`);
      }
      break;
    case 'wait':
      minutes = request.continuous ? 60 : Math.min(60, s.checkpoint - s.elapsed);
      details.push('You let the hour pass. Light shifts, sounds change, and the day continues.');
      break;
    case 'custom':
      details.push(
        'You consider the attempt, but its outcome is not resolved in offline mode. Connect an AI narrator for free-form interpretation, or choose a suggested action.',
      );
      break;
  }
  // Passage of time applies to every action, including rejected attempts.
  if (!request.continuous) minutes = Math.min(minutes, s.checkpoint - s.elapsed);
  const hours = minutes / 60;
  const before = clone(s.needs);
  s.needs.food -= hours * 2.7;
  s.needs.water -= hours * (s.location.biome === 'desert' ? 6 : 4);
  s.needs.energy -= hours * (type === 'sleep' ? 0.4 : 3.2);
  if (!s.sheltered && !s.market) s.needs.health -= hours * b.danger;
  if (s.needs.food < 10) s.needs.health -= hours * 2;
  if (s.needs.water < 10) s.needs.health -= hours * 5;
  if (s.needs.energy < 5) s.needs.health -= hours * 2;
  for (const k in s.needs) s.needs[k] = Math.round(bounded(s.needs[k], 0, 100) * 10) / 10;
  wellness(s, minutes, type);
  if (type === 'work' && s.cash > original.cash) practice(s, 'Logistics', 3);
  tick(s, minutes, request.continuous);
  effects.push(`${minutes} min elapsed`);
  narrative = details.join('\n\n');
  const e = {
    turn: s.turn,
    time: start,
    end: s.elapsed,
    action: clean(request.text || ACTIONS[type].label, 500),
    type,
    title,
    narrative,
    dialogue,
    effects,
    source: 'Offline simulation',
  };
  s.journal.push(e);
  s.memories.push({ turn: s.turn, fact: clean(`${type}: ${narrative}`, 500) });
  s.pending = {
    turn: s.turn,
    action: e.action,
    type,
    result: { narrative, cash: s.cash, debt: s.debt, needs: s.needs, effects },
    beforeNeeds: before,
  };
  finish(original, s, request);
  assertState(s);
  return s;
}
export function tick(s, minutes, continuous) {
  const end = s.elapsed + minutes;
  if (continuous && end >= s.checkpoint) {
    s.elapsed = s.checkpoint;
    closeDay(s);
  }
  s.elapsed = end;
}
export function continueDay(original) {
  const s = clone(original);
  check(s.elapsed === s.checkpoint, 'The current day has not finished.');
  closeDay(s);
  s.pending = null;
  assertState(s);
  return s;
}
export function migrate(raw) {
  const s = structuredClone(raw);
  if (s?.version === 1) {
    check(
      !s.people.some((p) => p.bonds) && !s.businesses.some((b) => b.account),
      'Inconsistent legacy schema.',
    );
    initialize(s);
  }
  assertState(s);
  return s;
}
export function assertState(s) {
  if (
    s.version !== VERSION ||
    typeof s.id !== 'string' ||
    !Object.hasOwn(BIOMES, s.location?.biome) ||
    typeof s.location.name !== 'string' ||
    s.location.name.length > 120
  )
    throw Error('Invalid save format');
  for (const k of ['cash', 'debt', 'elapsed', 'checkpoint', 'turn', 'seed'])
    if (!Number.isSafeInteger(s[k]) || s[k] < 0) throw Error(`Invalid ${k}`);
  if (
    s.elapsed > s.checkpoint ||
    s.elapsed < s.checkpoint - 1440 ||
    s.checkpoint % 1440 !== 0 ||
    s.checkpoint < 1440
  )
    throw Error('Invalid save bounds');
  for (const k of ['health', 'energy', 'food', 'water'])
    if (!Number.isFinite(s.needs?.[k]) || s.needs[k] < 0 || s.needs[k] > 100) throw Error('Invalid needs');
  for (const k of ['journal', 'ledger', 'inventory', 'people', 'businesses', 'memories'])
    if (!Array.isArray(s[k])) throw Error(`Invalid ${k}`);
  if (
    !Number.isFinite(s.reputation) ||
    s.reputation < -100 ||
    s.reputation > 100 ||
    !Number.isSafeInteger(s.explored) ||
    s.explored < 0 ||
    typeof s.market !== 'boolean' ||
    typeof s.sheltered !== 'boolean'
  )
    throw Error('Invalid world state');
  for (const e of s.journal)
    if (
      !e ||
      typeof e.narrative !== 'string' ||
      typeof e.title !== 'string' ||
      !Number.isSafeInteger(e.time) ||
      e.time < 0 ||
      !Array.isArray(e.effects) ||
      !Array.isArray(e.dialogue) ||
      e.dialogue.some((x) => !x || typeof x.speaker !== 'string' || typeof x.text !== 'string')
    )
      throw Error('Invalid journal');
  for (const m of s.memories) if (!m || typeof m.fact !== 'string') throw Error('Invalid memory');
  if (
    s.suggestions !== undefined &&
    (!Array.isArray(s.suggestions) ||
      s.suggestions.length > 5 ||
      s.suggestions.some((x) => !x || typeof x.text !== 'string' || typeof x.label !== 'string'))
  )
    throw Error('Invalid suggestions');
  if (s.weather !== undefined && typeof s.weather !== 'string') throw Error('Invalid weather');
  if (
    s.pending !== null &&
    (typeof s.pending !== 'object' || !s.pending || !Number.isSafeInteger(s.pending.turn))
  )
    throw Error('Invalid pending scene');
  validateLife(s);
  for (const i of s.inventory)
    if (
      !Number.isSafeInteger(i.qty) ||
      i.qty <= 0 ||
      !Number.isSafeInteger(i.value) ||
      i.value < 0 ||
      typeof i.id !== 'string'
    )
      throw Error('Invalid inventory');
  for (const p of s.people)
    if (typeof p.name !== 'string' || !Number.isFinite(p.trust) || p.trust < 0 || p.trust > 100)
      throw Error('Invalid relationship');
  for (const b of s.businesses)
    for (const k of ['invested', 'revenue', 'costs', 'stock'])
      if (!Number.isSafeInteger(b[k]) || b[k] < 0) throw Error('Invalid business');
  return true;
}
export function context(s, attempt = '') {
  const relevant = (list) =>
    [
      ...list.filter((x) => attempt.toLowerCase().includes(x.name.toLowerCase())),
      ...list.filter((x) => x.placeId === s.placeId),
      ...list.slice(-5),
    ]
      .filter((x, i, a) => a.indexOf(x) === i)
      .slice(0, 12);
  return {
    location: s.location,
    area: { ...here(s), sites: here(s).sites.slice(-15) },
    date: dateAt(s.elapsed),
    clock: clock(s),
    day: day(s),
    minutesLeft: s.checkpoint - s.elapsed,
    player: { ...s.player, history: s.player.history.slice(-3), skills: s.player.skills.slice(-20) },
    cashCents: s.cash,
    debtCents: s.debt,
    netWorth: worth(s),
    bank: s.accounts.bank,
    savings: s.accounts.savings,
    needs: s.needs,
    reputation: s.reputation,
    marketAccessible: s.market,
    sheltered: s.sheltered,
    inventory: relevant(s.inventory),
    relationships: relevant(s.people).map((p) => ({ ...p, memories: p.memories.slice(-4) })),
    businesses: relevant(s.businesses).map((b) => ({
      ...b,
      employees: b.employees.slice(-12),
      contracts: b.contracts.slice(-5),
      balance: s.accounts[b.account],
    })),
    properties: relevant(s.assets),
    jobs: s.jobs.slice(-10),
    bills: s.bills.filter((x) => x.active).slice(-10),
    loans: s.loans.filter((x) => x.balance),
    summary: s.summaries.slice(-3),
    worldFacts: s.memories.filter((x) => x.kind === 'world').slice(-15),
    // Keep continuity without handing the narrator whole paragraphs to repeat.
    recentEvents: s.journal.slice(-6).map((e) => ({
      turn: e.turn,
      title: e.title,
      effects: e.effects.slice(0, 5),
    })),
    lastExchange: {
      pastAction: s.journal.at(-1)?.action,
      npcReplies: npcDialogue(s, s.journal.at(-1)?.dialogue ?? [])
        .slice(-2)
        .map((d) => ({ speaker: d.speaker, text: d.text.slice(0, 350) })),
    },
    recentTransactions: s.ledger.slice(-6),
  };
}
export function applyNarration(original, data) {
  if (!data || typeof data.narrative !== 'string' || data.narrative.trim().length < 5)
    throw Error('Narrator returned an invalid scene.');
  const s = clone(original),
    e = s.journal.at(-1);
  if (!s.pending || e.turn !== s.pending.turn) throw Error('No pending scene');
  e.narrative = clean(data.narrative, 6000);
  e.title = clean(data.title || e.title, 80);
  e.dialogue = Array.isArray(data.dialogue)
    ? npcDialogue(
        s,
        data.dialogue
          .slice(0, 5)
          .map((x) => ({ speaker: clean(x.speaker, 60), text: clean(x.text, 1000) })),
      )
    : [];
  checkVoice(s, { ...e, memory: data.memory });
  e.source = 'AI narrator';
  if (typeof data.memory === 'string' && data.memory.trim()) {
    s.memories.push({ turn: s.turn, kind: 'world', fact: clean(data.memory, 500) });
  }
  s.pending = null;
  return s;
}
