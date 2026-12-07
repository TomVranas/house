// House · this month: rows, the Not done block, categories
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
function rowHtml(x){
  const t=task(x.tid), p=t.provider?prov(t.provider):null, meta=[];
  if(x.ym!==D.ym&&!x.done) meta.push(`<span class="late">${ICON.late}From ${MS[+x.ym.slice(5)-1]}</span>`);
  if(x.why&&!x.done) meta.push(`<span class="cold">${t.weather&&t.weather.when==='warm'?ICON.sun:ICON.frost}${esc(x.why)}</span>`);
  if(x.who==='contractor'&&p) meta.push(`<span>${esc(p.name)}</span>`);
  if(x.todo&&x.todo!=='gone'&&!x.done) meta.push(`<span title="On your to-do list">${ICON.todo}To-do</span>`);
  if(x.done&&x.by) meta.push(`<span>${esc(WHO[x.by]||x.by)}</span>`);
  return `<div class="row${x.done?' done':''}" data-tid="${esc(x.tid)}" data-ym="${esc(x.ym)}"><button class="ck" aria-label="${x.done?'Mark not done':'Mark done'}">${ICON.check}</button><div class="tx"><div class="tt">${esc(t.title)}</div><div class="meta">${meta.join('')}</div></div><button class="pick" type="button" data-pick="${esc(x.tid)}" data-ym="${esc(x.ym)}" aria-label="Assigned: ${esc(WHO[x.who]||'nobody')}. Change">${whoBadge(x.who)}</button></div>`;
}
const ymShift=(ym,n)=>{ let [y,m]=ym.split('-').map(Number); m+=n; while(m<1){m+=12;y--;} while(m>12){m-=12;y++;} return `${y}-${String(m).padStart(2,'0')}`; };
const PAST={}; // earlier months' jobs, fetched when paged to
function stepMonth(n){ const v=ymShift(VYM||D.ym,n); VYM=v===D.ym?'':v; go('month',false); }
$('mprev').onclick=()=>stepMonth(-1); $('mnext').onclick=()=>stepMonth(1);
// Another month: earlier ones as they were (still checkable), later ones as the plan (assign ahead; they come up on the 1st).
function renderOtherMonth(){
  const v=VYM, m=+v.slice(5);
  if(v<D.ym){
    if(!PAST[v]){ $('view').innerHTML='<div class="empty">Opening '+esc(ymLabel(v))+'…</div>'; fetch('/api/house?ym='+v,{cache:'no-store'}).then(r=>r.json()).then(j=>{ PAST[v]=j.inst||[]; for(const x of PAST[v]) if(!D.inst.some(i=>i.tid===x.tid&&i.ym===x.ym)) D.inst.push(x); if(VYM===v) render(); }).catch(()=>{ $('view').innerHTML='<div class="empty">Couldn’t open '+esc(ymLabel(v))+'.</div>'; }); return; }
    for(const x of PAST[v]) if(!D.inst.some(i=>i.tid===x.tid&&i.ym===x.ym)) D.inst.push(x); // still there after a reload
    const L=D.inst.filter(x=>x.ym===v&&!x.skip&&task(x.tid)), done=L.filter(x=>x.done).length;
    let h=`<div class="plan">${ICON.late}<span>${L.length?`${done} of ${L.length} done in ${esc(ymLabel(v))}. Anything open was carried into ${esc(ymLabel(D.ym))}.`:`Nothing was on for ${esc(ymLabel(v))}.`}</span></div>`;
    for(const c of CATS){ const T=L.filter(x=>task(x.tid).cat===c).sort((a,b)=>task(a.tid).title.localeCompare(task(b.tid).title)); if(T.length) h+=`<h2>${ICON[c].replace('class="i"','class="i ci"')}${c}<small>${T.length}</small></h2><div class="list">${T.map(rowHtml).join('')}</div>`; }
    $('view').innerHTML=h; return;
  }
  // Later months: the plan, with check boxes for jobs done early.
  if(!PAST[v]){ PAST[v]=[]; fetch('/api/house?ym='+v,{cache:'no-store'}).then(r=>r.json()).then(j=>{ PAST[v]=j.inst||[]; for(const x of PAST[v]) if(!D.inst.some(i=>i.tid===x.tid&&i.ym===x.ym)) D.inst.push(x); if(VYM===v) render(); }).catch(()=>{}); }
  for(const x of PAST[v]) if(!D.inst.some(i=>i.tid===x.tid&&i.ym===x.ym)) D.inst.push(x);
  const T=D.tasks.filter(t=>t.months.includes(m));
  let h='';
  for(const c of CATS){ const G=T.filter(t=>t.cat===c).sort((a,b)=>a.title.localeCompare(b.title)); if(!G.length) continue;
    h+=`<h2>${ICON[c].replace('class="i"','class="i ci"')}${c}<small>${G.length}</small></h2><div class="list">${G.map(t=>{ const p=t.provider?prov(t.provider):null; const x=D.inst.find(i=>i.tid===t.id&&i.ym===v), dn=!!(x&&x.done); return `<div class="row${dn?' done':''}" data-edit="${esc(t.id)}" data-ahead="${esc(v)}"><button class="ck" aria-label="${dn?'Mark not done':'Done early'}">${ICON.check}</button><div class="tx"><div class="tt">${esc(t.title)}</div><div class="meta">${t.weather?`<span class="cold">${t.weather.when==='warm'?ICON.sun:ICON.frost}Waits for the weather</span>`:''}${t.who==='contractor'&&p?`<span>${esc(p.name)}</span>`:''}</div></div><button class="pick" type="button" data-pickt="${esc(t.id)}" aria-label="Assigned: ${esc(WHO[t.who]||'nobody')}. Change">${whoBadge(t.who)}</button></div>`; }).join('')}</div>`; }
  if(!T.length) h+='<div class="empty">Nothing planned for '+esc(ymLabel(v))+'.</div>';
  $('view').innerHTML=h;
}
function renderMonth(){
  if(VYM&&VYM!==D.ym) return renderOtherMonth();
  const all=monthInst(), cnt=w=>all.filter(x=>!x.done&&(w==='all'||x.who===w)).length;
  const f=all.filter(x=>WHOF==='all'||x.who===WHOF);
  const open=f.filter(x=>!x.done), done=f.filter(x=>x.done&&x.ym===D.ym);
  let h=''; // no who-filter bar: the person circle on each row says who has it
  // Not finished in an earlier month: carried into this one, flagged at the top until done or skipped.
  const late=open.filter(x=>x.ym!==D.ym).sort((a,b)=>(a.ym<b.ym?-1:a.ym>b.ym?1:0)||task(a.tid).title.localeCompare(task(b.tid).title));
  if(late.length){ const ms=[...new Set(late.map(x=>x.ym))].sort(), lab=ms.length===1?ymLabel(ms[0]):ms.slice(0,-1).map(ymLabel).join(', ')+' and '+ymLabel(ms[ms.length-1]);
    h+=`<section class="alert" aria-label="Not done"><div class="ah">${ICON.late}<span>Not done in ${esc(lab)}</span><b>${late.length}</b></div><div class="list">${late.map(rowHtml).join('')}</div><div class="af">Carried into ${esc(ymLabel(D.ym))}. Check one off when it’s done, or open it to skip it.</div></section>`; }
  const cur=open.filter(x=>x.ym===D.ym);
  if(!open.length) h+=`<div class="empty">${all.length?'All done for '+ymLabel(D.ym)+'.':'Nothing on for '+ymLabel(D.ym)+'.'}<small>${done.length?done.length+' finished this month':''}</small></div>`;
  for(const c of CATS){
    const L=cur.filter(x=>task(x.tid).cat===c).sort((a,b)=>task(a.tid).title.localeCompare(task(b.tid).title));
    if(!L.length) continue;
    h+=`<h2>${ICON[c].replace('class="i"','class="i ci"')}${c}<small>${L.length}</small></h2><div class="list">${L.map(rowHtml).join('')}</div>`;
  }
  if(done.length) h+=`<details class="donebox"><summary>Done this month · ${done.length}</summary><div class="list">${done.sort((a,b)=>b.doneAt-a.doneAt).map(rowHtml).join('')}</div></details>`;
  $('view').innerHTML=h;
}
