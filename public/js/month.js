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
function renderMonth(){
  const all=monthInst(), cnt=w=>all.filter(x=>!x.done&&(w==='all'||x.who===w)).length;
  const f=all.filter(x=>WHOF==='all'||x.who===WHOF);
  const open=f.filter(x=>!x.done), done=f.filter(x=>x.done);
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
