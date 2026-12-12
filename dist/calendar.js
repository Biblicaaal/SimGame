import { DAY, check, integer, post, transact, bound, worth, dateAt } from './accounts.js';
import { prices, here, hash, localFirm } from './places.js';
import { wellness, practice, connect } from './life.js';
export const dollars = (c) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(c / 100);
export function notify(s, text, critical = false) {
  s.alerts.push({ at: s.elapsed, text, critical });
  if (critical) s.interruption = text;
}
export function borrow(s, amount, lender = 'world:credit', daily = false) {
  integer(amount, 1);
  check(!s.debt, 'Clear your existing loan first.');
  const p = s.people.find((x) => 'person:' + x.id === lender);
  if (p)
    check(
      p.trust >= 20 && p.alive && amount <= Math.min(s.accounts[lender], p.trust * 150),
      'This contact cannot lend that much.',
    );
  else check(lender === 'world:credit' && amount <= s.credit * 200, 'Credit limit exceeded.');
  const rate = daily ? 500 : here(s).economy.credit * 10;
  const period = daily ? 1 : 30;
  s.loans.push({
    id: 'loan-' + s.turn + '-' + s.loans.length,
    balance: amount,
    lender,
    rate,
    period,
    principal: amount,
    due: s.dayCount + period,
  });
  transact(
    s,
    amount,
    p ? p.name + ' · personal loan' : 'Credit agreement',
    'Loan liability',
    p?.id,
    lender,
  );
  s.debt += amount;
  if (p) connect(s, p, 'Lent ' + dollars(amount) + ' to ' + s.player.name);
}
export function repay(s, amount) {
  integer(amount, 1, s.debt);
  const loan = s.loans.find((x) => x.balance > 0);
  transact(s, -amount, 'Principal and interest', 'Loan liability', loan.id, loan.lender);
  loan.balance -= amount;
  s.debt -= amount;
  if (!s.debt) s.credit = bound(s.credit + 4);
  const p = s.people.find((x) => 'person:' + x.id === loan.lender);
  if (p) {
    p.trust = bound(p.trust + 5);
    p.bonds.reliability = bound(p.bonds.reliability + 8);
    connect(s, p, 'Received ' + dollars(amount) + ' in repayment.');
  }
}
export function workShift(s, job) {
  check(job.status === 'employed' && job.placeId === s.placeId, 'No active local contract.');
  check(job.lastShift !== s.dayCount, 'Shift already completed today.');
  check(s.needs.energy >= 20 && s.needs.health > 15, 'Rest before working.');
  const gross = job.wage * job.hours,
    tax = Math.round((gross * here(s).tax) / 100);
  transact(s, gross, job.employer + ' · ' + job.role, 'Salary income', job.id);
  if (tax) transact(s, -tax, 'Payroll withholding', 'Tax expense', job.id);
  job.shifts++;
  job.lastShift = s.dayCount;
  job.missed = 0;
  job.performance = bound(job.performance + (s.needs.stress > 85 ? -5 : 4));
  practice(s, job.role, job.hours);
  const manager = s.people.find((p) => p.id === job.contact);
  manager.bonds.professional = bound(manager.bonds.professional + 3);
  manager.bonds.reliability = bound(manager.bonds.reliability + 2);
  if (job.shifts % 20 === 0 && job.performance >= 75) {
    const ceiling = Math.round(
      ((job.startWage * here(s).economy.prices) / 100) * (1 + Math.log1p(job.shifts / 80) * 0.55),
    );
    const raised = Math.min(ceiling, Math.round(job.wage * 1.05));
    if (raised > job.wage) {
      job.wage = raised;
      job.performance = 55;
      notify(s, 'Promotion at ' + job.employer + ' to ' + dollars(job.wage) + '/hour.');
    }
  }
  if (job.performance < 15) {
    job.status = 'dismissed';
    notify(s, 'Dismissed by ' + job.employer, true);
  }
  return gross - tax;
}
export function purchaseInputs(s, b, units) {
  integer(units, 1, 10000);
  const local = s.places.find((x) => x.id === b.placeId);
  const total = Math.ceil((units * b.unitCost * local.economy.prices) / local.economy.supply);
  post(s, b.account, 'world:supplier', total, b.supplier + ' · ' + b.input, 'Supply expense', b.id);
  b.stock += units;
  b.costs += total;
}
export function produce(s, b, auto = false) {
  check(b.owner === 'player' && !b.closed, 'You do not own this business.');
  check(auto || b.placeId === s.placeId, 'Travel to your business first.');
  const local = s.places.find((x) => x.id === b.placeId),
    e = local.economy;
  const workers = b.employees.filter((x) => x.active);
  const capacity = Math.min(b.capacity, (auto ? workers.length : 1) * 5);
  check(capacity > 0, 'Hire an employee before delegating.');
  if (auto) {
    const payroll = workers.reduce((n, x) => n + x.salary, 0);
    check(s.accounts[b.account] >= payroll, 'Payroll is due. Fund the business account.');
    for (const emp of workers) {
      const p = s.people.find((x) => x.id === emp.id);
      post(s, b.account, 'person:' + p.id, emp.salary, b.name + ' · ' + p.name, 'Payroll expense', b.id);
      b.costs += emp.salary;
      emp.paid += emp.salary;
      p.bonds.loyalty = bound(p.bonds.loyalty + 1);
    }
    if (b.stock < capacity) purchaseInputs(s, b, capacity - b.stock);
  }
  const demand = Math.max(
    0,
    Math.floor(
      ((((8 + b.reputation / 20 + b.marketing / 10 + (b.partnership ? 1 : 0)) * e.demand) / 100) *
        ((b.unitCost * 4) / b.price) *
        (e.technology / 100)) /
        (1 + e.competition * 0.1),
    ),
  );
  const units = Math.min(b.stock, capacity, demand);
  if (!units && !auto) throw Error('No sales. Check stock and pricing.');
  const revenue = units * b.price;
  if (revenue)
    post(s, 'world:customers', b.account, revenue, b.name + ' · ' + b.product, 'Business income', b.id);
  b.sold += units;
  b.produced += units;
  b.stock -= units;
  b.revenue += revenue;
  b.days++;
  b.reputation = bound(b.reputation + (units ? 1 : -1));
  b.marketing = bound(b.marketing - 1);
  s.standing.industry = bound(s.standing.industry + (units ? 1 : -1));
  return units;
}
function household(s) {
  const b = prices(s),
    n = s.needs;
  let cost = 0;
  for (const [id, price] of [
    ['ration', b.food],
    ['bottle', b.water],
  ]) {
    const item = s.inventory.find((x) => x.id === id);
    if (!item) cost += price;
  }
  if ((!s.market && cost) || s.cash < cost) {
    notify(s, 'Supplies are running low. Arrange food and water.', true);
    return false;
  }
  if (cost) transact(s, -cost, 'Daily food and water', 'Living expense');
  for (const i of s.inventory) if (['ration', 'bottle'].includes(i.id)) i.qty--;
  s.inventory = s.inventory.filter((i) => i.qty > 0);
  Object.assign(n, {
    food: 78,
    water: 82,
    sleep: 90,
    hygiene: 80,
    energy: 84,
    condition: bound(n.condition + 1),
    health: bound(n.health + (s.sheltered ? 2 : s.market ? 0 : -8)),
    security: bound(n.security + (s.sheltered ? 2 : -1)),
    stress: bound(n.stress + (s.debt ? 1 : -1)),
    loneliness: bound(n.loneliness + 1),
    social: bound(n.social - 1),
  });
  n.happiness = bound(n.happiness + (n.loneliness > 70 ? -1 : n.social > 50 ? 1 : 0));
  n.motivation = bound(n.motivation + (n.happiness < 25 ? -1 : 1));
  n.comfort = bound(n.comfort + (s.sheltered ? 2 : -1));
  return true;
}
function month(s) {
  const d = s.dayCount;
  for (const p of s.places) {
    const e = p.economy,
      i = hash(p.name + d + s.seed);
    e.growth = (i % 11) - 5;
    e.prices = bound(e.prices + 1 + (i % 3) - 1, 70, 300);
    e.supply = 80 + (i % 41);
    e.demand = 100 + e.growth * 5;
    e.technology = bound(e.technology + 1, 100, 160);
    if (p.market && (!p.listing || i % 3 === 0)) {
      p.listing = localFirm(p, d);
      if (p.id === s.placeId)
        notify(s, p.listing.name + ' is for sale at ' + dollars(p.listing.cost) + '.');
    }
    e.competition = bound(e.competition + (i % 3) - 1, 1, 12);
    e.credit = bound(e.credit + Math.sign(e.growth), 2, 18);
  }
  for (const currency in s.fx)
    if (currency !== 'USD')
      s.fx[currency] = bound(s.fx[currency] + (hash(currency + d) % 7) - 3, 10, 100000);
  const e = here(s).economy;
  s.indexPrice = bound(Math.round(s.indexPrice * (1 + e.growth / 100)), 100, 10000000);
  const interest = Math.floor((s.accounts.savings * e.credit) / 2400);
  if (interest) post(s, 'world:bank', 'savings', interest, 'Savings interest', 'Interest income');
  for (const a of s.assets.filter((x) => x.owner === 'player')) {
    if (a.rented) transact(s, a.rent, a.name + ' · tenant payment', 'Rental income', a.id);
    if (s.cash >= a.maintenance)
      transact(s, -a.maintenance, a.name + ' · upkeep', 'Maintenance expense', a.id);
    else {
      a.condition = bound(a.condition - 10);
      notify(s, 'Maintenance missed at ' + a.name, true);
    }
    a.value = Math.max(1, Math.round(a.value * (1 + (a.condition < 70 ? -3 : e.growth) / 100)));
    if (a.condition < 40) a.rented = false;
  }
  for (const p of s.people.filter((x) => x.alive)) {
    p.needs.energy = 50 + (hash(p.id + d) % 51);
    p.needs.social = bound(p.needs.social - 3);
    if (s.elapsed - p.lastSeen > 30 * DAY) {
      p.bonds.affection = bound(p.bonds.affection - 2);
      p.trust = bound(p.trust - 1);
    }
    if (s.places.length > 1 && p.age >= 18 && !p.ties.length && hash(p.id + s.seed + d) % 29 === 0) {
      const dest = s.places[(s.places.findIndex((x) => x.id === p.placeId) + 1) % s.places.length];
      p.placeId = dest.id;
      p.memories.push({ at: s.elapsed, note: 'Moved to ' + dest.name + '.' });
      notify(s, p.name + ' relocated to ' + dest.name + '.');
    }
    if (hash(p.id + s.seed + d) % 7 === 0 && p.age >= 18 && !p.ties.length) {
      p.schedule = p.schedule === 'Early shift' ? 'Late shift' : 'Early shift';
      post(
        s,
        'world:employers',
        'person:' + p.id,
        prices(s).wage * 3,
        p.name + ' · side work',
        'Household earnings',
        p.id,
      );
      p.memories.push({ at: s.elapsed, note: 'Changed shifts and found occasional work.' });
    }
  }
  s.history.push({ at: s.elapsed, worth: worth(s) });
  notify(
    s,
    (e.growth < 0 ? 'Local slowdown' : 'Local expansion') +
      ' · demand ' +
      e.demand +
      '% · ' +
      e.competition +
      ' competitors.',
  );
}
function dayEnd(s, automate) {
  const d = ++s.dayCount;
  s.checkpoint += DAY;
  for (const loan of s.loans.filter((x) => x.balance && x.due <= d)) {
    loan.principal ??= loan.balance;
    const charge = Math.round((Math.min(loan.balance, loan.principal) * loan.rate) / 10000);
    loan.balance += charge;
    s.debt += charge;
    loan.due += loan.period;
    notify(s, 'Loan interest ' + dollars(charge) + '. Balance ' + dollars(s.debt) + '.');
    if (loan.period === 1 && d % 30 === 0) {
      loan.period = 30;
      loan.rate = 150;
      loan.due = d + 30;
      notify(s, 'The personal loan converts to monthly installments at 1.5%.');
    }
    if (loan.period === 30) {
      const payment = Math.min(loan.balance, Math.max(100, Math.ceil(loan.balance / 10)));
      if (s.cash >= payment) repay(s, payment);
      else {
        s.credit = bound(s.credit - 5);
        notify(s, 'Loan payment missed.', true);
      }
    }
  }
  for (const bill of s.bills.filter((x) => x.active && x.due <= d)) {
    if (s.cash >= bill.amount) {
      transact(s, -bill.amount, bill.name, 'Recurring expense', bill.id);
      bill.due += bill.interval;
    } else {
      bill.active = false;
      s.credit = bound(s.credit - 4);
      if (bill.kind === 'rent') {
        s.places.find((x) => x.id === bill.placeId).sheltered = false;
        if (bill.placeId === s.placeId) s.sheltered = false;
      }
      notify(s, bill.name + ' could not be paid. Agreement suspended.', true);
    }
  }
  for (const b of s.businesses.filter((x) => x.delegated && !x.closed)) {
    try {
      produce(s, b, true);
      if (b.distribute && d % 7 === 0) {
        const reserve =
          b.employees.filter((x) => x.active).reduce((n, x) => n + x.salary, 0) +
          b.unitCost * b.capacity * 2;
        const draw = s.accounts[b.account] - reserve * 3 - b.liability;
        if (draw > 0) post(s, b.account, 'cash', draw, b.name + ' · weekly owner draw', 'Transfer', b.id);
      }
    } catch (error) {
      b.delegated = false;
      s.standing.employees = bound(s.standing.employees - 5);
      notify(s, b.name + ' paused. ' + error.message, true);
    }
  }
  for (const b of s.businesses.filter((x) => x.owner === 'player' && x.liability > 0 && x.creditDue <= d)) {
    const interest = Math.ceil((b.liability * b.creditRate) / 10000);
    const principal = Math.min(b.liability, b.payment);
    b.creditDue += 30;
    if (s.accounts[b.account] >= principal + interest) {
      post(
        s,
        b.account,
        'world:commercial bank',
        principal,
        b.name + ' · principal',
        'Business liability',
        b.id,
      );
      post(
        s,
        b.account,
        'world:commercial bank',
        interest,
        b.name + ' · interest',
        'Finance expense',
        b.id,
      );
      b.liability -= principal;
      b.costs += interest;
      b.missed = 0;
      if (!b.liability) notify(s, b.name + ' has repaid its business loan.');
    } else {
      b.missed++;
      s.credit = bound(s.credit - 8);
      if (b.missed === 1)
        notify(
          s,
          b.name +
            ' missed a loan payment. Fund the company before the next due date to avoid liquidation.',
          true,
        );
      else {
        const cash = s.accounts[b.account];
        if (cash)
          post(
            s,
            b.account,
            'world:commercial bank',
            cash,
            b.name + ' · creditor settlement',
            'Business liability',
            b.id,
          );
        b.closed = true;
        b.owner = 'closed';
        b.delegated = false;
        b.liability = 0;
        b.bankrupt = true;
        for (const emp of b.employees.filter((x) => x.active)) {
          const p = s.people.find((x) => x.id === emp.id);
          emp.active = false;
          p.ties = p.ties.filter((t) => t !== 'Employee');
          connect(s, p, 'Lost employment when ' + b.name + ' closed.', -12);
        }
        notify(
          s,
          b.name + ' was liquidated. The bank took the remaining assets and released the company debt.',
          true,
        );
      }
    }
  }
  if (automate && s.routine.social && d % 7 === 0) {
    for (const p of s.people.filter((p) => p.alive && p.placeId === s.placeId)) {
      p.trust = bound(p.trust + 1);
      connect(s, p, 'Caught up during a routine visit.', 1);
    }
  }
  for (const j of s.jobs.filter((j) => j.status === 'employed' && j.lastShift < d - 1 && (d - 1) % 7 < 5)) {
    j.missed++;
    if (j.missed === 3) notify(s, j.employer + ' expects you back at work.', true);
    if (j.missed >= 5) {
      j.status = 'dismissed';
      const p = s.people.find((p) => p.id === j.contact);
      p.bonds.reliability = bound(p.bonds.reliability - 25);
      p.ties = p.ties.filter((t) => t !== 'Manager');
      connect(s, p, 'Missed five scheduled shifts.', -8);
      notify(s, j.employer + ' ended your contract after repeated absences.', true);
    }
  }
  if (d % 30 === 0) month(s);
  if (d % 7 === 0)
    s.weather = ['Overcast', 'Clear skies', 'A front moving in', 'A sharp wind'][hash(s.placeId + d) % 4];
  const today = dateAt(s.elapsed);
  if (
    today.slice(5) === s.player.birthday ||
    (s.player.birthday === '02-29' &&
      today.slice(5) === '02-28' &&
      dateAt(s.elapsed + DAY).slice(5) === '03-01')
  ) {
    s.player.age++;
    notify(s, 'Birthday · ' + s.player.age + ' years old.');
    if (s.player.age >= 85 + (hash(s.player.name) % 16)) {
      s.needs.health = 0;
      notify(s, 'A life has ended. Choose a successor.', true);
    }
  }
  if (d % 365 === 0)
    for (const p of s.people.filter((x) => x.alive)) {
      p.age++;
      if (p.age >= 85 + (hash(p.name) % 16)) {
        p.alive = false;
        for (const b of s.businesses)
          for (const emp of b.employees.filter((x) => x.id === p.id)) {
            emp.active = false;
            b.delegated = false;
          }
        notify(s, p.name + ' has died.', true);
      }
    }
  if (s.needs.health < 20) notify(s, 'Health is critical.', true);
}
export function closeDay(s) {
  dayEnd(s, false);
}
export function advance(s, minutes, automate = false, activity = 'wait') {
  integer(minutes, 1, DAY * 3660);
  s.interruption = '';
  const start = s.elapsed,
    goal = start + minutes;
  while (s.elapsed < goal && s.needs.health > 0) {
    const slice = Math.min(goal - s.elapsed, s.checkpoint - s.elapsed);
    const routine = automate && s.routine.care && goal - s.elapsed >= DAY && s.lastCareDay !== s.dayCount;
    if (routine) {
      if (!household(s)) break;
      s.lastCareDay = s.dayCount;
      if (s.routine.work && s.dayCount % 7 < 5) {
        let available = 600;
        for (const job of s.jobs.filter(
          (x) => x.status === 'employed' && x.placeId === s.placeId && x.lastShift !== s.dayCount,
        )) {
          if (available < job.hours * 60) continue;
          workShift(s, job);
          available -= job.hours * 60;
          s.needs.energy = bound(s.needs.energy - 20);
        }
      }
    } else if (!automate || !s.routine.care || minutes < DAY || goal % DAY !== start % DAY) {
      const h = slice / 60,
        n = s.needs;
      n.food -= h * 2.7;
      n.water -= h * (s.location.biome === 'desert' ? 6 : 4);
      n.energy -= h * 3.2;
      if (!s.sheltered && !s.market) n.health -= h * prices(s).danger;
      if (n.food < 10) n.health -= h * 2;
      if (n.water < 10) n.health -= h * 5;
      if (n.energy < 5) n.health -= h * 2;
      wellness(s, slice, activity);
    }
    s.elapsed += slice;
    if (s.elapsed === s.checkpoint) dayEnd(s, automate);
    if (s.interruption && automate) break;
  }
  return s.elapsed - start;
}
