import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, assertState, PRESETS } from '../dist/engine.js';
import { applyAIOutcome } from '../dist/outcome.js';
import { resolveTurn } from '../dist/turn.js';
import { readNarratorPreference, saveNarratorPreference } from '../dist/narrator-preference.js';
const config = { provider: 'openrouter', key: 'test-only', model: 'openrouter/free' };
const scene = (changes = {}) => ({
  title: 'A different possibility',
  narrative: 'The shopkeeper leans against the doorway and listens to your proposal.',
  minutes: 5,
  dialogue: [],
  ...changes,
});
const response = (outcome) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(outcome) } }] }));
test('online suggested work goes to AI first and uses its outcome, not the fixed offline shift', async () => {
  const s = createGame();
  let calls = 0;
  const next = await resolveTurn(s, { type: 'work' }, config, {
    fetcher: async (_, options) => {
      calls++;
      const body = JSON.parse(options.body);
      const request = JSON.parse(body.messages[1].content);
      assert.equal(request.attempt.type, 'work');
      assert.equal(request.state.cashCents, 800);
      assert.equal(s.elapsed, 0);
      assert.match(body.messages[0].content, /NO prior offline resolution/);
      return response(
        scene({
          minutes: 10,
          transactions: [{ amountCents: 275, label: 'A small sign repair', category: 'labor_income' }],
        }),
      );
    },
  });
  assert.equal(calls, 1);
  assert.equal(next.cash, 1075);
  assert.equal(next.elapsed, 10);
  assert.equal(next.people.length, 0);
  assert.equal(next.journal.length, 2);
  assert.equal(next.journal.at(-1).source, 'AI narrator');
  assert.equal(s.cash, 800);
  assert.equal(s.elapsed, 0);
  assertState(next);
});
test('online work can fail without paying preset wages or consuming three hours', async () => {
  const next = await resolveTurn(createGame(), { type: 'work' }, config, {
    fetcher: async () =>
      response(
        scene({ narrative: 'The shopkeeper has no work today, but suggests the next street.', minutes: 2 }),
      ),
  });
  assert.equal(next.cash, 800);
  assert.equal(next.elapsed, 2);
  assert.equal(next.ledger.length, 1);
});
test('free-form conversation stays a conversation instead of becoming paid work', async () => {
  const next = await resolveTurn(
    createGame(),
    { text: 'I ask if she has work but do not accept a job yet.' },
    config,
    {
      fetcher: async () =>
        response(
          scene({
            minutes: 3,
            relationships: [
              {
                id: 'mara',
                name: 'Mara',
                role: 'shopkeeper',
                trustDelta: 5,
                notes: 'Offered a repair job; player has not accepted.',
              },
            ],
            memories: ['Mara offered a sign repair job.'],
            suggestions: [{ label: 'Discuss the sign', text: 'I ask Mara to show me the broken sign.' }],
          }),
        ),
    },
  );
  assert.equal(next.cash, 800);
  assert.equal(next.elapsed, 3);
  assert.equal(next.people[0].name, 'Mara');
  assert.equal(next.suggestions[0].label, 'Discuss the sign');
  assert.equal(next.memories.at(-1).kind, 'world');
});
test('custom attempts can produce money, items, places and new NPCs without preset classification', () => {
  const s = createGame();
  const next = applyAIOutcome(
    s,
    { text: 'I busk with a borrowed tin whistle.' },
    scene({
      minutes: 35,
      transactions: [{ amountCents: 425, category: 'other_income', label: 'Coins from a small audience' }],
      inventory: [{ id: 'whistle', name: 'Borrowed tin whistle', quantityDelta: 1, unitValueCents: 0 }],
      relationships: [{ id: 'luz', name: 'Luz', role: 'musician', trustDelta: 12 }],
      world: { landmark: 'A square near the harbor', weather: 'The clouds begin to lift' },
    }),
  );
  assert.equal(next.cash, 1225);
  assert.equal(next.inventory.at(-1).id, 'whistle');
  assert.equal(next.location.landmark, 'A square near the harbor');
  assert.equal(next.weather, 'The clouds begin to lift');
  assert.equal(s.inventory.length, 2);
});
test('AI time and survival effects are applied once, not once per old engine and again per model', () => {
  const next = applyAIOutcome(
    createGame(),
    { text: 'I drink the water I carry.' },
    scene({ minutes: 15, needsDelta: { water: 45 }, inventory: [{ id: 'bottle', quantityDelta: -1 }] }),
  );
  assert.equal(next.needs.water, 96);
  assert.equal(next.needs.energy, 73.2);
  assert.equal(
    next.inventory.some((x) => x.id === 'bottle'),
    false,
  );
});
test('invalid money, fractional time, overspending and nonexistent items reject the entire turn', () => {
  for (const data of [
    scene({ minutes: 0.5 }),
    scene({ transactions: [{ amountCents: -999, category: 'other_expense', label: 'Too expensive' }] }),
    scene({
      transactions: [{ amountCents: 100, category: 'other_income', label: 'Tip' }],
      inventory: [{ id: 'unknown', quantityDelta: -1 }],
    }),
    scene({ transactions: [{ amountCents: 100, category: 'repayment', label: 'Wrong direction' }] }),
  ]) {
    const s = createGame(),
      snapshot = JSON.stringify(s);
    assert.throws(() => applyAIOutcome(s, { text: 'Try something' }, data));
    assert.equal(JSON.stringify(s), snapshot);
  }
});
test('custom business creations and later operations share reconciled accounts', () => {
  let s = createGame();
  s = applyAIOutcome(
    s,
    { text: 'I start a mobile shoe-cleaning service.' },
    scene({
      businesses: [
        { id: 'shoe-service', name: 'Bright Steps', kind: 'Mobile shoe cleaning', stockDelta: 2 },
      ],
      transactions: [
        {
          amountCents: -500,
          category: 'investment',
          label: 'Brush and polish',
          businessId: 'shoe-service',
        },
      ],
    }),
  );
  assert.equal(s.cash, 300);
  assert.equal(s.businesses[0].invested, 500);
  s = applyAIOutcome(
    s,
    { type: 'operate' },
    scene({
      businesses: [{ id: 'shoe-service', stockDelta: -1 }],
      transactions: [
        {
          amountCents: 900,
          category: 'business_income',
          businessId: 'shoe-service',
          label: 'Three pairs cleaned',
        },
        {
          amountCents: -100,
          category: 'business_expense',
          businessId: 'shoe-service',
          label: 'Polish refill',
        },
      ],
    }),
  );
  assert.equal(s.cash, 1100);
  assert.equal(s.businesses[0].revenue, 900);
  assert.equal(s.businesses[0].costs, 100);
  assertState(s);
});
test('AI loans and repayments update debt as well as cash', () => {
  let s = applyAIOutcome(
    createGame(),
    { text: 'Ask for a loan' },
    scene({ transactions: [{ amountCents: 700, category: 'loan', label: 'Mara lends a small sum' }] }),
  );
  assert.equal(s.cash, 1500);
  assert.equal(s.debt, 700);
  s = applyAIOutcome(
    s,
    { text: 'Repay' },
    scene({ transactions: [{ amountCents: -500, category: 'repayment', label: 'Partial repayment' }] }),
  );
  assert.equal(s.cash, 1000);
  assert.equal(s.debt, 200);
});
test('quota and invalid AI responses cannot fall back to offline or mutate the original state', async () => {
  const s = createGame(),
    snapshot = JSON.stringify(s);
  await assert.rejects(
    resolveTurn(s, { type: 'work' }, config, { fetcher: async () => new Response('{}', { status: 429 }) }),
    /limit/,
  );
  assert.equal(JSON.stringify(s), snapshot);
  await assert.rejects(
    resolveTurn(s, { type: 'work' }, config, { fetcher: async () => response({ type: 'work' }) }),
    /incomplete scene/,
  );
  assert.equal(JSON.stringify(s), snapshot);
});
test('cancel after a response cannot commit an outcome even if transport ignores cancellation', async () => {
  const controller = new AbortController(),
    s = createGame();
  await assert.rejects(
    resolveTurn(s, { type: 'work' }, config, {
      signal: controller.signal,
      fetcher: async () => {
        controller.abort();
        return response(scene());
      },
    }),
    /cancelled/,
  );
  assert.equal(s.elapsed, 0);
  assert.equal(s.cash, 800);
});
test('offline mode remains explicit and makes no model requests', async () => {
  let calls = 0;
  const next = await resolveTurn(
    createGame(),
    { type: 'work' },
    { provider: 'offline' },
    {
      fetcher: async () => {
        calls++;
        throw Error('Unexpected API request');
      },
    },
  );
  assert.equal(calls, 0);
  assert.equal(next.cash, 2750);
  assert.equal(next.elapsed, 180);
  assert.equal(next.pending, null);
  assert.equal(next.journal.at(-1).source, 'Offline simulation');
});
test('AI selection survives reload without saving its key or silently enabling offline mode', async () => {
  const store = new Map(),
    storage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  assert.equal(readNarratorPreference(storage).provider, 'openrouter');
  saveNarratorPreference(storage, config);
  assert.equal([...store.values()].join('').includes('test-only'), false);
  const restored = readNarratorPreference(storage);
  assert.equal(restored.provider, 'openrouter');
  assert.equal(restored.key, '');
  await assert.rejects(resolveTurn(createGame(), { type: 'work' }, restored), /Reconnect/);
  saveNarratorPreference(storage, { provider: 'offline', model: 'openrouter/free' });
  assert.equal(readNarratorPreference(storage).provider, 'offline');
});
test('AI can leave a remote area remote and reach a checkpoint with a short final turn', () => {
  const s = createGame(PRESETS[4]);
  s.elapsed = 1438;
  const next = applyAIOutcome(
    s,
    { type: 'explore' },
    scene({ minutes: 2, world: { landmark: 'The far side of the ridge' } }),
  );
  assert.equal(next.elapsed, 1440);
  assert.equal(next.market, false);
  assert.equal(next.people.length, 0);
  assert.throws(() => applyAIOutcome(s, {}, scene({ minutes: 3 })), /duration/);
});
