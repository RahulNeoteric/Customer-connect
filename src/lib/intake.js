/* =====================================================================
   INTAKE — the write path for a single owner, and the exceptions queue
   that holds anything already in the base that does not stand up.

   Reject rather than guess. A row that does not reconcile is held,
   never adjusted: the variance between rate x area and consideration is
   either an unrecorded discount or a keying error, and you want to know
   which before it reaches a customer.
   ===================================================================== */
import {
  TODAY, D, daysTo, inrF, isoD, projByName, PROJECTS, VAL_STALE_DAYS,
  UNIT_TYPES, SALUTATIONS, RELATIONS, SOURCES, OCCUPATIONS, COMMUNITIES, INCOME_BANDS, BANKS, occByName,
} from './core.js';

export const CHECKS = [
  ['REGISTRY_DATE', 'Date of registry recorded for every unit',
    (c) => c.units.every((u) => u.exited || !!u.regDate)],
  ['RATE_AREA', 'Rate × area less discount equals consideration',
    (c) => c.units.every((u) => Math.abs(u.rate * u.saleable - u.discount - u.consideration) < 1)],
  ['PAID_LE_CONSID', 'Paid-to-date does not exceed consideration',
    (c) => c.units.every((u) => u.paid <= u.consideration + 1)],
  ['DATE_ORDER', 'Booking ≤ agreement ≤ registry ≤ possession',
    (c) => c.units.every((u) => {
      const a = [u.bookDate, u.agrDate, u.regDate, u.possDate].filter(Boolean).map((x) => +D(x));
      return a.every((v, i) => i === 0 || v >= a[i - 1]);
    })],
  ['VAL_CURRENT', 'Valuation note dated within 90 days',
    (c) => c.units.every((u) => u.exited || daysTo(u.val.notedOn) >= -VAL_STALE_DAYS)],
  ['CONSENT', 'DPDP consent on record', (c) => !!c.consent.date],
  ['ADDRESS', 'Address updated since booking', (c) => !!c.corrAddr && !c.corrAddr.includes('not updated')],
  ['STATUS', 'Owner status confirmed', (c) => !!c.status],
  ['DOB', 'Date of birth captured — birthday trigger', (c) => !!c.dob],
  ['KID_DOB', 'Every child has a date of birth',
    (c) => !(c.children || []).some((k) => !k.dob)],
];

export function exceptions(base) {
  const out = [];
  base.forEach((c) => {
    const fails = CHECKS.filter(([, , t]) => !t(c));
    if (fails.length) out.push({ c, fails });
  });
  return out.sort((a, b) => b.fails.length - a.fails.length);
}

/* Which team owns the fix for a held record. */
export const fixOwner = (fails) => {
  const has = (code) => fails.some((f) => f[0] === code);
  if (has('REGISTRY_DATE') || has('DATE_ORDER')) return 'Legal — registry';
  if (has('RATE_AREA') || has('PAID_LE_CONSID')) return 'Finance';
  if (has('VAL_CURRENT')) return 'Finance — valuation';
  return 'CRM';
};

/* ---------------------------------------------------------------------
   The add / edit form. Grouped into sections because a 40-field flat
   form is how dates of birth end up uncaptured.
   ------------------------------------------------------------------- */
export const FORM_SECTIONS = [
  {
    title: 'Identity',
    hint: 'PAN is the dedupe key. Never deduplicate on name.',
    fields: [
      ['salutation', 'Salutation', 'select', () => SALUTATIONS],
      ['name', 'Full name', 'text'],
      ['pan', 'PAN', 'text'],
      ['mobile', 'Mobile', 'text'],
      ['altMobile', 'Alternate mobile', 'text'],
      ['email', 'Email', 'text'],
    ],
  },
  {
    title: 'The family — this is what drives every occasion',
    hint: 'Dates left blank here are calls that never get made.',
    fields: [
      ['dob', 'Date of birth', 'date'],
      ['anniversary', 'Wedding anniversary', 'date'],
      ['coApplicant', 'Co-applicant / spouse name', 'text'],
      ['coRelation', 'Relation', 'select', () => RELATIONS],
      ['spouseDob', 'Co-applicant date of birth', 'date'],
    ],
  },
  {
    title: 'Address & profile',
    fields: [
      ['corrAddr', 'Correspondence address', 'text'],
      ['city', 'City', 'text'],
      ['occupation', 'Occupation', 'select', () => OCCUPATIONS.map((o) => o.k)],
      ['incomeBand', 'Income band', 'select', () => INCOME_BANDS],
      ['community', 'Community', 'select', () => COMMUNITIES],
      ['source', 'Source channel', 'select', () => SOURCES],
    ],
  },
  {
    title: 'The unit',
    hint: 'Date of registry is mandatory — it is what arms the House anniversary.',
    fields: [
      ['project', 'Project', 'select', () => PROJECTS.filter((p) => p.active !== false).map((p) => p.name)],
      ['unit', 'Unit number', 'text'],
      ['type', 'Unit type', 'select', () => UNIT_TYPES],
      ['saleable', 'Saleable sq.ft.', 'number'],
      ['carpet', 'Carpet sq.ft.', 'number'],
      ['rate', 'Booking rate per sq.ft.', 'number'],
      ['discount', 'Discount', 'number'],
      ['consideration', 'Total consideration', 'number'],
      ['paid', 'Received to date', 'number'],
      ['bookDate', 'Booking date', 'date'],
      ['agrDate', 'Agreement date', 'date'],
      ['regDate', 'Date of registry', 'date'],
      ['possDate', 'Possession date', 'date'],
    ],
  },
  {
    title: 'Loan',
    fields: [
      ['loanBank', 'Bank', 'select', () => ['', ...BANKS]],
      ['loanTenure', 'Tenure (years)', 'number'],
      ['loanStart', 'Loan start date', 'date'],
      ['loanClosed', 'Loan closed', 'check'],
    ],
  },
  {
    title: 'Consent — DPDP',
    hint: 'Without marketing consent the record is service-contact only. That is a legal block, not a preference.',
    fields: [
      ['consentWhatsapp', 'WhatsApp', 'check'],
      ['consentSms', 'SMS', 'check'],
      ['consentEmail', 'Email', 'check'],
      ['consentMarketing', 'Marketing', 'check'],
      ['consentDate', 'Consent taken on', 'date'],
    ],
  },
];

export const FORM_FIELDS = FORM_SECTIONS.flatMap((s) => s.fields);

export const EMPTY_DRAFT = () => ({
  ...Object.fromEntries(FORM_FIELDS.map(([k, , t]) => [k, t === 'check' ? false : ''])),
  salutation: 'Mr.', coRelation: 'Spouse', city: 'Gwalior',
  occupation: 'Not captured', community: 'Other', source: 'Direct walk-in',
  discount: 0, status: 'ACTIVE', children: [], litigation: false, nps: '', siteVisits: 0,
});

export const SAMPLE_DRAFT = () => {
  const p = PROJECTS[0];
  const sa = 1250, rt = 2000, dc = 0;
  return {
    ...EMPTY_DRAFT(),
    name: 'Sample Owner', pan: 'ABCPD1234E', mobile: '9425012345',
    dob: '1979-04-12', anniversary: '2005-11-27',
    coApplicant: 'Sample Spouse', spouseDob: '1982-09-03',
    children: [{ n: 'Aarav', dob: '2011-06-18' }],
    corrAddr: 'Kailash Vihar, Gwalior 474011',
    project: p ? p.name : '', unit: (p ? p.code : 'XX') + '-C-305', type: '3 BHK',
    saleable: sa, carpet: 850, rate: rt, discount: dc,
    consideration: rt * sa - dc, paid: rt * sa - dc,
    bookDate: '2021-04-02', agrDate: '2021-06-10', regDate: '2023-05-19', possDate: '2023-06-01',
    consentWhatsapp: true, consentSms: true, consentMarketing: true, consentDate: '2024-03-15',
    nps: 9,
  };
};

export function validateDraft(d, base = [], selfId = null) {
  const e = {};
  if (!d.name || d.name.trim().length < 3) e.name = 'Enter the full name as it appears on the registered deed.';

  const pan = (d.pan || '').replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    e.pan = 'PAN must be 5 letters, 4 digits, 1 letter — it is the primary dedupe key.';
  } else if (base.some((c) => c.pan.toUpperCase() === pan && c.id !== selfId)) {
    e.pan = 'Duplicate PAN — this owner already exists. Deduplicate on PAN first, never on name.';
  }

  const mob = (d.mobile || '').replace(/[\s-]/g, '');
  if (!/^(\+?91)?[6-9][0-9]{9}$/.test(mob)) e.mobile = 'Enter a 10-digit Indian mobile — the secondary dedupe key.';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) e.email = 'That email is not valid.';

  if (!d.project) e.project = 'Choose the project so the valuation note can be attached.';
  else if (!projByName(d.project)) e.project = 'That project is not in the Project Master.';
  if (!d.unit) e.unit = 'Unit number is required.';
  else if (base.some((c) => c.id !== selfId && c.units.some((u) => u.unit.toLowerCase() === d.unit.toLowerCase()))) {
    e.unit = 'That unit number already exists on another owner.';
  }

  const sa = +d.saleable, rt = +d.rate, dc = +d.discount || 0, co = +d.consideration, pd = +d.paid;
  if (!(sa > 0)) e.saleable = 'Saleable area must be a positive number.';
  if (!(rt > 0)) e.rate = 'Booking rate must be a positive number.';
  if (!(co > 0)) e.consideration = 'Consideration is required.';
  if (sa > 0 && rt > 0 && co > 0 && Math.abs(rt * sa - dc - co) > 1) {
    e.consideration = 'Does not reconcile. rate × area − discount = ' + inrF(rt * sa - dc) +
      ', you entered ' + inrF(co) + '. Held rather than adjusted — the variance is either an unrecorded discount or an error.';
  }
  if (!(pd >= 0)) e.paid = 'Received to date is required — enter 0 if nothing has been received.';
  else if (co > 0 && pd > co + 1) e.paid = 'Received exceeds consideration by ' + inrF(pd - co) + '. Rejected, not adjusted.';

  /* dates */
  if (!d.bookDate) e.bookDate = 'Booking date is required.';
  else if (D(d.bookDate) > TODAY) e.bookDate = 'Booking date cannot be in the future.';

  /* the mandatory rule */
  if (!d.regDate) {
    e.regDate = 'Date of registry is mandatory. It is the date the family legally owned the home, and it is what arms the House anniversary — the warmest call you make all year.';
  } else if (D(d.regDate) > TODAY) {
    e.regDate = 'Date of registry cannot be in the future.';
  }

  const seq = [['bookDate', 'Booking'], ['agrDate', 'Agreement'], ['regDate', 'Registry'], ['possDate', 'Possession']]
    .filter(([k]) => d[k]).map(([k, l]) => [k, l, D(d[k])]);
  for (let i = 1; i < seq.length; i++) {
    if (seq[i][2] < seq[i - 1][2]) e[seq[i][0]] = `${seq[i][1]} date cannot precede the ${seq[i - 1][1].toLowerCase()} date.`;
  }

  if (d.dob && D(d.dob) > TODAY) e.dob = 'Date of birth cannot be in the future.';
  if (d.spouseDob && D(d.spouseDob) > TODAY) e.spouseDob = 'That date is in the future.';
  if (d.anniversary && D(d.anniversary) > TODAY) e.anniversary = 'That date is in the future.';
  (d.children || []).forEach((k, i) => {
    if (k.dob && D(k.dob) > TODAY) e[`child${i}`] = 'That date of birth is in the future.';
  });

  const anyConsent = d.consentWhatsapp || d.consentSms || d.consentEmail || d.consentMarketing;
  if (anyConsent && !d.consentDate) {
    e.consentDate = 'DPDP requires the date the consent was taken, not just the fact of it.';
  }

  /* An exited owner without the exit recorded cannot be aged or valued,
     and the exit register would show a blank loss. */
  if (d.status === 'EXITED') {
    if (!d.exitDate) e.exitDate = 'Record the date they sold. Without it the holding period and the commission foregone cannot be computed.';
    else if (D(d.exitDate) > TODAY) e.exitDate = 'The exit date is in the future.';
    else if (d.regDate && D(d.exitDate) < D(d.regDate)) e.exitDate = 'The exit date precedes the date of registry.';
    if (!(+d.exitRate > 0)) e.exitRate = 'Record what it resold at, per sq.ft.';
  }
  return e;
}

/* draft → the record shape the rest of the system reads */
export function buildCustomer(d, id) {
  const p = projByName(d.project) || {};
  const occ = occByName(d.occupation);
  const dt = (v) => (v ? new Date(v) : null);
  const sa = +d.saleable, rt = +d.rate, dc = +d.discount || 0, co = +d.consideration, pd = +d.paid;
  const loanStart = dt(d.loanStart);
  const tenure = +d.loanTenure || 0;

  return {
    id,
    status: d.status || 'ACTIVE',
    statusSince: dt(d.regDate) || dt(d.bookDate),
    statusNote: null,
    salutation: d.salutation || 'Mr.',
    name: (d.name || '').trim(),
    coApplicant: d.coApplicant ? d.coApplicant.trim() : null,
    coRelation: d.coRelation || 'Spouse',
    coOnAgreement: !!d.coApplicant,
    dob: dt(d.dob),
    spouseDob: dt(d.spouseDob),
    anniversary: dt(d.anniversary),
    children: (d.children || []).filter((k) => k.n || k.dob).map((k) => ({ n: k.n || 'Child', dob: dt(k.dob) })),
    pan: (d.pan || '').replace(/\s/g, '').toUpperCase(),
    aadhaarHeld: !!d.aadhaarHeld,
    kycDate: dt(d.bookDate),
    mobile: (d.mobile || '').replace(/[\s-]/g, '').replace(/^\+?91/, ''),
    altMobile: d.altMobile || '',
    email: d.email || null,
    corrAddr: d.corrAddr || 'Address not updated since booking',
    city: d.city || 'Gwalior',
    occupation: occ.k, occBand: occ.b,
    incomeBand: d.incomeBand || occ.band,
    community: d.community || 'Other',
    consent: {
      whatsapp: !!d.consentWhatsapp, sms: !!d.consentSms,
      email: !!d.consentEmail, marketing: !!d.consentMarketing,
      date: dt(d.consentDate),
      purpose: d.consentMarketing
        ? 'Portfolio statements, launch invitations, service updates'
        : 'Service and documentation only',
      children: (d.children || []).length > 0,
    },
    source: d.source || 'Direct walk-in',
    referredBy: d.referredBy || null,
    units: [{
      unit: d.unit, project: p.name || d.project, entity: p.entity || '—',
      type: d.type || '—',
      carpet: +d.carpet || Math.round(sa * 0.68),
      saleable: sa, loading: d.carpet ? Math.round((1 - d.carpet / sa) * 100) : 32,
      bookDate: dt(d.bookDate), agrDate: dt(d.agrDate), regDate: dt(d.regDate), possDate: dt(d.possDate),
      rate: rt, discount: dc, consideration: co, paid: pd,
      receipts: +d.receipts || 1, bounced: +d.bounced || 0,
      lastReceipt: dt(d.lastReceipt) || dt(d.bookDate),
      loan: d.loanBank
        ? {
            bank: d.loanBank, tenure, start: loanStart,
            closure: loanStart && tenure ? new Date(D(loanStart).getFullYear() + tenure, D(loanStart).getMonth(), 1) : null,
            closed: !!d.loanClosed, prepaid: false, selfFunded: false,
          }
        : { bank: null, tenure: 0, start: null, closure: null, closed: true, prepaid: false, selfFunded: true },
      val: { ask: p.ask, resale: p.resale, circle: p.circle, notedOn: p.noted, basis: p.basis, by: p.by },
      exited: d.status === 'EXITED',
      exitDate: d.status === 'EXITED' ? dt(d.exitDate) : undefined,
      exitRate: d.status === 'EXITED' ? +d.exitRate || 0 : undefined,
    }],
    complaints: [], openComplaints: [],
    nps: d.nps === '' || d.nps == null ? null : +d.nps,
    npsDate: d.nps ? new Date(TODAY) : null,
    litigation: !!d.litigation,
    referrals: [], events: [], siteVisits: +d.siteVisits || 0,
    portalLast: null, statements: [],
  };
}

/* record → draft, for the edit form */
export function customerToDraft(c) {
  const u = c.units[0] || {};
  return {
    ...EMPTY_DRAFT(),
    salutation: c.salutation || 'Mr.', name: c.name, pan: c.pan,
    mobile: c.mobile, altMobile: c.altMobile || '', email: c.email || '',
    dob: isoD(c.dob), anniversary: isoD(c.anniversary),
    coApplicant: c.coApplicant || '', coRelation: c.coRelation || 'Spouse', spouseDob: isoD(c.spouseDob),
    children: (c.children || []).map((k) => ({ n: k.n, dob: isoD(k.dob) })),
    corrAddr: c.corrAddr === 'Address not updated since booking' ? '' : c.corrAddr,
    city: c.city, occupation: c.occupation, incomeBand: c.incomeBand || '',
    community: c.community, source: c.source, status: c.status,
    project: u.project || '', unit: u.unit || '', type: u.type || '',
    saleable: u.saleable ?? '', carpet: u.carpet ?? '', rate: u.rate ?? '',
    discount: u.discount ?? 0, consideration: u.consideration ?? '', paid: u.paid ?? '',
    bookDate: isoD(u.bookDate), agrDate: isoD(u.agrDate), regDate: isoD(u.regDate), possDate: isoD(u.possDate),
    receipts: u.receipts ?? 1, bounced: u.bounced ?? 0, lastReceipt: isoD(u.lastReceipt),
    loanBank: u.loan && u.loan.bank ? u.loan.bank : '',
    loanTenure: u.loan ? u.loan.tenure || '' : '',
    loanStart: u.loan ? isoD(u.loan.start) : '',
    loanClosed: u.loan ? !!u.loan.closed : false,
    consentWhatsapp: c.consent.whatsapp, consentSms: c.consent.sms,
    consentEmail: c.consent.email, consentMarketing: c.consent.marketing,
    consentDate: isoD(c.consent.date),
    nps: c.nps ?? '', litigation: !!c.litigation, siteVisits: c.siteVisits ?? 0,
    exitDate: isoD(u.exitDate), exitRate: u.exitRate ?? '',
  };
}

/* Imported rows arrive one per unit; an owner with two flats is two
   rows sharing a PAN. Merge on PAN, never on name. */
export function mergeImportedRows(rows, nextId) {
  const byPan = new Map();
  rows.forEach((r) => {
    const existing = byPan.get(r.pan);
    if (existing) {
      existing.units.push(r.unit);
      return;
    }
    byPan.set(r.pan, {
      id: nextId(),
      status: r.status, statusSince: r.unit.regDate || r.unit.bookDate, statusNote: null,
      salutation: r.salutation, name: r.name,
      coApplicant: r.coApplicant, coRelation: r.coRelation, coOnAgreement: !!r.coApplicant,
      dob: r.dob, spouseDob: r.spouseDob, anniversary: r.anniversary,
      children: r.children,
      pan: r.pan, aadhaarHeld: false, kycDate: r.unit.bookDate,
      mobile: r.mobile, altMobile: r.altMobile, email: r.email,
      corrAddr: r.corrAddr, city: r.city,
      occupation: r.occupation, occBand: r.occBand, incomeBand: r.incomeBand,
      community: r.community,
      consent: r.consent,
      source: r.source, referredByPan: r.referredByPan, referredBy: null,
      units: [r.unit],
      complaints: [], openComplaints: [],
      nps: r.nps, npsDate: r.nps ? new Date(TODAY) : null,
      litigation: r.litigation,
      referrals: [], events: [], siteVisits: r.siteVisits,
      portalLast: null, statements: [],
    });
  });

  /* resolve referred-by once every record has an id */
  const all = [...byPan.values()];
  all.forEach((c) => {
    if (!c.referredByPan) return;
    const p = byPan.get(c.referredByPan);
    if (p && p.id !== c.id) {
      c.referredBy = { n: p.name, id: p.id, pan: p.pan };
      p.referrals = [...(p.referrals || []), { n: c.name, date: c.units[0].bookDate, status: 'Booked' }];
    }
    delete c.referredByPan;
  });
  return all;
}

/* ---- documentation shown on the import screen ---- */
export const DEDUPE_RULES = [
  ['DEDUPE_PAN', 'Deduplicate on PAN first, mobile second, never on name'],
  ['ONE_CUSTOMER_ID', 'One customer ID across all entities — two units on one PAN merge into one owner'],
  ['UNIT_UNIQUE', 'A unit number may appear once in the entire system'],
  ['REGISTRY_MANDATORY', 'A unit without a date of registry is rejected, not imported'],
  ['NO_SILENT_FIX', 'Nothing is rounded, coerced or adjusted to make a row pass'],
];
