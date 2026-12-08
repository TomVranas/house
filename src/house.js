// House: recurring upkeep for the Glenview house. Its own app and storage; its only link to Tom's life-planner app is the To-do list.
// KV (HOUSE): tasks (recurring templates), providers, items (systems & appliances), m:YYYY-MM (that month's instances by template id),
// img:<id> (label photos).
// An instance is {tid, ym, due, done, doneAt, by, who, todo, todoAt, todoDone, atodo?, atodoAt?, atodoDone?, skip?, why?}.
// Jobs get a To-do task (area "House") on Tom's list (todo…) and on Allison's in All Ready (atodo…); `…Done` is the To-do state
// last seen, so a sync can tell which side changed.
import { SEED_TASKS, SEED_PROVIDERS } from './seed.js';
import { todoLists } from './todo.js';
import { TRADES, normTrade } from './trades.js';

const TZ = 'America/Chicago';
const GLENVIEW = { lat: 42.0698, lon: -87.7878 };
export const ymNow = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const ymAdd = (ym, n) => { let [y, m] = ym.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}-${String(m).padStart(2, '0')}`; };
const lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`; };
// Unfinished jobs keep carrying forward (flagged "Not done in …") for up to a year.
const pastMonths = (ym) => Array.from({ length: 12 }, (_, i) => ymAdd(ym, -(i + 1)));
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 10);
const S = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
const WHO = ['', 'tom', 'allison', 'both', 'contractor']; // '' = not assigned (the default)
const CATS = ['Kitchen', 'Inside', 'Systems', 'Outside', 'Cars', 'Admin', 'Appointments'];

async function getJ(env, k, d) { try { const v = await env.HOUSE.get(k, { type: 'json' }); return v == null ? d : v; } catch (e) { return d; } }
const putJ = (env, k, v) => env.HOUSE.put(k, JSON.stringify(v));
const newInst = (t, ym, extra) => Object.assign({ tid: t.id, ym, due: lastDay(ym), done: false, doneAt: 0, by: '', who: t.who, todo: '' }, extra || {});

async function loadHouse(env) {
  let tasks = await getJ(env, 'tasks', null), providers = await getJ(env, 'providers', null);
  if (!tasks) { tasks = SEED_TASKS; await putJ(env, 'tasks', tasks); }
  if (!providers) { providers = SEED_PROVIDERS; await putJ(env, 'providers', providers); }
  // v2 (Dec 7): nothing is assigned by default. Clear the first seed's defaults and this season's open instances once.
  const v = +((await env.HOUSE.get('v')) || 0);
  if (v < 2) {
    for (const t of tasks) t.who = '';
    await putJ(env, 'tasks', tasks);
    const now = ymNow();
    for (const ym of [now].concat(pastMonths(now))) { const c = await getJ(env, 'm:' + ym, null); if (!c) continue; for (const x of Object.values(c)) if (!x.done) x.who = ''; await putJ(env, 'm:' + ym, c); }
    await env.HOUSE.put('v', '2');
  }
  // v3 (Dec 7): one trade per provider from a fixed list (no groups). A more specific old trade goes into the notes.
  if (v < 3) {
    for (const p of providers) {
      const old = String(p.trade || '').trim(), t = normTrade(old);
      if (old && !t.toLowerCase().includes(old.toLowerCase()) && !/^a\/c/i.test(old) && !(p.notes || '').includes(old)) p.notes = ('Specialty: ' + old + (p.notes ? '. ' + p.notes : '')).slice(0, 600);
      p.trade = t; delete p.group;
    }
    await putJ(env, 'providers', providers);
    await env.HOUSE.put('v', '3');
  }
  return { tasks, providers, items: await getJ(env, 'items', []) };
}
async function firedThisSeason(env, t, ym) {
  const w = (t.weather && t.weather.window) || [];
  if (w.length !== 2) return false;
  for (let i = 1; i <= 3; i++) { const p = ymAdd(ym, -i), pm = +p.slice(5); if (pm < w[0] || pm > w[1]) continue; const c = await getJ(env, 'm:' + p, {}); if (c[t.id]) return true; }
  return false;
}
async function ensureMonth(env, tasks, ym) {
  const k = 'm:' + ym, cur = await getJ(env, k, {}), m = +ym.slice(5);
  let changed = false;
  for (const t of tasks) {
    if (!t.months || !t.months.includes(m) || cur[t.id]) continue;
    if (t.weather && await firedThisSeason(env, t, ym)) continue;
    cur[t.id] = newInst(t, ym); changed = true;
  }
  if (changed) await putJ(env, k, cur);
  return cur;
}

// ---- To-do link ----
// Whose to-do list a job goes on. Tom: his jobs, both, and contractor jobs (someone has to book and check them).
// Allison: hers, both and contractor jobs, on her list in All Ready. Checked off on either list, it's done in both.
const LISTS = { tom: ['tom', 'both', 'contractor'], allison: ['allison', 'both', 'contractor'] };
const wants = (x, t, who) => !!t && !x.skip && LISTS[who].includes(x.who);
const FIELD = { tom: ['todo', 'todoAt', 'todoDone'], allison: ['atodo', 'atodoAt', 'atodoDone'] };
// Make the instance and its tasks on both lists agree. Returns true if the instance changed (caller saves the month).
async function syncTodo(lists, x, t) {
  let changed = false;
  for (const todo of lists.all) { try { if (await syncOne(todo, x, t)) changed = true; } catch (e) {} }
  return changed;
}
async function syncOne(todo, x, t) {
  const [ID, AT, DONE] = FIELD[todo.who];
  if (!todo.ready || x[ID] === 'gone') return false;
  let td = x[ID] ? await todo.get(x[ID]) : null;
  if (x[ID] && !td) { if (Date.now() - (x[AT] || 0) < 180e3 || await todo.exists(x[ID])) return false; x[ID] = 'gone'; return true; } // deleted in To-do: leave it off
  if (!td) {
    if (!wants(x, t, todo.who) || x.done) return false;
    // Adopt one that's already there (same job this month) before adding another.
    const L = await todo.list();
    td = L.find((z) => z.area === 'House' && !z.done && ((z.house && z.house.ym === x.ym && z.house.tid === x.tid) || (z.title === t.title && String(z.due || '').slice(0, 7) === x.ym)));
    // Due the last day of the job's month (Tom's call).
    if (!td) td = await todo.create({ title: t.title, due: lastDay(x.ym) });
    x[ID] = td.id; x[AT] = Date.now(); x[DONE] = !!td.done; return true;
  }
  if (!wants(x, t, todo.who) && !td.done) { await todo.remove(td.id); x[ID] = ''; delete x[DONE]; return true; }
  const seen = x[DONE] == null ? !!td.done : x[DONE];
  if (!!td.done !== seen) { x.done = !!td.done; x.doneAt = x.done ? Date.now() : 0; x.by = x.done ? todo.who : ''; x[DONE] = !!td.done; return true; } // changed in To-do
  if (!!td.done !== !!x.done) { await todo.setDone(td.id, x.done); x[DONE] = !!x.done; return true; } // changed here
  if (!td.done && (td.title !== t.title || td.due !== lastDay(x.ym))) await todo.update(td.id, { title: t.title, due: lastDay(x.ym) });
  return false;
}
async function syncMonth(env, todo, tasks, ym, cur) {
  cur = cur || await getJ(env, 'm:' + ym, {});
  let changed = false;
  for (const x of Object.values(cur)) { const t = tasks.find((t) => t.id === x.tid); if (!t) continue; if (await syncTodo(todo, x, t)) changed = true; }
  if (changed) await putJ(env, 'm:' + ym, cur);
  return cur;
}
async function syncAll(env, todo, tasks) {
  const now = ymNow();
  const cur = await syncMonth(env, todo, tasks, now, await ensureMonth(env, tasks, now));
  const past = [];
  for (const p of pastMonths(now)) { const c = await syncMonth(env, todo, tasks, p); for (const x of Object.values(c)) if (!x.done && !x.skip) past.push(x); }
  return { now, inst: Object.values(cur).concat(past) };
}

// ---- weather: frost/cold/warm jobs come up early when Glenview's forecast crosses their line ----
async function forecast() {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${GLENVIEW.lat}&longitude=${GLENVIEW.lon}&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FChicago&forecast_days=7`;
  const d = (await (await fetch(u)).json()).daily;
  return d.time.map((t, i) => ({ date: t, hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]) }));
}
const whyText = (w, day) => { const dn = new Date(day.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }); return w.when === 'warm' ? `Warm from ${dn}` : w.when === 'frost' ? `Frost ${dn} night` : `Cold from ${dn}`; };
async function trigger(env, todo, t, due, why) {
  const now = ymNow(), m = +now.slice(5), w = t.weather.window || [];
  if (m < w[0] || m > w[1]) return null;
  const cur = await getJ(env, 'm:' + now, {});
  if (cur[t.id] || await firedThisSeason(env, t, now)) return cur[t.id] || null;
  cur[t.id] = newInst(t, now, { due: /^\d{4}-\d{2}-\d{2}$/.test(String(due || '')) ? due : lastDay(now), why: S(why, 80) });
  try { await syncTodo(todo, cur[t.id], t); } catch (e) {}
  await putJ(env, 'm:' + now, cur);
  return cur[t.id];
}
async function weatherTriggers(env, todo, tasks) {
  let days; try { days = await forecast(); } catch (e) { return; }
  for (const t of tasks) {
    const w = t.weather; if (!w) continue;
    const day = days.find((x) => (w.when === 'warm' ? x.hi >= w.high_f : x.lo <= w.low_f)); if (!day) continue;
    await trigger(env, todo, t, day.date, whyText(w, day));
  }
}

// Daily (cron): set up the month on the 1st, pick up what was finished in To-do, and act on the forecast.
export async function daily(env) {
  const todo = todoLists(env);
  const { tasks } = await loadHouse(env);
  await weatherTriggers(env, todo, tasks);
  await syncAll(env, todo, tasks);
}

// ---- cleaning input ----
function cleanTask(t, prev) {
  const o = Object.assign({}, prev || {});
  o.id = (prev && prev.id) || rid();
  if (t.title != null) o.title = S(t.title, 120);
  if (t.cat != null) o.cat = CATS.includes(t.cat) ? t.cat : 'Inside';
  if (Array.isArray(t.months)) o.months = [...new Set(t.months.map(Number).filter((n) => n >= 1 && n <= 12))].sort((a, b) => a - b);
  if (t.who != null) o.who = WHO.includes(t.who) ? t.who : '';
  if (t.provider !== undefined) o.provider = t.provider ? S(t.provider, 20) : undefined;
  if (t.notes != null) o.notes = S(t.notes, 1000);
  if (!o.title) return null;
  o.cat = o.cat || 'Inside'; o.months = o.months || []; if (!WHO.includes(o.who)) o.who = '';
  return o;
}
const list = (v, n, max) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => S(x, n)).filter(Boolean).slice(0, max);
function cleanProvider(p, prev) {
  const o = { id: (prev && prev.id) || rid(), name: S(p.name, 80), trade: normTrade(p.trade) };
  o.contact = list(p.contact, 60, 4); o.phones = list(p.phones, 30, 4); o.emails = list(p.emails, 80, 3); o.notes = S(p.notes, 600);
  return o.name ? o : null;
}
const ITEM_F = ['name', 'kind', 'location', 'brand', 'model', 'serial', 'filter', 'installed', 'warranty', 'notes', 'img', 'provider'];
function cleanItem(p, prev) {
  const o = { id: (prev && prev.id) || rid() };
  for (const f of ITEM_F) o[f] = S(p[f] != null ? p[f] : prev && prev[f], f === 'notes' ? 800 : 120);
  return o.name ? o : null;
}

async function readLabel(env, id) {
  if (!env.ANTHROPIC_API_KEY) return { error: 'Label reading needs the ANTHROPIC_API_KEY secret.' };
  const raw = await env.HOUSE.get('img:' + id, { type: 'arrayBuffer' });
  if (!raw) return { error: 'Photo not found.' };
  let b = ''; const u = new Uint8Array(raw); for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 500, messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: btoa(b) } },
      { type: 'text', text: 'This is a photo of a home appliance, mechanical system or vehicle, usually its rating label. Return only JSON with these keys, using "" for anything the photo does not state: name (short plain name, e.g. "Furnace", "Water heater"), brand, model, serial, filter (filter size if shown), installed (manufacture or install date as YYYY-MM if shown), notes (one short line of anything else useful, such as capacity or BTU). Do not guess.' },
    ] }] }),
  });
  if (!r.ok) return { error: 'Label reading failed (' + r.status + ').' };
  const j = await r.json(); const txt = ((j.content || []).find((c) => c.type === 'text') || {}).text || '';
  try { const o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); const out = {}; for (const f of ['name', 'brand', 'model', 'serial', 'filter', 'installed', 'notes']) out[f] = S(o[f], 120); return { fields: out }; }
  catch (e) { return { error: 'Couldn’t read that label.' }; }
}

// A screenshot of a contractor's details (a text, an email signature, a website, a business card): Claude fills the provider form.
// The image is read and dropped, never stored.
async function readContact(env, b64) {
  if (!env.ANTHROPIC_API_KEY) return { error: 'Reading screenshots needs the ANTHROPIC_API_KEY secret on the house Worker.' };
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 600, messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
      { type: 'text', text: 'This screenshot shows contact details for a home-services contractor or business (a text message, email, website, business card or listing). Return only JSON with these keys, using "" or [] for anything the image does not state: name (the company name, or the person\'s name if there is no company), trade (one or two words for what they do, e.g. "Plumbing", "Electrician", "Window cleaning"), contact (array of people\'s names other than the company name), phones (array, formatted like 847.555.1234), emails (array), notes (one short line: website, address or license number if shown). Do not guess.' },
    ] }] }),
  });
  if (!r.ok) return { error: 'Reading the screenshot failed (' + r.status + ').' };
  const j = await r.json(); const txt = ((j.content || []).find((c) => c.type === 'text') || {}).text || '';
  try {
    const o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    const arr = (v, n, max) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => S(x, n)).filter(Boolean).slice(0, max);
    return { fields: { name: S(o.name, 80), trade: normTrade(o.trade), contact: arr(o.contact, 60, 4), phones: arr(o.phones, 30, 4), emails: arr(o.emails, 80, 3), notes: S(o.notes, 600) } };
  } catch (e) { return { error: 'Couldn’t read that screenshot.' }; }
}

// ---- /api/house ----
export async function apiGet(request, env) {
  const img = new URL(request.url).searchParams.get('img');
  // ?ym=YYYY-MM: an earlier month's jobs as they were (for paging back through months). Nothing is created or synced.
  const ymq = new URL(request.url).searchParams.get('ym');
  if (ymq) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ymq)) return J({ error: 'bad month' }, 400);
    return J({ ym: ymq, inst: Object.values(await getJ(env, 'm:' + ymq, {})) });
  }
  if (img) {
    if (!/^[a-f0-9]{10}$/.test(img)) return J({ error: 'bad id' }, 400);
    const v = await env.HOUSE.get('img:' + img, { type: 'arrayBuffer' });
    return v ? new Response(v, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000' } }) : J({ error: 'not found' }, 404);
  }
  const todo = todoLists(env);
  const { tasks, providers, items } = await loadHouse(env);
  let todoOk = todo.ready;
  if (todoOk) { try { await todo.tom.list(); } catch (e) { todoOk = false; } } // token missing or refused: show the house, say it isn't linked
  const r = todoOk ? await syncAll(env, todo, tasks) : await syncAll(env, todoLists({}), tasks);
  return J({ ym: r.now, tasks, providers, items, inst: r.inst, todo: todoOk, trades: TRADES });
}

export async function apiPost(request, env) {
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const op = b && b.op, todo = todoLists(env);
  const { tasks, providers, items } = await loadHouse(env);
  const sync = async (x, t) => { try { await syncTodo(todo, x, t); } catch (e) {} };

  if (op === 'task') {
    const i = tasks.findIndex((t) => t.id === (b.task && b.task.id));
    const t = cleanTask(b.task || {}, i >= 0 ? tasks[i] : null);
    if (!t) return J({ error: 'A task needs a name.' }, 400);
    if (i >= 0) tasks[i] = t; else tasks.push(t);
    await putJ(env, 'tasks', tasks);
    const now = ymNow(), cur = await getJ(env, 'm:' + now, {});
    if (t.months.includes(+now.slice(5)) && !cur[t.id] && !t.weather) cur[t.id] = newInst(t, now);
    if (cur[t.id]) { await sync(cur[t.id], t); await putJ(env, 'm:' + now, cur); }
    return J({ ok: true, task: t, tasks, inst: cur[t.id] || null });
  }
  if (op === 'deltask') {
    const left = tasks.filter((t) => t.id !== b.id);
    await putJ(env, 'tasks', left);
    const now = ymNow(), cur = await getJ(env, 'm:' + now, {}), gone = cur[b.id] || null;
    if (gone && !gone.done) {
      for (const c of todo.all) { const id = gone[FIELD[c.who][0]]; if (id && id !== 'gone') { try { const td = await c.get(id); if (td && !td.done) await c.remove(td.id); } catch (e) {} } }
      delete cur[b.id]; await putJ(env, 'm:' + now, cur);
    }
    return J({ ok: true, tasks: left });
  }
  if (op === 'inst') {
    const ym = S(b.ym, 7); if (!/^\d{4}-\d{2}$/.test(ym)) return J({ error: 'bad month' }, 400);
    const k = 'm:' + ym, cur = await getJ(env, k, {}), x = cur[b.tid];
    if (!x) return J({ error: 'not found' }, 404);
    if (b.done != null) { x.done = !!b.done; x.doneAt = x.done ? Date.now() : 0; x.by = x.done ? S(b.by, 20) || x.who : ''; }
    if (b.skip != null) x.skip = !!b.skip;
    if (b.who != null && WHO.includes(b.who)) {
      x.who = b.who;
      const t = tasks.find((t) => t.id === b.tid); if (t && t.who !== b.who) { t.who = b.who; await putJ(env, 'tasks', tasks); } // sticky
    }
    if (b.notes != null) x.notes = S(b.notes, 600);
    await sync(x, tasks.find((t) => t.id === b.tid));
    await putJ(env, k, cur);
    return J({ ok: true, inst: x, tasks });
  }
  if (op === 'ahead') {
    // Done early: a later month's job checked off before its month starts. Its month then finds it already done.
    const t = tasks.find((t) => t.id === b.tid), ym = S(b.ym, 7), now = ymNow();
    if (!t || !/^\d{4}-\d{2}$/.test(ym) || ym <= now || ym > ymAdd(now, 12) || !t.months.includes(+ym.slice(5))) return J({ error: 'Not a job for that month.' }, 400);
    const k = 'm:' + ym, cur = await getJ(env, k, {});
    const x = cur[t.id] || (cur[t.id] = newInst(t, ym));
    x.done = !!b.done; x.doneAt = x.done ? Date.now() : 0; x.by = x.done ? S(b.by, 20) || x.who : '';
    await putJ(env, k, cur);
    return J({ ok: true, inst: x });
  }
  if (op === 'trigger') {
    const t = tasks.find((t) => t.id === b.tid); if (!t || !t.weather) return J({ error: 'not a weather task' }, 400);
    return J({ ok: true, inst: await trigger(env, todo, t, b.due, b.why) });
  }
  if (op === 'book') {
    const t = tasks.find((t) => t.id === b.tid), p = providers.find((p) => p.id === b.provider);
    if (!t || !p) return J({ error: 'not found' }, 404);
    if (!todo.tom.ready) return J({ error: 'The To-do link isn’t set up yet.' }, 503);
    try { await todo.tom.create({ title: `Book ${p.name}: ${t.title}`, due: today(), notes: [p.trade, (p.phones || [])[0], (p.emails || [])[0]].filter(Boolean).join(' · ') }); }
    catch (e) { return J({ error: 'Couldn’t add it to your to-do list.' }, 502); }
    return J({ ok: true });
  }
  if (op === 'provider') {
    const i = providers.findIndex((p) => p.id === (b.provider && b.provider.id));
    const p = cleanProvider(b.provider || {}, i >= 0 ? providers[i] : null);
    if (!p) return J({ error: 'A provider needs a name.' }, 400);
    if (i >= 0) providers[i] = p; else providers.push(p);
    await putJ(env, 'providers', providers);
    return J({ ok: true, provider: p, providers });
  }
  if (op === 'delprovider') { const left = providers.filter((p) => p.id !== b.id); await putJ(env, 'providers', left); return J({ ok: true, providers: left }); }
  if (op === 'item') {
    const i = items.findIndex((p) => p.id === (b.item && b.item.id));
    const it = cleanItem(b.item || {}, i >= 0 ? items[i] : null);
    if (!it) return J({ error: 'Give it a name.' }, 400);
    if (i >= 0) items[i] = it; else items.push(it);
    await putJ(env, 'items', items);
    return J({ ok: true, item: it, items });
  }
  if (op === 'delitem') {
    const gone = items.find((p) => p.id === b.id), left = items.filter((p) => p.id !== b.id);
    await putJ(env, 'items', left);
    if (gone && gone.img) await env.HOUSE.delete('img:' + gone.img);
    return J({ ok: true, items: left });
  }
  if (op === 'img') {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!m || m[1].length > 2800000) return J({ error: 'Photo too large or not a JPEG.' }, 400);
    const bin = atob(m[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const id = rid(); await env.HOUSE.put('img:' + id, u.buffer);
    return J({ ok: true, id });
  }
  if (op === 'readcontact') {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!m || m[1].length > 2800000) return J({ error: 'Screenshot too large or not an image.' }, 400);
    const r = await readContact(env, m[1]); return J(r, r.error ? 502 : 200);
  }
  if (op === 'read') {
    if (!/^[a-f0-9]{10}$/.test(String(b.img || ''))) return J({ error: 'bad id' }, 400);
    const r = await readLabel(env, b.img); return J(r, r.error ? 502 : 200);
  }
  return J({ error: 'unknown op' }, 400);
}
