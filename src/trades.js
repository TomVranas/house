// One list of trades for providers (the form's single drop-down, and how the list is organized). Order = how they're listed.
export const TRADES = ['Appliances', 'Cabinets & carpentry', 'Chimney & fireplace', 'Electrical', 'Flooring', 'Garage doors', 'Handyman', 'Hauling',
  'Heating & cooling', 'Irrigation', 'Landscaping', 'Masonry & paving', 'Outdoor lighting', 'Painting & wallpaper', 'Pest control', 'Plumbing',
  'Roofing & gutters', 'Security', 'Windows', 'Accounting', 'Insurance', 'Legal', 'Other'];
// Free text (an old trade, or what a screenshot says) -> one of TRADES. First match wins, so the order matters.
const RULES = [
  [/mason|stone|stucco|seal ?coat|concrete|paving|walkway|brick|driveway/i, 'Masonry & paving'],
  [/landscape light|outdoor light|lighting/i, 'Outdoor lighting'],
  [/chimney|fireplace|firewood|gas log/i, 'Chimney & fireplace'],
  [/a\/c|\bheat|hvac|furnace|cooling|air cond/i, 'Heating & cooling'],
  [/plumb|rpz|drain|water heater|sewer/i, 'Plumbing'],
  [/electric/i, 'Electrical'],
  [/handy/i, 'Handyman'],
  [/paint|wall ?paper/i, 'Painting & wallpaper'],
  [/garage door/i, 'Garage doors'],
  [/sprinkler|irrigation/i, 'Irrigation'],
  [/landscap|lawn|tree|garden|snow/i, 'Landscaping'],
  [/pest|exterminat|termite/i, 'Pest control'],
  [/roof|gutter/i, 'Roofing & gutters'],
  [/window/i, 'Windows'],
  [/floor|epoxy|carpet|tile/i, 'Flooring'],
  [/cabinet|carpent|millwork/i, 'Cabinets & carpentry'],
  [/applianc/i, 'Appliances'],
  [/alarm|security|camera/i, 'Security'],
  [/trash|haul|junk|dumpster/i, 'Hauling'],
  [/account|\btax|cpa|bookkeep/i, 'Accounting'],
  [/insur/i, 'Insurance'],
  [/\blaw|legal|attorney/i, 'Legal'],
];
export function normTrade(text) {
  const s = String(text || '').trim();
  if (TRADES.includes(s)) return s;
  for (const [re, t] of RULES) if (re.test(s)) return t;
  return 'Other';
}
