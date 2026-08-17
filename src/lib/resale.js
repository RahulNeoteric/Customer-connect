/* =====================================================================
   RESALE & LEASING — the mandate register.

   The Exit register counts owners who sold without you and the
   commission that walked out of the door. This is the other half of
   that story: the place an owner's intent to sell or let is captured
   the moment it is known, given to an agency, and tracked to close.
   A unit with a live mandate here cannot become a surprise in the exit
   register.
   ===================================================================== */
import { TODAY, D, daysTo, projByName } from './core.js';

export const KINDS = [
  ['RESALE', 'Resale — owner wants to sell'],
  ['LEASE', 'Lease — owner wants to let'],
];
export const kindLabel = (k) => (KINDS.find((x) => x[0] === k) || [k, k])[1];

/* One pipeline for both, because the operational stages are the same
   until the paperwork. `terminal` closes the mandate and stops ageing. */
export const STAGES = [
  { key: 'ENQUIRY', label: 'Enquiry — intent noted', cls: 'm', pct: 10 },
  { key: 'MANDATE', label: 'Mandate signed', cls: 'm', pct: 25 },
  { key: 'LISTED', label: 'Listed with agency', cls: 'w', pct: 40 },
  { key: 'VIEWINGS', label: 'Viewings underway', cls: 'w', pct: 55 },
  { key: 'OFFER', label: 'Offer received', cls: 'w', pct: 70 },
  { key: 'NEGOTIATION', label: 'Under negotiation', cls: 'w', pct: 80 },
  { key: 'AGREEMENT', label: 'Agreement / LOI executed', cls: 'A', pct: 92 },
  { key: 'CLOSED', label: 'Closed — registered or let', cls: 'g', pct: 100, terminal: true },
  { key: 'WITHDRAWN', label: 'Withdrawn by owner', cls: 'm', pct: 0, terminal: true },
  { key: 'LOST', label: 'Lost — sold outside', cls: 'r', pct: 0, terminal: true },
];
export const stage = (k) => STAGES.find((s) => s.key === k) || STAGES[0];
export const isLive = (m) => !stage(m.stage).terminal;
export const LIVE_STAGES = STAGES.filter((s) => !s.terminal).map((s) => s.key);

export const SEED_AGENCIES = [
  { id: 'AG-1', name: 'Aarambh Realty Partners', contact: '', mobile: '', brokeragePct: 2, leasePctOfMonth: 100, active: true, note: 'In-house resale desk' },
  { id: 'AG-2', name: 'Gwalior Property Exchange', contact: '', mobile: '', brokeragePct: 2, leasePctOfMonth: 100, active: true, note: '' },
];

export function newMandate(id, d) {
  return {
    id,
    kind: d.kind || 'RESALE',
    customerId: d.customerId,
    unit: d.unit || null,
    project: d.project || null,
    stage: d.stage || 'ENQUIRY',
    raisedOn: d.raisedOn ? D(d.raisedOn) : new Date(TODAY),
    targetDate: d.targetDate ? D(d.targetDate) : null,
    closedOn: d.closedOn ? D(d.closedOn) : null,
    expectedPrice: num(d.expectedPrice),      // resale: total ask
    expectedRent: num(d.expectedRent),        // lease: per month
    achievedPrice: num(d.achievedPrice),
    achievedRent: num(d.achievedRent),
    agencyId: d.agencyId || null,
    agentName: d.agentName || '',
    agentMobile: d.agentMobile || '',
    brokeragePct: d.brokeragePct === '' || d.brokeragePct == null ? null : Number(d.brokeragePct),
    reason: d.reason || '',
    furnishing: d.furnishing || '',
    tenantName: d.tenantName || '',
    leaseMonths: num(d.leaseMonths),
    exclusive: !!d.exclusive,
    notes: d.notes || '',
    createdBy: d.createdBy || null,
  };
}

const num = (v) => (v === '' || v == null ? null : Number(v));

export const REASONS = [
  'Upgrading to a larger home', 'Relocating out of city', 'Funds required',
  'Investment exit — booking the gain', 'Inherited / succession', 'Second home not in use',
  'Dissatisfied with the property', 'Other',
];
export const FURNISHING = ['Bare shell', 'Unfurnished', 'Semi-furnished', 'Fully furnished'];

export function validateMandate(d, customers = []) {
  const e = {};
  if (!d.customerId) e.customerId = 'Choose the owner.';
  else if (!customers.some((c) => c.id === d.customerId)) e.customerId = 'That owner is not in the base.';
  if (!d.unit) e.unit = 'Choose which unit this mandate is for.';
  if (!d.kind) e.kind = 'Resale or lease?';
  if (!d.raisedOn) e.raisedOn = 'Date the intent was captured is required.';
  else if (daysTo(d.raisedOn) > 0) e.raisedOn = 'That date is in the future.';

  if (d.kind === 'RESALE') {
    if (!(Number(d.expectedPrice) > 0)) e.expectedPrice = 'Enter the owner’s expected price. Without it there is nothing to brief the agency on.';
  } else if (!(Number(d.expectedRent) > 0)) {
    e.expectedRent = 'Enter the expected monthly rent.';
  }

  if (['LISTED', 'VIEWINGS', 'OFFER', 'NEGOTIATION', 'AGREEMENT'].includes(d.stage) && !d.agencyId) {
    e.agencyId = 'A mandate at this stage must be with a named agency — that is the whole point of the register.';
  }
  if (stage(d.stage).terminal && !d.closedOn) {
    e.closedOn = 'A closed, withdrawn or lost mandate needs a closing date.';
  }
  if (d.stage === 'CLOSED') {
    if (d.kind === 'RESALE' && !(Number(d.achievedPrice) > 0)) e.achievedPrice = 'Record what it actually sold for.';
    if (d.kind === 'LEASE' && !(Number(d.achievedRent) > 0)) e.achievedRent = 'Record the rent actually agreed.';
  }
  if (d.closedOn && d.raisedOn && D(d.closedOn) < D(d.raisedOn)) {
    e.closedOn = 'Closing date precedes the date the intent was captured.';
  }
  if (d.targetDate && d.raisedOn && D(d.targetDate) < D(d.raisedOn)) {
    e.targetDate = 'Target date precedes the date the intent was captured.';
  }
  return e;
}

/* Brokerage: a percentage of the sale on a resale; a number of months'
   rent on a lease. Falls back to the agency default, then to 2%. */
export function brokerage(m, agencies = []) {
  const ag = agencies.find((a) => a.id === m.agencyId);
  if (m.kind === 'LEASE') {
    const rent = m.achievedRent || m.expectedRent || 0;
    const pctOfMonth = m.brokeragePct != null ? m.brokeragePct : (ag ? ag.leasePctOfMonth : 100);
    return Math.round(rent * (pctOfMonth / 100));
  }
  const price = m.achievedPrice || m.expectedPrice || 0;
  const pct = m.brokeragePct != null ? m.brokeragePct : (ag ? ag.brokeragePct : 2);
  return Math.round(price * (pct / 100));
}

export const ageOf = (m) => {
  const end = m.closedOn ? D(m.closedOn) : TODAY;
  return Math.max(0, Math.round((end - D(m.raisedOn)) / 86400000));
};

/* Expected price against what the valuation note says the unit is
   worth. An owner asking 25% over the resale comparable is the single
   most common reason a mandate sits unsold for a year. */
export function askVsValuation(m, customer) {
  if (m.kind !== 'RESALE' || !m.expectedPrice || !customer) return null;
  const u = (customer.units || []).find((x) => x.unit === m.unit);
  if (!u) return null;
  const p = projByName(u.project);
  const rate = Math.max(u.val.circle, p ? p.resale : u.val.resale);
  const fair = rate * u.saleable;
  if (!fair) return null;
  const delta = ((m.expectedPrice - fair) / fair) * 100;
  return { fair, rate, delta, over: delta > 10, under: delta < -10 };
}

export function summarise(mandates, agencies) {
  const live = mandates.filter(isLive);
  const closed = mandates.filter((m) => m.stage === 'CLOSED');
  const lost = mandates.filter((m) => m.stage === 'LOST');
  const resaleLive = live.filter((m) => m.kind === 'RESALE');
  const leaseLive = live.filter((m) => m.kind === 'LEASE');
  const ages = closed.map(ageOf);
  return {
    total: mandates.length,
    live: live.length,
    resaleLive: resaleLive.length,
    leaseLive: leaseLive.length,
    closed: closed.length,
    lost: lost.length,
    pipelineValue: resaleLive.reduce((s, m) => s + (m.expectedPrice || 0), 0),
    monthlyRentPipeline: leaseLive.reduce((s, m) => s + (m.expectedRent || 0), 0),
    brokerageLive: live.reduce((s, m) => s + brokerage(m, agencies), 0),
    brokerageEarned: closed.reduce((s, m) => s + brokerage(m, agencies), 0),
    brokerageLost: lost.reduce((s, m) => s + brokerage(m, agencies), 0),
    avgDaysToClose: ages.length ? Math.round(ages.reduce((s, x) => s + x, 0) / ages.length) : null,
    unassigned: live.filter((m) => !m.agencyId).length,
    stale: live.filter((m) => ageOf(m) > 120).length,
  };
}
