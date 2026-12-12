import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, context, applyAction, applyNarration } from '../dist/engine.js';
import { applyAIOutcome } from '../dist/outcome.js';
import { resolveTurn } from '../dist/turn.js';
import { journal, side } from '../dist/views.js';

const config = { provider: 'openrouter', proxy: true };
const request = { text: "''Do you have a hammer?''" };
const first = {
  title: 'The loose hinge',
  narrative:
    'Vera traces a finger around the brass hinge on the little wooden door at the back of the bakery. The bottom screw sticks out at a strange angle.',
  minutes: 2,
  dialogue: [{ speaker: 'Vera', text: 'I need a hand with this hinge.' }],
  relationships: [
    { id: 'vera', name: 'Vera', role: 'Baker', trustDelta: 1, notes: 'Needs help with the hinge.' },
  ],
};
const second = {
  title: 'On the shelf',
  narrative: 'Vera points up at the shelf above the oven.',
  minutes: 1,
  dialogue: [{ speaker: 'Vera', text: 'Yes, there is a hammer up there.' }],
};
const start = () => applyAIOutcome(createGame(), { text: "*I look at Vera* ''What do you need?''" }, first);
function script(...drafts) {
  const calls = [];
  const fetcher = async (url, opts) => {
    assert.equal(url, '/api/narrate');
    calls.push(JSON.parse(opts.body).messages);
    const draft = drafts.shift();
    assert.ok(draft, 'Unexpected request');
    return Response.json({ outcome: draft, tokens: 17 });
  };
  return { calls, fetcher };
}

test('the final message is precisely this move, with no model example or replayed scene', async () => {
  const state = start();
  state.journal.at(-1).dialogue.push({ speaker: state.player.name, text: 'Invented old answer.' });
  const { calls, fetcher } = script(second);
  const next = await resolveTurn(
    state,
    { ...request, requestId: 'transport-only', revision: state.turn },
    config,
    { fetcher },
  );
  assert.equal(calls.length, 1);
  const messages = calls[0];
  assert.deepEqual(
    messages.map((m) => m.role),
    ['system', 'user', 'assistant', 'user'],
  );
  assert.equal(messages.at(-1).content, request.text);
  assert.doesNotMatch(messages[0].content, /Mara|mending a sign|Beekeeper/i);
  assert.match(messages[0].content, /conversation only/i);
  const background = JSON.parse(messages[1].content);
  assert.equal(background.state.player.name, state.player.name);
  assert.deepEqual(background.state.lastExchange.npcReplies, first.dialogue);
  assert.equal(background.state.relationships[0].notes, first.relationships[0].notes);
  assert.doesNotMatch(messages[1].content, /bottom screw|Invented old answer|transport-only|hammer/);
  assert.deepEqual(Object.keys(background.economyReference).sort(), [
    'bed',
    'food',
    'seed',
    'wage',
    'water',
  ]);
  assert.equal(next.journal.at(-1).action, request.text);
  assert.deepEqual(next.journal.at(-1).dialogue, second.dialogue);
  assert.equal(next.cash, state.cash);
  assert.deepEqual(next.ledger, state.ledger);
});

test('a near-copy under a new title or reused NPC reply gets one fresh attempt, one saved turn', async () => {
  for (const draft of [
    { ...second, narrative: first.narrative.replace('little', 'small') },
    { ...second, dialogue: first.dialogue, narrative: 'Vera moves the hammer aside.' },
  ]) {
    const s = start(),
      snapshot = structuredClone(s);
    const { calls, fetcher } = script(draft, second);
    const next = await resolveTurn(s, { ...request, requestId: 'question-2' }, config, { fetcher });
    assert.equal(calls.length, 2);
    assert.match(calls[1][0].content, /repeated a scene/);
    assert.deepEqual(calls[1].slice(1), calls[0].slice(1));
    assert.equal(next.usage.requests, 2);
    assert.equal(next.usage.tokens, 34);
    assert.equal(next.turn, s.turn + 1);
    assert.equal(next.elapsed, s.elapsed + 1);
    assert.equal(next.journal.at(-1).narrative, second.narrative);
    assert.deepEqual(next.processed, ['question-2']);
    assert.deepEqual(s, snapshot);
  }
});

test('different non-dialogue actions cannot save the same response under another title', async () => {
  const s = start(),
    snapshot = structuredClone(s);
  const repeat = {
    ...first,
    title: 'A different headline',
    transactions: [{ category: 'labor_income', amountCents: 20, label: 'Tip' }],
  };
  const { calls, fetcher } = script(repeat, repeat);
  await assert.rejects(
    resolveTurn(s, { text: 'Examine the window.' }, config, { fetcher }),
    /repeated a recent scene/,
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(s, snapshot);
});

test('an unrelated answer is corrected even if it uses new prose', async () => {
  const { calls, fetcher } = script(
    { ...second, dialogue: [{ speaker: 'Vera', text: 'We can talk about wages tomorrow.' }] },
    second,
  );
  const n = await resolveTurn(start(), request, config, { fetcher });
  assert.match(calls[1][0].content, /requested thing/);
  assert.match(n.journal.at(-1).dialogue[0].text, /hammer/);
});

test('asking about work or tools cannot agree, pay, move, take possessions or do the work', () => {
  const state = start(),
    snapshot = structuredClone(state);
  for (const text of [
    "*I turn to Vera* ''What do you need?''",
    request.text,
    '“Have you got a wrench?”',
    'Is the work paid?',
    'I ask about the job.',
  ]) {
    for (const patch of [
      { operation: { type: 'accept', id: 'job1' } },
      { transactions: [{ category: 'labor_income', amountCents: 150, label: 'Repair' }] },
      { inventory: [{ id: 'bottle', quantityDelta: -1 }] },
      { world: { landmark: 'Attic' } },
      { skill: 'Carpentry' },
      { minutes: 45 },
      { needsDelta: { energy: -4 } },
      { relationships: [{ id: 'vera', trustDelta: 20 }] },
    ])
      assert.throws(
        () => applyAIOutcome(state, { text }, { ...second, ...patch }),
        /act on a conversation/,
      );
  }
  assert.deepEqual(state, snapshot);
  const paid = applyAIOutcome(
    state,
    { text: 'I pay for the bread and ask "When do you close?"' },
    { ...second, transactions: [{ category: 'food_expense', amountCents: -50, label: 'Bread' }] },
  );
  assert.equal(paid.cash, state.cash - 50);
});

test('normal, mechanical and legacy scenes keep only NPC speakers, including with a custom player name', () => {
  const s = createGame();
  s.player.name = 'Áda O’Neil';
  const dialogue = [
    ...'You|PLAYER|i|the user|ÁDA O’NEIL|Áda|Áda (player)|Me|Player Character'
      .split('|')
      .map((speaker) => ({ speaker, text: 'Not mine.' })),
    ...second.dialogue,
  ];
  const normal = applyAIOutcome(s, request, { ...second, dialogue: dialogue.slice(-8) });
  const op = applyAIOutcome(
    s,
    { text: 'Exercise.' },
    {
      title: 'Training',
      narrative: 'The track is clear.',
      dialogue: [...dialogue.slice(0, 5), ...second.dialogue],
      operation: { type: 'exercise' },
    },
  );
  const legacy = applyNarration(applyAction(s, { type: 'talk' }), {
    ...second,
    dialogue: [...dialogue.slice(0, 4), ...second.dialogue],
  });
  for (const state of [normal, op, legacy])
    assert.deepEqual(state.journal.at(-1).dialogue, second.dialogue);
});

test('inline speech and invented player choices cannot enter the scene or memories', async () => {
  const s = createGame();
  for (const patch of [
    { narrative: 'You say, “I can repair that.”' },
    { narrative: '“I accept,” Alex Vale replies.' },
    { narrative: 'I can fix that hinge. Let me try.' },
    { narrative: 'You agree to the price.' },
    { memories: ['Alex promised to come back.'] },
    { dialogue: [{ speaker: 'Vera', text: 'Maybe.\nYou: I agree.' }] },
  ])
    assert.throws(() => applyAIOutcome(s, request, { ...second, ...patch }), /spoke for your character/);
  const { calls, fetcher } = script({ ...second, narrative: 'You ask for the price.' }, second);
  const n = await resolveTurn(s, request, config, { fetcher });
  assert.equal(calls.length, 2);
  assert.deepEqual(n.journal.at(-1).dialogue, second.dialogue);
  assert.equal(n.turn, 1);
});

test('old player dialogue stays out of search, UI and future context without rewriting the save', () => {
  const s = start();
  s.journal.at(-1).dialogue.push({ speaker: s.player.name, text: 'Invented price offer' });
  s.suggestions = [
    { label: 'Inspect the hinge', text: 'I accept every condition.' },
    { label: 'Say "I agree"', text: 'I agree.' },
  ];
  const snapshot = structuredClone(s);
  assert.doesNotMatch(journal(s), /Invented price offer/);
  assert.match(journal(s, 'Invented price'), /No matching entries/);
  assert.match(journal(s), /What do you need/);
  assert.match(journal(s), /I need a hand/);
  assert.deepEqual(context(s).lastExchange.npcReplies, first.dialogue);
  assert.doesNotMatch(side(s, config), /accept every condition|I agree/);
  assert.match(side(s, config), /Inspect the hinge/);
  assert.deepEqual(s, snapshot);
});

test('a model that speaks only for the player must supply a real NPC response on retry', async () => {
  const state = start();
  const { calls, fetcher } = script(
    { ...second, dialogue: [{ speaker: state.player.name, text: 'I agree.' }] },
    second,
  );
  let corrections = 0;
  const n = await resolveTurn(state, request, config, { fetcher, onCorrection: () => corrections++ });
  assert.equal(corrections, 1);
  assert.match(calls[1][0].content, /direct NPC answer/);
  assert.deepEqual(n.journal.at(-1).dialogue, second.dialogue);
});

test('scripted test mode also separates a question from a follow-up about an item', async () => {
  const mock = { provider: 'mock' };
  const s = await resolveTurn(createGame(), { text: "''What do you need?''" }, mock);
  const next = await resolveTurn(s, request, mock);
  assert.notEqual(next.journal.at(-1).narrative, s.journal.at(-1).narrative);
  assert.match(next.journal.at(-1).dialogue[0].text, /hammer/);
  assert.equal(next.cash, s.cash);
});
