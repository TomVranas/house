// The house app's only link to Tom's life-planner app: its To-do API (me.tomvranas.com/api/tasks), called the way the To-do
// page calls it, signed in with a Cloudflare Access service token kept as Worker secrets (TODO_CID, TODO_CS).
// GET -> every task; POST {voter,title,due,area} -> {task}; PUT {voter,id,done} -> {task}; DELETE ?id= -> {ok}.
const UA = 'house-app/1.0 (+https://house.tomvranas.com)';

export function todoClient(env) {
  const origin = (env.TODO_ORIGIN || 'https://me.tomvranas.com').replace(/\/$/, '');
  const ready = !!(env.TODO_CID && env.TODO_CS);
  const headers = () => ({ 'content-type': 'application/json', 'user-agent': UA, 'cf-access-client-id': env.TODO_CID, 'cf-access-client-secret': env.TODO_CS });
  async function call(method, body, q) {
    const r = await fetch(origin + '/api/tasks' + (q || ''), { method, headers: headers(), body: body ? JSON.stringify(Object.assign({ voter: 'Tom' }, body)) : undefined, redirect: 'manual' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !/json/.test(ct)) throw new Error('To-do ' + method + ' ' + r.status + (r.status === 302 ? ' (token not accepted)' : ''));
    return r.json();
  }
  let cache = null; // one list read per request
  return {
    ready,
    async list(fresh) { if (!ready) return []; if (!cache || fresh) cache = await call('GET'); return cache; },
    async get(id) { return (await this.list()).find((t) => t.id === id) || null; },
    async create(t) { const j = await call('POST', { title: t.title, due: t.due || '', area: 'House', star: false, repeat: '', notes: t.notes || '' }); if (cache && j.task) cache.push(j.task); return j.task; },
    async setDone(id, done) { const j = await call('PUT', { id, done: !!done }); if (cache && j.task) { const i = cache.findIndex((x) => x.id === id); if (i >= 0) cache[i] = j.task; } return j.task; },
    async update(id, fields) { const j = await call('PUT', Object.assign({ id }, fields)); if (cache && j.task) { const i = cache.findIndex((x) => x.id === id); if (i >= 0) cache[i] = j.task; } return j.task; },
    // The To-do list can lag a fresh write by a minute or two; before treating a task as deleted, ask for it directly.
    async exists(id) { try { await call('PUT', { id }); return true; } catch (e) { return !/ 404/.test(e.message); } },
    async remove(id) { await call('DELETE', null, '?id=' + encodeURIComponent(id)); if (cache) cache = cache.filter((x) => x.id !== id); },
  };
}
