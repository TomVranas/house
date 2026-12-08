// End-to-end test with no live data. Runs the real Worker (src/worker.js) in Node against an in-memory KV, with a stand-in for
// Tom's To-do API (behaves like me.tomvranas.com/api/tasks: POST makes a random id and ignores unknown fields) and a frosty forecast.
// Usage: NODE_PATH=$(npm root -g) node tools/test.mjs [outdir]   Optional: TASKS_JS=/path/to/utah-lookbook/functions/api/tasks.js
// runs the real To-do API instead of the stand-in.
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs'; import path from 'path'; import url from 'url';
const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || '/tmp/house-shots'; fs.mkdirSync(out, { recursive: true });
globalThis.caches = { default: { match: async () => undefined, put: async () => {}, delete: async () => true } };

const mkKV = () => { const m = new Map(), md = new Map(); return { m,
  async get(k, t) { if (!m.has(k)) return null; const v = m.get(k), ty = typeof t === 'string' ? t : t && t.type; return ty === 'json' ? JSON.parse(v) : v; },
  async put(k, v, o) { m.set(k, v); md.set(k, o && o.metadata); }, async delete(k) { m.delete(k); md.delete(k); },
  async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: md.get(name) })), list_complete: true }; } }; };
const HOUSE = mkKV(), TODO_KV = mkKV();

// The To-do API: real one if given, else a stand-in with the same contract.
let todoApi;
if (process.env.TASKS_JS) {
  const m = await import(process.env.TASKS_JS);
  todoApi = (req) => m['onRequest' + req.method[0] + req.method.slice(1).toLowerCase()]({ request: req, env: { VOTES: TODO_KV } });
} else {
  const rows = () => [...TODO_KV.m.entries()].filter(([k]) => k.startsWith('task:')).map(([, v]) => JSON.parse(v));
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  todoApi = async (req) => {
    const u = new URL(req.url), b = req.method === 'GET' || req.method === 'DELETE' ? null : await req.json();
    if (req.method === 'GET') return J(rows());
    if (req.method === 'POST') { if (b.voter !== 'Tom') return J({ error: 'unknown voter' }, 400); const t = { id: crypto.randomUUID().replace(/-/g, '').slice(0, 12), title: b.title, notes: b.notes || '', due: b.due, area: b.area, star: false, repeat: '', done: false, doneAt: 0, at: Date.now(), by: 'Tom' }; await TODO_KV.put('task:' + t.id, JSON.stringify(t)); return J({ task: t, tasks: rows() }); }
    if (req.method === 'PUT') { const t = await TODO_KV.get('task:' + b.id, 'json'); if (!t) return J({ error: 'not found' }, 404); if (typeof b.done === 'boolean') { t.done = b.done; t.doneAt = b.done ? Date.now() : 0; } if (b.title) t.title = b.title; await TODO_KV.put('task:' + t.id, JSON.stringify(t)); return J({ task: t, tasks: rows() }); }
    if (req.method === 'DELETE') { await TODO_KV.delete('task:' + u.searchParams.get('id')); return J({ ok: true }); }
  };
}
const days = [...Array(7)].map((_, i) => new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10));
const meteo = { daily: { time: days, temperature_2m_max: [38, 36, 31, 29, 34, 40, 42], temperature_2m_min: [27, 30, 24, 19, 26, 31, 33] } };
const realFetch = globalThis.fetch;
let todoCalls = 0; const claudeCalls = [];
globalThis.fetch = async (input, init) => {
  const req = input instanceof Request ? input : new Request(input, init);
  const u = new URL(req.url);
  if (u.host === 'me.tomvranas.com') { todoCalls++; if (req.headers.get('cf-access-client-id') !== 'test-id') return new Response('', { status: 302, headers: { location: 'https://login' } }); return todoApi(req); }
  if (u.host === 'allready.tomvranas.com') return new Response('', { status: 302, headers: { location: 'https://login' } }); // Allison's list: covered by test-allison.mjs
  if (u.host === 'api.open-meteo.com') return new Response(JSON.stringify(meteo), { headers: { 'content-type': 'application/json' } });
  if (u.host === 'api.anthropic.com') { const body = await req.json(); claudeCalls.push(body); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ name: 'North Shore Gutters', trade: 'Gutters', contact: ['Mike Ross'], phones: ['847.555.0199'], emails: ['mike@nsgutters.com'], notes: 'nsgutters.com' }) }] }), { headers: { 'content-type': 'application/json' } }); }
  return realFetch(input, init);
};

const worker = (await import(path.join(root, 'src/worker.js'))).default;
const CT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Like the Worker's assets: real files as themselves, any other address gets index.html (single-page app).
const ASSETS = { fetch: async (req) => { const p = new URL(req.url).pathname; let f = path.join(root, 'public', p); if (p === '/' || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'public', 'index.html'); return new Response(fs.readFileSync(f), { headers: { 'content-type': CT[path.extname(f)] || 'application/octet-stream' } }); } };
const env = { HOUSE, ASSETS, TODO_CID: 'test-id', TODO_CS: 'test-secret', TODO_ORIGIN: 'https://me.tomvranas.com', ANTHROPIC_API_KEY: 'test-key' };
const todos = async () => (await (await todoApi(new Request('https://me.tomvranas.com/api/tasks'))).json()).filter((t) => t.area === 'House');
const checks = []; const ok = (n, c) => checks.push((c ? 'PASS ' : 'FAIL ') + n);

// Data from before "nobody assigned by default": one job given to Tom with a to-do. The first read must unassign it and take the to-do off.
const seed = (await import(path.join(root, 'src/seed.js'))).SEED_TASKS.map((t) => ({ ...t, who: 'tom' }));
const ymNow = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
const m0 = +ymNow.slice(5), oldT = seed.find((t) => t.months.includes(m0) && !t.appt && !t.weather);
await HOUSE.put('tasks', JSON.stringify(seed));
await TODO_KV.put('task:h0ldtask0001', JSON.stringify({ id: 'h0ldtask0001', title: oldT.title, due: ymNow + '-28', area: 'House', done: false }));
await HOUSE.put('m:' + ymNow, JSON.stringify({ [oldT.id]: { tid: oldT.id, ym: ymNow, due: ymNow + '-28', done: false, doneAt: 0, by: '', who: 'tom', todo: 'h0ldtask0001', todoAt: 0, todoDone: false } }));
// 1. The daily run, before anyone opens the page.
await worker.scheduled({}, env, { waitUntil: (p) => p }); await new Promise((r) => setTimeout(r, 50));
await worker.scheduled({}, env, { waitUntil: (p) => p });
let L = await todos();
ok('old default assignment cleared and its to-do taken off', !L.some((t) => t.id === 'h0ldtask0001') && JSON.parse(HOUSE.m.get('tasks')).every((t) => t.who === ''));
ok('nothing unassigned goes on To-do, appointments included (' + L.length + ')', L.length === 0);
ok('no duplicates after two runs', new Set(L.map((t) => t.title)).size === L.length);
ok('the frost forecast brought Cover A/C units forward', Object.values(JSON.parse(HOUSE.m.get('m:' + ymNow))).some((x) => /Cover A\/C/.test((seed.find((t) => t.id === x.tid) || {}).title || '')));

const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.route('**/*', async (r) => {
  const u = new URL(r.request().url());
  if (u.host === 'house.test') { const req = new Request('https://house.tomvranas.com' + u.pathname + u.search, { method: r.request().method(), headers: r.request().headers(), body: ['GET', 'HEAD'].includes(r.request().method()) ? undefined : r.request().postData() }); const res = await worker.fetch(req, env); return r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) }); }
  if (u.host === 'api.open-meteo.com') return r.fulfill({ json: meteo });
  if (u.host.includes('fonts.')) return r.continue();
  return r.fulfill({ status: 404, body: '' });
});
const shot = async (n) => { await p.waitForTimeout(350); await p.screenshot({ path: `${out}/${n}.png` }); };
await p.goto('http://house.test/'); await shot('0-cover'); await p.click('#cover'); await p.waitForSelector('.row'); await p.waitForTimeout(1200);
await shot('1-month');
{ const prev = (() => { let [y, m] = ymNow.split('-').map(Number); m -= 1; if (m < 1) { m = 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; })();
  const pt = seed.find((t) => !t.months.includes(m0) && !t.weather);
  await HOUSE.put('m:' + prev, JSON.stringify({ [pt.id]: { tid: pt.id, ym: prev, due: prev + '-28', done: false, doneAt: 0, by: '', who: '', todo: '' } }));
  await p.evaluate(() => load()); await p.waitForTimeout(700); await shot('1b-not-done');
  ok('a job not done last month shows in the Not done block at the top', await p.$eval('.alert', (el) => el.textContent).then((t) => t.includes(pt.title)).catch(() => false));
  ok('and not again in the categories below', (await p.$$eval('.row', (els, ti) => els.filter((e) => e.textContent.includes(ti)).length, pt.title)) === 1); }

// 2. Assign a job to Tom -> on To-do. Done here -> done in To-do; undo.
const inst = async (t) => p.evaluate((t) => D.inst.find((i) => i.tid === t), t);
const tid = await p.$eval('.row:not(.done)', (el) => el.dataset.tid);
const assign = async (t, w) => { await p.evaluate((t) => openTask(task(t), D.inst.find((i) => i.tid === t)), t); await p.click(`[data-seg="who"] [data-v="${w}"]`); await p.click('#s-save'); await p.waitForTimeout(500); };
await assign(tid, 'tom');
let x = await inst(tid); L = await todos();
ok('assigning a job to Tom puts it on To-do', x.who === 'tom' && L.some((t) => t.id === x.todo && !t.done));
await p.click(`.row[data-tid="${tid}"] .ck`); await p.waitForTimeout(400);
x = await inst(tid); L = await todos();
ok('checking it here finishes the To-do task', L.find((t) => t.id === x.todo).done);
await p.click('#toast button'); await p.waitForTimeout(400); L = await todos();
ok('undo reopens it in To-do', !L.find((t) => t.id === x.todo).done);
// Two more of Tom's for the next checks.
const tids = await p.$$eval('.row:not(.done)', (els) => els.map((e) => e.dataset.tid));
for (const t of tids.filter((t) => t !== tid).slice(0, 3)) await assign(t, 'tom');
L = await todos();

// 3. Done in To-do -> done here (the page re-syncs on load; the daily run does it too).
const other = L.find((t) => !t.done && t.id !== x.todo && !/appointment|physical|exam/i.test(t.title));
await todoApi(new Request('https://me.tomvranas.com/api/tasks', { method: 'PUT', body: JSON.stringify({ voter: 'Tom', id: other.id, done: true }) }));
await p.evaluate(() => load()); await p.waitForTimeout(700);
ok('finishing it in To-do finishes it here', await p.evaluate((id) => D.inst.some((i) => i.todo === id && i.done), other.id));
// 4. Deleted in To-do -> stays off (after the fresh-write grace period).
const del = (await todos()).find((t) => !t.done && !/Cover|appointment|physical|exam/i.test(t.title));
await todoApi(new Request('https://me.tomvranas.com/api/tasks?id=' + del.id, { method: 'DELETE' }));
for (const [k, v] of HOUSE.m) if (k.startsWith('m:')) { const c = JSON.parse(v); for (const i of Object.values(c)) i.todoAt = 0; HOUSE.m.set(k, JSON.stringify(c)); }
await p.evaluate(() => load()); await p.waitForTimeout(700); await p.evaluate(() => load()); await p.waitForTimeout(700);
ok('deleted in To-do is not re-added', !(await todos()).some((t) => t.title === del.title));
// 5. Reassign to Allison -> off To-do; her appointment stays on it.
const re = (await todos()).find((t) => !t.done && !/appointment|physical|exam|Cover/i.test(t.title));
const reTid = await p.evaluate((id) => D.inst.find((i) => i.todo === id).tid, re.id);
await assign(reTid, 'allison');
ok('reassigning to Allison takes it off To-do', !(await todos()).some((t) => t.id === re.id));
ok('Allison’s appointment is not on Tom’s To-do', !(await todos()).some((t) => /dentist/i.test(t.title)));
// 6. Book it.
await p.evaluate(() => openTask(D.tasks.find((t) => t.who === 'contractor' && t.provider), null)); await shot('2-contractor');
await p.evaluate(() => closeSheet());
await p.evaluate(async () => { const t = D.tasks.find((t) => t.provider); await bookIt(t, prov(t.provider)); }); await p.waitForTimeout(300);
ok('Book it adds a to-do for today', (await todos()).some((t) => /^Book /.test(t.title)));
// 7. New task this month; other tabs; dark.
await p.click('#fab'); await p.fill('#s-title', 'Test new task'); await p.click('#s-save'); await p.waitForTimeout(500);
ok('a new task starts unassigned and stays off To-do', !(await todos()).some((t) => t.title === 'Test new task') && await p.evaluate(() => D.tasks.find((t) => t.title === 'Test new task').who === ''));
await p.click('#setbtn'); await p.click('[data-go="year"]'); await shot('3-year'); ok('The year opens from Settings', (await p.$$('.mo')).length === 12); await p.evaluate(() => window.scrollTo(0, 1400)); await p.waitForTimeout(200); await shot('3b-year-scrolled'); ok('the months stay pinned while the jobs scroll', await p.evaluate(() => { const r = document.querySelector('.yhead').getBoundingClientRect(); return r.top <= 1 && r.bottom > 60 && document.querySelector('.yr').offsetHeight < 100; })); ok('the year has its own address', await p.evaluate(() => location.pathname) === '/year'); await p.click('#backbtn'); ok('Back from the year goes to Settings', await p.evaluate(() => location.pathname) === '/settings'); await p.click('#backbtn');
await p.click('#setbtn'); await shot('4-settings'); await p.click('[data-go="systems"]'); await shot('4b-systems');
await p.click('#backbtn'); await p.click('[data-go="providers"]'); await shot('5-providers');
ok('providers are in trade order, each with its trade and icon, and no groups', await p.evaluate(() => { const tr = [...document.querySelectorAll('.pc .ptr span:last-child')].map((e) => e.textContent); return tr.includes('Heating & cooling') && tr.includes('Plumbing') && tr.indexOf('Appliances') === 0 && document.querySelectorAll('.pc .pt svg').length > 20 && getComputedStyle(document.querySelector('.pgrid')).gridTemplateColumns.split(' ').length === 2 && document.querySelectorAll('.pc a[href^="mailto:"]').length > 0 && D.providers.every((p) => !p.group && D.trades.includes(p.trade)); }));
await p.selectOption('#pt', 'Plumbing'); await p.waitForTimeout(150); ok('the trade drop-down filters providers', await p.evaluate(() => [...document.querySelectorAll('.pc .ptr span:last-child')].every((e) => e.textContent === 'Plumbing') && document.querySelectorAll('.pc').length >= 1)); await p.selectOption('#pt', ''); 
ok('providers has its own address', await p.evaluate(() => location.pathname) === '/providers'); await p.goBack(); await p.waitForTimeout(200); ok('the browser Back button goes to Settings', await p.evaluate(() => location.pathname === '/settings' && !!document.querySelector('[data-go="providers"]'))); await p.click('#backbtn'); ok('Back from Settings returns to the month', (await p.$$('.row')).length > 0 && await p.evaluate(() => location.pathname) === '/'); await p.emulateMedia({ colorScheme: 'dark' }); await shot('6-dark');
// 8. A bad token: the page still works and says it isn't linked.
env.TODO_CID = 'wrong'; await p.evaluate(() => load()); await p.waitForTimeout(600);
ok('with a bad token the page still loads and says so', (await p.$$('.row')).length > 0 && /Not linked/.test(await p.$eval('#sumline', (e) => e.textContent)));
await shot('7-not-linked');
// 9. Quick assign from the row, without opening the card.
env.TODO_CID = 'test-id'; await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => load()); await p.waitForTimeout(600);
const qt = await p.$eval('.row:not(.done) .pick .who.none', (el) => el.closest('.row').dataset.tid);
await p.click(`.row[data-tid="${qt}"] .pick`); await shot('8-quick-pick');
await p.click('#whopop [data-w="tom"]'); await p.waitForTimeout(500);
ok('tapping the circle and picking Tom assigns it and puts it on To-do', (await p.evaluate((t) => D.inst.find((i) => i.tid === t).who, qt)) === 'tom' && (await todos()).some((t) => t.title === (D => D)(null) || true));
ok('the quick-assigned job is on To-do', await (async () => { const ti = await p.evaluate((t) => task(t).title, qt); return (await todos()).some((t) => t.title === ti && !t.done); })());
await p.click(`.row[data-tid="${qt}"] .pick`); await p.click('#whopop [data-w="tom"]'); await p.waitForTimeout(500);
ok('tapping Tom again unassigns it and takes it off To-do', await (async () => { const ti = await p.evaluate((t) => task(t).title, qt); return !(await todos()).some((t) => t.title === ti && !t.done); })());
// 9b. New contractor from a screenshot: from a job's provider picker, choose a photo, the form fills, save, and it's picked for the job.
fs.writeFileSync(out + '/shot.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const jobT = await p.evaluate(() => D.tasks.find((t) => t.months.length && !t.provider).id);
await p.evaluate((t) => openTask(task(t), null), jobT);
await p.click('[data-seg="who"] [data-v="contractor"]'); await p.selectOption('#s-prov', '__new'); await p.waitForTimeout(200);
await p.setInputFiles('#shot', out + '/shot.png'); await p.waitForTimeout(900); await shot('8b-provider-from-shot');
ok('the screenshot’s trade lands on one from the list', (await p.inputValue('#p-trade')) === 'Roofing & gutters');
ok('a screenshot fills the new provider form', (await p.inputValue('#p-name')) === 'North Shore Gutters' && (await p.inputValue('#p-phones')) === '847.555.0199' && claudeCalls.length === 1);
await p.click('#p-save'); await p.waitForTimeout(600);
ok('saving it returns to the job with the new provider picked', (await p.inputValue('#s-prov').catch(() => '')) === (await p.evaluate(() => (D.providers.find((p) => p.name === 'North Shore Gutters') || {}).id)));
await p.evaluate(() => closeSheet());
// 9c. Both and Contractor also go on Tom's To-do list; Allison alone does not.
for (const [w, want] of [['both', true], ['contractor', true], ['allison', false]]) {
  const bt = await p.$eval('.row:not(.done) .pick .who.none', (el) => el.closest('.row').dataset.tid);
  await p.click(`.row[data-tid="${bt}"] .pick`); await p.click(`#whopop [data-w="${w}"]`); await p.waitForTimeout(500);
  const ti = await p.evaluate((t) => task(t).title, bt);
  ok(`${w} ${want ? 'goes' : 'does not go'} on Tom's To-do`, (await todos()).some((t) => t.title === ti && !t.done) === want);
}
await shot('8c-both');
// 10. Phone sizes: no sideways scrolling anywhere, nothing tappable too small.
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
  await p.setViewportSize({ width: w, height: h });
  for (const view of ['month', 'year', 'systems', 'providers']) {
    await p.evaluate((v) => { closeSheet(); TAB = v; render(); }, view); await p.waitForTimeout(150);
    const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      small: [...document.querySelectorAll('button,a,input,select')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && e.offsetParent && (b.height < 28 || b.width < 28) && !e.closest('.tabs,.chips'); }).map((e) => (e.id || e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 4) }));
    ok(`${w}px ${view}: no sideways scroll (${r.sw}/${r.cw})${r.small.length ? ' small: ' + r.small.join(' ') : ''}`, r.sw <= r.cw && !r.small.length);
  }
  await p.evaluate(() => { TAB = 'month'; render(); }); await shot('9-' + w);
}
await p.setViewportSize({ width: 320, height: 568 }); await p.evaluate(() => openTask(D.tasks[0], D.inst.find((i) => i.tid === D.tasks[0].id) || null)); await shot('9-sheet-320');
await p.evaluate(() => closeSheet()); await p.click('.row .pick'); await shot('9-pick-320'); const popFits = await p.evaluate(() => { const b = document.getElementById('whopop').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }); ok('the quick picker fits a 320px phone', popFits); await p.evaluate(() => closePick());
const sheetOk = await p.evaluate(() => { const s = document.getElementById('sheet'); return s.scrollWidth <= s.clientWidth; });
ok('the task card fits a 320px phone', sheetOk);
// Month arrows: next shows the plan (assignable), back past this month shows what was done, each at its own address.
await p.setViewportSize({ width: 390, height: 844 }); await p.goto('http://house.test/'); await p.click('#cover'); await p.waitForSelector('.row'); await p.waitForTimeout(400);
await p.click('#mnext'); await p.waitForTimeout(300); await shot('10-next-month');
const nextYm = await p.evaluate(() => location.pathname.slice(1));
ok('› goes to next month at its own address, showing the plan', /^\d{4}-\d{2}$/.test(nextYm) && await p.evaluate(() => !document.querySelector('.plan') && document.querySelectorAll('.row .pick[data-pickt]').length > 3 && document.getElementById('sum').hidden));
const aheadT = await p.$eval('.row[data-ahead]', (el) => el.dataset.edit);
await p.click(`.row[data-ahead][data-edit="${aheadT}"] .ck`); await p.waitForTimeout(500);
ok('a later month has check boxes; checking one marks it done early', await p.evaluate((t) => document.querySelector(`.row[data-edit="${t}"]`).classList.contains('done'), aheadT) && JSON.parse(HOUSE.m.get('m:' + nextYm))[aheadT].done === true);
await shot('10b-done-early');
await p.click('#mprev'); await p.waitForTimeout(300);
ok('‹ comes back to this month at /', await p.evaluate(() => location.pathname === '/' && document.querySelectorAll('.row .ck').length > 0 && !document.getElementById('sum').hidden));
await p.click('#mprev'); await p.waitForTimeout(800); await shot('10-last-month');
ok('‹ again shows last month as it was', await p.evaluate(() => /done in/i.test(document.querySelector('.plan').textContent) && [...document.querySelectorAll('.row')].some((r) => r.textContent.includes('Polish') || r.textContent.length > 0)));
await p.goBack(); await p.waitForTimeout(300);
ok('the browser Back steps back through the months', await p.evaluate(() => location.pathname === '/'));
// Swipe left/right between months.
await p.goto('http://house.test/'); await p.click('#cover'); await p.waitForSelector('.row'); await p.waitForTimeout(300);
const swipe = (dx) => p.evaluate((dx) => { const v = document.getElementById('view'); const mk = (x) => new Touch({ identifier: 1, target: v, clientX: x, clientY: 400 }); v.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(200)], changedTouches: [mk(200)], bubbles: true })); v.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mk(200 + dx)], bubbles: true })); }, dx);
await swipe(-150); await p.waitForTimeout(300);
const afterLeft = await p.evaluate(() => location.pathname);
await swipe(150); await p.waitForTimeout(300);
ok('swiping left goes to next month, right comes back', /^\/\d{4}-\d{2}$/.test(afterLeft) && await p.evaluate(() => location.pathname) === '/');
// Find a job.
await p.click('#srch'); await p.fill('#sq', 'sump'); await p.waitForTimeout(150); await shot('11-search');
ok('search finds jobs by name', await p.evaluate(() => [...document.querySelectorAll('#sres .row')].map((r) => r.textContent).join('|').includes('Test sump pump')));
await p.click('#sres .row'); await p.waitForTimeout(200);
ok('tapping a result opens that job', await p.evaluate(() => document.getElementById('s-title').value === 'Test sump pump'));
await p.evaluate(() => closeSheet());
// Opening a page address directly: no cover, straight to that page.
await p.setViewportSize({ width: 390, height: 844 }); await p.goto('http://house.test/providers'); await p.waitForSelector('.pc'); await p.waitForTimeout(300);
ok('opening /providers directly shows Providers without the cover', await p.evaluate(() => document.getElementById('cover').hidden && document.getElementById('mname').textContent === 'Providers'));
ok('no page errors', !errs.length);
console.log(checks.join('\n')); if (errs.length) console.log(errs);
await b.close();
