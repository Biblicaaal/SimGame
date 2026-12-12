import { migrate, assertState } from './engine.js';
import { dateAt } from './accounts.js';
import { hash } from './places.js';
export function pack(s) {
  assertState(s);
  const data = JSON.stringify(s);
  return {
    format: 'elsewhere-save',
    schema: 2,
    stamp: new Date().toISOString(),
    label: s.player.name + ' · ' + dateAt(s.elapsed) + ' · ' + s.location.name,
    checksum: hash(data),
    data,
  };
}
export function unpack(record) {
  if (typeof record === 'string') record = JSON.parse(record);
  if (record?.format === 'elsewhere-save') {
    if (record.schema !== 2 || typeof record.data !== 'string' || hash(record.data) !== record.checksum)
      throw Error('Damaged save. Try the recovery copy.');
    record = JSON.parse(record.data);
  }
  return migrate(record);
}
export function recover(records) {
  const errors = [];
  for (const [slot, record] of records) {
    if (!record) continue;
    try {
      return { state: unpack(record), slot, errors };
    } catch {
      errors.push(slot);
    }
  }
  return { state: null, errors };
}
export function openSaves() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('elsewhere-life', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('lives');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      let expected;
      function transaction(mode, work) {
        return new Promise((done, fail) => {
          const tx = db.transaction('lives', mode),
            store = tx.objectStore('lives');
          let result, err;
          tx.oncomplete = () => done(result);
          tx.onabort = () => fail(err || tx.error || Error('Save interrupted.'));
          const read = store.getAllKeys();
          read.onsuccess = () => {
            const keys = read.result,
              values = store.getAll();
            values.onsuccess = () => {
              try {
                result = work(new Map(keys.map((key, i) => [key, values.result[i]])), store);
              } catch (e) {
                err = e;
                tx.abort();
              }
            };
          };
        });
      }
      const list = () => transaction('readonly', (rows) => rows);
      resolve({
        list,
        async boot(legacy) {
          const rows = await list();
          expected = rows.get('revision');
          return recover([
            ['auto', rows.get('auto')],
            ['recovery', rows.get('recovery')],
            ['legacy', legacy.getItem('elsewhere.save.v1')],
            ['legacy undo', legacy.getItem('elsewhere.undo.v1')],
          ]);
        },
        async save(state, slot = 'auto') {
          const record = pack(state);
          const next = await transaction('readwrite', (rows, store) => {
            if (expected !== rows.get('revision'))
              throw Error('A different tab saved this life. Reload before continuing.');
            if (slot === 'auto' && rows.has('auto')) {
              const old = rows.get('auto');
              if (recover([['auto', old]]).state) store.put(old, 'recovery');
              else store.put(old, 'damaged');
            }
            store.put(record, slot);
            const revision = (expected || 0) + 1;
            store.put(revision, 'revision');
            return revision;
          });
          expected = next;
        },
      });
    };
  });
}
