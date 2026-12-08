// Allison's list: jobs for her (and both/contractor jobs) go on her To-do in All Ready (allready.tomvranas.com), checked off on
// either list they're done everywhere, and a refused token on her side never stops Tom's list. No live data: both To-do APIs are
// the real tasks.js from utah-lookbook, each on its own in-memory store.
// Usage: TASKS_JS=/path/to/utah-lookbook/functions/api/tasks.js node tools/test-allison.mjs
import path from 'path'; import url from 'url';
const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
globalThis.caches = { default: { match: async () => undefined, put: async () => {}, delete: async () => true } };
const mkKV = () => { const m = new Map(); return { m,
  async get(k, t) { if (!m.has(k)) return null; const v = m.get(k), ty = typeof t === 'string' ? t : t && t.type; return ty === 'json' ? JSON.parse(v) : v; },
  async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); },
  async list({ prefix } = {}) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix || '')).map((name) => ({ name })), list_complete: true }; },
  async getWithMetadata(k, t) { return { value: await this.get(k, t), metadata: null }; } }; };
const HOUSE = mkKV(), TOM = mkKV(), AL = mkKV();
const tasksJs = await import(process.env.TASKS_JS || path.join(root, '../utah-lookbook/functions/api/tasks.js'));
const api = (kv) => (req) => tasksJs['onRequest' + req.method[0] + req.method.slice(1).toLowerCase()]({ request: req, env: { VOTES: kv } });
let alAccepts = true;
const days = [...Array(7)].map((_, i) => new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10));
const meteo = { daily: { time: days, temperature_2m_max: days.map(() => 50), temperature_2m_min: days.map(() => 45) } };
globalThis.fetch = async (input, init) => {
  const req = input instanceof Request ? input : new Request(input, init), u = new URL(req.url);
  const signed = req.headers.get('cf-access-client-id') === 'test-id';
  if (u.host === 'me.tomvranas.com') return signed ? api(TOM)(req) : new Response('', { status: 302 });
  if (u.host === 'allready.tomvranas.com') return signed && alAccepts ? api(AL)(req) : new Response('', { status: 302 });
  if (u.host === 'api.open-meteo.com') return new Response(JSON.stringify(meteo), { headers: { 'content-type': 'application/json' } });
  throw new Error('unexpected fetch ' + u.host);
};
const worker = (await import(path.join(root, 'src/worker.js'))).default;
const env = { HOUSE, TODO_CID: 'test-id', TODO_CS: 'test-secret', ASSETS: { fetch: async () => new Response('') } };
const call = async (method, body) => (await worker.fetch(new Request('https://house.tomvranas.com/api/house', { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env)).json();
const list = async (kv, host) => (await (await api(kv)(new Request('https://' + host + '/api/tasks'))).json()).filter((t) => t.area === 'House');
const checks = []; const ok = (n, c) => checks.push((c ? 'PASS ' : 'FAIL ') + n);

const seed = (await import(path.join(root, 'src/seed.js'))).SEED_TASKS;
await HOUSE.put('tasks', JSON.stringify(seed));
let g = await call('GET'); const ym = g.ym, m = +ym.slice(5);
const jobs = seed.filter((t) => t.months.includes(m) && !t.weather && !t.appt).slice(0, 4);
ok('linked (' + jobs.length + ' jobs this month)', g.todo === true && jobs.length >= 3);
const [a, b2, c, d] = jobs;
await call('POST', { op: 'inst', ym, tid: a.id, who: 'allison' });
await call('POST', { op: 'inst', ym, tid: b2.id, who: 'both' });
await call('POST', { op: 'inst', ym, tid: c.id, who: 'tom' });
let T = await list(TOM, 'me'), A = await list(AL, 'allready');
ok('her job is on her list only', A.some((t) => t.title === a.title) && !T.some((t) => t.title === a.title));
ok('a both job is on both lists', A.some((t) => t.title === b2.title) && T.some((t) => t.title === b2.title));
ok('his job is on his list only', T.some((t) => t.title === c.title) && !A.some((t) => t.title === c.title));
// She checks off the both job in All Ready: the house shows it done by her, and it's ticked on Tom's list too.
const ab = A.find((t) => t.title === b2.title);
await api(AL)(new Request('https://allready/api/tasks', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ voter: 'Allison', id: ab.id, done: true }) }));
g = await call('GET'); let x = g.inst.find((i) => i.tid === b2.id);
ok('checked off in All Ready: done in the house, by her', x && x.done && x.by === 'allison');
await call('GET'); T = await list(TOM, 'me');
ok('…and ticked on Tom\'s list', T.find((t) => t.title === b2.title).done === true);
// Checked off in the house: ticked on her list.
await call('POST', { op: 'inst', ym, tid: a.id, done: true, by: 'allison' });
A = await list(AL, 'allready');
ok('checked off in the house: ticked on her list', A.find((t) => t.title === a.title).done === true);
// Unassigned from her: taken off her list.
await call('POST', { op: 'inst', ym, tid: d.id, who: 'allison' }); await call('POST', { op: 'inst', ym, tid: d.id, who: '' });
A = await list(AL, 'allready');
ok('unassigned: taken off her list', !A.some((t) => t.title === d.title));
// Her side refuses the token: Tom's list still works.
alAccepts = false;
await call('POST', { op: 'inst', ym, tid: d.id, who: 'both' });
T = await list(TOM, 'me'); g = await call('GET');
ok('her token refused: Tom\'s list still gets the job, page still linked', T.some((t) => t.title === d.title) && g.todo === true);
alAccepts = true; await call('GET'); A = await list(AL, 'allready');
ok('…and hers catches up once it\'s accepted', A.some((t) => t.title === d.title));
ok('no duplicates on either list', new Set((await list(AL, 'allready')).map((t) => t.title)).size === (await list(AL, 'allready')).length && new Set((await list(TOM, 'me')).map((t) => t.title)).size === (await list(TOM, 'me')).length);
console.log(checks.join('\n'));
process.exit(checks.some((l) => l.startsWith('FAIL')) ? 1 : 0);
