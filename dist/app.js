import { createGame, continueDay, BIOMES } from './engine.js';
import { countries, randomPlace } from './places.js';
import { manage } from './commands.js';
import { resolveTurn } from './turn.js';
import { PROVIDERS, completion } from './ai.js';
import { saveNarratorPreference, readNarratorPreference } from './narrator-preference.js';
import { openSaves, pack, unpack } from './saves.js';
import { esc, views, nav, side, status, page, settings, journal } from './views.js';
const $ = (id) => document.getElementById(id);
let preferences;
try {
  preferences = window.localStorage;
} catch {
  preferences = { getItem: () => null, setItem: () => {} };
}
const cents = (value) => Math.round(Number(value) * 100);
let s,
  previous,
  db,
  slots = new Map(),
  available = {},
  busy = false,
  controller,
  view = 'Overview',
  period = '',
  visible = 25,
  saveLabel = 'Loading…';
let config = { ...readNarratorPreference(preferences), proxy: true };
function notice(message = '', setup = false) {
  $('notice').hidden = !message;
  $('notice').innerHTML =
    esc(message) +
    (setup
      ? ' <button data-view="Settings">Narrator settings</button> <button id="offline">Choose offline</button>'
      : '');
}
function ready() {
  return ['offline', 'mock'].includes(config.provider) || available[config.provider];
}
function lock(value) {
  busy = value;
  for (const element of document.querySelectorAll('button:not(#cancel),textarea,input,select'))
    element.disabled = value;
  $('undo').disabled = value || !previous;
  $('cancel').hidden = !value || !controller;
  $('submitAction').textContent = value ? 'Working…' : 'Make your move ↵';
}
function render(reset = true) {
  $('navigation').innerHTML = nav(view);
  $('profile').innerHTML =
    '<button data-view="Character"><span class="avatar">' +
    esc(s.player.name.slice(0, 2).toUpperCase()) +
    '</span><span><strong>' +
    esc(s.player.name) +
    '</strong><small>Age ' +
    s.player.age +
    ' · Day ' +
    (s.dayCount + 1) +
    '</small></span></button>';
  $('status').innerHTML = status(s);
  $('heading').innerHTML = '<h1>' + view + '</h1><small>' + esc(saveLabel) + '</small>';
  $('context').innerHTML = side(s, config);
  $('content').innerHTML =
    view === 'Settings' ? settings(s, config, slots, available) : page(view, s, period);
  if (reset) $('content').scrollTop = 0;
  $('narrator').textContent =
    config.provider === 'offline'
      ? 'Offline rules'
      : PROVIDERS[config.provider]?.name || 'Choose storyteller';
  $('modeHelp').textContent =
    config.provider === 'offline'
      ? 'Offline · use simple actions or management forms.'
      : config.provider === 'mock'
        ? 'Test mode · scripted responses.'
        : ready()
          ? 'AI resolves your intention. Enter to send.'
          : 'Connect a storyteller or choose offline.';
  if (view === 'Settings') providerHelp(false);
  if (view === 'Journal') visible = 25;
  lock(busy);
}
function show(next) {
  if (!views.includes(next) || busy) return;
  view = next;
  period = '';
  render();
  if (matchMedia('(max-width:950px)').matches) window.scrollTo(0, 0);
}
async function persist(next) {
  if (db) {
    await db.save(next);
    saveLabel = 'Saved locally · Turn ' + next.turn;
    slots = await db.list();
  } else saveLabel = 'Memory only · Export to keep';
}
async function commit(resolve, { overview = false, undo = false } = {}) {
  if (busy) return false;
  notice();
  lock(true);
  try {
    const next = await resolve();
    if (controller?.signal.aborted) throw Error('Cancelled.');
    await persist(next);
    previous = undo ? null : s;
    s = next;
    if (overview || s.needs.health === 0) view = 'Overview';
    if (overview) period = '';
    render(overview);
    if (!db) notice('Browser storage unavailable. Export your save in Settings.');
    else if (s.interruption) notice(s.interruption);
    else if (!overview) notice(s.journal.at(-1).narrative);
    return true;
  } catch (e) {
    notice(e.name === 'AbortError' ? 'Cancelled. Your turn is unchanged.' : e.message);
    return false;
  } finally {
    controller = null;
    lock(false);
  }
}
const meta = () => ({ requestId: crypto.randomUUID(), revision: s.turn });
async function attempt(r) {
  if (busy) return;
  if (!ready()) {
    notice('No server key for the selected storyteller. Your turn has not advanced.', true);
    return;
  }
  controller = new AbortController();
  const ok = await commit(
    () =>
      resolveTurn(s, { ...r, ...meta(), continuous: true }, config, {
        signal: controller.signal,
        onCorrection: () => {
          $('submitAction').textContent = 'Retrying scene…';
        },
      }),
    { overview: true },
  );
  if (ok) {
    $('actionInput').value = '';
    $('actionInput').focus({ preventScroll: true });
    if (innerWidth <= 950) window.scrollTo(0, 0);
  }
}
function operate(op) {
  return commit(() => manage(s, { ...op, ...meta() }));
}
function setConfig(c) {
  config = { ...c, proxy: true };
  saveNarratorPreference(preferences, c);
  render();
  notice(
    ready()
      ? 'Storyteller preference saved.'
      : 'Set the provider key in the local server environment and restart the server.',
  );
}
function providerHelp(changed = true) {
  const f = $('providerForm'),
    key = f.elements.provider.value;
  const info = {
    openrouter:
      'Use openrouter/free or a catalog model ending in :free. Free quotas vary and failed attempts count.',
    openference:
      'DeepSeek V4.1 Flash promotion. Requires an eligible account with a plan or credit balance. Availability can expire.',
    ollama:
      'Local inference only. Use the exact tag of an installed local Ollama model. The game does not download models.',
    offline:
      'Explicit offline mode uses keywords and simulation rules. Free-form dialogue requires an AI storyteller.',
    mock: 'Deterministic test scenes for checking integration. No network requests.',
  };
  $('providerHelp').textContent = info[key];
  $('modelField').hidden = !['openrouter', 'ollama'].includes(key);
  $('testProvider').hidden = key === 'offline';
  if (changed) f.elements.model.value = PROVIDERS[key]?.model || '';
}
function readConfig() {
  const f = $('providerForm'),
    provider = f.elements.provider.value;
  const model = f.elements.model.value.trim() || PROVIDERS[provider]?.model || '';
  if (provider === 'openrouter' && model !== 'openrouter/free' && !/^[\w.-]+\/[\w.-]+:free$/.test(model))
    throw Error('Select openrouter/free or a free catalog model.');
  return { provider, model, proxy: true };
}
function download(filename, data, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportLedger() {
  const cols = [
    'date',
    'time',
    'from',
    'to',
    'label',
    'counter',
    'currency',
    'value',
    'balance',
    'entity',
    'id',
  ];
  const cell = (value) =>
    '"' +
    String(value)
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const lines = s.ledger.map((tx) => cols.map((k) => cell(tx[k])).join(','));
  download(
    'ledger.csv',
    [
      'Date,Elapsed minutes,Source,Destination,Description,Category,Currency,Amount minor units,Cash USD cents,Entity,ID',
      ...lines,
    ].join('\r\n'),
    'text/csv',
  );
}
async function saveSlot(key) {
  if (!db) throw Error('Local storage is unavailable. Export to a file.');
  if (slots.has(key) && !confirm('Replace the manual save in ' + key + '?')) return;
  lock(true);
  try {
    await db.save(s, key);
    slots = await db.list();
    render(false);
    notice('Saved in ' + key + '.');
  } finally {
    lock(false);
  }
}
let rolled;
function roll() {
  const mode = $('scenario').value;
  if (mode === 'custom') {
    $('place').focus();
    return;
  }
  rolled = randomPlace(mode, $('country').value);
  $('place').value = rolled.name;
  $('biome').value = rolled.biome;
}
$('country').innerHTML =
  '<option value="">Random country</option>' +
  countries
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => '<option value="' + esc(c.code) + '">' + esc(c.name) + '</option>')
    .join('');
$('biome').innerHTML = Object.entries(BIOMES)
  .map(([k, x]) => '<option value="' + k + '">' + x.label + '</option>')
  .join('');
$('scenario').onchange = $('country').onchange = roll;
$('randomize').onclick = () => {
  if ($('scenario').value === 'custom') $('scenario').value = 'any';
  roll();
};
$('place').oninput = $('biome').onchange = () => {
  $('scenario').value = 'custom';
  rolled = null;
};
$('newForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const birthday = new Date('2024-' + f.birthday + 'T00:00Z');
  if (
    !Number.isFinite(+birthday) ||
    birthday.toISOString().slice(5, 10) !== f.birthday ||
    !f.name.trim() ||
    !f.place.trim()
  ) {
    $('startError').textContent = 'Check name, place and birthday.';
    return;
  }
  const loc =
    rolled?.name === f.place ? rolled : { name: f.place, biome: f.biome, code: $('country').value };
  const player = {
    ...f,
    name: f.name.trim(),
    age: Number(f.age),
    cash: cents(f.cash),
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
  };
  if (await commit(() => createGame(loc, player), { overview: true })) {
    $('newLife').close();
    if (!ready()) notice('Choose how to resolve your first action.', true);
  } else $('startError').textContent = $('notice').textContent;
};
$('actionForm').onsubmit = (e) => {
  e.preventDefault();
  const text = $('actionInput').value.trim();
  if (text) attempt({ text });
};
$('actionInput').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $('actionForm').requestSubmit();
  }
};
$('importFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await commit(
    async () => {
      if (file.size > 100e6) throw Error('This save exceeds 100 MB.');
      return unpack(await file.text());
    },
    { overview: true },
  );
  e.target.value = '';
};
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.id === 'providerForm') {
    e.preventDefault();
    try {
      setConfig(readConfig());
    } catch (err) {
      notice(err.message);
    }
    return;
  }
  if (!f.dataset.command) return;
  e.preventDefault();
  const op = JSON.parse(f.dataset.command);
  for (const [k, v] of new FormData(f)) {
    const field = f.elements.namedItem(k);
    op[k] = field.hasAttribute('data-usd') ? cents(v) : field.type === 'number' ? Number(v) : v;
  }
  if (op.days) op.minutes = op.days * 1440;
  if (op.until) {
    const [h, m] = op.until.split(':').map(Number);
    op.minutes = (h * 60 + m - ((390 + s.elapsed) % 1440) + 1440) % 1440 || 1440;
  }
  operate(op);
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'provider') providerHelp();
  if (e.target.name === 'period') {
    period = e.target.value;
    render(false);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') $('events').innerHTML = journal(s, e.target.value, (visible = 25));
});
document.addEventListener('click', async (e) => {
  const el = e.target.closest('a,button');
  if (!el) return;
  if (el.id === 'cancel') {
    controller?.abort();
    return;
  }
  if (busy) return;
  const d = el.dataset;
  try {
    if (d.view) {
      e.preventDefault();
      show(d.view);
      return;
    }
    if (d.intent) {
      await attempt(JSON.parse(d.intent));
      return;
    }
    if (d.op) {
      await operate(JSON.parse(d.op));
      return;
    }
    if (d.save) {
      await saveSlot(d.save);
      return;
    }
    if (d.load) {
      await commit(() => unpack(slots.get(d.load)), { overview: true });
      return;
    }
    switch (el.id) {
      case 'newButton':
        roll();
        $('startError').textContent = '';
        $('newLife').showModal();
        break;
      case 'undo':
        if (previous) await commit(() => previous, { overview: true, undo: true });
        break;
      case 'more':
        $('events').innerHTML = journal(s, $('search').value, (visible += 25));
        break;
      case 'offline':
        setConfig({ provider: 'offline', model: '' });
        show('Overview');
        break;
      case 'export':
        download('elsewhere-' + s.dayCount + '-save.json', JSON.stringify(pack(s)));
        break;
      case 'import':
        $('importFile').click();
        break;
      case 'csv':
        exportLedger();
        break;
      case 'testProvider': {
        const c = readConfig();
        controller = new AbortController();
        lock(true);
        notice('Testing a single request…');
        try {
          const result = await completion(
            c,
            [{ role: 'user', content: 'Return only JSON {"connected":true}' }],
            { signal: controller.signal },
          );
          notice(
            result.connected
              ? 'Connection verified. Save the narrator to use it.'
              : 'The model returned an unexpected response.',
          );
        } finally {
          controller = null;
          lock(false);
        }
      }
    }
  } catch (error) {
    notice(error.message);
  }
});
async function boot() {
  lock(true);
  let bootIssue = '';
  try {
    db = await openSaves();
    const restored = await db.boot(preferences);
    s = restored.state;
    if (restored.errors.length)
      bootIssue = s
        ? 'Recovered a previous valid save. Check Settings.'
        : 'Could not read the existing life. Damaged data is retained.';
    slots = await db.list();
    if (restored.slot === 'auto' && slots.has('recovery'))
      try {
        previous = unpack(slots.get('recovery'));
      } catch {}
  } catch {
    db = null;
    bootIssue = 'Local saving unavailable. Export your life from Settings.';
  }
  try {
    available = await (await fetch('/api/status')).json();
  } catch {}
  if (!s) s = createGame(randomPlace(), { seed: crypto.getRandomValues(new Uint32Array(1))[0] });
  if (s.elapsed === s.checkpoint) s = continueDay(s);
  try {
    if (!slots.get('auto') || bootIssue) await persist(s);
    else saveLabel = 'Saved locally · Turn ' + s.turn;
  } catch (err) {
    bootIssue = err.message;
  }
  render();
  lock(false);
  if (bootIssue) notice(bootIssue);
  else if (!ready())
    notice('Choose a storyteller for free-form actions, or play with offline rules.', true);
}
boot().catch((err) => notice(err.message));
