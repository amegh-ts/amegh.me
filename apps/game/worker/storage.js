// Storage for the lobby room. Player profiles (keys "p:<hashed device>") go to Cloudflare D1 when a D1 database is bound as
// env.DB; everything else (guestbook, leaderboard, settings, audit log) stays in the Durable Object's own storage. With no
// D1 bound it all stays in the Durable Object, so the game works before the database is created.

const SCHEMA = 'CREATE TABLE IF NOT EXISTS profiles (device TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)';

export function createStorage(doStorage, db, log = console) {
  const isProfile = (k) => db && typeof k === 'string' && k.startsWith('p:');
  let ready = null;
  const ensure = () => (ready ||= Promise.resolve(db.prepare(SCHEMA).run()).catch((e) => { ready = null; throw e; }));
  return {
    async get(k) {
      if (!isProfile(k)) return doStorage.get(k);
      try {
        await ensure();
        const row = await db.prepare('SELECT data FROM profiles WHERE device = ?').bind(k.slice(2)).first();
        if (row?.data) return JSON.parse(row.data);
      } catch (e) { log.error?.('d1 read failed, using the room storage', e?.message); return doStorage.get(k); }
      // a profile saved before D1 was set up: use it, and move it across
      const old = await doStorage.get(k);
      if (old) { this.put(k, old); }
      return old;
    },
    async put(k, v) {
      if (!isProfile(k)) return doStorage.put(k, v);
      try {
        await ensure();
        await db.prepare('INSERT INTO profiles (device, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(device) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(k.slice(2), JSON.stringify(v), Date.now()).run();
      } catch (e) { log.error?.('d1 write failed, using the room storage', e?.message); return doStorage.put(k, v); }
    },
    async delete(k) {
      if (!isProfile(k)) return doStorage.delete(k);
      try { await ensure(); await db.prepare('DELETE FROM profiles WHERE device = ?').bind(k.slice(2)).run(); } catch (e) { log.error?.('d1 delete failed', e?.message); }
      return doStorage.delete(k);
    },
  };
}
