// The house app's only link to the life-planner apps: their To-do API, called the way the To-do page calls it, signed in with
// a Cloudflare Access service token kept as Worker secrets (TODO_CID, TODO_CS). Tom's list is me.tomvranas.com; Allison's is
// her app, All Ready (allready.tomvranas.com), which runs the same To-do code. The same token signs in to both.
// GET -> every task; POST {voter,title,due,area} -> {task}; PUT {voter,id,done} -> {task}; DELETE ?id= -> {ok}.
const UA = 'house-app/1.0 (+https://house.tomvranas.com)';

const LIST = {
  tom: { origin: (env) => env.TODO_ORIGIN || 'https://me.tomvranas.com', voter: 'Tom' },
  allison: { origin: (env) => env.ALLISON_TODO_ORIGIN || 'https://allready.tomvranas.com', voter: 'Allison' },
};

export function todoClient(env, who) {
  who = LIST[who] ? who : 'tom';
  const origin = LIST[who].origin(env).replace(/\/$/, ''), voter = LIST[who].voter;
  const ready = !!(env.TODO_CID && env.TODO_CS);
  let dead = ''; // once the token is refused, stop asking for the rest of this request
  const headers = () => ({ 'content-type': 'application/json', 'user-agent': UA, 'cf-access-client-id': env.TODO_CID, 'cf-access-client-secret': env.TODO_CS });
  async function call(method, body, q) {
    if (dead) throw new Error(dead);
    const r = await fetch(origin + '/api/tasks' + (q || ''), { method, headers: headers(), body: body ? JSON.stringify(Object.assign({ voter }, body)) : undefined, redirect: 'manual' });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !/json/.test(ct)) {
      const msg = 'To-do ' + method + ' ' + r.status + (r.status === 302 ? ' (token not accepted)' : '');
      if (r.status !== 404) dead = msg;
      throw new Error(msg);
    }
    return r.json();
  }
  let cache = null; // one list read per request
  return {
    who,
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

// Both lists. A job goes on whichever lists want it (see LISTS in house.js); `ready` is true when the token is set.
export function todoLists(env) {
  const tom = todoClient(env, 'tom'), allison = todoClient(env, 'allison');
  return { ready: tom.ready, tom, allison, all: [tom, allison] };
}
