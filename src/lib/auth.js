/* =====================================================================
   AUTH — users, roles and the sign-in gate.

   Be honest about what this is. The user list and the data both live in
   this browser's localStorage, so anyone who can open devtools on this
   machine can read the record base regardless of who is signed in.
   Passwords are salted and stretched with PBKDF2 so they are not
   readable and are not reusable elsewhere, and the role matrix is
   enforced on every view — but this is an access model for a trusted
   internal team on a trusted machine, not a security boundary against
   an attacker who already has the laptop. Real access control needs the
   data to live on a server.
   ===================================================================== */

export const ROLES = [
  ['ADMIN', 'Administrator', 'Everything, including the masters, user accounts and the data reset.'],
  ['CEO', 'CEO / Director', 'Everything except user accounts and data reset. Owns Segment A personally.'],
  ['GM', 'General Manager', 'Full operating view. Masters are read-only.'],
  ['CRM', 'CRM', 'Owners, triggers, statements, complaints, resale mandates. No masters, no valuation edits.'],
  ['SALES', 'Sales', 'Owner base and triggers only. No PII exports, no masters.'],
  ['SERVICE', 'Service / Engineering', 'The after-sales register and the owners attached to it. Nothing financial.'],
  ['FINANCE', 'Finance', 'Valuation register, ledgers, imports. No marketing outbound.'],
  ['LEGAL', 'Legal', 'Documents, registry, litigation flags, exit register.'],
  ['VIEWER', 'Read only', 'Can see the read screens. Cannot change anything.'],
];
export const roleLabel = (r) => (ROLES.find((x) => x[0] === r) || [r, r])[1];

/* Which screens each role may open. The nav is built from this, and
   App.jsx refuses to render a view the signed-in role cannot open, so
   typing a view name into state is not a way around it. */
export const VIEW_ACCESS = {
  command:   ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'FINANCE', 'VIEWER'],
  base:      ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'SERVICE', 'FINANCE', 'LEGAL', 'VIEWER'],
  master:    ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'SERVICE', 'FINANCE', 'LEGAL', 'VIEWER'],
  triggers:  ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'VIEWER'],
  referrals: ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'VIEWER'],
  statement: ['ADMIN', 'CEO', 'GM', 'CRM', 'FINANCE', 'VIEWER'],
  sendlog:   ['ADMIN', 'CEO', 'GM', 'CRM', 'VIEWER'],
  aftersales:['ADMIN', 'CEO', 'GM', 'CRM', 'SERVICE', 'VIEWER'],
  resale:    ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES', 'LEGAL', 'VIEWER'],
  dataio:    ['ADMIN', 'CEO', 'GM', 'FINANCE'],
  intake:    ['ADMIN', 'CEO', 'GM', 'CRM', 'FINANCE'],
  valuation: ['ADMIN', 'CEO', 'GM', 'FINANCE', 'VIEWER'],
  exits:     ['ADMIN', 'CEO', 'GM', 'CRM', 'LEGAL', 'FINANCE', 'VIEWER'],
  mproject:  ['ADMIN', 'CEO', 'GM', 'FINANCE', 'VIEWER'],
  mcategory: ['ADMIN', 'CEO', 'GM', 'SERVICE', 'VIEWER'],
  muser:     ['ADMIN'],
  engine:    ['ADMIN', 'CEO', 'GM', 'VIEWER'],
  dict:      ['ADMIN', 'CEO', 'GM', 'CRM', 'FINANCE', 'VIEWER'],
  access:    ['ADMIN', 'CEO', 'GM', 'VIEWER'],
};

/* Write permissions are coarser than view permissions on purpose —
   there are only a handful of things worth separating. */
export const CAN = {
  editMasters:   ['ADMIN', 'CEO', 'GM'],
  editUsers:     ['ADMIN'],
  editCustomers: ['ADMIN', 'CEO', 'GM', 'CRM', 'FINANCE'],
  editComplaints:['ADMIN', 'CEO', 'GM', 'CRM', 'SERVICE'],
  editMandates:  ['ADMIN', 'CEO', 'GM', 'CRM', 'SALES'],
  editValuation: ['ADMIN', 'CEO', 'GM', 'FINANCE'],
  importData:    ['ADMIN', 'CEO', 'GM', 'FINANCE'],
  resetData:     ['ADMIN'],
  editWeights:   ['ADMIN', 'CEO', 'GM'],
};

export const can = (user, action) => !!user && (CAN[action] || []).includes(user.role);
export const canView = (user, view) => !!user && (VIEW_ACCESS[view] || []).includes(user.role);

/* ---- password hashing ------------------------------------------------
   PBKDF2-SHA256, 150k iterations, per-user random salt. crypto.subtle
   needs a secure context; localhost qualifies. If the app is opened
   over plain http on a LAN address subtle is undefined, so we fall back
   and mark the record so the UI can say so rather than pretending. */
const enc = new TextEncoder();
const hasSubtle = () =>
  typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.importKey === 'function';

const toHex = (buf) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function randomSalt() {
  const a = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
  return toHex(a.buffer);
}

const ITER = 150000;

export async function hashPassword(password, salt = randomSalt()) {
  if (!hasSubtle()) {
    return { salt, hash: weakHash(password + ':' + salt), algo: 'fallback' };
  }
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: ITER, hash: 'SHA-256' },
    key, 256,
  );
  return { salt, hash: toHex(bits), algo: 'pbkdf2-sha256-150k' };
}

export async function verifyPassword(password, user) {
  if (!user || !user.hash) return false;
  const { hash } = user.algo === 'fallback'
    ? { hash: weakHash(password + ':' + user.salt) }
    : await hashPassword(password, user.salt);
  return timingSafeEqual(hash, user.hash);
}

/* Not a security primitive — only used when crypto.subtle is missing,
   and flagged as such in the UI so nobody assumes otherwise. */
function weakHash(s) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + s.charCodeAt(i) * (i + 1), 2246822519) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function passwordProblems(pw) {
  const out = [];
  if (!pw || pw.length < 8) out.push('at least 8 characters');
  if (!/[A-Za-z]/.test(pw || '')) out.push('a letter');
  if (!/[0-9]/.test(pw || '')) out.push('a number');
  return out;
}

export function newUser(id, d) {
  return {
    id,
    name: (d.name || '').trim(),
    email: (d.email || '').trim().toLowerCase(),
    mobile: d.mobile || '',
    role: d.role || 'VIEWER',
    entities: d.entities || [],
    designation: d.designation || '',
    active: d.active !== false,
    salt: d.salt || null,
    hash: d.hash || null,
    algo: d.algo || null,
    mustChangePassword: !!d.mustChangePassword,
    createdAt: d.createdAt || new Date(),
    lastLogin: d.lastLogin || null,
  };
}

export function validateUser(d, users = [], selfId = null) {
  const e = {};
  if (!d.name || d.name.trim().length < 3) e.name = 'Enter the full name.';
  const email = (d.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'A valid email is required — it is the sign-in name.';
  else if (users.some((u) => u.email === email && u.id !== selfId)) e.email = 'That email is already in use.';
  if (d.mobile && !/^\+?[0-9\s-]{10,16}$/.test(d.mobile)) e.mobile = 'Enter a valid mobile, or leave it blank.';
  if (!ROLES.some((r) => r[0] === d.role)) e.role = 'Choose a role.';
  return e;
}

/* The account that exists on first run so somebody can get in and
   create the real ones. The UI forces a password change immediately. */
export const FIRST_RUN_EMAIL = 'admin@neoteric.local';
export const FIRST_RUN_PASSWORD = 'neoteric123';

export async function seedAdmin(id = 'USR-101') {
  const { salt, hash, algo } = await hashPassword(FIRST_RUN_PASSWORD);
  return newUser(id, {
    name: 'System Administrator',
    email: FIRST_RUN_EMAIL,
    role: 'ADMIN',
    designation: 'First-run account',
    salt, hash, algo,
    mustChangePassword: true,
  });
}

export const SESSION_KEY = 'neoteric-connect:session';

export function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    /* eight-hour session; a shared office machine should not stay
       signed in overnight */
    if (!s.at || Date.now() - s.at > 8 * 3600 * 1000) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return s.userId;
  } catch {
    return null;
  }
}

export const writeSession = (userId) => {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, at: Date.now() })); } catch { /* ignore */ }
};
export const clearSession = () => {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
};
