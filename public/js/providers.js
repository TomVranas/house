// House · providers (Settings → Providers)
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
function renderProviders(){
  const q=QUERY.toLowerCase();
  const L=D.providers.filter(p=>(!TRADEF||(p.trade||'Other')===TRADEF)&&(!q||[p.name,p.trade,p.notes].concat(p.contact||[]).join(' ').toLowerCase().includes(q)));
  const have=(D.trades&&D.trades.length?D.trades:TRADES).filter(t=>D.providers.some(p=>(p.trade||'Other')===t));
  let h=backbar('Providers')+`<div class="psearch"><input class="search" id="pq" type="search" placeholder="Search" value="${esc(QUERY)}"><select class="search" id="pt" aria-label="Trade"><option value="">All trades</option>${have.map(t=>`<option${t===TRADEF?' selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
  // One grid, two across, in trade order; each card carries its trade, so single-provider trades don't leave gaps.
  const order=(D.trades&&D.trades.length?D.trades:TRADES), rank=t=>{ const i=order.indexOf(t); return i<0?999:i; };
  const G=L.slice().sort((a,b)=>rank(a.trade||'Other')-rank(b.trade||'Other')||a.name.localeCompare(b.name));
  if(G.length) h+=`<div class="pgrid" style="margin-top:14px">${G.map(provCard).join('')}</div>`;
  if(!L.length) h+='<div class="empty">No match.</div>';
  $('view').innerHTML=h;
  $('pt').onchange=()=>{ TRADEF=$('pt').value; renderProviders(); };
  const pq=$('pq'); pq.oninput=()=>{ QUERY=pq.value; const pos=pq.selectionStart; renderProviders(); const n=$('pq'); n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} };
}
function provCard(p){
  const ph=(p.phones||[])[0], em=(p.emails||[])[0], spec=/^Specialty: ([^.]+)/.exec(p.notes||''), who=(p.contact||[]).join(', ');
  const acts=[ph&&`<a class="ib" href="${telHref(ph)}" data-stop aria-label="Call ${esc(p.name)}" title="Call">${ICON.phone}</a>`, ph&&`<a class="ib" href="${smsHref(ph)}" data-stop aria-label="Text ${esc(p.name)}" title="Text">${ICON.text}</a>`, em&&`<a class="ib" href="mailto:${esc(em)}" data-stop aria-label="Email ${esc(p.name)}" title="Email">${ICON.mail}</a>`].filter(Boolean).join('');
  return `<div class="pc" data-prov="${esc(p.id)}"><div class="ptr"><span class="pt">${tIcon(p.trade)}</span><span>${esc(p.trade||'Other')}</span></div><b>${esc(p.name)}</b><div class="sub">${esc([spec&&spec[1],who].filter(Boolean).join(' · '))}</div>${acts?`<div class="ibs">${acts}</div>`:''}</div>`;
}
