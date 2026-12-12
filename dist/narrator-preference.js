import { PROVIDERS } from './ai.js';
const KEY = 'elsewhere.narrator.v1';
export function readNarratorPreference(storage) {
  const fallback = { provider: 'openrouter', key: '', model: 'openrouter/free' };
  try {
    const value = JSON.parse(storage.getItem(KEY) || 'null');
    if (value && (value.provider === 'offline' || Object.hasOwn(PROVIDERS, value.provider)))
      return {
        provider: value.provider,
        key: '',
        model: typeof value.model === 'string' ? value.model : 'openrouter/free',
      };
  } catch {}
  return fallback;
}
export function saveNarratorPreference(storage, config) {
  // Persist the selected mode, never the credential. Reloading cannot silently
  // switch an AI player to the offline rules.
  try {
    storage.setItem(KEY, JSON.stringify({ provider: config.provider, model: config.model }));
  } catch {}
}
