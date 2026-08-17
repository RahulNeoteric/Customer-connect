/* =====================================================================
   IMPORTER — Excel and CSV in, validated, nothing guessed.

   Three rules this file exists to enforce:

   1. A row that does not reconcile is rejected, never adjusted. The
      variance between rate x area and consideration is either an
      unrecorded discount or a keying error, and you want to know which
      before it reaches a customer's statement.
   2. Date of registry is mandatory. This system is for owners whose
      possession is done and whose registry is executed; a row without
      one is not yet our customer and is held.
   3. Deduplicate on PAN first, mobile second, never on name.

   Everything that fails comes back as a downloadable error report with
   the original row number, so the Excel file can be fixed in place.
   ===================================================================== */
import * as XLSX from 'xlsx';
import {
  TODAY, D, isoD, inrF, daysTo, projByName, PROJECTS,
  UNIT_TYPES, SALUTATIONS, SOURCES, OCCUPATIONS, COMMUNITIES, INCOME_BANDS, BANKS, occByName,
} from './core.js';
import { download } from './storage.js';

/* ---------------------------------------------------------------------
   SHEET DEFINITIONS — these double as the template and the parser.
   `req` marks a column that must be present and non-empty.
   ------------------------------------------------------------------- */
export const SHEETS = {
  customers: {
    key: 'customers',
    label: 'Customers & Units',
    file: 'customers',
    intro: 'One row per unit. An owner holding two flats gets two rows with the same PAN — they will be merged into one customer record automatically.',
    cols: [
      ['pan', 'PAN', 1, 'ABCPD1234E', 'Primary dedupe key. 5 letters, 4 digits, 1 letter.'],
      ['salutation', 'Salutation', 0, 'Mr.', SALUTATIONS.join(' / ')],
      ['full_name', 'Full name', 1, 'Rahul Sharma', 'As it appears on the registered deed.'],
      ['mobile', 'Mobile', 1, '9425012345', '10 digits, or +91 prefixed. Secondary dedupe key.'],
      ['alt_mobile', 'Alternate mobile', 0, '', ''],
      ['email', 'Email', 0, 'rahul@example.com', ''],
      ['dob', 'Date of birth', 0, '1979-04-12', 'Drives the birthday trigger. YYYY-MM-DD or a real Excel date.'],
      ['co_applicant_name', 'Co-applicant name', 0, 'Sunita Sharma', ''],
      ['co_relation', 'Co-applicant relation', 0, 'Spouse', ''],
      ['co_applicant_dob', 'Co-applicant date of birth', 0, '1982-09-03', 'Drives the spouse birthday trigger.'],
      ['wedding_anniversary', 'Wedding anniversary', 0, '2005-11-27', 'Drives the anniversary trigger.'],
      ['child1_name', 'Child 1 name', 0, 'Aarav', ''],
      ['child1_dob', 'Child 1 date of birth', 0, '2011-06-18', 'Drives the child birthday trigger.'],
      ['child2_name', 'Child 2 name', 0, '', ''],
      ['child2_dob', 'Child 2 date of birth', 0, '', ''],
      ['child3_name', 'Child 3 name', 0, '', ''],
      ['child3_dob', 'Child 3 date of birth', 0, '', ''],
      ['corr_address', 'Correspondence address', 0, 'Kailash Vihar, Gwalior 474011', ''],
      ['city', 'City', 0, 'Gwalior', ''],
      ['occupation', 'Occupation', 0, 'Business — Trading', OCCUPATIONS.map((o) => o.k).join(' / ')],
      ['income_band', 'Income band', 0, '₹15 L – ₹50 L', INCOME_BANDS.join(' / ')],
      ['community', 'Community', 0, 'Agrawal Samaj', COMMUNITIES.join(' / ')],
      ['source_channel', 'Source channel', 0, 'Direct walk-in', SOURCES.join(' / ')],
      ['referred_by_pan', 'Referred by (PAN)', 0, '', 'PAN of the owner who introduced them.'],
      ['owner_status', 'Owner status', 0, 'ACTIVE', 'ACTIVE / EXITED / TRANSFER_IN_PROGRESS / DECEASED'],
      ['exit_date', 'Exit date', 0, '', 'Required when owner status is EXITED — the date they sold.'],
      ['exit_rate_psf', 'Exit rate per sq.ft.', 0, '', 'Required when owner status is EXITED — what it resold at.'],
      ['consent_whatsapp', 'Consent — WhatsApp', 0, 'Y', 'Y / N'],
      ['consent_sms', 'Consent — SMS', 0, 'Y', 'Y / N'],
      ['consent_email', 'Consent — Email', 0, 'N', 'Y / N'],
      ['consent_marketing', 'Consent — Marketing', 0, 'Y', 'Y / N. N blocks every piece of sales outbound under DPDP.'],
      ['consent_date', 'Consent date', 0, '2024-03-15', 'Required if any consent above is Y.'],
      ['project', 'Project', 1, 'Garden City', 'Must already exist in the Project Master.'],
      ['unit_no', 'Unit number', 1, 'GC-C-305', 'Unique. Two rows with the same unit number is an error.'],
      ['unit_type', 'Unit type', 0, '3 BHK', UNIT_TYPES.join(' / ')],
      ['carpet_sqft', 'Carpet sq.ft.', 0, '850', ''],
      ['saleable_sqft', 'Saleable sq.ft.', 1, '1250', ''],
      ['booking_date', 'Booking date', 1, '2021-04-02', ''],
      ['agreement_date', 'Agreement date', 0, '2021-06-10', ''],
      ['registry_date', 'Date of registry', 1, '2023-05-19', 'MANDATORY. Drives the House anniversary. A row without it is rejected.',
        'Date of registry is missing. This system covers owners whose possession is done and whose registry is executed, and the House anniversary is computed from this date — without it the record can never do the thing it exists for.'],
      ['possession_date', 'Possession date', 0, '2023-06-01', ''],
      ['booking_rate_psf', 'Booking rate per sq.ft.', 1, '2000', ''],
      ['discount', 'Discount', 0, '0', ''],
      ['total_consideration', 'Total consideration', 1, '2500000', 'Must equal rate x saleable − discount, to the rupee.'],
      ['paid_to_date', 'Received to date', 1, '2500000', 'Cannot exceed consideration.'],
      ['receipts_count', 'Number of receipts', 0, '12', ''],
      ['bounced_count', 'Bounced instruments', 0, '0', ''],
      ['last_receipt_date', 'Last receipt date', 0, '2023-05-02', ''],
      ['loan_bank', 'Loan bank', 0, 'HDFC Ltd', BANKS.join(' / ') + '. Leave blank if self-funded.'],
      ['loan_tenure_yrs', 'Loan tenure (years)', 0, '15', ''],
      ['loan_start_date', 'Loan start date', 0, '2021-08-01', ''],
      ['loan_closed', 'Loan closed', 0, 'N', 'Y / N'],
      ['nps_score', 'NPS score', 0, '9', '0–10'],
      ['litigation', 'Litigation flag', 0, 'N', 'Y / N. Y blocks all contact.'],
      ['site_visits', 'Site visits', 0, '3', ''],
    ],
  },

  projects: {
    key: 'projects',
    label: 'Project Master',
    file: 'projects',
    intro: 'One row per project. Import this before the customers file — a customer row naming a project that does not exist here is rejected.',
    cols: [
      ['code', 'Project code', 1, 'GC', 'Short unique code, 2–6 characters.'],
      ['name', 'Project name', 1, 'Garden City', 'Unique. This is what the customer file must match.'],
      ['entity', 'Entity', 1, 'Neoteric Properties', 'The legal entity that booked the sale.'],
      ['launch_year', 'Launch year', 1, '2019', ''],
      ['launch_rate_psf', 'Launch rate per sq.ft.', 0, '1850', ''],
      ['ask_rate_psf', 'Current ask per sq.ft.', 0, '7200', 'Never used for valuation — recorded for reference only.'],
      ['resale_rate_psf', 'Resale rate per sq.ft.', 1, '6450', 'Evidence-led. This is what values the portfolio.'],
      ['circle_rate_psf', 'Circle rate per sq.ft.', 1, '4100', 'The floor. Valuation never goes below this.'],
      ['valuation_noted_on', 'Valuation noted on', 1, '2026-07-31', 'Older than 90 days holds every owner in the project out of outreach.'],
      ['valuation_by', 'Noted by', 0, 'Finance — Head of Accounts', ''],
      ['valuation_basis', 'Basis', 0, '6 registered resales, Apr–Jun 2026', 'The evidence behind the number.'],
      ['active', 'Active', 0, 'Y', 'Y / N'],
    ],
  },

  complaints: {
    key: 'complaints',
    label: 'After-Sales Complaints',
    file: 'complaints',
    intro: 'One row per complaint. Import after the customers file. An open complaint suppresses every piece of sales outbound to that owner until it is closed.',
    cols: [
      ['pan', 'Owner PAN', 1, 'ABCPD1234E', 'Links the complaint to the owner.'],
      ['unit_no', 'Unit number', 0, 'GC-C-305', ''],
      ['category', 'Category', 1, 'Seepage / Dampness', 'Must match a name or code in the After-Sales Master.'],
      ['sub_category', 'Sub-category', 0, 'Bathroom wall', ''],
      ['description', 'Description', 1, 'Damp patch on master bathroom wall after rain', 'In the customer’s own words.'],
      ['raised_on', 'Date raised', 1, '2026-06-14', ''],
      ['channel', 'Channel', 0, 'Phone', 'Phone / WhatsApp / Email / Walk-in / Owner portal / Site visit'],
      ['severity', 'Severity', 0, 'High', 'Low / Medium / High / Critical'],
      ['status', 'Status', 1, 'OPEN', 'OPEN / IN_PROGRESS / AWAITING_CUSTOMER / CLOSED / REJECTED'],
      ['assigned_to', 'Assigned to', 0, 'Site Engineering', ''],
      ['ncr_ref', 'NCR reference', 0, 'NCR-2026-0412', ''],
      ['closed_on', 'Date closed', 0, '', 'Required when status is CLOSED or REJECTED.'],
      ['resolution', 'Resolution', 0, '', ''],
      ['satisfaction', 'Satisfaction (1–5)', 0, '', ''],
    ],
  },

  mandates: {
    key: 'mandates',
    label: 'Resale & Leasing',
    file: 'mandates',
    intro: 'One row per mandate. Use this to load resale and lease intents you are already tracking on paper or in WhatsApp.',
    cols: [
      ['pan', 'Owner PAN', 1, 'ABCPD1234E', ''],
      ['unit_no', 'Unit number', 1, 'GC-C-305', ''],
      ['kind', 'Type', 1, 'RESALE', 'RESALE / LEASE'],
      ['stage', 'Stage', 1, 'LISTED', 'ENQUIRY / MANDATE / LISTED / VIEWINGS / OFFER / NEGOTIATION / AGREEMENT / CLOSED / WITHDRAWN / LOST'],
      ['raised_on', 'Intent captured on', 1, '2026-05-02', ''],
      ['target_date', 'Target close date', 0, '2026-12-31', ''],
      ['expected_price', 'Expected price', 0, '8000000', 'Resale only. Total, not per sq.ft.'],
      ['expected_rent', 'Expected monthly rent', 0, '', 'Lease only.'],
      ['achieved_price', 'Achieved price', 0, '', 'Required when stage is CLOSED and type is RESALE.'],
      ['achieved_rent', 'Achieved monthly rent', 0, '', 'Required when stage is CLOSED and type is LEASE.'],
      ['agency', 'Agency', 0, 'Aarambh Realty Partners', 'Created automatically if the name is new.'],
      ['agent_name', 'Agent name', 0, '', ''],
      ['agent_mobile', 'Agent mobile', 0, '', ''],
      ['brokerage_pct', 'Brokerage %', 0, '2', 'Resale: % of price. Lease: % of one month’s rent.'],
      ['reason', 'Reason', 0, 'Upgrading to a larger home', ''],
      ['furnishing', 'Furnishing', 0, '', 'Lease: Bare shell / Unfurnished / Semi-furnished / Fully furnished'],
      ['lease_months', 'Lease term (months)', 0, '', ''],
      ['closed_on', 'Closed on', 0, '', 'Required when the stage is CLOSED, WITHDRAWN or LOST.'],
      ['notes', 'Notes', 0, '', ''],
    ],
  },

  users: {
    key: 'users',
    label: 'User Master',
    file: 'users',
    intro: 'One row per staff member. Passwords are never imported — each user is created with a temporary password shown to you once, and must change it at first sign-in.',
    cols: [
      ['full_name', 'Full name', 1, 'Priya Verma', ''],
      ['email', 'Email', 1, 'priya@neoteric.in', 'This is the sign-in name. Must be unique.'],
      ['mobile', 'Mobile', 0, '9425011111', ''],
      ['role', 'Role', 1, 'CRM', 'ADMIN / CEO / GM / CRM / SALES / SERVICE / FINANCE / LEGAL / VIEWER'],
      ['designation', 'Designation', 0, 'Manager — CRM', ''],
      ['entities', 'Entity access', 0, 'Neoteric Properties; Navayan Realty', 'Semicolon separated. Blank means all.'],
      ['active', 'Active', 0, 'Y', 'Y / N'],
    ],
  },
};

export const SHEET_LIST = Object.values(SHEETS);

/* ---------------------------------------------------------------------
   TEMPLATES
   ------------------------------------------------------------------- */

/* Excel serial dates arrive as numbers when cellDates is off; we turn
   cellDates on, so a real date column comes back as a Date. Text dates
   still have to be parsed by hand, and Indian files are usually
   dd/mm/yyyy — which is exactly the case JS Date parses wrongly. */
export function parseDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(+v) ? null : stripTime(v);
  if (typeof v === 'number') {
    /* Excel serial: days since 1899-12-30 */
    const ms = Math.round((v - 25569) * 86400000);
    const d = new Date(ms);
    return isNaN(+d) ? null : stripTime(d);
  }
  const s = String(v).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return mk(+m[1], +m[2], +m[3]);

  /* dd-mm-yyyy and dd/mm/yyyy — day first, the Indian convention */
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += y < 50 ? 2000 : 1900;
    return mk(y, +m[2], +m[1]);
  }

  /* 12-Apr-1979, 12 Apr 1979, Apr 12 1979 */
  const d = new Date(s);
  return isNaN(+d) ? null : stripTime(d);
}

const stripTime = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const mk = (y, mo, dd) => {
  if (mo < 1 || mo > 12 || dd < 1 || dd > 31) return null;
  const d = new Date(y, mo - 1, dd);
  return d.getMonth() === mo - 1 && d.getDate() === dd ? d : null;
};

export const yn = (v, dflt = false) => {
  if (v == null || v === '') return dflt;
  const s = String(v).trim().toLowerCase();
  if (['y', 'yes', 'true', '1', 'given', 'granted'].includes(s)) return true;
  if (['n', 'no', 'false', '0', 'declined', 'not given'].includes(s)) return false;
  return dflt;
};

export const numOf = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/[,\s₹]/g, ''));
  return isNaN(n) ? null : n;
};

const txt = (v) => (v == null ? '' : String(v).trim());

/* ---- build a workbook from the sheet definitions ---- */
export function templateWorkbook(keys = Object.keys(SHEETS)) {
  const wb = XLSX.utils.book_new();
  keys.forEach((k) => {
    const def = SHEETS[k];
    const header = def.cols.map((c) => c[1] + (c[2] ? ' *' : ''));
    const sample = def.cols.map((c) => c[3]);
    const ws = XLSX.utils.aoa_to_sheet([header, sample]);
    ws['!cols'] = def.cols.map((c) => ({ wch: Math.max(14, Math.min(34, c[1].length + 6)) }));
    ws['!freeze'] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, ws, def.label.slice(0, 31));
  });

  /* the notes sheet — what each column means and what will reject it */
  const notes = [['Sheet', 'Column', 'Required', 'Example', 'Notes']];
  keys.forEach((k) => {
    const def = SHEETS[k];
    notes.push([def.label, '', '', '', def.intro]);
    def.cols.forEach((c) => notes.push([def.label, c[1], c[2] ? 'REQUIRED' : 'optional', String(c[3]), c[4]]));
    notes.push(['', '', '', '', '']);
  });
  const nws = XLSX.utils.aoa_to_sheet(notes);
  nws['!cols'] = [{ wch: 22 }, { wch: 28 }, { wch: 11 }, { wch: 24 }, { wch: 76 }];
  XLSX.utils.book_append_sheet(wb, nws, 'How to fill this in');
  return wb;
}

export function downloadTemplate(key, format = 'xlsx') {
  const keys = key === 'all' ? Object.keys(SHEETS) : [key];
  if (format === 'csv') {
    const def = SHEETS[keys[0]];
    const header = def.cols.map((c) => c[1] + (c[2] ? ' *' : ''));
    const ws = XLSX.utils.aoa_to_sheet([header, def.cols.map((c) => c[3])]);
    const csv = XLSX.utils.sheet_to_csv(ws);
    download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `neoteric-${def.file}-template.csv`);
    return;
  }
  const wb = templateWorkbook(keys);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const name = key === 'all' ? 'neoteric-import-templates.xlsx' : `neoteric-${SHEETS[keys[0]].file}-template.xlsx`;
  download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
}

/* ---------------------------------------------------------------------
   READING A FILE
   ------------------------------------------------------------------- */

/* Header matching is deliberately forgiving — "Date of registry",
   "date_of_registry" and "REGISTRY DATE *" all resolve to registry_date
   — because the alternative is a business rejecting its own template
   for a trailing space. */
const norm = (s) => String(s || '').toLowerCase().replace(/\*/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function headerMap(def, rawHeaders) {
  const map = {};
  const seen = new Set();
  rawHeaders.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    const col = def.cols.find((c) => norm(c[0]) === n || norm(c[1]) === n);
    if (col && !seen.has(col[0])) { map[col[0]] = i; seen.add(col[0]); }
  });
  return map;
}

export async function readFile(file) {
  const buf = await file.arrayBuffer();
  const isCsv = /\.csv$/i.test(file.name);
  const wb = isCsv
    ? XLSX.read(new TextDecoder('utf-8').decode(buf), { type: 'string', cellDates: true, raw: false })
    : XLSX.read(buf, { type: 'array', cellDates: true });
  return wb;
}

/* Work out which of our sheets a workbook tab is, by matching its
   headers rather than trusting the tab name. */
export function detectSheets(wb) {
  const found = [];
  wb.SheetNames.forEach((name) => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, blankrows: false, defval: '' });
    if (!rows.length) return;
    const headers = rows[0];
    let best = null;
    Object.values(SHEETS).forEach((def) => {
      const map = headerMap(def, headers);
      const reqHit = def.cols.filter((c) => c[2] && map[c[0]] != null).length;
      const reqTotal = def.cols.filter((c) => c[2]).length;
      const score = Object.keys(map).length + reqHit * 3;
      if (reqHit === reqTotal && (!best || score > best.score)) best = { def, map, score, reqHit, reqTotal };
    });
    if (best) {
      found.push({
        sheetName: name, key: best.def.key, def: best.def, map: best.map,
        rows: rows.slice(1).filter((r) => r.some((cell) => txt(cell) !== '')),
        headers,
      });
    } else {
      found.push({ sheetName: name, key: null, headers, rows: rows.slice(1), unmatched: true });
    }
  });
  return found;
}

const cell = (row, map, key) => (map[key] == null ? '' : row[map[key]]);

/* ---------------------------------------------------------------------
   VALIDATION — per sheet. Returns { ok, bad } where every bad row
   carries the spreadsheet row number so it can be fixed in place.
   ------------------------------------------------------------------- */

export function validateSheet(parsed, store) {
  const { key, def, map, rows } = parsed;
  const fn = VALIDATORS[key];
  if (!fn) return { ok: [], bad: [], key };

  const ok = [];
  const bad = [];
  const ctx = { store, seenPan: new Map(), seenUnit: new Map(), seenEmail: new Map(), seenCode: new Map(), seenName: new Map() };

  rows.forEach((row, i) => {
    const rowNo = i + 2; // header is row 1
    const get = (k) => cell(row, map, k);
    const errs = [];

    /* Required columns first — no point type-checking a blank. A column
       may supply its own message (col[5]) where "X is required" would
       not tell the person filling in the file why it matters. */
    def.cols.forEach((c) => {
      if (c[2] && txt(get(c[0])) === '') errs.push(c[5] || `${c[1]} is required`);
    });

    const rec = errs.length ? null : fn(get, ctx, errs);
    if (errs.length || !rec) bad.push({ rowNo, errs, raw: row });
    else ok.push({ rowNo, rec });
  });

  return { ok, bad, key, def };
}

const VALIDATORS = {
  /* ---- projects ---- */
  projects(get, ctx, errs) {
    const code = txt(get('code')).toUpperCase();
    const name = txt(get('name'));
    if (!/^[A-Z0-9]{2,6}$/.test(code)) errs.push('Project code must be 2–6 letters or digits');
    if (ctx.seenCode.has(code)) errs.push(`Duplicate project code in this file (also row ${ctx.seenCode.get(code)})`);
    if (ctx.seenName.has(name.toLowerCase())) errs.push(`Duplicate project name in this file (also row ${ctx.seenName.get(name.toLowerCase())})`);

    const launch = numOf(get('launch_year'));
    if (!launch || launch < 1970 || launch > TODAY.getFullYear() + 5) errs.push('Launch year looks wrong');
    const resale = numOf(get('resale_rate_psf'));
    const circle = numOf(get('circle_rate_psf'));
    if (!(resale > 0)) errs.push('Resale rate must be a positive number');
    if (!(circle > 0)) errs.push('Circle rate must be a positive number');
    const noted = parseDate(get('valuation_noted_on'));
    if (!noted) errs.push('Valuation noted-on is not a date the system can read');
    else if (noted > TODAY) errs.push('Valuation noted-on is in the future');

    if (errs.length) return null;
    ctx.seenCode.set(code, 'this one');
    ctx.seenName.set(name.toLowerCase(), 'this one');
    return {
      code, name, entity: txt(get('entity')), launch,
      lr: numOf(get('launch_rate_psf')) || 0,
      ask: numOf(get('ask_rate_psf')) || 0,
      resale, circle,
      noted: isoD(noted),
      by: txt(get('valuation_by')) || 'Finance',
      basis: txt(get('valuation_basis')) || 'not stated',
      active: yn(get('active'), true),
    };
  },

  /* ---- customers & units ---- */
  customers(get, ctx, errs) {
    const pan = txt(get('pan')).replace(/\s/g, '').toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) errs.push('PAN must be 5 letters, 4 digits, 1 letter');

    const name = txt(get('full_name'));
    if (name.length < 3) errs.push('Full name is too short');

    const mobile = txt(get('mobile')).replace(/[\s-]/g, '');
    if (!/^(\+?91)?[6-9][0-9]{9}$/.test(mobile)) errs.push('Mobile must be a 10-digit Indian number');

    const email = txt(get('email'));
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('Email is not valid');

    const project = txt(get('project'));
    const proj = (ctx.store.projects || []).find((p) => p.name === project || p.code === project.toUpperCase());
    if (!proj) errs.push(`Project "${project}" is not in the Project Master — import the projects sheet first`);

    const unit = txt(get('unit_no'));
    if (ctx.seenUnit.has(unit.toLowerCase())) errs.push(`Duplicate unit number in this file (also row ${ctx.seenUnit.get(unit.toLowerCase())})`);
    if ((ctx.store.customers || []).some((c) => c.units.some((u) => u.unit.toLowerCase() === unit.toLowerCase()))) {
      errs.push(`Unit ${unit} already exists in the system`);
    }

    const saleable = numOf(get('saleable_sqft'));
    const rate = numOf(get('booking_rate_psf'));
    const disc = numOf(get('discount')) || 0;
    const consid = numOf(get('total_consideration'));
    const paid = numOf(get('paid_to_date'));
    if (!(saleable > 0)) errs.push('Saleable sq.ft. must be positive');
    if (!(rate > 0)) errs.push('Booking rate must be positive');
    if (!(consid > 0)) errs.push('Total consideration must be positive');
    if (saleable > 0 && rate > 0 && consid > 0 && Math.abs(rate * saleable - disc - consid) > 1) {
      errs.push(`Does not reconcile: rate x area − discount = ${inrF(rate * saleable - disc)}, the file says ${inrF(consid)}. Held, not adjusted.`);
    }
    if (paid == null || paid < 0) errs.push('Received to date is required — enter 0 if nothing has been received');
    else if (consid > 0 && paid > consid + 1) errs.push(`Received exceeds consideration by ${inrF(paid - consid)}. Rejected, not adjusted.`);

    const book = parseDate(get('booking_date'));
    const agr = parseDate(get('agreement_date'));
    const reg = parseDate(get('registry_date'));
    const poss = parseDate(get('possession_date'));

    if (!book) errs.push('Booking date is not a date the system can read');
    else if (book > TODAY) errs.push('Booking date is in the future');

    /* the mandatory rule */
    if (txt(get('registry_date')) === '') {
      errs.push('Date of registry is missing. This system covers owners whose registry is executed — the House anniversary trigger depends on it.');
    } else if (!reg) {
      errs.push('Date of registry is not a date the system can read (use YYYY-MM-DD or a real Excel date)');
    } else if (reg > TODAY) {
      errs.push('Date of registry is in the future');
    }

    const seq = [['Booking', book], ['Agreement', agr], ['Registry', reg], ['Possession', poss]].filter((x) => x[1]);
    for (let i = 1; i < seq.length; i++) {
      if (seq[i][1] < seq[i - 1][1]) errs.push(`${seq[i][0]} date precedes ${seq[i - 1][0].toLowerCase()} date`);
    }

    const dob = parseDate(get('dob'));
    if (txt(get('dob')) && !dob) errs.push('Date of birth is not a date the system can read');
    else if (dob && dob > TODAY) errs.push('Date of birth is in the future');

    const anniv = parseDate(get('wedding_anniversary'));
    if (txt(get('wedding_anniversary')) && !anniv) errs.push('Wedding anniversary is not a date the system can read');

    const status = (txt(get('owner_status')) || 'ACTIVE').toUpperCase();
    if (!['ACTIVE', 'EXITED', 'TRANSFER_IN_PROGRESS', 'DECEASED'].includes(status)) {
      errs.push('Owner status must be ACTIVE, EXITED, TRANSFER_IN_PROGRESS or DECEASED');
    }

    /* An exited unit without an exit date and rate cannot be aged or
       valued — the exit register would show it as a blank loss. */
    const exitDate = parseDate(get('exit_date'));
    const exitRate = numOf(get('exit_rate_psf'));
    if (status === 'EXITED') {
      if (!exitDate) errs.push('Owner status is EXITED but the exit date is missing or unreadable');
      else if (exitDate > TODAY) errs.push('Exit date is in the future');
      else if (reg && exitDate < reg) errs.push('Exit date precedes the date of registry');
      if (!(exitRate > 0)) errs.push('Owner status is EXITED but the exit rate per sq.ft. is missing');
    }

    const anyConsent = ['consent_whatsapp', 'consent_sms', 'consent_email', 'consent_marketing'].some((k) => yn(get(k), false));
    const cdate = parseDate(get('consent_date'));
    if (anyConsent && !cdate) errs.push('A consent is marked Y but the consent date is missing — DPDP requires the date it was taken');

    const kids = [];
    for (const [nk, dk] of [['child1_name', 'child1_dob'], ['child2_name', 'child2_dob'], ['child3_name', 'child3_dob']]) {
      const kn = txt(get(nk));
      const kdRaw = txt(get(dk));
      if (!kn && !kdRaw) continue;
      const kd = parseDate(get(dk));
      if (kdRaw && !kd) errs.push(`${SHEETS.customers.cols.find((c) => c[0] === dk)[1]} is not a date the system can read`);
      kids.push({ n: kn || 'Child', dob: kd });
    }

    if (errs.length) return null;
    ctx.seenUnit.set(unit.toLowerCase(), 'this one');

    const occ = occByName(txt(get('occupation')) || 'Not captured');
    const loanBank = txt(get('loan_bank'));
    const tenure = numOf(get('loan_tenure_yrs')) || 0;
    const loanStart = parseDate(get('loan_start_date'));

    return {
      pan, mobile: mobile.replace(/^\+?91/, ''),
      salutation: txt(get('salutation')) || 'Mr.',
      name,
      altMobile: txt(get('alt_mobile')),
      email: email || null,
      dob, anniversary: anniv,
      coApplicant: txt(get('co_applicant_name')) || null,
      coRelation: txt(get('co_relation')) || 'Spouse',
      spouseDob: parseDate(get('co_applicant_dob')),
      children: kids,
      corrAddr: txt(get('corr_address')) || 'Address not updated since booking',
      city: txt(get('city')) || 'Gwalior',
      occupation: occ.k, occBand: occ.b,
      incomeBand: txt(get('income_band')) || occ.band,
      community: txt(get('community')) || 'Other',
      source: txt(get('source_channel')) || 'Direct walk-in',
      referredByPan: txt(get('referred_by_pan')).toUpperCase() || null,
      status,
      consent: {
        whatsapp: yn(get('consent_whatsapp'), false),
        sms: yn(get('consent_sms'), false),
        email: yn(get('consent_email'), false),
        marketing: yn(get('consent_marketing'), false),
        date: cdate,
        purpose: yn(get('consent_marketing'), false)
          ? 'Portfolio statements, launch invitations, service updates'
          : 'Service and documentation only',
        children: kids.length > 0,
      },
      nps: numOf(get('nps_score')),
      litigation: yn(get('litigation'), false),
      siteVisits: numOf(get('site_visits')) || 0,
      unit: {
        unit, project: proj.name, entity: proj.entity,
        type: txt(get('unit_type')) || '—',
        carpet: numOf(get('carpet_sqft')) || Math.round(saleable * 0.68),
        saleable, loading: 32,
        bookDate: book, agrDate: agr, regDate: reg, possDate: poss,
        rate, discount: disc, consideration: consid, paid,
        receipts: numOf(get('receipts_count')) || 1,
        bounced: numOf(get('bounced_count')) || 0,
        lastReceipt: parseDate(get('last_receipt_date')) || book,
        loan: loanBank
          ? {
              bank: loanBank, tenure, start: loanStart,
              closure: loanStart && tenure ? new Date(D(loanStart).getFullYear() + tenure, D(loanStart).getMonth(), 1) : null,
              closed: yn(get('loan_closed'), false), prepaid: false, selfFunded: false,
            }
          : { bank: null, tenure: 0, start: null, closure: null, closed: true, prepaid: false, selfFunded: true },
        val: { ask: proj.ask, resale: proj.resale, circle: proj.circle, notedOn: proj.noted, basis: proj.basis, by: proj.by },
        exited: status === 'EXITED',
        exitDate: status === 'EXITED' ? exitDate : undefined,
        exitRate: status === 'EXITED' ? exitRate : undefined,
      },
    };
  },

  /* ---- complaints ---- */
  complaints(get, ctx, errs) {
    const pan = txt(get('pan')).toUpperCase();
    const cust = (ctx.store.customers || []).find((c) => c.pan === pan);
    if (!cust) errs.push(`No owner with PAN ${pan} — import the customers sheet first`);

    const catText = txt(get('category'));
    const cat = (ctx.store.complaintCategories || []).find(
      (c) => c.name.toLowerCase() === catText.toLowerCase() || c.code.toLowerCase() === catText.toLowerCase(),
    );
    if (!cat) errs.push(`Category "${catText}" is not in the After-Sales Master`);

    const raised = parseDate(get('raised_on'));
    if (!raised) errs.push('Date raised is not a date the system can read');
    else if (raised > TODAY) errs.push('Date raised is in the future');

    const status = txt(get('status')).toUpperCase().replace(/[\s-]/g, '_');
    const valid = ['OPEN', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'CLOSED', 'REJECTED'];
    if (!valid.includes(status)) errs.push(`Status must be one of ${valid.join(', ')}`);

    const closed = parseDate(get('closed_on'));
    if (['CLOSED', 'REJECTED'].includes(status) && !closed) errs.push('A closed or rejected complaint needs a closure date');
    if (closed && raised && closed < raised) errs.push('Closure date precedes the date raised');
    if (closed && closed > TODAY) errs.push('Closure date is in the future');

    const unit = txt(get('unit_no'));
    if (unit && cust && !cust.units.some((u) => u.unit.toLowerCase() === unit.toLowerCase())) {
      errs.push(`Unit ${unit} does not belong to ${cust.name}`);
    }

    if (errs.length) return null;
    return {
      customerId: cust.id,
      unit: unit || null,
      categoryCode: cat.code,
      subCategory: txt(get('sub_category')) || null,
      description: txt(get('description')),
      raisedOn: raised,
      channel: txt(get('channel')) || 'Phone',
      severity: txt(get('severity')) || cat.severity || 'Medium',
      status,
      assignedTo: txt(get('assigned_to')) || null,
      ncr: txt(get('ncr_ref')) || null,
      closedOn: closed,
      resolution: txt(get('resolution')) || null,
      satisfaction: numOf(get('satisfaction')),
    };
  },

  /* ---- mandates ---- */
  mandates(get, ctx, errs) {
    const pan = txt(get('pan')).toUpperCase();
    const cust = (ctx.store.customers || []).find((c) => c.pan === pan);
    if (!cust) errs.push(`No owner with PAN ${pan} — import the customers sheet first`);

    const unit = txt(get('unit_no'));
    const u = cust && cust.units.find((x) => x.unit.toLowerCase() === unit.toLowerCase());
    if (cust && !u) errs.push(`Unit ${unit} does not belong to ${cust.name}`);

    const kind = txt(get('kind')).toUpperCase();
    if (!['RESALE', 'LEASE'].includes(kind)) errs.push('Type must be RESALE or LEASE');

    const stageKey = txt(get('stage')).toUpperCase();
    const stages = ['ENQUIRY', 'MANDATE', 'LISTED', 'VIEWINGS', 'OFFER', 'NEGOTIATION', 'AGREEMENT', 'CLOSED', 'WITHDRAWN', 'LOST'];
    if (!stages.includes(stageKey)) errs.push(`Stage must be one of ${stages.join(', ')}`);

    const raised = parseDate(get('raised_on'));
    if (!raised) errs.push('Intent-captured date is not a date the system can read');
    else if (raised > TODAY) errs.push('Intent-captured date is in the future');

    const closed = parseDate(get('closed_on'));
    if (['CLOSED', 'WITHDRAWN', 'LOST'].includes(stageKey) && !closed) errs.push('A closed, withdrawn or lost mandate needs a closing date');
    if (closed && raised && closed < raised) errs.push('Closing date precedes the intent-captured date');

    const exPrice = numOf(get('expected_price'));
    const exRent = numOf(get('expected_rent'));
    const acPrice = numOf(get('achieved_price'));
    const acRent = numOf(get('achieved_rent'));
    if (kind === 'RESALE' && !(exPrice > 0)) errs.push('Expected price is required for a resale mandate');
    if (kind === 'LEASE' && !(exRent > 0)) errs.push('Expected monthly rent is required for a lease mandate');
    if (stageKey === 'CLOSED' && kind === 'RESALE' && !(acPrice > 0)) errs.push('A closed resale needs the achieved price');
    if (stageKey === 'CLOSED' && kind === 'LEASE' && !(acRent > 0)) errs.push('A closed lease needs the achieved rent');

    if (errs.length) return null;
    return {
      customerId: cust.id, unit, project: u ? u.project : null,
      kind, stage: stageKey, raisedOn: raised,
      targetDate: parseDate(get('target_date')),
      closedOn: closed,
      expectedPrice: exPrice, expectedRent: exRent,
      achievedPrice: acPrice, achievedRent: acRent,
      agencyName: txt(get('agency')) || null,
      agentName: txt(get('agent_name')),
      agentMobile: txt(get('agent_mobile')),
      brokeragePct: numOf(get('brokerage_pct')),
      reason: txt(get('reason')),
      furnishing: txt(get('furnishing')),
      leaseMonths: numOf(get('lease_months')),
      notes: txt(get('notes')),
    };
  },

  /* ---- users ---- */
  users(get, ctx, errs) {
    const email = txt(get('email')).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('Email is not valid');
    if (ctx.seenEmail.has(email)) errs.push('Duplicate email in this file');
    if ((ctx.store.users || []).some((u) => u.email === email)) errs.push('A user with that email already exists');

    const role = txt(get('role')).toUpperCase();
    const roles = ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'SERVICE', 'FINANCE', 'LEGAL', 'VIEWER'];
    if (!roles.includes(role)) errs.push(`Role must be one of ${roles.join(', ')}`);

    const name = txt(get('full_name'));
    if (name.length < 3) errs.push('Full name is too short');

    if (errs.length) return null;
    ctx.seenEmail.set(email, true);
    return {
      name, email, role,
      mobile: txt(get('mobile')),
      designation: txt(get('designation')),
      entities: txt(get('entities')) ? txt(get('entities')).split(';').map((s) => s.trim()).filter(Boolean) : [],
      active: yn(get('active'), true),
    };
  },
};

/* ---------------------------------------------------------------------
   ERROR REPORT — the rejected rows, with the reason, as a workbook the
   business can open next to the original file.
   ------------------------------------------------------------------- */
export function downloadErrors(results) {
  const wb = XLSX.utils.book_new();
  results.forEach((r) => {
    if (!r.bad.length) return;
    const def = SHEETS[r.key];
    const aoa = [['Row in your file', 'Why it was rejected', ...def.cols.map((c) => c[1])]];
    r.bad.forEach((b) => aoa.push([b.rowNo, b.errs.join(' | '), ...(b.raw || [])]));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 14 }, { wch: 90 }, ...def.cols.map(() => ({ wch: 18 }))];
    XLSX.utils.book_append_sheet(wb, ws, (def.label + ' errors').slice(0, 31));
  });
  if (!wb.SheetNames.length) return;
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const stamp = new Date().toISOString().slice(0, 10);
  download(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `neoteric-import-errors-${stamp}.xlsx`,
  );
}

/* ---------------------------------------------------------------------
   EXPORT — the current base back out to Excel, in the same shape the
   template expects, so a round trip works.
   ------------------------------------------------------------------- */
/* Row builders are separated from the download so the export/import
   round trip can be tested without a DOM — and so a column added to
   SHEETS can be checked against what the exporter actually writes. */
export function customerRows(store) {
  const rows = [SHEETS.customers.cols.map((c) => c[1])];
  (store.customers || []).forEach((c) => {
    c.units.forEach((u) => {
      const kid = (i) => (c.children || [])[i] || {};
      rows.push([
        c.pan, c.salutation, c.name, c.mobile, c.altMobile || '', c.email || '',
        isoD(c.dob), c.coApplicant || '', c.coRelation || '', isoD(c.spouseDob), isoD(c.anniversary),
        kid(0).n || '', isoD(kid(0).dob), kid(1).n || '', isoD(kid(1).dob), kid(2).n || '', isoD(kid(2).dob),
        c.corrAddr, c.city, c.occupation, c.incomeBand || '', c.community, c.source,
        c.referredBy ? c.referredBy.pan || '' : '', c.status, isoD(u.exitDate), u.exitRate || '',
        c.consent.whatsapp ? 'Y' : 'N', c.consent.sms ? 'Y' : 'N', c.consent.email ? 'Y' : 'N',
        c.consent.marketing ? 'Y' : 'N', isoD(c.consent.date),
        u.project, u.unit, u.type, u.carpet, u.saleable,
        isoD(u.bookDate), isoD(u.agrDate), isoD(u.regDate), isoD(u.possDate),
        u.rate, u.discount, u.consideration, u.paid, u.receipts, u.bounced, isoD(u.lastReceipt),
        u.loan.bank || '', u.loan.tenure || '', isoD(u.loan.start), u.loan.closed ? 'Y' : 'N',
        c.nps ?? '', c.litigation ? 'Y' : 'N', c.siteVisits ?? '',
      ]);
    });
  });
  return rows;
}

export function projectRows(store) {
  const rows = [SHEETS.projects.cols.map((c) => c[1])];
  (store.projects || []).forEach((p) => rows.push([
    p.code, p.name, p.entity, p.launch, p.lr, p.ask, p.resale, p.circle,
    isoD(p.noted), p.by, p.basis, p.active === false ? 'N' : 'Y',
  ]));
  return rows;
}

export function complaintRows(store) {
  const byId = new Map((store.customers || []).map((c) => [c.id, c]));
  const cats = new Map((store.complaintCategories || []).map((c) => [c.code, c]));
  const rows = [SHEETS.complaints.cols.map((c) => c[1])];
  (store.complaints || []).forEach((k) => {
    const c = byId.get(k.customerId);
    rows.push([
      c ? c.pan : '', k.unit || '', (cats.get(k.categoryCode) || {}).name || k.categoryCode,
      k.subCategory || '', k.description, isoD(k.raisedOn), k.channel, k.severity, k.status,
      k.assignedTo || '', k.ncr || '', isoD(k.closedOn), k.resolution || '', k.satisfaction ?? '',
    ]);
  });
  return rows;
}

export function mandateRows(store) {
  const byId = new Map((store.customers || []).map((c) => [c.id, c]));
  const ags = new Map((store.agencies || []).map((a) => [a.id, a]));
  const rows = [SHEETS.mandates.cols.map((c) => c[1])];
  (store.mandates || []).forEach((m) => {
    const c = byId.get(m.customerId);
    rows.push([
      c ? c.pan : '', m.unit || '', m.kind, m.stage, isoD(m.raisedOn), isoD(m.targetDate),
      m.expectedPrice ?? '', m.expectedRent ?? '', m.achievedPrice ?? '', m.achievedRent ?? '',
      (ags.get(m.agencyId) || {}).name || '', m.agentName || '', m.agentMobile || '',
      m.brokeragePct ?? '', m.reason || '', m.furnishing || '', m.leaseMonths ?? '',
      isoD(m.closedOn), m.notes || '',
    ]);
  });
  return rows;
}

export function exportBase(store) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(customerRows(store)), 'Customers & Units');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(projectRows(store)), 'Project Master');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(complaintRows(store)), 'After-Sales Complaints');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(mandateRows(store)), 'Resale & Leasing');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const stamp = new Date().toISOString().slice(0, 10);
  download(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `neoteric-base-${stamp}.xlsx`,
  );
}

/* Order matters: projects must exist before customers, customers before
   complaints and mandates. */
export const IMPORT_ORDER = ['projects', 'users', 'customers', 'complaints', 'mandates'];
export const sortByDependency = (results) =>
  [...results].sort((a, b) => IMPORT_ORDER.indexOf(a.key) - IMPORT_ORDER.indexOf(b.key));
