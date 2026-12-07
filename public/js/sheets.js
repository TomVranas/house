// House · the task and appliance cards
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* ---------- sheets ---------- */
function openSheet(html){ $('sheetbody').innerHTML=html; $('sheet').hidden=false; $('scrim').hidden=false; document.body.style.overflow='hidden'; }
function closeSheet(){ SHEET_PASTE=null; $('sheet').classList.remove('top'); $('sheet').hidden=true; $('scrim').hidden=true; document.body.style.overflow=''; }
$('scrim').onclick=closeSheet;
let TY=0; $('sheet').addEventListener('touchstart',e=>{ TY=e.touches[0].clientY; },{passive:true});
$('sheet').addEventListener('touchend',e=>{ if($('sheet').scrollTop<=0&&e.changedTouches[0].clientY-TY>90) closeSheet(); },{passive:true});
const segBtns=(name,val)=>`<div class="seg" data-seg="${name}">${['tom','allison','both','contractor'].map(w=>`<button type="button" data-v="${w}" aria-pressed="${val===w}">${w==='contractor'?ICON.wrench:whoBadge(w).replace('class="who','style="width:22px;height:22px;font-size:11px" class="who')}${WHO[w]}</button>`).join('')}</div>`;
// Tap a person to assign; tap them again to leave it unassigned.
function wireSeg(root,cb){ root.querySelectorAll('[data-seg]').forEach(s=>s.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; const on=b.getAttribute('aria-pressed')!=='true'; s.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(on&&x===b))); cb&&cb(on?b.dataset.v:''); }); }
const segVal=(root,name)=>{ const b=root.querySelector(`[data-seg="${name}"] [aria-pressed="true"]`); return b?b.dataset.v:''; };

function openTask(t,x){
  const isNew=!t; t=t||{title:'',cat:'Inside',months:[curM()],who:'',notes:''};
  const who=x?x.who:t.who;
  const provOpts=`<option value="">Choose a provider</option><option value="__new">+ New provider…</option>`+[...new Set(D.providers.map(p=>p.trade))].sort().map(tr=>`<optgroup label="${esc(tr)}">${D.providers.filter(p=>p.trade===tr).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}"${t.provider===p.id?' selected':''}>${esc(p.name)}</option>`).join('')}</optgroup>`).join('');
  const w=t.weather;
  openSheet(`<h3>${isNew?'New task':esc(t.title)}</h3>
    ${x?`<div class="note">${ICON.late}<span>${x.ym===D.ym?'Due by the end of '+ymLabel(x.ym):'Carried over from '+ymLabel(x.ym)}${x.done?' · done'+(x.by?' by '+esc(WHO[x.by]||x.by):''):''}${x.todo&&x.todo!=='gone'?' · on your to-do list':''}</span></div>`:''}
    ${w?`<div class="note">${w.when==='warm'?ICON.sun:ICON.frost}<span>Waits for the weather: it shows up when Glenview’s forecast ${w.when==='warm'?'reaches '+w.high_f+'°':'drops to '+w.low_f+'°'}, between ${MON[w.window[0]-1]} and ${MON[w.window[1]-1]}. If that hasn’t happened, it shows up in ${t.months.map(m=>MON[m-1]).join(', ')}.</span></div>`:''}
    <div class="f"><label for="s-title">Task</label><input id="s-title" maxlength="120" value="${esc(t.title)}" placeholder="Clean the gutters"></div>
    <div class="f"><span class="lab">Who</span>${segBtns('who',who)}<div class="seghint">${who?'Tap again to unassign.':'Not assigned yet.'} Tom, Both and Contractor jobs go on your to-do list.</div></div>
    <div class="f" id="s-provwrap"${who==='contractor'||t.provider?'':' hidden'}><label for="s-prov">Provider</label><select id="s-prov">${provOpts}</select><div id="s-pcard"></div></div>
    <div class="f"><span class="lab">Months</span><div class="mos" id="s-mos">${MS.map((m,i)=>`<button type="button" data-m="${i+1}" aria-pressed="${t.months.includes(i+1)}">${m}</button>`).join('')}</div></div>
    <div class="f"><label for="s-cat">Category</label><select id="s-cat">${CATS.map(c=>`<option${c===t.cat?' selected':''}>${c}</option>`).join('')}</select></div>
    <div class="f"><label for="s-notes">Notes</label><textarea id="s-notes" maxlength="1000" placeholder="Filter size, supplies, how it’s done">${esc(t.notes||'')}</textarea></div>
    ${x?`<button class="btn wide ${x.done?'':'pri'}" id="s-done" style="margin-top:16px">${x.done?'Mark not done':'Mark done'}</button>`:''}
    <div class="foot">${isNew?'':`<button class="btn danger" id="s-del">Delete</button>`}${x&&!x.done?`<button class="btn" id="s-skip">Skip this time</button>`:''}<button class="btn pri" id="s-save">Save</button></div>`);
  const S=$('sheetbody');
  const showProv=()=>{ const p=prov($('s-prov').value); $('s-pcard').innerHTML=p?`<div class="pcard"><b>${esc(p.name)}</b><div class="sub">${esc(p.trade)}${(p.contact||[]).length?' · '+esc(p.contact.join(', ')):''}</div><div class="acts">${(p.phones||[])[0]?`<a class="btn" href="${telHref(p.phones[0])}">${ICON.phone}Call</a><a class="btn" href="${smsHref(p.phones[0])}">${ICON.text}Text</a>`:''}${isNew?'':`<button class="btn pri" id="s-book" type="button">${ICON.book}Book it</button>`}</div></div>`:''; const bk=$('s-book'); if(bk) bk.onclick=()=>bookIt(t,p); };
  showProv();
  $('s-prov').onchange=()=>{ if($('s-prov').value!=='__new') return showProv();
    // New contractor for this job: open the provider form (paste a screenshot there); come back with them picked.
    const keep={title:$('s-title').value,who:segVal(S,'who'),months:[...$('s-mos').querySelectorAll('[aria-pressed="true"]')].map(b=>+b.dataset.m),cat:$('s-cat').value,notes:$('s-notes').value};
    openProvider({trade:'Other'},async np=>{ if(!np) return; if(!isNew){ try{ const j=await api({op:'task',task:{id:t.id,provider:np.id}}); D.tasks=j.tasks; }catch(e){} }
      openTask(Object.assign({},t,keep,{provider:np.id}),x?D.inst.find(i=>i.tid===x.tid&&i.ym===x.ym):null); toast(np.name+' added'); }); };
  wireSeg(S,v=>{ $('s-provwrap').hidden=v!=='contractor'&&!$('s-prov').value; });
  $('s-mos').onclick=e=>{ const b=e.target.closest('button'); if(b) b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true')); };
  const save=async()=>{
    const months=[...$('s-mos').querySelectorAll('[aria-pressed="true"]')].map(b=>+b.dataset.m), nw=segVal(S,'who');
    const body={id:t.id,title:$('s-title').value.trim(),cat:$('s-cat').value,months,notes:$('s-notes').value,provider:$('s-prov').value||null};
    if(!body.title){ $('s-title').focus(); return; }
    if(!x) body.who=nw;
    try{
      const j=await api({op:'task',task:body}); D.tasks=j.tasks;
      if(j.inst&&!D.inst.some(i=>i.tid===j.inst.tid&&i.ym===j.inst.ym)) D.inst.push(j.inst);
      if(x&&nw!==x.who) await setInst(x,{who:nw});
      closeSheet(); render();
      if(isNew) toast(j.inst?'Added to '+ymLabel(D.ym):'Added for '+months.map(m=>MS[m-1]).join(', '));
    }catch(e){ toast(e.message); }
  };
  $('s-save').onclick=save;
  if($('s-done')) $('s-done').onclick=()=>{ closeSheet(); toggleDone(x); };
  if($('s-skip')) $('s-skip').onclick=async()=>{ try{ await setInst(x,{skip:true}); closeSheet(); render(); toast('Skipped for '+ymLabel(x.ym),async()=>{ await setInst(x,{skip:false}); render(); }); }catch(e){ toast(e.message); } };
  if($('s-del')) $('s-del').onclick=async()=>{
    if(!confirmInline($('s-del'),'Delete for every month?')) return;
    try{ const j=await api({op:'deltask',id:t.id}); D.tasks=j.tasks; D.inst=D.inst.filter(i=>!(i.tid===t.id&&!i.done)); closeSheet(); render(); toast('Deleted'); }catch(e){ toast(e.message); }
  };
}
function confirmInline(btn,msg){ if(btn.dataset.armed){ return true; } btn.dataset.armed='1'; btn.textContent=msg; setTimeout(()=>{ if(btn.isConnected){ delete btn.dataset.armed; btn.textContent='Delete'; } },4000); return false; }

async function bookIt(t,p){
  try{ await api({op:'book',tid:t.id,provider:p.id}); toast('On your to-do list for today'); }
  catch(e){ toast(e.message||'Couldn’t add it to your to-do list.'); }
}

function openItem(it){
  const isNew=!it.id;
  const pOpts=`<option value="">None</option>`+D.providers.slice().sort((a,b)=>a.trade.localeCompare(b.trade)).map(p=>`<option value="${esc(p.id)}"${it.provider===p.id?' selected':''}>${esc(p.trade)} · ${esc(p.name)}</option>`).join('');
  const inp=(id,lab,ph)=>`<div class="f"><label for="i-${id}">${lab}</label><input id="i-${id}" maxlength="120" value="${esc(it[id]||'')}" placeholder="${ph||''}"></div>`;
  openSheet(`<h3>${isNew?'Add to the house':esc(it.name)}</h3>
    ${it.img?`<img src="/api/house?img=${esc(it.img)}" alt="" style="width:100%;max-height:220px;object-fit:cover;border-radius:14px">`:''}
    ${it._read?`<div class="note">${ICON.camera}<span>Filled in from the label. Check it before saving.</span></div>`:''}
    ${inp('name','Name','Furnace')}
    <div class="two">${inp('brand','Brand','Carrier')}${inp('location','Where','Basement')}</div>
    ${inp('model','Model')}${inp('serial','Serial')}
    <div class="two">${inp('filter','Filter size','16x25x1')}${inp('installed','Installed','2019-04')}</div>
    ${inp('warranty','Warranty until','2029-04')}
    <div class="f"><label for="i-provider">Who services it</label><select id="i-provider">${pOpts}</select></div>
    <div class="f"><label for="i-notes">Notes</label><textarea id="i-notes" maxlength="800">${esc(it.notes||'')}</textarea></div>
    <div class="foot">${isNew?'':`<button class="btn danger" id="i-del">Delete</button>`}<button class="btn pri" id="i-save">Save</button></div>`);
  $('i-save').onclick=async()=>{
    const o={id:it.id,img:it.img||''}; for(const f of ['name','brand','location','model','serial','filter','installed','warranty','provider','notes']) o[f]=$('i-'+f).value.trim();
    if(!o.name){ $('i-name').focus(); return; }
    try{ const j=await api({op:'item',item:o}); D.items=j.items; closeSheet(); render(); }catch(e){ toast(e.message); }
  };
  if($('i-del')) $('i-del').onclick=async()=>{ if(!confirmInline($('i-del'),'Tap again to delete')) return; try{ const j=await api({op:'delitem',id:it.id}); D.items=j.items; closeSheet(); render(); }catch(e){ toast(e.message); } };
}

$('photo').onchange=async()=>{
  const f=$('photo').files[0]; $('photo').value=''; if(!f) return;
  toast('Reading the label…');
  try{
    const data=await shrink(f,1600,.82);
    const up=await api({op:'img',data});
    let fields={}; try{ const r=await api({op:'read',img:up.id}); fields=r.fields||{}; }catch(e){ toast('Couldn’t read it. Fill it in by hand.'); }
    $('toast').hidden=true;
    openItem(Object.assign({},fields,{img:up.id,_read:!!fields.name,name:fields.name||''}));
  }catch(e){ toast(e.message||'That photo didn’t upload.'); }
};
