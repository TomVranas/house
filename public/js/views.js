// House · the page router and shared view pieces
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* ---------- render ---------- */
const TITLES={settings:'Settings',year:'The year',systems:'Systems',providers:'Providers'};
function render(){
  // The plate names the page: the month on the front page, otherwise the page's own title.
  const vy=VYM||D.ym; $('mname').textContent=TAB==='month'?(vy?ymLabel(vy):'House'):TITLES[TAB];
  if(D.ym) $('kick').textContent='Glenview · '+(TAB==='month'?vy:D.ym).slice(0,4);
  const lo=D.ym?ymShift(D.ym,-12):'', hi=D.ym?ymShift(D.ym,12):'';
  $('mprev').hidden=TAB!=='month'||!D.ym||vy<=lo; $('mnext').hidden=TAB!=='month'||!D.ym||vy>=hi;
  document.title=TAB==='month'?'House':TITLES[TAB]+' · House';
  $('sum').hidden=TAB!=='month'||(VYM&&VYM!==D.ym); renderRing();
  $('fab').innerHTML=ICON.plus; $('fab').hidden=TAB==='settings';
  if(TAB==='month') renderMonth(); else if(TAB==='settings') renderSettings(); else if(TAB==='year') renderYear(); else if(TAB==='systems') renderSystems(); else renderProviders();
}
function monthInst(){ return D.inst.filter(x=>!x.skip&&task(x.tid)); }
function renderRing(){
  const L=monthInst().filter(x=>x.ym===D.ym), done=L.filter(x=>x.done).length, n=L.length, f=n?done/n:0, C=2*Math.PI*36;
  // One dot per job this month, filled when done: the cover's dots.
  $('ring').innerHTML=`<div class="dots" aria-hidden="true">${L.slice().sort((a,b)=>b.done-a.done).map(x=>`<i class="${x.done?'on':''}"></i>`).join('')}</div><b>${done} of ${n} done</b>`;
  const wxw=D.inst.filter(x=>x.why&&!x.done).map(x=>`${esc(task(x.tid).title)} · ${esc(x.why)}`)[0];
  if(D.todo===false){ $('sumline').innerHTML=`${ICON.todo}<span>Not linked to your to-do list right now.</span>`; return; }
  $('sumline').innerHTML=wxw?`${ICON.frost}<span>${wxw}</span>`:'';
}
// Back goes up one level: Providers, Systems, The year → Settings → this month.
const backbar=t=>`<div class="backbar"><button class="btn" id="backbtn" type="button">← ${TAB==='settings'?'House':'Settings'}</button></div>`; // the plate above already names the page
