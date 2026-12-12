import { assertState, money } from './engine.js';
import { bound, check, integer, transact, post, exchange, DAY } from './accounts.js';
import { guard, finish, practice, person, connect, setupFirm, profile } from './life.js';
import { prices, here, visit, hash, BIOMES } from './places.js';
import { advance, produce, purchaseInputs, workShift, borrow, repay } from './calendar.js';

function name(x) {
  check(typeof x === 'string' && x.trim() && x.length <= 100, 'Enter a name of up to 100 characters.');
  return x.trim();
}
function find(rows, id) {
  const x = rows.find((item) => item.id === id);
  check(x, 'That record does not exist.');
  return x;
}
export const propertyPrice = (s) => prices(s).bed * 65;
export const basePay = (s) => Math.round(prices(s).wage * 1.2);
function recruit(s, role) {
  const names = [
    'Mika',
    'Sol',
    'Dani',
    'Leila',
    'Nico',
    'Jules',
    'Ira',
    'Ren',
    'Amal',
    'Isa',
    'Teo',
    'Mina',
  ];
  const i = hash(role + s.seed + s.turn);
  const p = person(s, {
    id: 'contact-' + s.turn,
    name: names[i % names.length] + ' ' + String.fromCharCode(65 + (i % 26)) + '.',
    trust: 5,
    role,
    notes: 'Met at ' + s.location.landmark + '.',
  });
  s.people.push(p);
  return p;
}
function recurring(s, title, amount, interval, kind = 'bill') {
  integer(amount, 1, 100000000);
  integer(interval, 1, 365);
  check(
    !s.bills.some((x) => x.active && x.name === title && x.placeId === s.placeId),
    'This agreement is already active.',
  );
  transact(s, -amount, title, 'Recurring expense');
  s.bills.push({
    id: 'bill-' + s.turn,
    name: title,
    kind,
    placeId: s.placeId,
    amount,
    interval,
    due: s.dayCount + interval,
    active: true,
  });
}
function employment(s, r) {
  const local = here(s);
  if (r.type === 'apply') {
    check(s.market, 'Find an employer first.');
    const role = name(r.role);
    check(
      !s.jobs.some(
        (x) =>
          x.role === role && x.placeId === s.placeId && ['applied', 'offer', 'employed'].includes(x.status),
      ),
      'You already have a position or application in progress.',
    );
    const manager = recruit(s, 'Hiring manager');
    const credential = /doctor|engineer|pilot|lawyer|specialist|surgeon/i.test(role);
    const employer = local.district + ' Cooperative';
    s.jobs.push({
      id: 'job-' + s.turn,
      contact: manager.id,
      placeId: s.placeId,
      role,
      employer,
      duties: 'Complete ' + role + ' assignments and report to ' + manager.name,
      requirement: credential ? role : 'None',
      schedule: '5 shifts per week · flexible start',
      hours: 6,
      startWage: basePay(s) * (credential ? 2 : 1),
      wage: basePay(s) * (credential ? 2 : 1),
      status: 'applied',
      performance: 50,
      missed: 0,
      shifts: 0,
      lastShift: -1,
      negotiated: false,
    });
    return [
      30,
      manager.name +
        ' accepts your application for ' +
        role +
        ' at ' +
        employer +
        '. An interview is the next step.',
    ];
  }
  const j = find(s.jobs, r.id),
    manager = find(s.people, j.contact);
  check(j.placeId === s.placeId || r.type === 'resign', 'Travel to the employer first.');
  if (r.type === 'interview') {
    check(j.status === 'applied', 'There is no pending interview.');
    const eligible = j.requirement === 'None' || s.player.qualifications.includes(j.requirement);
    const score = s.player.attributes.charisma + s.reputation + manager.trust + local.economy.demand - 100;
    j.status = eligible && score >= 30 ? 'offer' : 'rejected';
    return [
      45,
      j.status === 'offer'
        ? manager.name + ' offers ' + money(j.wage) + ' per hour for six-hour shifts.'
        : eligible
          ? 'The employer passed on your application. Demand and reputation affect hiring.'
          : 'The employer requires training in ' + j.requirement + '.',
    ];
  }
  if (r.type === 'negotiate') {
    check(j.status === 'offer' && !j.negotiated, 'Negotiation is unavailable.');
    j.negotiated = true;
    const raise = s.player.attributes.negotiation + manager.trust + s.reputation >= 45;
    if (raise) j.wage = Math.round(j.wage * 1.08);
    practice(s, 'Negotiation', 0.5);
    return [30, raise ? 'The revised offer is ' + money(j.wage) + '/hour.' : 'The initial offer stands.'];
  }
  if (r.type === 'accept' || r.type === 'decline') {
    check(j.status === 'offer', 'An offer is required.');
    j.status = r.type === 'accept' ? 'employed' : 'declined';
    if (j.status === 'employed') {
      manager.ties.push('Manager');
      connect(s, manager, 'Signed a contract for ' + j.role);
    }
    return [10, 'The ' + j.role + ' position is now ' + j.status + '.'];
  }
  if (r.type === 'resign') {
    check(j.status === 'employed', 'No active position.');
    j.status = 'resigned';
    manager.ties = manager.ties.filter((x) => x !== 'Manager');
    return [20, 'You leave ' + j.employer + '.'];
  }
  const net = workShift(s, j);
  return [j.hours * 60, 'You complete a shift as ' + j.role + '. Take-home pay is ' + money(net) + '.'];
}
function venture(s, r) {
  if (r.type === 'acquire') {
    const local = here(s),
      offer = local.listing;
    check(s.market && offer, 'No available local acquisition.');
    const b = setupFirm(s, {
      id: 'business-' + s.turn,
      name: offer.name,
      kind: offer.kind,
      invested: offer.cost,
      stock: offer.stock,
      revenue: 0,
      costs: 0,
      partnership: false,
    });
    transact(s, -offer.cost, 'Acquired ' + offer.name, 'Business investment', b.id);
    b.reputation = 25;
    b.capacity = 10;
    s.businesses.push(b);
    local.listing = null;
    local.economy.competition = bound(local.economy.competition - 1, 1, 12);
    return [180, 'You acquire ' + b.name + ', its equipment and ' + b.stock + ' units of stock.'];
  }
  if (r.type === 'found') {
    check(s.market, 'You need access to trade.');
    const kind = name(r.kind),
      title = name(r.name);
    check(!s.businesses.some((x) => x.name === title && !x.closed), 'That company name is in use.');
    const capital = prices(s).seed;
    const b = {
      id: 'business-' + s.turn,
      name: title,
      kind,
      invested: capital,
      stock: 0,
      revenue: 0,
      costs: 0,
      partnership: false,
    };
    transact(s, -capital, title + ' · equipment', 'Business investment', b.id);
    setupFirm(s, b, {
      product: name(r.product || kind),
      input: name(r.input || 'Materials'),
      supplier: name(r.supplier || 'Local supply house'),
    });
    s.businesses.push(b);
    return [
      120,
      title +
        ' is registered. Equipment cost ' +
        money(capital) +
        '. Fund the operating account and purchase inputs before opening.',
    ];
  }
  const b = find(s.businesses, r.id);
  check(!b.closed && b.owner === 'player', 'This venture is no longer yours.');
  const funds = s.accounts[b.account];
  if (r.type === 'credit') {
    check(!b.liability, 'Finish repaying the current business loan first.');
    const amount = integer(r.amount, 1, Math.floor(b.invested * 0.8) + Math.floor(b.revenue * 0.1));
    check(s.credit >= 35, 'The bank declined your credit application.');
    post(
      s,
      'world:commercial bank',
      b.account,
      amount,
      b.name + ' · credit line',
      'Business liability',
      b.id,
    );
    b.liability = amount;
    b.payment = Math.ceil(amount / 6);
    b.creditRate = find(s.places, b.placeId).economy.credit * 10;
    b.creditDue = s.dayCount + 30;
    b.missed = 0;
    return [
      30,
      'The bank advances ' +
        money(amount) +
        ' against business assets. Six installments are due at 30-day intervals.',
    ];
  }
  if (r.type === 'settle') {
    check(b.liability, 'No commercial loan is outstanding.');
    post(
      s,
      b.account,
      'world:commercial bank',
      b.liability,
      b.name + ' · payoff',
      'Business liability',
      b.id,
    );
    b.liability = 0;
    b.missed = 0;
    return [5, 'The company clears its outstanding balance.'];
  }
  if (['fund', 'draw'].includes(r.type)) {
    if (r.type === 'draw')
      check(funds - r.amount >= b.liability, 'Keep enough cash to cover business debt.');
    const deposit = r.type === 'fund';
    post(
      s,
      deposit ? 'cash' : b.account,
      deposit ? b.account : 'cash',
      integer(r.amount, 1),
      b.name,
      'Transfer',
      b.id,
    );
    return [5, b.name + ' now holds ' + money(s.accounts[b.account]) + '.'];
  }
  if (r.type === 'stock') {
    purchaseInputs(s, b, r.units);
    return [20, b.supplier + ' delivered ' + r.units + ' units of ' + b.input + '.'];
  }
  if (r.type === 'price') {
    b.price = integer(r.amount, 1, 10000000);
    return [5, b.product + ' now sells for ' + money(b.price) + '.'];
  }
  if (r.type === 'produce') {
    const units = produce(s, b);
    practice(s, b.kind, 3);
    return [
      180,
      'You made and sold ' + units + ' units of ' + b.product + ' for ' + money(units * b.price) + '.',
    ];
  }
  if (r.type === 'hire') {
    check(s.placeId === b.placeId, 'Travel to the workplace first.');
    const salary = integer(r.salary, Math.round(prices(s).wage * 0.8), 1000000);
    check(funds >= salary, 'Set aside the first wage in the operating account.');
    const role = name(r.role),
      p = r.personId ? find(s.people, r.personId) : recruit(s, role);
    check(
      p.age >= 18 && p.alive && p.placeId === s.placeId && !p.ties.includes('Employee'),
      'This person cannot join the team.',
    );
    p.ties.push('Employee');
    p.role = role;
    connect(s, p, 'Employed by ' + b.name + ' at ' + money(salary) + ' per shift.');
    b.employees.push({
      id: p.id,
      role,
      salary,
      paid: 0,
      active: true,
      schedule: 'Daily when delegated',
      responsibility: 'Make and sell ' + b.product,
    });
    return [60, p.name + ' joins as ' + role + '. Delegate operations to schedule daily paid shifts.'];
  }
  if (r.type === 'dismiss') {
    const x = b.employees.find((x) => x.id === r.personId && x.active);
    check(x, 'No active employee.');
    x.active = false;
    const p = find(s.people, x.id);
    p.ties = p.ties.filter((t) => t !== 'Employee');
    connect(s, p, 'Dismissed from ' + b.name, -10);
    if (!b.employees.some((x) => x.active)) b.delegated = false;
    return [20, 'The contract with ' + p.name + ' ends.'];
  }
  if (r.type === 'distribute') {
    b.distribute = !b.distribute;
    return [
      5,
      b.distribute
        ? 'Weekly owner draws enabled. Three shifts of working capital stay in reserve.'
        : 'Weekly draws paused.',
    ];
  }
  if (r.type === 'delegate') {
    check(
      b.employees.some((x) => x.active),
      'Hire a worker first.',
    );
    b.delegated = !b.delegated;
    return [
      10,
      b.delegated
        ? 'The team will draw wages, reorder supplies and sell at each dawn.'
        : 'Scheduled shifts are paused.',
    ];
  }
  if (r.type === 'expand' || r.type === 'promote') {
    const expand = r.type === 'expand',
      cost = b.unitCost * (expand ? 30 : 5);
    post(
      s,
      b.account,
      'world:vendor',
      cost,
      expand ? 'New equipment' : 'Advertising',
      expand ? 'Business investment' : 'Marketing expense',
      b.id,
    );
    if (expand) {
      b.capacity += 5;
      b.invested += cost;
      b.equipment = 'Expanded workshop';
    } else {
      b.marketing = bound(b.marketing + 30);
      b.costs += cost;
    }
    return [
      60,
      expand
        ? 'Daily capacity increased to ' + b.capacity + '.'
        : 'The campaign increases demand while it runs.',
    ];
  }
  if (r.type === 'sellFirm' || r.type === 'closeFirm') {
    check(b.liability === 0, 'Settle commercial debt before selling or closing.');
    const sale = r.type === 'sellFirm',
      value = Math.floor(b.invested * (sale ? 0.75 : 0.3) + b.stock * b.unitCost * 0.5);
    if (value) transact(s, value, b.name + ' · asset disposal', 'Asset disposal', b.id);
    if (funds) post(s, b.account, 'cash', funds, b.name + ' · distribution', 'Transfer', b.id);
    for (const x of b.employees.filter((x) => x.active)) {
      const p = find(s.people, x.id);
      p.ties = p.ties.filter((t) => t !== 'Employee');
      x.active = false;
    }
    b.owner = sale ? 'sold' : 'closed';
    b.closed = true;
    b.delegated = false;
    return [120, b.name + ' was ' + b.owner + '. You recover ' + money(value + funds) + '.'];
  }
  throw Error('Unsupported business operation.');
}
function social(s, r) {
  const p = find(s.people, r.id);
  check(p.alive && p.placeId === s.placeId, 'This person is unavailable.');
  if (r.type === 'visit') {
    p.trust = bound(p.trust + 6);
    connect(s, p, 'Spent time together at ' + s.location.landmark, 7);
    return [45, p.name + ' talks about ' + p.ambition + '. You understand each other a little better.'];
  }
  if (r.type === 'adopt') {
    check(
      p.ties.includes('Spouse') && s.sheltered && s.player.age >= 21,
      'A shared home and an adult spouse are required.',
    );
    transact(s, -10000, 'Family arrangements', 'Living expense');
    const child = recruit(s, 'Child');
    child.name = name(r.name);
    child.age = 0;
    child.ties = ['Child'];
    child.trust = 80;
    child.ambition = 'Learning about the world';
    child.schedule = 'At home';
    connect(s, p, 'Welcomed ' + child.name + ' into the family.');
    return [180, child.name + ' joins your household.'];
  }
  const tie = r.tie;
  const gates = { Friend: 20, Mentor: 30, Partner: 35, Romance: 45, Spouse: 65, Rival: 0 };
  check(Object.hasOwn(gates, tie) && !p.ties.includes(tie), 'Choose a new relationship.');
  check(p.trust >= gates[tie] || tie === 'Rival', 'Trust is too low for this step.');
  if (['Romance', 'Spouse'].includes(tie)) {
    check(
      p.age >= 18 && !p.ties.includes('Child') && p.bonds.affection >= 35,
      'A mutual adult relationship is required.',
    );
    if (tie === 'Spouse')
      check(
        p.ties.includes('Romance') && !s.people.some((x) => x.alive && x.ties.includes('Spouse')),
        'Marriage requires a current romance and no existing spouse.',
      );
    p.bonds.attraction = bound(p.bonds.attraction + 25);
  }
  if (tie === 'Partner') {
    const firm = find(s.businesses, r.businessId);
    check(!firm.closed && firm.placeId === p.placeId, 'Select a local business.');
    firm.partnerId = p.id;
    firm.partnership = true;
    firm.contracts.push({ person: p.id, role: 'Referrals', at: s.elapsed });
  }
  if (tie === 'Mentor') practice(s, p.role, 3);
  if (tie === 'Rival') {
    p.trust = 0;
    p.bonds.fear = bound(p.bonds.fear + 10);
  }
  p.ties.push(tie);
  connect(s, p, 'Relationship changed to ' + tie, tie === 'Rival' ? -20 : 5);
  return [60, p.name + ' · ' + tie + ' relationship established.'];
}
function act(s, r) {
  const area = here(s),
    cost = prices(s);
  switch (r.type) {
    case 'apply':
    case 'interview':
    case 'negotiate':
    case 'accept':
    case 'decline':
    case 'resign':
    case 'shift':
      return employment(s, r);
    case 'acquire':
    case 'credit':
    case 'settle':
    case 'found':
    case 'fund':
    case 'draw':
    case 'stock':
    case 'hire':
    case 'dismiss':
    case 'produce':
    case 'price':
    case 'distribute':
    case 'delegate':
    case 'promote':
    case 'expand':
    case 'sellFirm':
    case 'closeFirm':
      return venture(s, r);
    case 'visit':
    case 'bond':
    case 'adopt':
      return social(s, r);
    case 'advance':
      return [integer(r.minutes, 1, 3660 * DAY), 'Time passes.'];
    case 'routine': {
      check(['work', 'care', 'social'].includes(r.key), 'Unknown routine.');
      s.routine[r.key] = !s.routine[r.key];
      return [1, r.key + ' routine ' + (s.routine[r.key] ? 'enabled.' : 'disabled.')];
    }
    case 'travel': {
      const dest = r.id ? find(s.places, r.id) : { name: name(r.name), biome: r.biome };
      check(Object.hasOwn(BIOMES, dest.biome), 'Select an environment.');
      check(s.location.name.toLowerCase() !== dest.name.toLowerCase(), 'Already here.');
      const fare = cost.wage * 4;
      transact(s, -fare, 'Passage to ' + dest.name, 'Travel expense');
      visit(s, dest);
      return [
        480,
        'After a day on the road you arrive at ' + s.location.landmark + ' in ' + dest.name + '.',
      ];
    }
    case 'walk': {
      const place = name(r.name);
      check([...cost.spots, ...area.sites].includes(place), 'Unknown local place.');
      s.location.landmark = place;
      return [30, 'You reach ' + place + '. ' + s.weather + '.'];
    }
    case 'study': {
      const subject = name(r.subject);
      check(s.market, 'Find a school first.');
      transact(s, -cost.wage * 2, 'Course · ' + subject, 'Education expense');
      practice(s, subject, 4);
      if (!s.player.qualifications.includes(subject)) s.player.qualifications.push(subject);
      s.player.attributes.intelligence = bound(s.player.attributes.intelligence + 1);
      return [240, 'You complete a practical course in ' + subject + '.'];
    }
    case 'wash':
      s.needs.hygiene = 100;
      s.needs.comfort = bound(s.needs.comfort + 10);
      return [20, 'You wash and straighten your clothes.'];
    case 'exercise':
      s.player.attributes.strength = bound(s.player.attributes.strength + 1);
      s.needs.energy = bound(s.needs.energy - 10);
      s.needs.condition = bound(s.needs.condition + 6);
      return [60, 'An hour of exercise leaves you tired but stronger.'];
    case 'clinic': {
      check(s.market, 'No clinic is nearby.');
      const insured = s.bills.some((x) => x.active && x.kind === 'insurance');
      transact(s, -cost.wage * (insured ? 1 : 5), 'Clinic visit', 'Healthcare expense');
      s.needs.health = 100;
      s.player.conditions = [];
      return [60, 'The clinic treats you and clears your current condition.'];
    }
    case 'council': {
      check(s.market, 'No council is within reach.');
      s.standing.civic = bound(s.standing.civic + 5);
      s.reputation = bound(s.reputation + 3, -100, 100);
      return [120, 'You speak at the district council and volunteer on a local committee.'];
    }
    case 'dispute': {
      check(
        s.legal.some((x) => x.open),
        'There is no active case.',
      );
      const x = s.legal.find((x) => x.open);
      transact(s, -x.fine, 'Civil settlement', 'Legal expense');
      x.open = false;
      return [90, 'The dispute is settled.'];
    }
    case 'violation': {
      s.legal.push({ at: s.elapsed, open: true, fine: cost.wage * 3, placeId: s.placeId });
      s.reputation = bound(s.reputation - 12, -100, 100);
      s.credit = bound(s.credit - 5);
      return [60, 'A local ordinance violation is recorded. The district issues a fine.'];
    }
    case 'transfer': {
      check(
        [r.from, r.to].every((x) => ['cash', 'bank', 'savings'].includes(x)),
        'Personal accounts only.',
      );
      post(s, r.from, r.to, r.amount, 'Personal transfer', 'Transfer');
      return [5, money(r.amount) + ' moved from ' + r.from + ' to ' + r.to + '.'];
    }
    case 'budget':
      s.budget = integer(r.amount);
      return [1, 'Monthly spending target set to ' + money(s.budget) + '.'];
    case 'exchange':
      exchange(s, area.currency, integer(r.amount, 1), r.buy === true);
      return [10, 'Foreign currency exchanged at the local game rate.'];
    case 'loan':
      borrow(s, r.amount, r.personId ? 'person:' + r.personId : 'world:credit');
      return [30, 'You borrow ' + money(r.amount) + '. Interest and repayment are due every 30 days.'];
    case 'repay':
      repay(s, r.amount);
      return [5, 'You repay ' + money(r.amount) + '.'];
    case 'bill':
      recurring(s, name(r.name), r.amount, r.interval);
      return [5, 'The first payment has cleared.'];
    case 'rent':
    case 'insurance': {
      check(s.market, 'No local provider.');
      const rent = r.type === 'rent';
      recurring(
        s,
        rent ? 'Room · ' + s.location.name : 'Health coverage',
        rent ? cost.bed * 3 : cost.wage,
        30,
        r.type,
      );
      if (rent) s.sheltered = true;
      return [
        30,
        rent
          ? 'You rent a room for 30 days, renewing automatically.'
          : 'Health coverage is active. Clinic visits cost less.',
      ];
    }
    case 'cancelBill': {
      const bill = find(s.bills, r.id);
      check(bill.active, 'Already stopped.');
      bill.active = false;
      if (bill.kind === 'rent') {
        find(s.places, bill.placeId).sheltered = false;
        if (bill.placeId === s.placeId) s.sheltered = false;
      }
      return [5, 'Ended ' + bill.name + '.'];
    }
    case 'buyProperty': {
      check(s.market, 'No local property market.');
      const value = propertyPrice(s),
        id = 'asset-' + s.turn,
        title = name(r.name);
      transact(s, -value, title, 'Asset purchase', id);
      s.assets.push({
        id,
        name: title,
        owner: 'player',
        placeId: s.placeId,
        value,
        cost: value,
        maintenance: cost.bed,
        rent: cost.bed * 3,
        condition: 100,
        rented: false,
        acquired: s.elapsed,
        liability: 0,
      });
      s.sheltered = true;
      return [90, 'Title to ' + title + ' passes to you. You can live here or let it to a tenant.'];
    }
    case 'let':
    case 'sellProperty': {
      const a = find(s.assets, r.id);
      check(a.owner === 'player', 'You no longer own this property.');
      if (r.type === 'let') {
        check(a.condition >= 40, 'The property needs repair.');
        a.rented = !a.rented;
      } else {
        transact(s, a.value, a.name + ' · sale', 'Asset disposal', a.id);
        a.owner = 'sold';
        a.rented = false;
      }
      if (a.placeId === s.placeId)
        s.sheltered =
          s.assets.some((x) => x.owner === 'player' && !x.rented && x.placeId === s.placeId) ||
          s.bills.some((x) => x.kind === 'rent' && x.active && x.placeId === s.placeId);
      return [
        30,
        a.name +
          (a.owner === 'sold'
            ? ' sold.'
            : a.rented
              ? ' now has a tenant.'
              : ' is ready for you to occupy.'),
      ];
    }
    case 'invest':
    case 'divest': {
      const qty = integer(r.units, 1, 100000),
        buy = r.type === 'invest';
      check(buy || qty <= s.shares, 'Insufficient holdings.');
      transact(s, qty * s.indexPrice * (buy ? -1 : 1), 'Market index', 'Securities trade');
      s.shares += buy ? qty : -qty;
      return [5, 'You now hold ' + s.shares + ' units of the local market index.'];
    }
    case 'successor': {
      check(s.needs.health === 0, 'Your current life is still active.');
      const heir = r.id ? find(s.people, r.id) : null;
      check(
        !heir || (heir.alive && heir.age >= 18 && heir.ties.includes('Child')),
        'Choose an adult heir.',
      );
      s.ancestors.push({ player: s.player, at: s.elapsed });
      s.generation++;
      s.player = profile({
        name: heir?.name || name(r.name),
        age: heir?.age || 22,
        background: 'Estate successor',
      });
      for (const j of s.jobs) if (j.status === 'employed') j.status = 'ended';
      for (const p of s.people) {
        p.trust = Math.floor(p.trust / 2);
        p.ties = p.ties.filter((x) => x === 'Employee');
      }
      if (heir) {
        heir.alive = false;
        heir.role = 'Succeeded to estate';
      }
      for (const k in s.needs) s.needs[k] = ['stress', 'loneliness'].includes(k) ? 10 : 80;
      return [1, s.player.name + ' takes responsibility for the estate and its obligations.'];
    }
    default:
      throw Error('Unsupported operation.');
  }
}
export function manage(original, r, scene = null) {
  assertState(original);
  guard(original, r);
  check(original.needs.health > 0 || r.type === 'successor', 'Choose a successor or start another life.');
  const s = structuredClone(original);
  s.turn++;
  s.pending = null;
  s.suggestions = [];
  const [minutes, result] = act(s, r);
  const actual = advance(s, minutes, r.type === 'advance' && r.automate !== false, r.type);
  const effects = [actual + ' min elapsed', money(s.cash - original.cash) + ' cash change'];
  const summary =
    r.type === 'advance'
      ? 'Advanced ' +
        Math.floor(actual / DAY) +
        ' days and ' +
        Math.round(((actual % DAY) / 60) * 10) / 10 +
        ' hours.'
      : result;
  const narrative = [scene?.intro, summary, s.interruption].filter(Boolean).join('\n\n');
  s.journal.push({
    turn: s.turn,
    time: original.elapsed,
    end: s.elapsed,
    action: scene?.action || r.type,
    type: r.type,
    title: scene?.title || r.type.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
    narrative,
    dialogue: scene?.dialogue || [],
    effects,
    source: scene ? 'AI narrator · verified operation' : 'Simulation',
  });
  finish(original, s, r);
  assertState(s);
  return s;
}
