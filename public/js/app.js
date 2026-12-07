// House · settings page, the cover, page addresses, start-up
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* Pages: /  (this month) · /settings · /year · /systems · /providers. Real addresses, so Back works and pages can be bookmarked. */
const PAGES={'/':'month','/settings':'settings','/year':'year','/systems':'systems','/providers':'providers'};
const PATH_OF=Object.fromEntries(Object.entries(PAGES).map(([p,t])=>[t,p]));
const PARENT={settings:'month',year:'settings',systems:'settings',providers:'settings'};
function pageFromPath(){ const p=location.pathname.replace(/\/+$/,'')||'/', m=/^\/(\d{4}-\d{2})$/.exec(p); VYM=m?m[1]:''; return m?'month':PAGES[p]||'month'; }
function go(tab,replace){
  if(TAB===tab&&!replace&&tab!=='month') return;
  const from=TAB; TAB=tab; if(tab!=='month') VYM=''; const url=tab==='month'&&VYM&&VYM!==D.ym?'/'+VYM:PATH_OF[tab]||'/';
  if(replace) history.replaceState({app:1,tab,from:(history.state||{}).from},'',url); else history.pushState({app:1,tab,from},'',url);
  render(); window.scrollTo({top:0});
}
// Up one level: step back if that's where we came from, so the browser's Back stays in step; otherwise go there directly.
function goUp(){ const up=PARENT[TAB]||'month'; if(history.state&&history.state.from===up) history.back(); else go(up,true); }
window.addEventListener('popstate',()=>{ TAB=pageFromPath(); closeSheet(); render(); });

/* ---------- settings page ---------- */
function renderSettings(){
  $('view').innerHTML=backbar('Settings')+`<div class="menu" style="margin-top:14px">
    <button type="button" data-go="year"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M9 3v4M15 3v4"/></svg><span>The year<small>Every job, month by month</small></span><i>›</i></button>
    <button type="button" data-go="systems">${ICON.box}<span>Systems &amp; appliances<small>${D.items.length?D.items.length+' recorded':'Model, serial, filter sizes'}</small></span><i>›</i></button>
    <button type="button" data-go="providers">${ICON.wrench}<span>Providers<small>${D.providers.length} on file</small></span><i>›</i></button></div>`;
}
$('setbtn').onclick=()=>go(TAB==='settings'?'month':'settings');

/* ---------- the cover (only on arrival at the front page) ---------- */
let COVT=0;
function openCover(){ clearTimeout(COVT); $('cover').classList.add('open'); setTimeout(()=>{ if($('cover').classList.contains('open')) $('cover').hidden=true; },950); }
function showCover(){ const c=$('cover'); c.hidden=false; requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.remove('open'))); COVT=setTimeout(openCover,2600); }
$('cover').onclick=openCover;
$('cover').onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openCover(); } };
$('coverbtn').onclick=()=>{ if(TAB!=='month') go('month'); showCover(); };

TAB=pageFromPath(); history.replaceState({app:1,tab:TAB},'',location.pathname+location.search);
if(TAB==='month'&&!VYM) COVT=setTimeout(openCover,1800); else { $('cover').hidden=true; $('cover').classList.add('open'); }
load();
