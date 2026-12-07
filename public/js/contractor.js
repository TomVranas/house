// House · provider card, screenshot reading, toast
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* ---------- contractor from a screenshot ---------- */
let SHEET_PASTE=null;
document.addEventListener('paste',e=>{ if(SHEET_PASTE&&!$('sheet').hidden&&$('p-shot')) SHEET_PASTE(e); });
async function pasteShot(){
  try{ const items=await navigator.clipboard.read(); for(const it of items){ const t=it.types.find(x=>x.startsWith('image/')); if(t){ readShot(await it.getType(t)); return; } } toast('No screenshot on the clipboard. Copy one first, or choose a photo.'); }
  catch(e){ toast('Couldn’t read the clipboard. Choose a photo instead.'); }
}
$('shot').onchange=()=>{ const f=$('shot').files[0]; $('shot').value=''; if(f) readShot(f); };
async function readShot(file){
  const note=$('p-shotnote'); if(!note) return;
  note.innerHTML=`${ICON.pen}<span>Reading the screenshot…</span>`;
  try{
    const data=await shrink(file,1600,.85), j=await api({op:'readcontact',data}), f=j.fields||{};
    const put=(id,v)=>{ const el=$(id); if(el&&v&&(Array.isArray(v)?v.length:true)) el.value=Array.isArray(v)?v.join(', '):v; }; // the trade comes back as one of the list
    put('p-name',f.name); put('p-trade',f.trade); put('p-contact',f.contact); put('p-phones',f.phones); put('p-emails',f.emails); put('p-notes',f.notes);
    note.innerHTML=`${ICON.pen}<span>${f.name||f.phones&&f.phones.length?'Filled in from the screenshot. Check it, then Save.':'Nothing readable in that one. Try another, or type it in.'}</span>`;
  }catch(e){ note.innerHTML=`${ICON.pen}<span>${esc(e.message||'Couldn’t read that screenshot.')}</span>`; }
}
function shrink(file,max,q){ return new Promise((res,rej)=>{ const img=new Image(), u=URL.createObjectURL(file); img.onload=()=>{ const s=Math.min(1,max/Math.max(img.width,img.height)), c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg',q)); }; img.onerror=()=>{ URL.revokeObjectURL(u); rej(new Error('Couldn’t open that photo.')); }; img.src=u; }); }

function openProvider(p,onSaved){
  const isNew=!p.id;
  const v=k=>esc(Array.isArray(p[k])?p[k].join(', '):(p[k]||''));
  openSheet(`<h3>${isNew?'New provider':esc(p.name)}</h3>
    ${isNew?`<div class="shotbox" id="p-shot"><div class="addrow" style="margin-top:0"><button class="btn" type="button" id="p-paste">${ICON.text}Paste screenshot</button><button class="btn" type="button" id="p-pick">${ICON.camera}Choose photo</button></div><div class="note" id="p-shotnote">${ICON.pen}<span>A text, email, website or business card. It fills in the details below.</span></div></div>`:''}
    <div class="f"><label for="p-name">Company or name</label><input id="p-name" maxlength="80" value="${v('name')}"></div>
    <div class="f"><label for="p-trade">Trade</label><select id="p-trade">${(D.trades&&D.trades.length?D.trades:TRADES).map(t=>`<option${t===(p.trade||'Other')?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="f"><label for="p-contact">Contact people</label><input id="p-contact" value="${v('contact')}" placeholder="Separate with commas"></div>
    <div class="two"><div class="f"><label for="p-phones">Phone</label><input id="p-phones" type="tel" inputmode="tel" value="${v('phones')}" placeholder="847.555.1234"></div><div class="f"><label for="p-emails">Email</label><input id="p-emails" type="text" inputmode="email" autocapitalize="off" value="${v('emails')}" placeholder="name@company.com"></div></div>
    <div class="f"><label for="p-notes">Notes</label><textarea id="p-notes" maxlength="600">${esc(p.notes||'')}</textarea></div>
    <div class="foot">${isNew?'':`<button class="btn danger" id="p-del">Delete</button>`}<button class="btn pri" id="p-save">Save</button></div>`);
  $('p-save').onclick=async()=>{
    const o={id:p.id}; for(const f of ['name','trade','contact','phones','emails','notes']) o[f]=$('p-'+f).value;
    try{ const j=await api({op:'provider',provider:o}); D.providers=j.providers; closeSheet(); render(); if(onSaved) onSaved(j.provider); }catch(e){ toast(e.message); }
  };
  if(isNew){
    $('p-paste').onclick=pasteShot; $('p-pick').onclick=()=>$('shot').click();
    SHEET_PASTE=e=>{ const it=[...((e.clipboardData&&e.clipboardData.items)||[])].find(x=>x.type.startsWith('image/')); if(it){ e.preventDefault(); readShot(it.getAsFile()); } };
  }
  if($('p-del')) $('p-del').onclick=async()=>{ if(!confirmInline($('p-del'),'Tap again to delete')) return; try{ const j=await api({op:'delprovider',id:p.id}); D.providers=j.providers; closeSheet(); render(); }catch(e){ toast(e.message); } };
}

let TT=0;
function toast(msg,undo){ const el=$('toast'); el.querySelector('span').textContent=msg; const b=el.querySelector('button'); b.hidden=!undo; b.onclick=()=>{ el.hidden=true; if(undo) undo(); }; el.hidden=false; clearTimeout(TT); TT=setTimeout(()=>{ el.hidden=true; },5000); }

document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') load(); });
