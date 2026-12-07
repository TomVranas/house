// House · taps on the page and the quick person picker
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* ---------- interactions ---------- */
$('view').addEventListener('click',async e=>{
  if(e.target.closest('[data-stop]')) return;
  const ch=e.target.closest('[data-who]'); if(ch){ WHOF=ch.dataset.who; renderMonth(); return; }
  const mo=e.target.closest('.mo'); if(mo){ YM_SEL=+mo.dataset.m; const y=window.scrollY, top=$('view').getBoundingClientRect().top+y; renderYear(); if(y>top) window.scrollTo({top}); return; }
  const pk=e.target.closest('.pick'); if(pk){ e.stopPropagation(); openPick(pk); return; }
  const ck=e.target.closest('.ck'); const row=e.target.closest('.row');
  if(ck&&row&&row.dataset.ahead){ e.stopPropagation(); doneAhead(row.dataset.edit,row.dataset.ahead); return; }
  if(ck&&row){ e.stopPropagation(); const x=D.inst.find(i=>i.tid===row.dataset.tid&&i.ym===row.dataset.ym); if(x) toggleDone(x); return; }
  if(row&&row.dataset.tid){ const x=D.inst.find(i=>i.tid===row.dataset.tid&&i.ym===row.dataset.ym); openTask(task(row.dataset.tid),x); return; }
  if(row&&row.dataset.edit){ openTask(task(row.dataset.edit),null); return; }
  const it=e.target.closest('[data-item]'); if(it){ openItem(D.items.find(i=>i.id===it.dataset.item)); return; }
  const pv=e.target.closest('[data-prov]'); if(pv){ openProvider(prov(pv.dataset.prov)); return; }
  const sg=e.target.closest('[data-sugg]'); if(sg){ openItem({name:sg.dataset.sugg}); return; }
  if(e.target.closest('#addphoto')){ $('photo').click(); return; }
  if(e.target.closest('#additem')){ openItem({}); return; }
  if(e.target.closest('#backbtn')){ goUp(); return; }
  const gt=e.target.closest('[data-go]'); if(gt){ go(gt.dataset.go); return; }
});
$('fab').onclick=()=>{ if(TAB==='systems') openItem({}); else if(TAB==='providers') openProvider({}); else openTask(null,null); };

// A later month's job, done early.
async function doneAhead(tid,ym){
  const x=D.inst.find(i=>i.tid===tid&&i.ym===ym), done=!(x&&x.done);
  try{ const j=await api({op:'ahead',tid,ym,done,by:(x&&x.who)||task(tid).who}); if(x) Object.assign(x,j.inst); else D.inst.push(j.inst); render(); if(done) toast('Done early for '+ymLabel(ym),()=>doneAhead(tid,ym)); }
  catch(e){ toast(e.message||'That didn’t save.'); }
}
async function toggleDone(x){
  const was=x.done; x.done=!was; x.by=x.done?x.who:''; render();
  try{
    await setInst(x,{done:x.done,by:x.who});
    if(x.done) toast('Done: '+task(x.tid).title,()=>toggleDone(x));
    render();
  }catch(e){ x.done=was; render(); toast('That didn’t save. Try again.'); }
}

/* ---------- quick assign: tap the person circle on a row ---------- */
function closePick(){ const p=$('whopop'); if(p) p.remove(); document.removeEventListener('pointerdown',pickAway,true); window.removeEventListener('scroll',closePick,true); }
function pickAway(e){ if(!e.target.closest('#whopop')&&!e.target.closest('.pick')) closePick(); }
function openPick(btn){
  const was=$('whopop'); closePick(); if(was&&was.dataset.for===(btn.dataset.pick||btn.dataset.pickt)+(btn.dataset.ym||'')) return;
  const x=btn.dataset.pick?D.inst.find(i=>i.tid===btn.dataset.pick&&i.ym===btn.dataset.ym):null, t=task(btn.dataset.pick||btn.dataset.pickt), cur=x?x.who:t.who;
  const pop=document.createElement('div'); pop.id='whopop'; pop.dataset.for=(btn.dataset.pick||btn.dataset.pickt)+(btn.dataset.ym||''); pop.setAttribute('role','menu');
  // Tom, Allison, Both, Contractor. Tapping the one already picked clears it (not assigned).
  pop.innerHTML=['tom','allison','both','contractor'].map(w=>`<button type="button" role="menuitemradio" aria-checked="${cur===w}" data-w="${w}">${whoBadge(w)}<span>${WHO[w]}</span></button>`).join('');
  document.body.appendChild(pop);
  const r=btn.getBoundingClientRect(), pw=pop.offsetWidth, ph=pop.offsetHeight;
  pop.style.left=Math.max(8,Math.min(innerWidth-pw-8,r.right-pw))+'px';
  pop.style.top=(r.bottom+ph+8>innerHeight?r.top-ph-6:r.bottom+6)+'px';
  pop.onclick=async e=>{ const b=e.target.closest('[data-w]'); if(!b) return; const w=b.dataset.w===cur?'':b.dataset.w; closePick();
    try{
      if(x){ await setInst(x,{who:w}); }
      else { const j=await api({op:'task',task:{id:t.id,who:w}}); D.tasks=j.tasks; }
      render(); toast(w==='tom'?'Tom’s, and on your to-do list':w==='both'||w==='contractor'?(w==='both'?'Both':'Contractor')+', and on your to-do list':w?WHO[w]+'’s':'Not assigned');
    }catch(err){ toast('That didn’t save. Try again.'); }
  };
  setTimeout(()=>{ document.addEventListener('pointerdown',pickAway,true); window.addEventListener('scroll',closePick,true); },0);
}
