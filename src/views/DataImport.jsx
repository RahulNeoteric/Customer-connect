import { useRef, useState } from 'react';
import {
  Upload, Download, FileSpreadsheet, ShieldCheck, AlertTriangle, CheckCircle2, XCircle,
  Database, Settings2, Trash2, RotateCcw, HardDriveDownload, KeyRound, Copy, Users, Building2, Wrench, KeyRound as KeyIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { Field, Text, DateInput, Check, Drawer, Button, DangerButton } from '../components/Form.jsx';
import { fmtD, isoD, TODAY } from '../lib/core.js';
import { toast, confirmDanger } from '../lib/alerts.js';
import {
  SHEETS, SHEET_LIST, downloadTemplate, readFile, detectSheets,
  validateSheet, downloadErrors, sortByDependency, exportBase,
} from '../lib/importer.js';
import { mergeImportedRows, DEDUPE_RULES } from '../lib/intake.js';
import { newComplaint } from '../lib/aftersales.js';
import { newMandate } from '../lib/resale.js';
import { newUser, hashPassword, randomSalt, can } from '../lib/auth.js';
import { nextId } from '../lib/storage.js';

const STEPS = [
  ['1', 'Download a template'],
  ['2', 'Fill it in Excel'],
  ['3', 'Upload and check'],
  ['4', 'Commit'],
];

export default function DataImport() {
  const {
    doc, base, projects, categories, users, commitImport,
    resetData, factoryReset, exportBackup, restoreBackup, settings, setSettings, user, saveError,
  } = useApp();

  const [results, setResults] = useState(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [committed, setCommitted] = useState(null);
  const [issuedUsers, setIssuedUsers] = useState(null);
  const [showReset, setShowReset] = useState(false);
  const [keepMasters, setKeepMasters] = useState(true);
  const fileRef = useRef(null);
  const backupRef = useRef(null);

  const mayImport = can(user, 'importData');
  const mayReset = can(user, 'resetData');

  const handleFile = async (file) => {
    if (!file) return;
    setBusy(true); setError(''); setResults(null); setCommitted(null);
    try {
      const wb = await readFile(file);
      const detected = detectSheets(wb);
      const matched = detected.filter((d) => d.key);
      if (!matched.length) {
        setError('None of the tabs in that file matched a template. Header names are matched loosely, but every required column has to be there. Download a template and copy your data into it.');
        return;
      }
      /* Validate in dependency order, threading a working copy through
         so a customer row can see a project imported earlier in the
         same file. */
      const working = {
        projects: [...doc.projects], customers: [...doc.customers],
        users: [...doc.users], complaintCategories: doc.complaintCategories,
      };
      const out = [];
      sortByDependency(matched).forEach((m) => {
        const r = validateSheet(m, working);
        out.push({ ...r, sheetName: m.sheetName });
        if (r.key === 'projects') working.projects = [...working.projects, ...r.ok.map((x) => x.rec)];
        if (r.key === 'customers') {
          working.customers = [...working.customers, ...r.ok.map((x) => ({
            id: 'PENDING-' + x.rowNo, pan: x.rec.pan, name: x.rec.name, units: [x.rec.unit],
          }))];
        }
        if (r.key === 'users') working.users = [...working.users, ...r.ok.map((x) => x.rec)];
      });
      setResults(out);
      setFileName(file.name);
      const unmatched = detected.filter((d) => !d.key).map((d) => d.sheetName);
      if (unmatched.length) setError(`Ignored ${unmatched.length} tab(s) that did not match a template: ${unmatched.join(', ')}.`);
    } catch (err) {
      console.error(err);
      setError('Could not read that file: ' + (err.message || 'unknown error'));
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    setBusy(true);
    try {
      /* Users need async password hashing, so that happens before the
         synchronous document update. */
      const userSheet = results.find((r) => r.key === 'users');
      let preparedUsers = [];
      const issued = [];
      if (userSheet && userSheet.ok.length) {
        preparedUsers = await Promise.all(userSheet.ok.map(async ({ rec }) => {
          const pw = 'neoteric-' + randomSalt().slice(0, 6);
          const { salt, hash, algo } = await hashPassword(pw);
          issued.push({ name: rec.name, email: rec.email, password: pw });
          return { rec, salt, hash, algo };
        }));
      }

      const summary = commitImport((d, seq) => {
        const patch = {};
        const counts = [];
        const get = (k) => results.find((r) => r.key === k);

        const proj = get('projects');
        if (proj && proj.ok.length) {
          const existing = new Map(d.projects.map((p) => [p.name.toLowerCase(), p]));
          const next = [...d.projects];
          proj.ok.forEach(({ rec }) => {
            const hit = existing.get(rec.name.toLowerCase());
            if (hit) next[next.findIndex((p) => p.id === hit.id)] = { ...hit, ...rec };
            else next.push({ ...rec, id: nextId(seq, 'project', 'PRJ-') });
          });
          patch.projects = next;
          counts.push(`${proj.ok.length} projects`);
        }

        if (preparedUsers.length) {
          patch.users = [
            ...d.users,
            ...preparedUsers.map(({ rec, salt, hash, algo }) =>
              newUser(nextId(seq, 'user', 'USR-'), { ...rec, salt, hash, algo, mustChangePassword: true })),
          ];
          counts.push(`${preparedUsers.length} users`);
        }

        const cust = get('customers');
        let newCustomers = [];
        if (cust && cust.ok.length) {
          newCustomers = mergeImportedRows(cust.ok.map((x) => x.rec), () => nextId(seq, 'customer', 'NEO-C-'));
          patch.customers = [...newCustomers, ...d.customers];
          counts.push(`${cust.ok.length} units across ${newCustomers.length} owners`);
        }

        const allCustomers = patch.customers || d.customers;

        const comp = get('complaints');
        if (comp && comp.ok.length) {
          const made = comp.ok.map(({ rec }) => {
            const cid = String(rec.customerId).startsWith('PENDING-')
              ? (allCustomers.find((c) => c.units.some((u) => u.unit === rec.unit)) || {}).id
              : rec.customerId;
            return cid ? newComplaint(nextId(seq, 'complaint', 'NCR-'), { ...rec, customerId: cid }) : null;
          }).filter(Boolean);
          patch.complaints = [...made, ...d.complaints];
          counts.push(`${made.length} complaints`);
        }

        const man = get('mandates');
        if (man && man.ok.length) {
          const agencies = [...d.agencies];
          const made = man.ok.map(({ rec }) => {
            const cid = String(rec.customerId).startsWith('PENDING-')
              ? (allCustomers.find((c) => c.units.some((u) => u.unit === rec.unit)) || {}).id
              : rec.customerId;
            if (!cid) return null;
            let agencyId = null;
            if (rec.agencyName) {
              const hit = agencies.find((a) => a.name.toLowerCase() === rec.agencyName.toLowerCase());
              if (hit) agencyId = hit.id;
              else {
                const a = { id: nextId(seq, 'agency', 'AG-'), name: rec.agencyName, contact: '', mobile: '', brokeragePct: 2, leasePctOfMonth: 100, active: true, note: 'created on import' };
                agencies.push(a);
                agencyId = a.id;
              }
            }
            return newMandate(nextId(seq, 'mandate', 'MND-'), { ...rec, customerId: cid, agencyId });
          }).filter(Boolean);
          patch.agencies = agencies;
          patch.mandates = [...made, ...d.mandates];
          counts.push(`${made.length} mandates`);
        }

        return { patch, summary: counts.join(', ') || 'nothing' };
      });

      setCommitted({ summary, rejected: results.reduce((s, r) => s + r.bad.length, 0) });
      if (issued.length) setIssuedUsers(issued);
      setResults(null);
    } finally {
      setBusy(false);
    }
  };

  const totalOk = results ? results.reduce((s, r) => s + r.ok.length, 0) : 0;
  const totalBad = results ? results.reduce((s, r) => s + r.bad.length, 0) : 0;
  const stepIndex = results ? 2 : 0;

  return (
    <>
      <Banner kind="info" icon={Upload} className="mb-4">
        <b>The write path.</b> Fill a template, upload it, and every row is checked before anything is
        stored. Rows that pass go in; rows that fail come back as a spreadsheet with the reason against the
        original row number, so you fix the file rather than hunting for what broke. Nothing is rounded,
        coerced or adjusted to make a row pass.
      </Banner>

      {saveError && <Banner kind="block" icon={AlertTriangle} className="mb-4"><b>Not saved.</b> {saveError}</Banner>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-5">
        {STEPS.map(([n, l], i) => (
          <div key={n} className={`px-3 py-2.5 rounded-lg border text-xs
            ${i === stepIndex
              ? 'bg-gray-900 dark:bg-gray-700 text-white border-gray-900 dark:border-gray-600 font-semibold'
              : i < stepIndex
                ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800/40'
                : 'bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-700'}`}>
            <span className="block text-[9px] uppercase tracking-widest opacity-70 font-bold">Step {n}</span>
            {l}
          </div>
        ))}
      </div>

      <Card title="Download a template" hint="required columns are marked with *" icon={FileSpreadsheet} className="mb-5">
        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed mb-4">
          Each template ships with one filled-in example row and a <b>How to fill this in</b> sheet explaining
          every column and what will reject it. Delete the example row before you upload. Import order
          matters: projects first, then customers, then complaints and mandates — the later sheets reference
          the earlier ones. A single workbook containing all of them is handled in the right order
          automatically.
        </p>

        <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
          {SHEET_LIST.map((s) => (
            <div className="flex items-center gap-3 py-3 flex-wrap" key={s.key}>
              <div className="min-w-[190px]">
                <p className="text-sm font-bold text-gray-900 dark:text-white">{s.label}</p>
                <p className="text-[11px] text-gray-400 dark:text-gray-500">
                  {s.cols.length} columns · {s.cols.filter((c) => c[2]).length} required
                </p>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 flex-1 min-w-[220px] leading-relaxed">{s.intro}</p>
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadTemplate(s.key, 'xlsx')}>.xlsx</Button>
                <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadTemplate(s.key, 'csv')}>.csv</Button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap mt-4">
          <Button variant="primary" icon={Download} onClick={() => downloadTemplate('all', 'xlsx')}>
            Download all templates in one workbook
          </Button>
          <Button variant="ghost" icon={FileSpreadsheet} onClick={() => exportBase(doc)}>
            Export the current base to Excel
          </Button>
        </div>
        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-2.5">
          The export uses the same column layout as the templates, so a round trip works: export, edit in
          Excel, and upload it back.
        </p>
      </Card>

      {mayImport && (
        <Card title="Upload your file" hint=".xlsx, .xlsm or .csv" icon={Upload} className="mb-5">
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); handleFile(e.dataTransfer.files?.[0]); }}
            className={`border-2 border-dashed rounded-xl px-5 py-10 text-center cursor-pointer transition-colors
              ${over
                ? 'border-orange-400 bg-orange-50 dark:bg-orange-900/10'
                : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/40 hover:border-gray-400 dark:hover:border-gray-500'}`}
          >
            <Upload className="w-7 h-7 mx-auto mb-2 text-gray-400" />
            <p className="text-sm font-bold text-gray-900 dark:text-white mb-1">
              {busy ? 'Reading…' : 'Drop your Excel or CSV file here'}
            </p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              or click to choose one. Nothing is stored until you press Commit.
            </p>
            <input ref={fileRef} type="file" accept=".xlsx,.xlsm,.xls,.csv" className="hidden"
              onChange={(e) => { handleFile(e.target.files[0]); e.target.value = ''; }} />
          </div>
          {error && (
            <Banner kind={results ? 'warn' : 'block'} icon={AlertTriangle} className="mt-4">{error}</Banner>
          )}
        </Card>
      )}

      {results && (
        <>
          <StatsCards
            cards={[
              { label: 'Sheets recognised', value: results.length, sub: fileName, icon: FileSpreadsheet },
              { label: 'Rows that pass', value: totalOk, tone: 'g', sub: 'will be written on commit', icon: CheckCircle2 },
              { label: 'Rows rejected', value: totalBad, tone: totalBad ? 'r' : 'g', sub: 'held, never adjusted', icon: XCircle },
              { label: 'Pass rate', value: totalOk + totalBad ? `${Math.round((totalOk / (totalOk + totalBad)) * 100)}%` : '—', sub: 'of rows read', icon: ShieldCheck },
              { label: 'Ready', value: totalOk ? 'Yes' : 'No', tone: totalOk ? 'g' : 'r', sub: totalOk ? 'commit when you are' : 'fix the file and re-upload', icon: Database },
            ]}
          />

          <div className="flex gap-2 flex-wrap mb-5">
            <Button variant="primary" icon={Database} onClick={commit} disabled={!totalOk || busy}>
              {busy ? 'Writing…' : `Commit ${totalOk} row${totalOk === 1 ? '' : 's'}`}
            </Button>
            {totalBad > 0 && (
              <Button variant="ghost" icon={Download} onClick={() => downloadErrors(results)}>
                Download the {totalBad} rejected row{totalBad === 1 ? '' : 's'} with reasons
              </Button>
            )}
            <Button variant="secondary" onClick={() => { setResults(null); setError(''); }}>Discard</Button>
          </div>

          {results.map((r) => (
            <Card
              key={r.key}
              title={`${SHEETS[r.key].label} — ${r.sheetName}`}
              icon={r.bad.length ? XCircle : CheckCircle2}
              hint={<span>{r.ok.length} pass · <b className={r.bad.length ? 'text-red-600 dark:text-red-400' : ''}>{r.bad.length} rejected</b></span>}
              pad={false}
              className="mb-4"
            >
              {r.bad.length === 0 ? (
                <div className="px-5 py-4 flex items-center gap-2">
                  <Badge tone="success">clean</Badge>
                  <span className="text-[13px] text-gray-500 dark:text-gray-400">Every row on this sheet passed.</span>
                </div>
              ) : (
                <TableWrap>
                  <Table>
                    <THead>
                      <tr><Th className="w-28">Row in file</Th><Th>Why it was rejected</Th></tr>
                    </THead>
                    <TBody>
                      {r.bad.slice(0, 40).map((b) => (
                        <Tr key={b.rowNo}>
                          <Td>
                            <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 tabular">{b.rowNo}</code>
                          </Td>
                          <Td>
                            {b.errs.map((e, i) => (
                              <div key={i} className="text-red-600 dark:text-red-400 mb-0.5 leading-snug">{e}</div>
                            ))}
                          </Td>
                        </Tr>
                      ))}
                      {r.bad.length > 40 && (
                        <Tr>
                          <Td colSpan={2} className="text-gray-400 dark:text-gray-500 py-3">
                            …and {r.bad.length - 40} more. Download the error report to see them all.
                          </Td>
                        </Tr>
                      )}
                    </TBody>
                  </Table>
                </TableWrap>
              )}
            </Card>
          ))}
        </>
      )}

      <Card title="What the importer will not do" hint="reject, do not guess" icon={ShieldCheck} pad={false} className="mb-5">
        <TableWrap>
          <Table>
            <TBody>
              {DEDUPE_RULES.map(([code, l]) => (
                <Tr key={code}>
                  <Td className="w-52">
                    <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{code}</code>
                  </Td>
                  <Td>{l}</Td>
                  <Td right><Badge tone="success">enforced</Badge></Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
        <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            <b>Date of registry is the one people ask about.</b> It is mandatory because this system is for
            owners whose possession is done and whose registry is executed, and because the House anniversary
            — the strongest relationship occasion you have — is computed from it. A unit without one is not
            rejected to be difficult; it is rejected because the record would be permanently unable to do the
            thing it exists for.
          </p>
        </div>
      </Card>

      <Card title="Backup and data" hint="this browser only" icon={HardDriveDownload} className="mb-5">
        <StatsCards
          className="mb-4"
          cards={[
            { label: 'Owners', value: base.length, sub: `${base.reduce((s, c) => s + c.units.length, 0)} units`, icon: Users },
            { label: 'Projects', value: projects.length, sub: 'in the master', icon: Building2 },
            { label: 'Complaints', value: doc.complaints.length, sub: `${categories.length} categories`, icon: Wrench },
            { label: 'Mandates', value: doc.mandates.length, sub: `${doc.agencies.length} agencies`, icon: KeyIcon },
            { label: 'Last saved', value: doc.savedAt ? fmtD(doc.savedAt) : '—', sub: `${users.length} users`, icon: Database },
          ]}
        />

        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed mb-4">
          Everything lives in this browser's local storage, on this machine. Clearing the browser's site data
          deletes it. <b>Export a backup regularly</b> and keep it somewhere else — that JSON file is the only
          copy that survives this computer.
        </p>

        <div className="flex gap-2 flex-wrap">
          <Button variant="primary" icon={Download} onClick={() => { exportBackup(); toast('Backup downloaded'); }}>
            Export a full backup (.json)
          </Button>
          <Button variant="ghost" icon={RotateCcw} onClick={() => backupRef.current?.click()}>Restore from a backup</Button>
          <input ref={backupRef} type="file" accept=".json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files[0];
              e.target.value = '';
              if (!f) return;
              if (!(await confirmDanger({
                title: 'Restore from this backup?',
                text: 'Everything currently in this browser is replaced by the contents of the file.',
                confirmText: 'Restore',
              }))) return;
              try {
                restoreBackup(await f.text());
                setError('');
                toast('Backup restored');
              } catch (err) {
                setError('That backup could not be read: ' + err.message);
              }
            }} />
          {mayReset && <Button variant="dangerGhost" icon={Trash2} onClick={() => setShowReset(true)}>Clear data…</Button>}
        </div>
      </Card>

      <Card title="System settings" icon={Settings2}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4">
          <Field label="Organisation name">
            <Text value={settings.orgName} onChange={(v) => setSettings({ orgName: v })} />
          </Field>
          <Field label="Valuation goes stale after (days)"
            hint="Past this, every owner in the project is held out of outreach.">
            <Text type="number" value={settings.valStaleDays} onChange={(v) => setSettings({ valStaleDays: +v || 90 })} />
          </Field>
          <Field label="Pin the clock to a date"
            hint={settings.pinnedToday ? 'Pinned. Clear to use the real date.' : `Using the real date — ${fmtD(TODAY)}.`}>
            <DateInput value={settings.pinnedToday ? isoD(settings.pinnedToday) : ''}
              onChange={(v) => setSettings({ pinnedToday: v || null })} />
          </Field>
        </div>
      </Card>

      {committed && (
        <Drawer title="Import complete" icon={CheckCircle2} size="sm" onClose={() => setCommitted(null)}
          footer={<Button variant="primary" onClick={() => setCommitted(null)}>Done</Button>}>
          <Banner kind="good" icon={CheckCircle2}>Written: {committed.summary}.</Banner>
          {committed.rejected > 0 && (
            <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed">
              {committed.rejected} row{committed.rejected === 1 ? ' was' : 's were'} rejected and <b>not</b>{' '}
              written. Fix them in your file and upload it again — re-importing a row that already exists is
              caught by the duplicate checks, so you cannot double up.
            </p>
          )}
        </Drawer>
      )}

      {issuedUsers && (
        <Drawer
          title={`${issuedUsers.length} user account${issuedUsers.length === 1 ? '' : 's'} created`}
          subtitle="These passwords are shown once. Copy them now."
          icon={KeyRound}
          size="lg"
          onClose={() => setIssuedUsers(null)}
          footer={
            <>
              <Button variant="primary" onClick={() => setIssuedUsers(null)}>Done</Button>
              <Button variant="ghost" icon={Copy}
                onClick={() => {
                  navigator.clipboard?.writeText(issuedUsers.map((u) => `${u.name}\t${u.email}\t${u.password}`).join('\n'));
                  toast('Copied to clipboard');
                }}>Copy all</Button>
            </>
          }
        >
          <TableWrap>
            <Table>
              <THead><tr><Th>Name</Th><Th>Sign-in email</Th><Th>Temporary password</Th></tr></THead>
              <TBody>
                {issuedUsers.map((u) => (
                  <Tr key={u.email}>
                    <Td>{u.name}</Td><Td>{u.email}</Td>
                    <Td><code className="theme-text font-bold">{u.password}</code></Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Each person is forced to set their own password the first time they sign in.
          </p>
        </Drawer>
      )}

      {showReset && (
        <Drawer
          title="Clear data"
          subtitle="There is no undo. Export a backup first."
          icon={Trash2}
          onClose={() => setShowReset(false)}
          footer={
            <>
              <DangerButton
                size="md"
                variant="danger"
                title="Delete all owners, complaints and mandates?"
                text={`${base.length} owners, ${doc.complaints.length} complaints and ${doc.mandates.length} mandates will be permanently removed.`}
                confirmText="Delete everything"
                onConfirm={() => { resetData(keepMasters); setShowReset(false); toast('Data cleared'); }}
              >
                Delete all owners, complaints and mandates
              </DangerButton>
              <Button variant="secondary" onClick={() => setShowReset(false)}>Cancel</Button>
            </>
          }
        >
          <Banner kind="block" icon={AlertTriangle}>
            This deletes <b>{base.length} owners</b>, <b>{doc.complaints.length} complaints</b> and{' '}
            <b>{doc.mandates.length} mandates</b>. User accounts are always kept so you cannot lock yourself out.
          </Banner>

          <Check
            checked={keepMasters}
            onChange={setKeepMasters}
            label="Keep the masters"
            hint={`${projects.length} projects, ${categories.length} complaint categories, ${doc.agencies.length} agencies`}
          />

          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed mb-3">
              <b>Full factory reset</b> wipes everything including user accounts and returns the app to its
              first-run state. You will have to sign in again with the first-run admin account.
            </p>
            <DangerButton
              variant="dangerGhost"
              title="Factory reset?"
              text="Everything is wiped — owners, masters, user accounts and settings. The app restarts on the first-run sign-in."
              confirmText="Wipe everything"
              onConfirm={factoryReset}
            >
              Factory reset
            </DangerButton>
          </div>
        </Drawer>
      )}
    </>
  );
}
