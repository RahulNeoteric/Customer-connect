import { useState } from 'react';
import {
  ListTree, Plus, Trash2, PenLine, Timer, AlertTriangle, ClipboardList, Layers, X, Ban,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import {
  Field, Text, TextArea, Select, Check, Drawer, FormGrid, Toolbar, Button, DangerButton,
} from '../components/Form.jsx';
import { SEVERITIES, summarise } from '../lib/aftersales.js';
import { can } from '../lib/auth.js';

const OWNER_ROLES = ['Site Engineering', 'Maintenance', 'CRM', 'Legal', 'Finance', 'Projects', 'Housekeeping', 'Security'];
const BLANK = { code: '', name: '', sla: 14, severity: 'Medium', ownerRole: 'CRM', subs: [], note: '', active: true, order: 99 };

const sevTone = (s) => (s === 'Critical' || s === 'High' ? 'blocked' : s === 'Medium' ? 'pending' : 'neutral');

export default function AfterSalesMaster() {
  const { categories, saveCategory, deleteCategory, complaints, user } = useApp();
  const [edit, setEdit] = useState(null);
  const [errors, setErrors] = useState({});
  const [subDraft, setSubDraft] = useState('');

  const mayEdit = can(user, 'editMasters');
  const sum = summarise(complaints, categories);
  const usage = (cat) => complaints.filter((k) => k.categoryCode === cat.code).length;

  const validate = (d) => {
    const e = {};
    const code = (d.code || '').toUpperCase();
    if (!/^[A-Z0-9]{2,6}$/.test(code)) e.code = 'Two to six letters or digits.';
    else if (categories.some((c) => c.code === code && c.id !== d.id)) e.code = 'That code is already in use.';
    if (!d.name || d.name.trim().length < 3) e.name = 'Category name is required.';
    else if (categories.some((c) => c.name.toLowerCase() === d.name.trim().toLowerCase() && c.id !== d.id)) {
      e.name = 'A category with that name already exists.';
    }
    if (!(+d.sla > 0)) e.sla = 'The SLA in days is what makes a breach visible. Set one.';
    return e;
  };

  const submit = () => {
    const errs = validate(edit);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveCategory({ ...edit, code: edit.code.toUpperCase(), name: edit.name.trim(), sla: +edit.sla, order: +edit.order || 99 });
    setEdit(null); setErrors({}); setSubDraft('');
  };

  const addSub = () => {
    const v = subDraft.trim();
    if (!v || (edit.subs || []).includes(v)) return;
    setEdit({ ...edit, subs: [...(edit.subs || []), v] });
    setSubDraft('');
  };

  const sorted = [...categories].sort((a, b) => (a.order || 99) - (b.order || 99));
  const maxTotal = Math.max(1, ...sum.byCat.map((y) => y.total));

  return (
    <>
      <Banner kind="info" icon={ListTree} className="mb-4">
        <b>This master decides what a complaint is called, who fixes it and how long they have.</b> The
        category sets the SLA and the owning team; the sub-categories are what the CRM desk actually picks
        from when a customer calls. Getting the sub-categories right is what turns a year of complaints into
        a sentence you can act on — "forty per cent of our seepage is terrace, in one project" rather than
        "we get a lot of complaints".
      </Banner>

      <Banner kind="warn" icon={Ban} className="mb-5">
        An open complaint on an owner closes the contact gate: no statements, no launch invitations, no
        birthday message, nothing outbound from sales until service closes it. That is deliberate. Fix the
        home before you ask them to buy another one.
      </Banner>

      <StatsCards
        cards={[
          { label: 'Categories', value: categories.length, sub: `${categories.filter((c) => c.active !== false).length} active`, icon: Layers },
          { label: 'Complaints logged', value: sum.total, sub: 'all time', icon: ClipboardList },
          { label: 'Open now', value: sum.open, tone: sum.open ? 'o' : 'g', sub: `${sum.breached} past SLA`, icon: AlertTriangle },
          { label: 'Oldest open', value: sum.oldestOpen ? `${sum.oldestOpen}d` : '—', tone: sum.oldestOpen > 30 ? 'r' : '', sub: 'days since raised', icon: Timer },
          { label: 'Average close', value: sum.avgClose != null ? `${sum.avgClose}d` : '—', sub: 'on closed complaints', icon: Timer },
        ]}
      />

      <Toolbar>
        <span className="flex-1" />
        {mayEdit && (
          <Button variant="primary" icon={Plus}
            onClick={() => { setEdit({ ...BLANK, order: categories.length + 1 }); setErrors({}); }}>
            Add a category
          </Button>
        )}
      </Toolbar>

      <Card title="Complaint categories" hint={`${categories.length} categories`} icon={ListTree} pad={false} className="mb-5">
        {!sorted.length ? (
          <Empty title="No categories" icon={ListTree}>Complaints cannot be logged until at least one category exists.</Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th className="w-10">#</Th><Th>Category</Th>
                  <Th className="hidden lg:table-cell">Sub-categories</Th>
                  <Th right>SLA</Th><Th className="hidden md:table-cell">Severity</Th>
                  <Th className="hidden md:table-cell">Owning team</Th>
                  <Th right className="hidden sm:table-cell">Logged</Th><Th right>Open</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {sorted.map((c) => {
                  const stat = sum.byCat.find((x) => x.cat.code === c.code) || { total: 0, open: 0, breached: 0 };
                  return (
                    <Tr key={c.id}>
                      <Td className="text-gray-400 dark:text-gray-500 tabular">{c.order}</Td>
                      <Td>
                        <div className="font-bold text-gray-900 dark:text-white">{c.name}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{c.code}</code>
                          {c.active === false && <Badge tone="neutral">Inactive</Badge>}
                        </div>
                      </Td>
                      <Td className="hidden lg:table-cell max-w-xs text-gray-500 dark:text-gray-400">
                        {c.subs && c.subs.length ? c.subs.join(' · ') : <em>none — the desk will type free text</em>}
                      </Td>
                      <Td right className="tabular">{c.sla}d</Td>
                      <Td className="hidden md:table-cell"><Badge tone={sevTone(c.severity)}>{c.severity}</Badge></Td>
                      <Td className="hidden md:table-cell text-gray-500 dark:text-gray-400">{c.ownerRole}</Td>
                      <Td right className="hidden sm:table-cell tabular">{stat.total}</Td>
                      <Td right>
                        {stat.open
                          ? <Badge tone={stat.breached ? 'blocked' : 'pending'}>{stat.open}{stat.breached ? ` · ${stat.breached} late` : ''}</Badge>
                          : <span className="text-gray-400 dark:text-gray-500 tabular">0</span>}
                      </Td>
                      <Td right>
                        {mayEdit && (
                          <div className="flex gap-1.5 justify-end">
                            <Button size="sm" variant="ghost" icon={PenLine}
                              onClick={() => { setEdit({ ...c, subs: [...(c.subs || [])] }); setErrors({}); }}>Edit</Button>
                            {usage(c) === 0 && (
                              <DangerButton icon={Trash2} title={`Delete ${c.name}?`}
                                text="No complaints use this category, so no history will lose its label."
                                onConfirm={() => deleteCategory(c.id)}>Delete</DangerButton>
                            )}
                          </div>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </TableWrap>
        )}
        <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            A category with complaints against it cannot be deleted — the history would lose its labels. Mark
            it inactive: it stops appearing when logging something new and stays readable on the old records.
          </p>
        </div>
      </Card>

      {sum.total > 0 && (
        <Card title="Where the complaints actually are" hint="open in red, closed in green" icon={ClipboardList}>
          {sum.byCat.filter((x) => x.total > 0).map((x) => (
            <div className="flex items-center gap-3 py-1.5" key={x.cat.code}>
              <span className="w-40 sm:w-48 flex-shrink-0 text-xs text-gray-700 dark:text-gray-300 truncate">{x.cat.name}</span>
              <span className="flex-1 h-3.5 rounded bg-gray-100 dark:bg-gray-700 overflow-hidden flex">
                <i className="h-full bg-red-500 block" style={{ width: `${(x.open / maxTotal) * 100}%` }} />
                <i className="h-full bg-green-500 block" style={{ width: `${(x.closed / maxTotal) * 100}%` }} />
              </span>
              <span className="w-20 text-right text-xs tabular flex-shrink-0">
                {x.open
                  ? <b className="text-red-600 dark:text-red-400">{x.open} open</b>
                  : <span className="text-gray-400 dark:text-gray-500">{x.total}</span>}
              </span>
            </div>
          ))}
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
            Average time to close, by category:{' '}
            {sum.byCat.filter((x) => x.avgClose != null).map((x) => `${x.cat.name} ${x.avgClose}d`).join(' · ') || 'nothing closed yet'}.
          </p>
        </Card>
      )}

      {edit && (
        <Drawer
          title={edit.id ? 'Edit category' : 'Add a category'}
          subtitle={edit.id ? edit.name : 'Categories drive the SLA, the owning team and the complaint analysis.'}
          icon={ListTree}
          size="lg"
          onClose={() => { setEdit(null); setSubDraft(''); }}
          footer={
            <>
              <Button variant="primary" onClick={submit}>{edit.id ? 'Save changes' : 'Create category'}</Button>
              <Button variant="secondary" onClick={() => { setEdit(null); setSubDraft(''); }}>Cancel</Button>
            </>
          }
        >
          <FormGrid cols={3}>
            <Field label="Code" error={errors.code} req hint="e.g. SEEP">
              <Text value={edit.code} onChange={(v) => setEdit({ ...edit, code: v.toUpperCase() })} maxLength={6} error={!!errors.code} />
            </Field>
            <Field label="Category name" error={errors.name} req>
              <Text value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={!!errors.name} />
            </Field>
            <Field label="Display order">
              <Text type="number" value={edit.order} onChange={(v) => setEdit({ ...edit, order: v })} />
            </Field>
            <Field label="SLA in days" error={errors.sla} req hint="Past this, the complaint shows as breached.">
              <Text type="number" value={edit.sla} onChange={(v) => setEdit({ ...edit, sla: v })} error={!!errors.sla} />
            </Field>
            <Field label="Default severity">
              <Select value={edit.severity} onChange={(v) => setEdit({ ...edit, severity: v })} options={SEVERITIES} allowEmpty={false} />
            </Field>
            <Field label="Owning team">
              <Select value={edit.ownerRole} onChange={(v) => setEdit({ ...edit, ownerRole: v })} options={OWNER_ROLES} allowEmpty={false} />
            </Field>
          </FormGrid>

          <Field label="Sub-categories" hint="What the desk picks from. Press Enter to add.">
            <div className="flex gap-2">
              <Text value={subDraft} onChange={setSubDraft} placeholder="e.g. Bathroom wall"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }} />
              <Button variant="ghost" type="button" onClick={addSub}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {(edit.subs || []).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setEdit({ ...edit, subs: edit.subs.filter((x) => x !== s) })}
                  title="Remove"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium
                             bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300
                             hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                >
                  {s}<X className="w-3 h-3" />
                </button>
              ))}
              {!(edit.subs || []).length && (
                <span className="text-[11px] text-gray-400 dark:text-gray-500">None yet — the desk will type free text.</span>
              )}
            </div>
          </Field>

          <Field label="Handling note" hint="Shown to whoever logs or works this category.">
            <TextArea rows={3} value={edit.note || ''} onChange={(v) => setEdit({ ...edit, note: v })} />
          </Field>

          <Check checked={edit.active !== false} onChange={(v) => setEdit({ ...edit, active: v })}
            label="Active" hint="Available when logging a new complaint." />
        </Drawer>
      )}
    </>
  );
}
