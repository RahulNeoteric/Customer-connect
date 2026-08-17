/* =====================================================================
   AFTER SALES — the complaint master and the complaint register.

   The eight categories are the ones customers actually map their
   complaints to. They are seeded, not hardcoded: the master is fully
   editable, because the ninth category always arrives eventually.

   The register is the single source of truth for service. enrich()
   projects it back onto each customer as `complaints` / `openComplaints`
   so the existing contact gate keeps working unchanged — an open
   complaint still suppresses every piece of sales outbound, and the
   record returns to outreach automatically the day service closes it.
   ===================================================================== */
import { TODAY, D, daysTo } from './core.js';

export const SEED_CATEGORIES = [
  {
    code: 'SEEP', name: 'Seepage / Dampness', order: 1, active: true,
    sla: 21, severity: 'High', ownerRole: 'Site Engineering',
    subs: ['Bathroom wall', 'Terrace / roof', 'External wall', 'Ceiling from unit above', 'Basement / parking', 'Around window frame'],
    note: 'Monsoon-driven volume. Recurrence within 12 months is a structural escalation, not a fresh complaint.',
  },
  {
    code: 'PLST', name: 'Plaster / Crack / Paint', order: 2, active: true,
    sla: 14, severity: 'Medium', ownerRole: 'Site Engineering',
    subs: ['Hairline crack', 'Structural crack', 'Plaster hollowness', 'Paint peeling', 'Paint shade mismatch', 'Putty finish'],
    note: 'Structural cracks must be re-tagged High and referred to the project engineer the same day.',
  },
  {
    code: 'TILE', name: 'Tile / Flooring', order: 3, active: true,
    sla: 14, severity: 'Medium', ownerRole: 'Site Engineering',
    subs: ['Tile hollowness', 'Tile crack / chip', 'Level / slope defect', 'Grouting', 'Skirting', 'Marble / granite finish'],
    note: '',
  },
  {
    code: 'PLMB', name: 'Taps / Plumbing / Fitting / Flush', order: 4, active: true,
    sla: 7, severity: 'High', ownerRole: 'Maintenance',
    subs: ['Tap leakage', 'Flush not working', 'Low water pressure', 'Drainage / choke', 'CP fitting damaged', 'Geyser connection', 'Overhead tank supply'],
    note: 'Anything affecting water supply or drainage is a same-week fix regardless of ageing.',
  },
  {
    code: 'WOOD', name: 'Wooden — Door / Windows', order: 5, active: true,
    sla: 14, severity: 'Medium', ownerRole: 'Site Engineering',
    subs: ['Door alignment', 'Door / frame swelling', 'Lock / handle', 'Window shutter', 'Window sliding / rollers', 'Glass', 'Mesh / mosquito net', 'Termite'],
    note: '',
  },
  {
    code: 'ELEC', name: 'Electrical', order: 6, active: true,
    sla: 7, severity: 'High', ownerRole: 'Maintenance',
    subs: ['Switch / socket', 'MCB tripping', 'Wiring fault', 'Light fitting', 'Earthing', 'DG backup', 'Meter / load', 'Doorbell / intercom'],
    note: 'Any suspected earthing or wiring fault is a safety item — attend within 48 hours.',
  },
  {
    code: 'AC', name: 'AC', order: 7, active: true,
    sla: 7, severity: 'Medium', ownerRole: 'Maintenance',
    subs: ['Cooling insufficient', 'Gas leak', 'Water dripping', 'Copper piping', 'Outdoor unit mounting', 'Drain line', 'Provision not given'],
    note: 'Separate a builder-provision defect from an appliance defect before assigning — the second is not our scope.',
  },
  {
    code: 'OTHR', name: 'Others', order: 8, active: true,
    sla: 21, severity: 'Low', ownerRole: 'CRM',
    subs: ['Lift / AMC', 'Parking allotment', 'Society maintenance billing', 'Documentation / registry', 'Common area', 'Housekeeping', 'Security', 'Landscaping', 'Not classified'],
    note: 'Review this bucket monthly. Anything appearing more than five times deserves its own category.',
  },
];

export const STATUSES = [
  ['OPEN', 'Open', 'r'],
  ['IN_PROGRESS', 'In progress', 'w'],
  ['AWAITING_CUSTOMER', 'Awaiting customer', 'm'],
  ['CLOSED', 'Closed', 'g'],
  ['REJECTED', 'Rejected — out of scope', 'm'],
];
export const statusLabel = (s) => (STATUSES.find((x) => x[0] === s) || [s, s, 'm'])[1];
export const statusCls = (s) => (STATUSES.find((x) => x[0] === s) || [s, s, 'm'])[2];
export const OPEN_STATES = ['OPEN', 'IN_PROGRESS', 'AWAITING_CUSTOMER'];
export const isOpen = (k) => OPEN_STATES.includes(k.status);

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const CHANNELS = ['Phone', 'WhatsApp', 'Email', 'Walk-in', 'Owner portal', 'Site visit', 'Society / RWA'];

export const catByCode = (cats, code) => cats.find((c) => c.code === code);

/* Ageing in days, and whether it has broken the category SLA. A closed
   complaint ages to its closure date, not to today. */
export function ageOf(k, cats = []) {
  const end = k.closedOn ? D(k.closedOn) : TODAY;
  const days = Math.max(0, Math.round((end - D(k.raisedOn)) / 86400000));
  const cat = catByCode(cats, k.categoryCode);
  const sla = k.slaDays || (cat ? cat.sla : 21);
  return { days, sla, breached: isOpen(k) ? days > sla : days > sla, overBy: days - sla };
}

export function newComplaint(id, d) {
  return {
    id,
    customerId: d.customerId,
    unit: d.unit || null,
    categoryCode: d.categoryCode,
    subCategory: d.subCategory || null,
    description: (d.description || '').trim(),
    raisedOn: d.raisedOn ? D(d.raisedOn) : new Date(TODAY),
    channel: d.channel || 'Phone',
    severity: d.severity || 'Medium',
    slaDays: d.slaDays ? Number(d.slaDays) : null,
    status: d.status || 'OPEN',
    assignedTo: d.assignedTo || null,
    ncr: d.ncr || null,
    closedOn: d.closedOn ? D(d.closedOn) : null,
    resolution: d.resolution || null,
    satisfaction: d.satisfaction != null && d.satisfaction !== '' ? Number(d.satisfaction) : null,
    createdBy: d.createdBy || null,
    notes: d.notes || [],
  };
}

export function validateComplaint(d, customers = []) {
  const e = {};
  if (!d.customerId) e.customerId = 'Choose the owner this complaint belongs to.';
  else if (!customers.some((c) => c.id === d.customerId)) e.customerId = 'That owner is not in the base.';
  if (!d.categoryCode) e.categoryCode = 'Category is required — it drives the SLA and who owns the fix.';
  if (!d.description || d.description.trim().length < 5) e.description = 'Describe the complaint in the customer’s own words.';
  if (!d.raisedOn) e.raisedOn = 'Date raised is required.';
  else if (daysTo(d.raisedOn) > 0) e.raisedOn = 'Date raised cannot be in the future.';
  if (d.closedOn) {
    if (D(d.closedOn) < D(d.raisedOn)) e.closedOn = 'Closure cannot precede the date raised.';
    if (daysTo(d.closedOn) > 0) e.closedOn = 'Closure date cannot be in the future.';
  }
  if (!OPEN_STATES.includes(d.status) && !d.closedOn) {
    e.closedOn = 'A closed or rejected complaint needs a closure date — it is what stops the ageing clock and reopens outreach.';
  }
  if (OPEN_STATES.includes(d.status) && d.closedOn) {
    e.status = 'This complaint has a closure date but an open status. Set the status to Closed, or clear the date.';
  }
  return e;
}

/* ---- what the register says about one customer ---- */
export function forCustomer(complaints, customerId) {
  return complaints
    .filter((k) => k.customerId === customerId)
    .sort((a, b) => D(b.raisedOn) - D(a.raisedOn));
}

/* Projected onto the customer record in the shape the contact gate and
   the master screens already expect. */
export function projectOnto(customer, complaints, cats) {
  const mine = forCustomer(complaints, customer.id);
  const open = mine.filter(isOpen);
  const closed = mine.filter((k) => !isOpen(k));
  const label = (k) => {
    const cat = catByCode(cats, k.categoryCode);
    const head = cat ? cat.name : k.categoryCode;
    return k.subCategory ? head + ' — ' + k.subCategory : head;
  };
  return {
    ...customer,
    complaints: closed.map((k) => ({
      t: label(k), raised: k.raisedOn, closed: k.closedOn,
      days: ageOf(k, cats).days, id: k.id, cat: k.categoryCode,
    })),
    openComplaints: open.map((k) => ({
      t: label(k), raised: k.raisedOn, days: ageOf(k, cats).days,
      owner: k.assignedTo || (catByCode(cats, k.categoryCode) || {}).ownerRole || 'CRM',
      ncr: k.ncr || k.id, id: k.id, cat: k.categoryCode, severity: k.severity,
    })),
  };
}

/* ---- register-wide rollup for the dashboard ---- */
export function summarise(complaints, cats) {
  const open = complaints.filter(isOpen);
  const closed = complaints.filter((k) => !isOpen(k));
  const breached = open.filter((k) => ageOf(k, cats).breached);
  const closedAges = closed.map((k) => ageOf(k, cats).days);
  const byCat = cats.map((cat) => {
    const all = complaints.filter((k) => k.categoryCode === cat.code);
    const o = all.filter(isOpen);
    const c = all.filter((k) => !isOpen(k));
    const ages = c.map((k) => ageOf(k, cats).days);
    return {
      cat, total: all.length, open: o.length, closed: c.length,
      breached: o.filter((k) => ageOf(k, cats).breached).length,
      avgClose: ages.length ? Math.round(ages.reduce((s, x) => s + x, 0) / ages.length) : null,
      oldest: o.length ? Math.max(...o.map((k) => ageOf(k, cats).days)) : 0,
    };
  }).sort((a, b) => b.total - a.total || a.cat.order - b.cat.order);

  return {
    total: complaints.length,
    open: open.length,
    closed: closed.length,
    breached: breached.length,
    avgClose: closedAges.length ? Math.round(closedAges.reduce((s, x) => s + x, 0) / closedAges.length) : null,
    oldestOpen: open.length ? Math.max(...open.map((k) => ageOf(k, cats).days)) : 0,
    byCat,
  };
}
