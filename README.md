# House

Recurring upkeep for the Glenview house, at house.tomvranas.com. A Cloudflare Worker serving one page (`public/index.html`) and `/api/house`, with its own KV namespace (`HOUSE`). Seeded from the 2026 Life Planner deck: 82 tasks, 8 appointments, 35 providers (`src/seed.js`).

**Its only link to Tom's life-planner app is the To-do list.** `src/todo.js` calls `https://me.tomvranas.com/api/tasks` (GET, POST, PUT, DELETE, exactly as the To-do page does), signed in with a Cloudflare Access service token. Tom's tasks and every appointment become To-do tasks tagged House; finishing one on either side finishes it on the other. Each instance remembers the To-do state it last saw (`todoDone`), so a sync can tell which side changed.

- **Daily run** (cron, 11:23 UTC): sets up the month on the 1st and its to-dos, picks up what was finished or deleted in To-do, and brings frost/cold/warm jobs forward when the Glenview forecast crosses their line.
- **Who:** Tom, Allison or a contractor; whoever has a job this time gets it next time. Contractor jobs link to a provider (call, text, Book it).
- **Systems:** photo of a rating label → Claude reads brand, model, serial, filter size, install date (~1¢ each).
- **Access:** behind its own Cloudflare Access app "Travel + House" (destinations house.tomvranas.com and travel.tomvranas.com): Tom and Allison by email, plus the "iPhone widget" and "All Ready phone" service tokens so both phone apps open it in-app (via `GET /api/session`).

## Setup
- `wrangler.jsonc`: KV namespace id for `HOUSE`, the cron, `TODO_ORIGIN`.
- Secrets (Worker → Settings → Variables and Secrets): `TODO_CID`, `TODO_CS` (service token "House app", in a Service Auth policy on the "Tom Vranas" Access app), `ANTHROPIC_API_KEY` (label reading only).
- Deploys from git: Workers & Pages → the `house` Worker is connected to this repo.

## Test
`NODE_PATH=$(npm root -g) node tools/test.mjs <outdir>` runs the real Worker in Node against an in-memory KV with a stand-in To-do API and a frosty forecast, then drives the page in Playwright. Add `TASKS_JS=<utah-lookbook>/functions/api/tasks.js` to use the real To-do API code instead of the stand-in.
