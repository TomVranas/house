// House · state, icons, the house API and loading
// Plain scripts (no build), loaded in order by index.html; they share one page scope.
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MS=MON.map(m=>m.slice(0,3));
const CATS=['Kitchen','Inside','Systems','Outside','Cars','Admin','Appointments'];
const WHO={'':'Unassigned',tom:'Tom',allison:'Allison',both:'Both',contractor:'Contractor'};
const GLENVIEW={lat:42.0698,lon:-87.7878};
const P='<svg class="i" viewBox="0 0 24 24" aria-hidden="true">';
const ICON={
  Kitchen:P+'<path d="M4 11h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M2 11h2M20 11h2"/><path d="M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3"/></svg>',
  Inside:P+'<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/><path d="M5 18v2M19 18v2"/></svg>',
  Systems:P+'<circle cx="12" cy="12" r="8"/><path d="M12 12c0-3 1-5 3-5 0 2-1 4-3 5zM12 12c3 0 5 1 5 3-2 0-4-1-5-3zM12 12c0 3-1 5-3 5 0-2 1-4 3-5zM12 12c-3 0-5-1-5-3 2 0 4 1 5 3z"/></svg>',
  Outside:P+'<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/></svg>',
  Cars:P+'<path d="M5 16h14v-4l-2-5H7l-2 5z"/><path d="M5 12h14"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/></svg>',
  Admin:P+'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>',
  Appointments:P+'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M12 13v4M10 15h4"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  wrench:P+'<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/></svg>',
  phone:P+'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  text:P+'<path d="M4 5h16v11H9l-5 4z"/></svg>',
  book:P+'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/></svg>',
  todo:P+'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/></svg>',
  frost:P+'<path d="M12 2v20M4 6l16 12M20 6L4 18"/><path d="M9 3l3 2 3-2M9 21l3-2 3 2"/></svg>',
  sun:P+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  camera:P+'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  pen:P+'<path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  mail:P+'<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="m4 7 8 6 8-6"/></svg>',
  late:P+'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  box:P+'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>'
};
const TRADE_ICON={"Appliances": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"6\" y=\"3\" width=\"12\" height=\"18\" rx=\"1.5\"/><path d=\"M6 9h12M9 6v1.5M9 12v3\"/></svg>", "Cabinets & carpentry": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"1\"/><path d=\"M12 4v16M4 12h16M9.5 8v1.5M14.5 8v1.5M9.5 15v1.5M14.5 15v1.5\"/></svg>", "Chimney & fireplace": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 21c-3.5 0-6-2.4-6-5.6 0-2.6 1.6-4.3 3-5.9.3 1.6 1.2 2.6 2.2 2.9C10.8 9.6 12 6 14.5 3c.3 3 3.5 5.3 3.5 9.6 0 4.6-2.5 8.4-6 8.4z\"/><path d=\"M12 21c-1.5 0-2.6-1.1-2.6-2.6 0-1.6 1.3-2.4 2.1-3.6.6 1 1.6 1.4 2 2.6.4 1.8-.3 3.6-1.5 3.6z\"/></svg>", "Electrical": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M13 2 5 13.5h6L10 22l8-11.5h-6z\"/></svg>", "Flooring": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 8h18M3 13h18M3 18h18M8 8v5M15 13v5M12 3v5M18 3v5M6 18v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"1\"/></svg>", "Garage doors": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 10 12 4l9 6v10H3z\"/><path d=\"M6.5 20v-8h11v8M6.5 14.5h11M6.5 17h11\"/></svg>", "Handyman": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M14 6.5 17.5 3l3.5 3.5L17.5 10\"/><path d=\"M15.8 8.2 5 19a1.4 1.4 0 0 1-2-2L13.8 6.2\"/></svg>", "Hauling": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2 6h11v10H2zM13 9h4l4 4v3h-8\"/><circle cx=\"6\" cy=\"17.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"17.5\" r=\"1.8\"/></svg>", "Heating & cooling": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z\"/><path d=\"M12 9v7\"/><path d=\"M18 5h3M18 9h2\"/></svg>", "Irrigation": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 21v-6\"/><path d=\"M8 21h8\"/><path d=\"M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z\"/><path d=\"M5 9c1-3 4-5 7-5s6 2 7 5\"/><path d=\"M4 13h.01M7 6h.01M20 13h.01M17 6h.01\"/></svg>", "Landscaping": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 19c0-8 5-14 15-15-1 10-7 15-15 15z\"/><path d=\"M5 19 13 11\"/></svg>", "Masonry & paving": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"1\"/><path d=\"M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19\"/></svg>", "Outdoor lighting": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M9 17h6M10 20.5h4\"/><path d=\"M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z\"/></svg>", "Painting & wallpaper": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"15\" height=\"6\" rx=\"1\"/><path d=\"M18 6h3v5h-9v3\"/><rect x=\"10.5\" y=\"14\" width=\"3\" height=\"7\" rx=\"1\"/></svg>", "Pest control": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><ellipse cx=\"12\" cy=\"14\" rx=\"4.5\" ry=\"6\"/><path d=\"M12 8V5M9.5 4.5 12 6l2.5-1.5M7.5 12H3M21 12h-4.5M7.8 16.5 4 19M16.2 16.5 20 19M7.8 9.8 4.5 7.5M16.2 9.8l3.3-2.3M12 9v11\"/></svg>", "Plumbing": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3c3 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.8 6-11z\"/><path d=\"M9.5 15a2.5 2.5 0 0 0 2.5 2.5\"/></svg>", "Roofing & gutters": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2 12 12 4l10 8\"/><path d=\"M5 10v10h14V10\"/><path d=\"M2 12h3M19 12h3\"/></svg>", "Security": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3 4.5 6v6c0 4.4 3.2 8 7.5 9 4.3-1 7.5-4.6 7.5-9V6z\"/><path d=\"m9 12 2 2 4-4\"/></svg>", "Windows": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"1\"/><path d=\"M12 3v18M5 12h14\"/></svg>", "Accounting": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"1.5\"/><path d=\"M8 7h8v3H8zM8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.5h.01M12 17.5h.01M15.5 17.5h.01\"/></svg>", "Insurance": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 12a9 9 0 0 1 18 0z\"/><path d=\"M12 12v6.5a2 2 0 0 1-4 0\"/><path d=\"M12 3v0\"/></svg>", "Legal": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z\"/></svg>", "Other": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"6\" cy=\"12\" r=\"1.3\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\"/><circle cx=\"18\" cy=\"12\" r=\"1.3\"/></svg>"};
const tIcon=t=>TRADE_ICON[t]||TRADE_ICON.Other;
const TRADES=Object.keys(TRADE_ICON).slice(0,-4).sort().concat(['Accounting','Insurance','Legal','Other']);
const whoBadge=w=>w==='both'?`<span class="who both" title="Both"><i>T</i><i>A</i></span>`:w==='contractor'?`<span class="who contractor" title="Contractor">${ICON.wrench}</span>`:!w?`<span class="who none" title="Not assigned"></span>`:`<span class="who ${w}" title="${WHO[w]||''}">${w==='allison'?'A':'T'}</span>`;

let VYM=''; // the month being looked at on the front page ('' = this month)
let D={tasks:[],providers:[],items:[],inst:[],ym:''}, TAB='month', WHOF='all', YM_SEL=0, WX=null, QUERY='', TRADEF='';

const task=id=>D.tasks.find(t=>t.id===id);
const prov=id=>D.providers.find(p=>p.id===id);
const curM=()=>+D.ym.slice(5);
const ymLabel=ym=>MON[+ym.slice(5)-1];
const telHref=p=>'tel:'+String(p).replace(/[^\d+]/g,'');
const smsHref=p=>'sms:'+String(p).replace(/[^\d+]/g,'');
const todayStr=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'}).format(new Date());

async function api(body){ const r=await fetch('/api/house',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}); const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.error||'That didn’t save.'); return j; }

async function load(){
  try{ const r=await fetch('/api/house',{cache:'no-store'}); if(!r.ok) throw 0; D=await r.json(); }catch(e){ $('view').innerHTML='<div class="empty">Couldn’t load the house.<small>Pull down to try again.</small></div>'; return; }
  $('kick').textContent='Glenview · '+D.ym.slice(0,4);
  render();
  weather();
}

/* To-do sync happens on the server (src/house.js), through Tom's To-do API: his tasks and every appointment are To-do tasks tagged House. */
async function setInst(x,patch){ const j=await api(Object.assign({op:'inst',ym:x.ym,tid:x.tid},patch)); Object.assign(x,j.inst); if(j.tasks) D.tasks=j.tasks; return x; }
