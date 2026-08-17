/* =====================================================================
   CORE — clock, formatters, and the live reference tables.

   PROJECTS, ENTITIES, TODAY and VAL_STALE_DAYS are exported as `let`
   rather than `const` on purpose. ES modules give importers a live
   binding, so when the store loads and calls setProjects() every view
   that already imports PROJECTS sees the new list without being
   rewritten. React re-renders those views because the context value
   changes in the same commit.
   ===================================================================== */

/* ---- clock ----------------------------------------------------------
   Defaults to the real system clock. setToday() exists so the app can
   be pinned to a fixed date for a demo or a screenshot without every
   ageing calculation lying about how old things are. */
export let TODAY = startOfDay(new Date());

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function setToday(d) {
  TODAY = d ? startOfDay(new Date(d)) : startOfDay(new Date());
  return TODAY;
}

/* ---- deterministic PRNG — used only by the optional demo loader ---- */
let seed = 20260810;
export const reseed = (s) => { seed = s; };
export const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export const ib = (a, b) => Math.floor(a + rnd() * (b - a + 1));
export const bt = (a, b) => a + rnd() * (b - a);

/* ---- dates ----------------------------------------------------------
   D() must parse a bare yyyy-mm-dd as LOCAL midnight, not UTC.
   `new Date('2026-08-17')` is defined to mean 2026-08-17T00:00:00Z,
   which in IST is 05:30 on the 17th — later than local midnight. Every
   "cannot be in the future" check then rejects today's own date, so
   nobody east of Greenwich could record a registry or a complaint dated
   today. Date-only values in this system are calendar days, not
   instants, and are treated as such. */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
export const D = (s) => {
  if (s instanceof Date) return s;
  if (typeof s === 'string') {
    const m = DATE_ONLY.exec(s);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  return new Date(s);
};
export const isDate = (d) => d instanceof Date && !isNaN(+d);
export const fmtD = (d) =>
  d ? D(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : null;
export const fmtDM = (d) =>
  d ? D(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : null;
/* yyyy-mm-dd for <input type="date"> — local, never UTC-shifted */
export const isoD = (d) => {
  if (!d) return '';
  const x = D(d);
  if (isNaN(+x)) return '';
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const addD = (d, n) => { const x = new Date(D(d)); x.setDate(x.getDate() + n); return x; };
export const daysTo = (d) => Math.round((D(d) - TODAY) / 86400000);
export const yrs = (a, b) => (D(b) - D(a)) / 31557600000;

/* Days until the next occurrence of this day-and-month. Feb 29 rolls
   to Mar 1 in a non-leap year rather than silently vanishing. */
export const annivIn = (d) => {
  if (!d) return null;
  const s = D(d);
  if (isNaN(+s)) return null;
  const n = new Date(TODAY.getFullYear(), s.getMonth(), s.getDate());
  if (n.getMonth() !== s.getMonth()) n.setDate(0);
  if (n < TODAY) {
    n.setFullYear(TODAY.getFullYear() + 1);
    if (n.getMonth() !== s.getMonth()) n.setDate(0);
  }
  return Math.round((n - TODAY) / 86400000);
};

/* Which anniversary this will be, e.g. 5th registry anniversary */
export const annivNo = (from) => {
  if (!from) return null;
  const s = D(from);
  const n = TODAY.getFullYear() - s.getFullYear();
  const passed = new Date(TODAY.getFullYear(), s.getMonth(), s.getDate()) < TODAY;
  return Math.max(1, n + (passed ? 1 : 0));
};

export const ageOn = (dob) => {
  if (!dob) return null;
  const s = D(dob);
  let a = TODAY.getFullYear() - s.getFullYear();
  if (new Date(TODAY.getFullYear(), s.getMonth(), s.getDate()) > TODAY) a -= 1;
  return a;
};

/* ---- money ---- */
export const inr = (n) =>
  n >= 10000000 ? '₹' + (n / 10000000).toFixed(2) + ' Cr'
  : n >= 100000 ? '₹' + (n / 100000).toFixed(2) + ' L'
  : '₹' + Math.round(n).toLocaleString('en-IN');
export const inrF = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
export const cr = (n) => n / 10000000;
export const psf = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

export const initials = (n) =>
  (n || '?').replace(/^(Dr|Mr|Mrs|Ms|Smt|Shri)\.?\s+/i, '')
    .split(' ').slice(0, 2).map((x) => x[0]).join('');

/* ---- valuation staleness ---- */
export let VAL_STALE_DAYS = 90;
export const setValStaleDays = (n) => { VAL_STALE_DAYS = Number(n) || 90; };

/* ---- projects: live, driven by the Project Master -------------------
   Every unit carries its own `val` snapshot taken at import, so a
   deleted project never breaks a customer record — it only removes the
   project from pickers and the valuation register. */
export let PROJECTS = [];
export let ENTITIES = [];

export function setProjects(list) {
  PROJECTS = Array.isArray(list) ? list : [];
  ENTITIES = [...new Set(PROJECTS.map((p) => p.entity).filter(Boolean))];
  return PROJECTS;
}

export const projByName = (n) => PROJECTS.find((p) => p.name === n);
export const projByCode = (c) => PROJECTS.find((p) => p.code === c);
/* Never throws: falls back to the snapshot the unit already carries. */
export const valOf = (u) => projByName(u.project) || { ...u.val, name: u.project };

/* The seed list the business already operates. Loaded into the Project
   Master on first run; fully editable from there afterwards. */
export const SEED_PROJECTS = [
  { code: 'GC', name: 'Garden City', entity: 'Neoteric Properties', launch: 2019, lr: 1850, ask: 7200, resale: 6450, circle: 4100, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '6 registered resales, Towers A–C, Apr–Jun 2026', active: true },
  { code: 'RG', name: 'Regal Garden', entity: 'Neoteric Properties', launch: 2021, lr: 2000, ask: 6900, resale: 6100, circle: 3900, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '5 registered resales, Tower A, Apr–Jun 2026', active: true },
  { code: 'ED', name: 'Eden Garden', entity: 'Neoteric Properties', launch: 2020, lr: 1950, ask: 6800, resale: 5980, circle: 3800, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '3 registered resales, Block C, May–Jun 2026', active: true },
  { code: 'WS', name: 'Westage', entity: 'Neoteric Properties', launch: 2021, lr: 2100, ask: 6700, resale: 5900, circle: 3800, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '3 registered resales, May–Jun 2026', active: true },
  { code: 'NP', name: 'Nature Park', entity: 'Navayan Realty', launch: 2022, lr: 2350, ask: 6200, resale: 5450, circle: 3600, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '4 registered resales, Block A, May–Jun 2026', active: true },
  { code: 'ZG', name: 'Zen Garden', entity: 'Navayan Realty', launch: 2023, lr: 2800, ask: 5900, resale: 5150, circle: 3400, noted: '2026-06-30', by: 'Finance — Head of Accounts', basis: '2 registered resales, Jun 2026', active: true },
  { code: 'WT', name: 'Wildflower Township', entity: 'Navayan Realty', launch: 2024, lr: 3200, ask: 5400, resale: 4700, circle: 3200, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: 'circle rate only — no resale yet', active: true },
  { code: 'HP', name: 'Hyde Park', entity: 'Heaven Heights', launch: 2022, lr: 2600, ask: 6400, resale: 5600, circle: 3700, noted: '2026-07-31', by: 'Finance — Head of Accounts', basis: '3 registered resales, Apr–Jun 2026', active: true },
  { code: 'TS', name: 'The Statement', entity: 'Heaven Heights', launch: 2023, lr: 3400, ask: 6600, resale: 5800, circle: 3900, noted: '2026-03-31', by: 'Finance — Head of Accounts', basis: '1 registered resale, Feb 2026 — thin evidence', active: true },
];

/* ---- pickers ---- */
export const UNIT_TYPES = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5 BHK', 'Villa', 'Row House', 'Penthouse', 'Plot', 'Shop', 'Office'];
export const SALUTATIONS = ['Mr.', 'Mrs.', 'Ms.', 'Dr.', 'Smt.', 'Shri', 'M/s'];
export const RELATIONS = ['Spouse', 'Father', 'Mother', 'Son', 'Daughter', 'Brother', 'Sister', 'Partner', 'Other'];
export const SOURCES = ['Direct walk-in', 'DSA — Aarambh partner', 'Digital lead', 'Customer referral', 'Broker', 'Hoarding / print', 'Repeat customer', 'Other'];
export const OCCUPATIONS = [
  { k: 'Business — Trading', b: 82, band: '₹15 L – ₹50 L' },
  { k: 'Business — Manufacturing', b: 88, band: '₹50 L – ₹1 Cr' },
  { k: 'Doctor', b: 90, band: '₹50 L – ₹1 Cr' },
  { k: 'Advocate', b: 74, band: '₹15 L – ₹50 L' },
  { k: 'Chartered Accountant', b: 84, band: '₹50 L – ₹1 Cr' },
  { k: 'Govt. Service — Class I', b: 70, band: '₹15 L – ₹50 L' },
  { k: 'Govt. Service — Class II', b: 56, band: 'below ₹15 L' },
  { k: 'Salaried — Private', b: 52, band: 'below ₹15 L' },
  { k: 'Contractor', b: 76, band: '₹15 L – ₹50 L' },
  { k: 'Retired', b: 44, band: 'below ₹15 L' },
  { k: 'NRI — Gulf', b: 80, band: '₹50 L – ₹1 Cr' },
  { k: 'Agriculture / Land', b: 72, band: '₹15 L – ₹50 L' },
  { k: 'Not captured', b: 50, band: null },
];
export const occByName = (k) => OCCUPATIONS.find((o) => o.k === k) || OCCUPATIONS[OCCUPATIONS.length - 1];
export const INCOME_BANDS = ['below ₹15 L', '₹15 L – ₹50 L', '₹50 L – ₹1 Cr', 'above ₹1 Cr'];
export const COMMUNITIES = ['Agrawal Samaj', 'Jain Samaj', 'Brahmin', 'Rajput', 'Kayastha', 'Sindhi', 'Punjabi', 'Maheshwari', 'Other'];
export const BANKS = ['HDFC Ltd', 'SBI', 'ICICI', 'Bank of Baroda', 'LIC HFL', 'PNB HF', 'Axis Bank', 'Kotak', 'Other'];

/* sample-data vocabulary — demo loader only */
export const F = ['Rahul', 'Anil', 'Sunita', 'Deepak', 'Manish', 'Pooja', 'Vikram', 'Neha', 'Rajesh', 'Kavita', 'Sandeep', 'Rekha', 'Amit', 'Shalini', 'Praveen', 'Mamta', 'Ashok', 'Jyoti', 'Nitin', 'Archana', 'Sanjay', 'Ritu', 'Gaurav', 'Seema', 'Harish', 'Divya', 'Mukesh', 'Anjali', 'Ravi', 'Preeti', 'Yogesh', 'Swati', 'Alok', 'Nidhi', 'Brijesh', 'Meena', 'Sachin', 'Vandana', 'Dinesh', 'Sarita', 'Kailash', 'Bhavna', 'Naresh', 'Suman'];
export const L = ['Sharma', 'Gupta', 'Agrawal', 'Jain', 'Tiwari', 'Verma', 'Yadav', 'Singh', 'Shrivastava', 'Rathore', 'Khandelwal', 'Saxena', 'Dubey', 'Mishra', 'Chouhan', 'Pandey', 'Bansal', 'Goyal', 'Sengar', 'Bhargava'];
export const OCC = OCCUPATIONS.slice(0, 12);
export const CITY = ['Gwalior', 'Gwalior', 'Gwalior', 'Gwalior', 'Morar', 'Thatipur', 'Dabra', 'Shivpuri', 'Jhansi', 'Bhind', 'Datia', 'Delhi NCR', 'Indore', 'Dubai'];
export const COMM = COMMUNITIES;
export const SRC = SOURCES;

/* ---- festivals: dated reasons to make contact ---- */
export const FEST = [
  { n: 'Navratri / Dussehra', s: new Date(2026, 9, 11) },
  { n: 'Dhanteras / Diwali', s: new Date(2026, 10, 5) },
  { n: 'Gudi Padwa', s: new Date(2027, 2, 18) },
  { n: 'Akshaya Tritiya', s: new Date(2027, 3, 18) },
  { n: 'Navratri / Dussehra', s: new Date(2027, 8, 30) },
  { n: 'Dhanteras / Diwali', s: new Date(2027, 9, 25) },
  { n: 'Gudi Padwa', s: new Date(2028, 2, 7) },
  { n: 'Akshaya Tritiya', s: new Date(2028, 3, 6) },
];
export const nextFest = () => {
  const f = FEST.filter((x) => x.s >= TODAY).sort((a, b) => a.s - b.s)[0];
  return f ? { ...f, days: daysTo(f.s) } : null;
};
