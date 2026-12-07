// House · the year (Settings → The year)
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
function renderYear(){
  const m0=YM_SEL||curM();
  const per=m=>D.tasks.filter(t=>t.months.includes(m));
  // The months stay put at the top (two rows of six); only the jobs below scroll.
  let h=`<div class="yhead">${backbar('The year')}<div class="yr">${MON.map((n,i)=>`<button class="mo${i+1===curM()?' now':''}" data-m="${i+1}" aria-pressed="${i+1===m0}"><b>${n.slice(0,3)}</b></button>`).join('')}</div></div>`;
  const L=per(m0);
  h+=`<h2>${MON[m0-1]}</h2>`;
  for(const c of CATS){
    const T=L.filter(t=>t.cat===c).sort((a,b)=>a.title.localeCompare(b.title)); if(!T.length) continue;
    h+=`<h2 style="font-size:18px;margin-top:14px">${ICON[c].replace('class="i"','class="i ci"')}${c}</h2><div class="list">${T.map(t=>{ const p=t.provider?prov(t.provider):null, often=t.months.length===12?'Every month':t.months.length>1?t.months.map(m=>MS[m-1]).join(' · '):'Once a year'; return `<div class="row" data-edit="${esc(t.id)}"><div class="tx"><div class="tt">${esc(t.title)}</div><div class="meta"><span>${esc(often)}</span>${t.weather?`<span class="cold">${t.weather.when==='warm'?ICON.sun:ICON.frost}Weather</span>`:''}${t.who==='contractor'&&p?`<span>${esc(p.name)}</span>`:''}</div></div><button class="pick" type="button" data-pickt="${esc(t.id)}" aria-label="Assigned: ${esc(WHO[t.who]||'nobody')}. Change">${whoBadge(t.who)}</button></div>`; }).join('')}</div>`;
  }
  $('view').innerHTML=h;
}
