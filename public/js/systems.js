// House · systems & appliances (Settings → Systems)
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
const SUGG=['Furnace','A/C condenser','Water heater','Humidifier','Sump pump','Refrigerator','Dishwasher','Washer','Dryer','Range','Garage door opener','Wrangler','Grand Cherokee'];
function renderSystems(){
  const L=D.items.slice().sort((a,b)=>a.name.localeCompare(b.name));
  let h=backbar('Systems & appliances')+`<div class="addrow"><button class="btn" id="addphoto">${ICON.camera}Photo of a label</button><button class="btn" id="additem">${ICON.pen}Add by hand</button></div>`;
  if(!L.length) h+=`<div class="empty">Nothing recorded yet.<small>Snap the rating label on the furnace, water heater or a car door jamb, and it fills in the model, serial and filter size.</small></div><div class="sugg">${SUGG.map(s=>`<button class="chip" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
  h+=`<div class="cards">${L.map(it=>`<div class="card" data-item="${esc(it.id)}">${it.img?`<img src="/api/house?img=${esc(it.img)}" alt="" loading="lazy">`:`<div class="ph">${ICON.box}</div>`}<div class="tx"><b>${esc(it.name)}</b><div class="sub">${esc([it.brand,it.model].filter(Boolean).join(' '))}${it.location?' · '+esc(it.location):''}</div>${it.filter?`<span class="tag">Filter ${esc(it.filter)}</span>`:''}${it.installed?`<span class="tag">Since ${esc(it.installed)}</span>`:''}${it.warranty?`<span class="tag">Warranty ${esc(it.warranty)}</span>`:''}</div></div>`).join('')}</div>`;
  $('view').innerHTML=h;
}
