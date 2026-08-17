/* =====================================================================
   STORAGE — the persistence layer. Everything the application knows
   lives in one versioned localStorage document, written whole on every
   change and revived on load.

   The one thing that must not be got wrong here: this codebase passes
   real Date objects around and compares them with < and -. JSON has no
   date type, so a naive round-trip silently turns every date into a
   string and every comparison starts lying. reviveDates() walks the
   document on load and turns ISO date strings back into Date objects.
   No legitimate string field in this schema is an ISO date, so the
   match is unambiguous.
   ===================================================================== */

export const STORE_KEY = 'neoteric-connect:v1';
export const SCHEMA_VERSION = 1;

const ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

export function reviveDates(v) {
  if (v == null) return v;
  if (typeof v === 'string') return ISO.test(v) ? new Date(v) : v;
  if (Array.isArray(v)) return v.map(reviveDates);
  if (typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) out[k] = reviveDates(v[k]);
    return out;
  }
  return v;
}

/* An empty system. This is what "clean" means: no owners, no
   complaints, no mandates. The three masters ship with the seed rows
   the business already knows about, because an empty project list
   makes the import unusable. */
export function emptyStore(seed = {}) {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date(),
    savedAt: null,
    settings: {
      orgName: 'Neoteric Connect',
      entities: seed.entities || ['Neoteric Properties', 'Navayan Realty', 'Heaven Heights'],
      valStaleDays: 90,
      pinnedToday: null,          // null = use the real system clock
      requireRegistry: true,      // registry date is mandatory, always
    },
    weights: { capacity: 40, trust: 25, timing: 20, engagement: 15 },
    projects: seed.projects || [],
    users: seed.users || [],
    customers: [],
    complaints: [],
    complaintCategories: seed.complaintCategories || [],
    mandates: [],                 // resale + leasing
    agencies: seed.agencies || [],
    sequences: { customer: 1000, complaint: 1000, mandate: 1000, user: 100, project: 100 },
    audit: [],
  };
}

export function loadStore() {
  if (typeof window === 'undefined') return null;
  try {
    const txt = window.localStorage.getItem(STORE_KEY);
    if (!txt) return null;
    const parsed = JSON.parse(txt);
    if (parsed.version !== SCHEMA_VERSION) return migrate(parsed);
    return reviveDates(parsed);
  } catch (err) {
    console.error('[storage] could not read the saved document', err);
    return null;
  }
}

/* Only one version exists so far. When the shape changes, add a step
   here rather than silently discarding somebody's base. */
function migrate(doc) {
  const revived = reviveDates(doc);
  return { ...emptyStore(), ...revived, version: SCHEMA_VERSION };
}

let lastError = null;
export const lastSaveError = () => lastError;

export function saveStore(doc) {
  if (typeof window === 'undefined') return false;
  try {
    const payload = { ...doc, version: SCHEMA_VERSION, savedAt: new Date() };
    window.localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    lastError = null;
    return true;
  } catch (err) {
    /* QuotaExceededError is the realistic failure: roughly 5 MB of
       localStorage, which is thousands of owners but not unlimited. */
    lastError =
      err && err.name === 'QuotaExceededError'
        ? 'Browser storage is full. Export a backup, then delete records you no longer need — localStorage holds about 5 MB.'
        : 'Could not save: ' + (err && err.message);
    console.error('[storage] save failed', err);
    return false;
  }
}

export function clearStore() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORE_KEY);
}

/* ---- backup: the only way data leaves this browser ---- */
export function exportBackup(doc) {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const stamp = new Date().toISOString().slice(0, 10);
  download(blob, `neoteric-connect-backup-${stamp}.json`);
}

export function parseBackup(text) {
  const doc = JSON.parse(text);
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.customers)) {
    throw new Error('That file is not a Neoteric Connect backup.');
  }
  return reviveDates(doc);
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---- ids ---- */
export const nextId = (seq, key, prefix) => {
  seq[key] = (seq[key] || 0) + 1;
  return prefix + seq[key];
};

/* ---- audit trail: who changed what, kept to the last 500 entries ---- */
export function audited(doc, entry) {
  const line = { ...entry, at: new Date() };
  return { ...doc, audit: [line, ...(doc.audit || [])].slice(0, 500) };
}
