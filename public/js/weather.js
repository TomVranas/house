// House · the forecast that brings frost jobs forward
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
/* ---------- weather: 7 days for Glenview, and the jobs that wait for it ---------- */
async function weather(){
  try{
    const u=`https://api.open-meteo.com/v1/forecast?latitude=${GLENVIEW.lat}&longitude=${GLENVIEW.lon}&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FChicago&forecast_days=7`;
    const j=await (await fetch(u)).json(); const d=j.daily; if(!d||!d.time) return;
    WX=d.time.map((t,i)=>({date:t,hi:Math.round(d.temperature_2m_max[i]),lo:Math.round(d.temperature_2m_min[i])}));
  }catch(e){ return; }
  renderWx();
  const m=curM(); let added=false;
  for(const t of D.tasks){
    const w=t.weather; if(!w||!w.window||m<w.window[0]||m>w.window[1]) continue;
    if(D.inst.some(x=>x.tid===t.id)) continue;
    const day=WX.find(x=>w.when==='warm'?x.hi>=w.high_f:x.lo<=w.low_f); if(!day) continue;
    const key='house.wx.'+t.id+'.'+todayStr(); try{ if(sessionStorage.getItem(key)) continue; sessionStorage.setItem(key,'1'); }catch(e){}
    const dn=new Date(day.date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'});
    const why=w.when==='warm'?`Warm from ${dn}`:(w.when==='frost'?`Frost ${dn} night`:`Cold from ${dn}`);
    try{ const j=await api({op:'trigger',tid:t.id,due:day.date,why}); if(j.inst&&!D.inst.some(x=>x.tid===t.id)){ D.inst.push(j.inst); added=true; } }catch(e){}
  }
  if(added) render();
}
function renderWx(){ if(!$('wx')) return; // the 7-day strip is gone; the forecast still times the frost jobs
  if(!WX){ $('wx').innerHTML=''; return; }
  $('wx').innerHTML=WX.map(x=>{ const d=new Date(x.date+'T12:00:00'); return `<div class="${x.lo<=32?'fz':''}"><div class="d">${'SMTWTFS'[d.getDay()]}</div><div class="h">${x.hi}°</div><div class="l">${x.lo}°</div></div>`; }).join('');
}
