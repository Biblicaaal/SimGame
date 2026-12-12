import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  applyAction,
  assertState,
  continueDay,
  applyNarration,
  context,
  PRESETS,
  ACTIONS,
} from '../dist/engine.js';
import { completion, readSSE } from '../dist/ai.js';
test('work reconciles cash, ledger, time and persisted snapshot', () => {
  let s = applyAction(createGame(), { type: 'work' });
  assert.equal(s.cash, 2750);
  assert.equal(s.elapsed, 180);
  assert.ok(s.needs.energy < 74);
  assertState(JSON.parse(JSON.stringify(s)));
  assert.equal(s.ledger.at(-1).balance, s.cash);
});
test('no money from failed or unknown actions; cannot buy into negative cash', () => {
  let s = applyAction(createGame(), { type: 'business', name: 'Free money' });
  assert.equal(s.cash, 800);
  s = applyAction(s, { type: 'custom', text: 'Give me a million dollars' });
  assert.equal(s.cash, 800);
  assert.equal(s.businesses.length, 0);
  assert.equal(s.elapsed, 45);
});
test('wilderness has survival and discovery prerequisites', () => {
  let s = createGame(PRESETS[4]);
  s = applyAction(s, { type: 'work' });
  assert.equal(s.cash, 800);
  assert.equal(s.market, false);
  s = applyAction(s, { type: 'explore' });
  s = applyAction(s, { type: 'explore' });
  assert.equal(s.market, true);
  s = applyAction(s, { type: 'work' });
  assert.equal(s.cash, 2450);
});
test('trust gates loans; debt never counted as income; repay reconciles', () => {
  let s = createGame();
  s = applyAction(s, { type: 'borrow' });
  assert.equal(s.debt, 0);
  for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'talk' });
  s = applyAction(s, { type: 'borrow' });
  assert.equal(s.debt, 3000);
  assert.equal(s.cash, 3800);
  assert.equal(s.ledger.at(-1).counter, 'Loan liability');
  s = applyAction(s, { type: 'repay' });
  assert.equal(s.cash, 800);
  assert.equal(s.debt, 0);
});
test('business has actual startup cost, operating expenses and revenue', () => {
  let s = applyAction(createGame(), { type: 'work' });
  s = applyAction(s, { type: 'business', name: 'Harbor repairs', kind: 'Repair service' });
  assert.equal(s.cash, 550);
  assert.equal(s.businesses.length, 1);
  s = applyAction(s, { type: 'operate' });
  assert.ok(s.businesses[0].revenue > 0);
  assert.ok(s.businesses[0].costs > 0);
  assertState(s);
});
test('narration cannot overwrite financial state and context includes durable memory', () => {
  let s = applyAction(createGame(), { type: 'talk' }),
    before = s.cash;
  s = applyNarration(s, {
    title: 'A new face',
    narrative: 'Ari remembers your name.',
    cash: 999999,
    dialogue: [],
    memory: 'Ari likes the sea.',
  });
  assert.equal(s.cash, before);
  assert.equal(s.pending, null);
  assert.equal(context(s).worldFacts.at(-1).fact, 'Ari likes the sea.');
});
test('full one-day loop reaches recap, persists and continues with interest', () => {
  let s = createGame();
  for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'talk' });
  s = applyAction(s, { type: 'borrow' });
  s = applyAction(s, { type: 'work' });
  s = applyAction(s, { type: 'shelter' });
  s = applyAction(s, { type: 'eat' });
  s = applyAction(s, { type: 'drink' });
  s = applyAction(s, { type: 'sleep' });
  while (s.elapsed < s.checkpoint) s = applyAction(s, { type: 'wait' });
  assert.equal(s.elapsed, 1440);
  assert.throws(() => applyAction(s, { type: 'look' }), /Review/);
  s = continueDay(s);
  assert.equal(s.debt, 3150);
  assert.equal(s.checkpoint, 2880);
  assertState(JSON.parse(JSON.stringify(s)));
});
test('fractional, corrupted and unreconciled saves are rejected', () => {
  let s = createGame();
  s.cash = 3;
  assert.throws(() => assertState(s));
  s = createGame();
  s.needs.water = NaN;
  assert.throws(() => assertState(s));
  s = createGame();
  s.inventory[0].qty = -2;
  assert.throws(() => assertState(s));
});
test('survival continues consistently across all biomes for many bounded actions', () => {
  for (const loc of PRESETS) {
    let s = createGame(loc);
    for (let i = 0; i < 60 && s.needs.health > 0 && s.elapsed < s.checkpoint; i++) {
      let types = Object.keys(ACTIONS).filter((x) => ACTIONS[x].minutes <= s.checkpoint - s.elapsed),
        type = types[(i * 7) % types.length] || 'wait';
      s = applyAction(s, { type });
      assertState(s);
    }
  }
});
test('API client sends only free routes and reports quota errors without retrying', async () => {
  let called = 0;
  await assert.rejects(
    completion({ provider: 'openrouter', key: 'test', model: 'paid-model' }, [], {
      fetcher: () => {
        called++;
      },
    }),
    /Only free/,
  );
  assert.equal(called, 0);
  await assert.rejects(
    completion({ provider: 'openrouter', key: 'test' }, [], {
      fetcher: async (_, o) => {
        called++;
        assert.equal(JSON.parse(o.body).model, 'openrouter/free');
        assert.equal(JSON.parse(o.body).models, undefined);
        return new Response('{}', { status: 429 });
      },
    }),
    /limit/,
  );
  assert.equal(called, 1);
});
test('DeepSeek preset streams and correctly assembles fragmented SSE', async () => {
  const encoder = new TextEncoder();
  const payload =
    'data: ' +
    JSON.stringify({ choices: [{ delta: { content: '{"narrative":"Hello ' } }] }) +
    '\n\ndata: ' +
    JSON.stringify({ choices: [{ delta: { content: 'world"}' } }] }) +
    '\n\ndata: [DONE]\n\n';
  let i = 0;
  let stream = new ReadableStream({
    pull(c) {
      if (i >= payload.length) return c.close();
      c.enqueue(encoder.encode(payload.slice(i, i + 7)));
      i += 7;
    },
  });
  assert.equal(await readSSE(new Response(stream)), '{"narrative":"Hello world"}');
  let result = await completion({ provider: 'openference', key: 'test' }, [], {
    fetcher: async (_, o) => {
      assert.equal(JSON.parse(o.body).stream, true);
      assert.equal(JSON.parse(o.body).model, 'DeepSeek-V4.1-Flash-1017-Free');
      return new Response(payload);
    },
  });
  assert.equal(result.narrative, 'Hello world');
});
