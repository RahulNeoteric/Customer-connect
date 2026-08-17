/* =====================================================================
   APP STATE — one store for the whole system, persisted to
   localStorage on every change.

   Shape of the flow:

     doc (persisted)  →  customers + complaints projected  →  enrich()
                                                              ↓
                                                        base (derived)

   Nothing derived is ever stored. Score, segment, gate, gain and data
   confidence are recomputed from the document on every change, so they
   cannot drift out of sync with the records they describe.
   ===================================================================== */
import { createContext, useContext, useMemo, useState, useCallback, useEffect, useRef } from 'react';
import {
  setProjects, setToday, setValStaleDays, SEED_PROJECTS, PROJECTS, TODAY,
} from '../lib/core.js';
import { enrich, DEFAULT_W } from '../lib/derived.js';
import { buildCustomer } from '../lib/intake.js';
import {
  loadStore, saveStore, emptyStore, clearStore, nextId, lastSaveError,
  exportBackup, parseBackup,
} from '../lib/storage.js';
import { SEED_CATEGORIES, newComplaint, projectOnto } from '../lib/aftersales.js';
import { SEED_AGENCIES, newMandate } from '../lib/resale.js';
import { seedAdmin, newUser, readSession, writeSession, clearSession, canView } from '../lib/auth.js';

const AppContext = createContext(null);

/* The masters a brand-new install starts with. Customers, complaints
   and mandates all start empty — that is what "clean" means. */
const seeds = {
  projects: SEED_PROJECTS.map((p, i) => ({ ...p, id: 'PRJ-' + (101 + i) })),
  complaintCategories: SEED_CATEGORIES.map((c, i) => ({ ...c, id: 'CAT-' + (101 + i) })),
  agencies: SEED_AGENCIES,
  users: [],
};

function firstRunDoc() {
  const doc = emptyStore(seeds);
  doc.sequences = { customer: 1000, complaint: 1000, mandate: 1000, user: 100, project: 100 + seeds.projects.length, category: 100 + seeds.complaintCategories.length, agency: 2 };
  return doc;
}

export function AppProvider({ children }) {
  const [doc, setDoc] = useState(() => loadStore() || firstRunDoc());
  const [booted, setBooted] = useState(false);
  const [userId, setUserId] = useState(() => readSession());
  const [saveError, setSaveError] = useState(null);

  /* Push the persisted masters into the live module bindings before the
     first render of any view, so a component importing PROJECTS never
     sees an empty list. */
  const synced = useRef(false);
  if (!synced.current) {
    setProjects(doc.projects);
    setValStaleDays(doc.settings.valStaleDays);
    setToday(doc.settings.pinnedToday);
    synced.current = true;
  }
  useEffect(() => {
    setProjects(doc.projects);
    setValStaleDays(doc.settings.valStaleDays);
    setToday(doc.settings.pinnedToday);
  }, [doc.projects, doc.settings.valStaleDays, doc.settings.pinnedToday]);

  /* First run: create the admin account so somebody can get in. */
  useEffect(() => {
    let live = true;
    (async () => {
      if (!doc.users.length) {
        const admin = await seedAdmin('USR-101');
        if (!live) return;
        setDoc((d) => (d.users.length ? d : { ...d, users: [admin], sequences: { ...d.sequences, user: 101 } }));
      }
      if (live) setBooted(true);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* persist */
  useEffect(() => {
    if (!booted) return;
    const ok = saveStore(doc);
    setSaveError(ok ? null : lastSaveError());
  }, [doc, booted]);

  /* ---- view state (not persisted) ---- */
  const [view, setViewRaw] = useState('command');
  const [cid, setCid] = useState(null);
  const [tab, setTab] = useState('overview');
  const [sort, setSort] = useState({ k: '_total', dir: -1 });
  const [filters, setFilters] = useState({ seg: '', proj: '', ent: '', q: '', status: '' });
  const [stmtId, setStmtId] = useState(null);
  const [editId, setEditId] = useState(null);   // null = not editing, 'new' = adding

  const user = useMemo(() => doc.users.find((u) => u.id === userId) || null, [doc.users, userId]);

  /* ---- the derived base ------------------------------------------
     Complaints are projected onto each customer first so the contact
     gate sees them, then everything is enriched. */
  const base = useMemo(() => {
    const projected = doc.customers.map((c) => projectOnto(c, doc.complaints, doc.complaintCategories));
    return enrich(projected, doc.weights);
  }, [doc.customers, doc.complaints, doc.complaintCategories, doc.weights]);

  const byId = useCallback((id) => base.find((c) => c.id === id), [base]);

  const setView = useCallback((v) => {
    setViewRaw(v);
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  }, []);

  /* A role that cannot open the current view is bounced to the first
     one it can, so a role change never strands somebody on a blank
     screen. */
  useEffect(() => {
    if (!user) return;
    if (!canView(user, view)) {
      const fallback = ['command', 'base', 'aftersales', 'valuation', 'muser'].find((v) => canView(user, v));
      setViewRaw(fallback || 'base');
    }
  }, [user, view]);

  const openCustomer = useCallback((id) => {
    setCid(id); setTab('overview'); setEditId(null); setView('master');
  }, [setView]);
  const openSegment = useCallback((seg) => {
    setFilters((f) => ({ ...f, seg })); setView('base');
  }, [setView]);
  const openStatement = useCallback((id) => { setStmtId(id); setView('statement'); }, [setView]);
  const toggleSort = useCallback((k) => setSort((s) => (s.k === k ? { k, dir: -s.dir } : { k, dir: -1 })), []);
  const clearFilters = useCallback(() => setFilters({ seg: '', proj: '', ent: '', q: '', status: '' }), []);

  /* ---- audit ---- */
  const log = useCallback((what, detail) => {
    setDoc((d) => ({
      ...d,
      audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what, detail }, ...(d.audit || [])].slice(0, 500),
    }));
  }, [userId]);

  /* =================== customers =================== */
  const addCustomer = useCallback((draft) => {
    let created = null;
    setDoc((d) => {
      const seq = { ...d.sequences };
      const c = buildCustomer(draft, nextId(seq, 'customer', 'NEO-C-'));
      created = c;
      return {
        ...d, sequences: seq, customers: [c, ...d.customers],
        audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Customer added', detail: c.name + ' · ' + c.id }, ...(d.audit || [])].slice(0, 500),
      };
    });
    return created;
  }, [userId]);

  const updateCustomer = useCallback((id, draft) => {
    setDoc((d) => ({
      ...d,
      customers: d.customers.map((c) => {
        if (c.id !== id) return c;
        const rebuilt = buildCustomer(draft, id);
        /* keep the history the form does not touch */
        return {
          ...rebuilt,
          units: [rebuilt.units[0], ...c.units.slice(1)],
          referrals: c.referrals, events: c.events, statements: c.statements,
          referredBy: c.referredBy, portalLast: c.portalLast,
        };
      }),
      audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Customer edited', detail: draft.name + ' · ' + id }, ...(d.audit || [])].slice(0, 500),
    }));
  }, [userId]);

  const deleteCustomer = useCallback((id) => {
    setDoc((d) => ({
      ...d,
      customers: d.customers.filter((c) => c.id !== id),
      complaints: d.complaints.filter((k) => k.customerId !== id),
      mandates: d.mandates.filter((m) => m.customerId !== id),
      audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Customer deleted', detail: id }, ...(d.audit || [])].slice(0, 500),
    }));
    setCid((c) => (c === id ? null : c));
  }, [userId]);

  /* =================== projects =================== */
  const saveProject = useCallback((p) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (p.id && d.projects.some((x) => x.id === p.id)) {
        return { ...d, projects: d.projects.map((x) => (x.id === p.id ? { ...x, ...p } : x)) };
      }
      return { ...d, sequences: seq, projects: [...d.projects, { ...p, id: nextId(seq, 'project', 'PRJ-') }] };
    });
  }, []);

  const deleteProject = useCallback((id) => {
    setDoc((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }));
  }, []);

  /* Re-noting a valuation updates the project AND every live unit's
     snapshot, because a unit values itself off the note it carries. */
  const renoteValuation = useCallback((projectId, { resale, circle, ask, noted, basis, by }) => {
    setDoc((d) => {
      const proj = d.projects.find((p) => p.id === projectId);
      if (!proj) return d;
      const next = {
        ...proj,
        resale: Number(resale), circle: Number(circle),
        ask: ask === '' || ask == null ? proj.ask : Number(ask),
        noted, basis: basis || proj.basis, by: by || proj.by,
      };
      return {
        ...d,
        projects: d.projects.map((p) => (p.id === projectId ? next : p)),
        customers: d.customers.map((c) => ({
          ...c,
          units: c.units.map((u) => (u.project === proj.name && !u.exited
            ? { ...u, val: { ask: next.ask, resale: next.resale, circle: next.circle, notedOn: next.noted, basis: next.basis, by: next.by } }
            : u)),
        })),
        audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Valuation re-noted', detail: `${proj.name} · resale ₹${resale}/sq.ft. as on ${noted}` }, ...(d.audit || [])].slice(0, 500),
      };
    });
  }, [userId]);

  /* =================== after sales =================== */
  const saveCategory = useCallback((cat) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (cat.id && d.complaintCategories.some((c) => c.id === cat.id)) {
        return { ...d, complaintCategories: d.complaintCategories.map((c) => (c.id === cat.id ? { ...c, ...cat } : c)) };
      }
      return {
        ...d, sequences: seq,
        complaintCategories: [...d.complaintCategories, { ...cat, id: nextId(seq, 'category', 'CAT-') }],
      };
    });
  }, []);

  const deleteCategory = useCallback((id) => {
    setDoc((d) => {
      const cat = d.complaintCategories.find((c) => c.id === id);
      if (!cat || d.complaints.some((k) => k.categoryCode === cat.code)) return d;
      return { ...d, complaintCategories: d.complaintCategories.filter((c) => c.id !== id) };
    });
  }, []);

  const saveComplaint = useCallback((draft) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (draft.id && d.complaints.some((k) => k.id === draft.id)) {
        return { ...d, complaints: d.complaints.map((k) => (k.id === draft.id ? { ...k, ...newComplaint(draft.id, draft) } : k)) };
      }
      const k = newComplaint(nextId(seq, 'complaint', 'NCR-'), { ...draft, createdBy: userId });
      return {
        ...d, sequences: seq, complaints: [k, ...d.complaints],
        audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Complaint logged', detail: k.id + ' · ' + k.categoryCode }, ...(d.audit || [])].slice(0, 500),
      };
    });
  }, [userId]);

  const deleteComplaint = useCallback((id) => {
    setDoc((d) => ({ ...d, complaints: d.complaints.filter((k) => k.id !== id) }));
  }, []);

  /* =================== resale & leasing =================== */
  const saveMandate = useCallback((draft) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (draft.id && d.mandates.some((m) => m.id === draft.id)) {
        return { ...d, mandates: d.mandates.map((m) => (m.id === draft.id ? { ...m, ...newMandate(draft.id, draft) } : m)) };
      }
      const m = newMandate(nextId(seq, 'mandate', 'MND-'), { ...draft, createdBy: userId });
      return {
        ...d, sequences: seq, mandates: [m, ...d.mandates],
        audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Mandate created', detail: m.id + ' · ' + m.kind }, ...(d.audit || [])].slice(0, 500),
      };
    });
  }, [userId]);

  const deleteMandate = useCallback((id) => {
    setDoc((d) => ({ ...d, mandates: d.mandates.filter((m) => m.id !== id) }));
  }, []);

  const saveAgency = useCallback((a) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (a.id && d.agencies.some((x) => x.id === a.id)) {
        return { ...d, agencies: d.agencies.map((x) => (x.id === a.id ? { ...x, ...a } : x)) };
      }
      return { ...d, sequences: seq, agencies: [...d.agencies, { ...a, id: nextId(seq, 'agency', 'AG-') }] };
    });
  }, []);

  const deleteAgency = useCallback((id) => {
    setDoc((d) => (d.mandates.some((m) => m.agencyId === id) ? d : { ...d, agencies: d.agencies.filter((a) => a.id !== id) }));
  }, []);

  /* =================== users & session =================== */
  const saveUser = useCallback((u) => {
    setDoc((d) => {
      const seq = { ...d.sequences };
      if (u.id && d.users.some((x) => x.id === u.id)) {
        return { ...d, users: d.users.map((x) => (x.id === u.id ? { ...x, ...u } : x)) };
      }
      return { ...d, sequences: seq, users: [...d.users, newUser(nextId(seq, 'user', 'USR-'), u)] };
    });
  }, []);

  const deleteUser = useCallback((id) => {
    setDoc((d) => {
      const remainingAdmins = d.users.filter((u) => u.id !== id && u.role === 'ADMIN' && u.active);
      if (!remainingAdmins.length) return d;   // never delete the last admin
      return { ...d, users: d.users.filter((u) => u.id !== id) };
    });
  }, []);

  const signIn = useCallback((u) => {
    setUserId(u.id);
    writeSession(u.id);
    setDoc((d) => ({ ...d, users: d.users.map((x) => (x.id === u.id ? { ...x, lastLogin: new Date() } : x)) }));
    setViewRaw(canView(u, 'command') ? 'command' : 'base');
  }, []);

  const signOut = useCallback(() => { clearSession(); setUserId(null); }, []);

  /* =================== settings, weights, data =================== */
  const setWeights = useCallback((w) => {
    setDoc((d) => ({ ...d, weights: typeof w === 'function' ? w(d.weights) : w }));
  }, []);

  const setSettings = useCallback((patch) => {
    setDoc((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  /* Bulk commit from the importer. One setDoc, so one save and one
     re-render however many thousand rows arrived. */
  const commitImport = useCallback((build) => {
    let summary = null;
    setDoc((d) => {
      const seq = { ...d.sequences };
      const result = build(d, seq);
      summary = result.summary;
      return {
        ...d, ...result.patch, sequences: seq,
        audit: [{ at: new Date(), by: d.users.find((u) => u.id === userId)?.name || 'system', what: 'Import committed', detail: summary }, ...(d.audit || [])].slice(0, 500),
      };
    });
    return summary;
  }, [userId]);

  const resetData = useCallback((keepMasters = true) => {
    setDoc((d) => {
      const fresh = emptyStore(keepMasters
        ? { projects: d.projects, complaintCategories: d.complaintCategories, agencies: d.agencies, users: d.users, entities: d.settings.entities }
        : seeds);
      fresh.users = d.users;               // never lock yourself out
      fresh.settings = d.settings;
      fresh.weights = d.weights;
      fresh.sequences = d.sequences;
      return fresh;
    });
    setCid(null); setStmtId(null); setEditId(null);
  }, []);

  const factoryReset = useCallback(() => {
    clearStore(); clearSession();
    if (typeof window !== 'undefined') window.location.reload();
  }, []);

  const restoreBackup = useCallback((text) => {
    const restored = parseBackup(text);
    setDoc({ ...firstRunDoc(), ...restored });
    setCid(null); setStmtId(null); setEditId(null);
  }, []);

  const value = {
    /* data */
    doc, base, byId, raw: doc.customers,
    projects: doc.projects, users: doc.users,
    complaints: doc.complaints, categories: doc.complaintCategories,
    mandates: doc.mandates, agencies: doc.agencies,
    settings: doc.settings, audit: doc.audit,
    weights: doc.weights, setWeights,
    saveError, booted,
    /* session */
    user, signIn, signOut,
    /* navigation */
    view, setView, cid, setCid, tab, setTab,
    sort, toggleSort, filters, setFilters, clearFilters,
    stmtId, setStmtId, editId, setEditId,
    openCustomer, openSegment, openStatement,
    /* writes */
    addCustomer, updateCustomer, deleteCustomer,
    saveProject, deleteProject, renoteValuation,
    saveCategory, deleteCategory, saveComplaint, deleteComplaint,
    saveMandate, deleteMandate, saveAgency, deleteAgency,
    saveUser, deleteUser,
    setSettings, commitImport, resetData, factoryReset,
    exportBackup: () => exportBackup(doc), restoreBackup, log,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
