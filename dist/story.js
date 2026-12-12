// Only the player can write the player's side of a conversation.
// These checks constrain model output. They never resolve an action locally.
const words = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const normalized = (value) => words(value).join(' ');

function playerNames(s) {
  const full = normalized(s.player.name);
  return ['you', 'player', 'the player', 'user', 'protagonist', 'pc', full, full.split(' ')[0]].filter(
    Boolean,
  );
}

export function npcDialogue(s, lines) {
  const names = new Set([
    ...playerNames(s),
    'i',
    'me',
    'myself',
    'yourself',
    'main character',
    'player character',
    'your character',
    'player 1',
  ]);
  return lines.filter((line) => {
    const label = normalized(line?.speaker);
    if (!label || names.has(label) || /\b(?:you|player|user)\b/.test(label)) return false;
    return !line.speaker.split(/[()[\]·:—–]|\s+-\s+/).some((part) => names.has(normalized(part)));
  });
}

export function isInquiry(input) {
  // Strip spoken text before examining stage directions. Do not turn a mixed
  // move (paying for something and talking, for example) into just a question.
  const raw = String(input ?? '').trim();
  const plain = raw.replace(/\*/g, '');
  const outside = plain.replace(/''[^]*?''|"[^"]*"|“[^”]*”|‘[^’]*’|(?:^|\s)'[^]*?'(?=\s|$)/gu, '').trim();
  const speech = plain !== outside;
  if (speech && /^(?:["'“‘]+)(?:yes[, ]+)?i (?:accept|agree to|take the job)\b/i.test(plain)) return false;
  if (
    /\b(?:and|then|afterwards?|next)\s+(?:i\s+)?(?:buy|pay|sell|use|take|accept|give|start|leave|do|work|fix|repair|go|walk)\b/i.test(
      outside,
    )
  )
    return false;
  if (
    speech &&
    (!normalized(outside) ||
      /^(?:i\s+)?(?:look|glance|turn|face|nod|smile|wave|ask|say|tell|reply|whisper|speak)\b/i.test(
        outside,
      ))
  )
    return true;
  if (/^(?:i\s+)?(?:(?:just|only)\s+)?(?:ask(?!\s+for\b)|inquire|wonder)\b/i.test(outside)) return true;
  return /[?？]\s*$/.test(outside) && !/^(?:can|could|may) i apply\b/i.test(outside);
}

export class StoryIssue extends Error {
  constructor(message, correction) {
    super(message + ' Your turn is unchanged. Try again.');
    this.correction = correction;
  }
}

function playerVoice(s, values) {
  const names = playerNames(s).join('|'); // normalized letters, digits and spaces only
  const speaker = '(?:' + names + ')';
  const tagged = new RegExp('(?:^|\\n)\\s*' + speaker + '\\s*:', 'iu');
  const attribution = new RegExp(
    '(?:^| )' +
      speaker +
      ' (?:(?:quietly|softly|quickly|then|politely|finally) )?' +
      '(?:say|says|said|reply|replies|replied|respond|responds|responded|answer|answers|answered|tell|tells|told|whisper|whispers|whispered|shout|shouts|shouted|mutter|mutters|muttered|promise|promises|promised|declare|declares|declared|exclaim|exclaims|exclaimed|remark|remarks|remarked|offer to|agrees? to|agrees? on|commits? to|decides? to|think to yourself|ask|asks|asked)(?: |$)',
    'u',
  );
  return values.some(
    (value) => typeof value === 'string' && (tagged.test(value) || attribution.test(normalized(value))),
  );
}

export function checkVoice(s, scene) {
  const facts = [
    scene.title,
    scene.narrative,
    scene.memory,
    ...(Array.isArray(scene.memories) ? scene.memories : []),
    ...(Array.isArray(scene.relationships) ? scene.relationships.map((p) => p?.notes) : []),
  ];
  if (
    playerVoice(s, facts) ||
    /(?:^|[.!?]\s+|\n|["“‘]|(?:^|\s)')\s*['"]?(?:I|we|my|our)\b/iu.test(scene.narrative) ||
    scene.dialogue?.some((line) =>
      line.text.split(/\n/).some((row) => {
        const colon = row.indexOf(':');
        return colon > 0 && playerNames(s).includes(normalized(row.slice(0, colon)));
      }),
    )
  ) {
    throw new StoryIssue(
      'The narrator spoke for your character.',
      'Remove all player speech, decisions and reported statements. Write observable details and NPC lines only.',
    );
  }
}

export function checkInquiry(state, request, outcome) {
  if (!isInquiry(request.text)) return;
  if (
    outcome.operation ||
    outcome.activity ||
    outcome.skill ||
    outcome.minutes > 10 ||
    ['transactions', 'inventory', 'businesses'].some((k) => outcome[k]?.length) ||
    ['needsDelta', 'world'].some((k) => Object.keys(outcome[k] ?? {}).length) ||
    outcome.relationships?.some((p) => Math.abs(p.trustDelta ?? 0) > 5)
  ) {
    throw new StoryIssue(
      'The narrator tried to act on a conversation.',
      'This is only a conversation. Answer in a brief scene of 1–5 minutes. Omit all operations and material changes.',
    );
  }
  // An addressed question needs a response even if the model put every
  // spoken line under the player's name and those lines were removed.
  const inConversation =
    npcDialogue(state, state.journal.at(-1)?.dialogue ?? []).length > 0 ||
    state.people.some(
      (p) =>
        p.alive && p.placeId === state.placeId && normalized(request.text).includes(normalized(p.name)),
    );
  const direct = /\b(?:you|your)\b[^?？]*[?？]/iu.test(request.text);
  if (
    direct &&
    inConversation &&
    !outcome.dialogue.some((line) => line.text.trim()) &&
    !/\b(?:silence|silent|no (?:answer|response|reply|one)|unanswered|doesn't (?:answer|reply)|shakes? (?:her|his|their) head|nods?)\b/i.test(
      outcome.narrative,
    )
  ) {
    throw new StoryIssue(
      'The narrator skipped the reply.',
      'Include a direct NPC answer in dialogue. Use the NPC name as speaker, never the player.',
    );
  }
  // Availability questions need an answer about the named object, not a
  // return to an earlier task. Accept plain yes/no and pronoun replies too.
  const subject = request.text.match(
    /\b(?:do you have|have you got|do you carry|do you sell)\s+([^?？]+)[?？]/iu,
  );
  if (!subject || !outcome.dialogue.length) return;
  const terms = words(subject[1]).filter(
    (x) => !['a', 'an', 'any', 'some', 'the', 'one', 'of', 'those', 'these', 'it'].includes(x),
  );
  const reply = normalized(outcome.dialogue.map((d) => d.text).join(' '));
  const scene = words(outcome.narrative + ' ' + reply);
  if (
    terms.length &&
    !terms.some((t) => scene.includes(t)) &&
    !/\b(?:yes|yeah|no|nope|none|sorry|sure|afraid|i do|i don t|i have one|right here|here it is|out of stock)\b/.test(
      reply,
    )
  ) {
    throw new StoryIssue(
      'The narrator missed your question.',
      'Directly answer whether the requested thing is available. Name it in the answer.',
    );
  }
}

function repeated(a, b) {
  const left = normalized(a),
    right = normalized(b);
  if (!left || !right) return false;
  if (left === right) return true;
  // Compare groups of four words to catch the same paragraph with light edits.
  const phrases = (text) => {
    const tokens = text.split(' ');
    return new Set(tokens.slice(3).map((_, i) => tokens.slice(i, i + 4).join(' ')));
  };
  const x = phrases(left),
    y = phrases(right);
  const shorter = Math.min(x.size, y.size);
  if (shorter < 13) return false;
  let common = 0;
  for (const phrase of x) if (y.has(phrase)) common++;
  return common / shorter >= 0.78;
}

export function checkRepetition(s, scene) {
  const narrative = scene.source.includes('operation') ? scene.narrative.split('\n\n')[0] : scene.narrative;
  const lines = scene.dialogue.map((d) => d.text).join(' ');
  for (const previous of s.journal.slice(-4)) {
    if (!previous.source?.startsWith('AI narrator')) continue;
    const prose = previous.source.includes('operation')
      ? previous.narrative.split('\n\n')[0]
      : previous.narrative;
    if (
      repeated(narrative, prose) ||
      (words(lines).length >= 5 &&
        repeated(
          lines,
          npcDialogue(s, previous.dialogue)
            .map((d) => d.text)
            .join(' '),
        ))
    ) {
      throw new StoryIssue(
        'The narrator repeated a recent scene.',
        'Your previous response repeated a scene. Start fresh with the specific subject of the final message. Supply a new observation or a direct, distinct NPC answer.',
      );
    }
  }
}

export const safeSuggestion = (label) =>
  typeof label === 'string' &&
  label.trim() &&
  !/(?:^|\s)(?:i|we|my|our)\b|["“”]|''|^(?:say|reply|tell|shout|whisper)\b/i.test(label.trim());
