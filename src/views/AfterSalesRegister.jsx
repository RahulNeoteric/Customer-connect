import { useMemo, useState } from 'react';
import {
  Wrench, Plus, AlertTriangle, Timer, Ban, Trash2, PenLine, ClipboardList, CheckCircle2, TrendingDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import {
  Field, Text, TextArea, Select, DateInput, Drawer, FormGrid, Toolbar, Button, DangerButton, SearchInput,
} from '../components/Form.jsx';
import { fmtD, isoD, TODAY, inr } from '../lib/core.js';
import {
  STATUSES, statusLabel, isOpen, OPEN_STATES, SEVERITIES, CHANNELS,
  ageOf, catByCode, validateComplaint, summarise,
} from '../lib/aftersales.js';
import { can } from '../lib/auth.js';

const STATUS_TONE = {
  OPEN: 'blocked', IN_PROGRESS: 'pending', AWAITING_CUSTOMER: 'progress',
  CLOSED: 'success', REJECTED: 'neutral',
};

const BLANK = () => ({
  customerId: '', unit: '', categoryCode: '', subCategory: '', description: '',
  raisedOn: isoD(TODAY), channel: 'Phone', severity: 'Medium', status: 'OPEN',
  assignedTo: '', ncr: '', closedOn: '', resolution: '', satisfaction: '',
});

export default function AfterSalesRegister() {
  const { complaints, categories, base, saveComplaint, deleteComplaint, openCustomer, user, users } = useApp();
  const [edit, setEdit] = useState(null);
  const [errors, setErrors] = useState({});
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('OPEN_ONLY');

  const mayEdit = can(user, 'editComplaints');
  const sum = summarise(complaints, categories);
  const custById = useMemo(() => new Map(base.map((c) => [c.id, c])), [base]);

  const shown = complaints
    .filter((k) => {
      if (catFilter && k.categoryCode !== catFilter) return false;
      if (statusFilter === 'OPEN_ONLY' && !isOpen(k)) return false;
      if (statusFilter === 'BREACHED' && !(isOpen(k) && ageOf(k, categories).breached)) return false;
      if (statusFilter && !['OPEN_ONLY', 'BREACHED', ''].includes(statusFilter) && k.status !== statusFilter) return false;
      if (!q) return true;
      const c = custById.get(k.customerId);
      const s = q.toLowerCase();
      return (k.description || '').toLowerCase().includes(s)
        || (k.unit || '').toLowerCase().includes(s)
        || (k.ncr || '').toLowerCase().includes(s)
        || (c && (c.name.toLowerCase().includes(s) || c.mobile.includes(s)));
    })
    .sort((a, b) => {
      const ao = isOpen(a), bo = isOpen(b);
      if (ao !== bo) return ao ? -1 : 1;
      return ageOf(b, categories).days - ageOf(a, categories).days;
    });

  const cust = edit ? custById.get(edit.customerId) : null;
  const cat = edit ? catByCode(categories, edit.categoryCode) : null;

  const submit = () => {
    const errs = validateComplaint(edit, base);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveComplaint(edit);
    setEdit(null); setErrors({});
  };

  /* Gain currently locked behind an open complaint — the number that
     makes service response a commercial conversation, not a cost one. */
  const lockedGain = base.filter((c) => c._g.code === 'OPEN_COMPLAINT').reduce((s, c) => s + c._gain, 0);
  const lockedOwners = base.filter((c) => c._g.code === 'OPEN_COMPLAINT').length;

  return (
    <>
      <Banner kind="info" icon={Wrench} className="mb-4">
        <b>Every complaint a customer maps to a category lands here.</b> While one is open, that owner is
        held out of every sales and marketing list automatically — and returns to outreach the day it is
        closed, without anybody remembering to do it.
      </Banner>

      {lockedOwners > 0 && (
        <Banner kind="warn" icon={Ban} className="mb-5">
          <b>{lockedOwners} {lockedOwners === 1 ? 'owner is' : 'owners are'} blocked by an open complaint</b>,
          holding <b>{inr(lockedGain)}</b> of unrealised gain out of reach. Closing those complaints is the
          cheapest re-investment pipeline you have.
        </Banner>
      )}

      <StatsCards
        cards={[
          { key: 'OPEN_ONLY', label: 'Open complaints', value: sum.open, tone: sum.open ? 'o' : 'g', sub: `${sum.total} logged in total`, icon: ClipboardList },
          { key: 'BREACHED', label: 'Past SLA', value: sum.breached, tone: sum.breached ? 'r' : 'g', sub: 'breached the category SLA', icon: AlertTriangle },
          { label: 'Oldest open', value: sum.oldestOpen ? `${sum.oldestOpen} days` : '—', tone: sum.oldestOpen > 30 ? 'r' : '', sub: 'ageing since raised', icon: Timer },
          { label: 'Average close', value: sum.avgClose != null ? `${sum.avgClose} days` : '—', sub: 'across closed complaints', icon: CheckCircle2 },
          { label: 'Gain behind the gate', value: inr(lockedGain), tone: lockedGain ? 'r' : 'g', sub: `${lockedOwners} owners suppressed`, icon: TrendingDown },
        ]}
        activeFilter={statusFilter}
        onCardClick={(k) => setStatusFilter(k ?? '')}
      />

      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search owner, unit, NCR or description" />
        <div className="w-full sm:w-56">
          <Select value={catFilter} onChange={setCatFilter} allowEmpty emptyLabel="All categories"
            placeholder="All categories" options={categories.map((c) => [c.code, c.name])} />
        </div>
        <div className="w-full sm:w-52">
          <Select value={statusFilter} onChange={setStatusFilter} allowEmpty={false}
            options={[
              ['OPEN_ONLY', 'Open only'], ['BREACHED', 'Past SLA'], ['', 'Everything'],
              ...STATUSES.map(([k, l]) => [k, l]),
            ]} />
        </div>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">{shown.length} shown</span>
        {mayEdit && (
          <Button variant="primary" icon={Plus} onClick={() => { setEdit(BLANK()); setErrors({}); }}>
            Log a complaint
          </Button>
        )}
      </Toolbar>

      <Card title="Complaint register" hint={`${sum.open} open · ${sum.closed} closed`} icon={Wrench} pad={false}>
        {!shown.length ? (
          <Empty
            title={complaints.length ? 'Nothing matches those filters' : 'No complaints logged'}
            icon={Wrench}
            action={mayEdit && !complaints.length && (
              <Button variant="primary" icon={Plus} onClick={() => { setEdit(BLANK()); setErrors({}); }}>
                Log the first complaint
              </Button>
            )}
          >
            {complaints.length
              ? 'Change the category or status filter to see more.'
              : 'When a customer reports a problem, log it here. It suppresses their outbound automatically and starts the SLA clock.'}
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th className="hidden sm:table-cell">Ref</Th><Th>Owner</Th>
                  <Th className="hidden lg:table-cell">Unit</Th><Th>Category</Th>
                  <Th className="hidden md:table-cell">Complaint</Th>
                  <Th className="hidden lg:table-cell">Raised</Th><Th right>Ageing</Th>
                  <Th>Status</Th><Th className="hidden lg:table-cell">With</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {shown.map((k) => {
                  const c = custById.get(k.customerId);
                  const a = ageOf(k, categories);
                  const category = catByCode(categories, k.categoryCode);
                  return (
                    <Tr key={k.id} onClick={() => c && openCustomer(c.id)}>
                      <Td className="hidden sm:table-cell">
                        <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{k.ncr || k.id}</code>
                      </Td>
                      <Td>
                        <div className="font-bold text-gray-900 dark:text-white">{c ? c.name : <em className="text-gray-400">deleted owner</em>}</div>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{c ? c.mobile : k.customerId}</div>
                      </Td>
                      <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">{k.unit || '—'}</Td>
                      <Td>
                        <div>{category ? category.name : k.categoryCode}</div>
                        {k.subCategory && <div className="text-[11px] text-gray-400 dark:text-gray-500">{k.subCategory}</div>}
                      </Td>
                      <Td className="hidden md:table-cell max-w-[240px]">
                        <span className="line-clamp-2">{k.description}</span>
                        {['High', 'Critical'].includes(k.severity) && <Badge tone="blocked" className="mt-1">{k.severity}</Badge>}
                      </Td>
                      <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400 tabular">{fmtD(k.raisedOn)}</Td>
                      <Td right>
                        {a.breached
                          ? <Badge tone="blocked">{a.days}d · {a.overBy}d late</Badge>
                          : <span className="tabular">{a.days}d<span className="text-gray-400 dark:text-gray-500"> / {a.sla}d</span></span>}
                      </Td>
                      <Td><Badge tone={STATUS_TONE[k.status] || 'neutral'}>{statusLabel(k.status)}</Badge></Td>
                      <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">
                        {k.assignedTo || (category ? category.ownerRole : '—')}
                      </Td>
                      <Td right onClick={(e) => e.stopPropagation()}>
                        {mayEdit && (
                          <div className="flex gap-1.5 justify-end">
                            <Button size="sm" variant="ghost" icon={PenLine}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEdit({ ...k, raisedOn: isoD(k.raisedOn), closedOn: isoD(k.closedOn), satisfaction: k.satisfaction ?? '' });
                                setErrors({});
                              }}>Edit</Button>
                            <DangerButton icon={Trash2} title="Delete this complaint?"
                              text="The owner's gate reopens if this was the only thing blocking them."
                              onConfirm={() => deleteComplaint(k.id)}>Delete</DangerButton>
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
      </Card>

      {edit && (
        <Drawer
          title={edit.id ? 'Edit complaint' : 'Log a complaint'}
          subtitle={edit.id ? (edit.ncr || edit.id) : 'This will suppress sales outbound to the owner until it is closed.'}
          icon={Wrench}
          size="lg"
          onClose={() => setEdit(null)}
          footer={
            <>
              <Button variant="primary" onClick={submit}>{edit.id ? 'Save changes' : 'Log complaint'}</Button>
              <Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
              <span className="flex-1" />
              {cust && OPEN_STATES.includes(edit.status) && (
                <span className="hidden sm:block text-[11px] text-gray-500 dark:text-gray-400">
                  Closes the contact gate on <b>{cust.name}</b>.
                </span>
              )}
            </>
          }
        >
          <FormGrid cols={3}>
            <Field label="Owner" error={errors.customerId} req wide>
              <Select value={edit.customerId} onChange={(v) => setEdit({ ...edit, customerId: v, unit: '' })}
                options={base.map((c) => ({ value: c.id, label: c.name, sub: `${c.mobile} · ${c._unit}` }))}
                placeholder="Choose the owner" alwaysShowSearch error={!!errors.customerId} />
            </Field>
            <Field label="Unit" hint={cust ? `${cust.units.length} on record` : 'Choose an owner first'}>
              <Select value={edit.unit} onChange={(v) => setEdit({ ...edit, unit: v })}
                options={cust ? cust.units.map((u) => [u.unit, `${u.unit} — ${u.project}`]) : []}
                placeholder="All / not unit specific" />
            </Field>
            <Field label="Category" error={errors.categoryCode} req>
              <Select value={edit.categoryCode}
                onChange={(v) => {
                  const c = catByCode(categories, v);
                  setEdit({ ...edit, categoryCode: v, subCategory: '', severity: c ? c.severity : edit.severity });
                }}
                options={categories.filter((c) => c.active !== false).map((c) => [c.code, c.name])}
                error={!!errors.categoryCode} />
            </Field>
            <Field label="Sub-category" hint={cat ? `SLA ${cat.sla} days · ${cat.ownerRole}` : ''}>
              {cat && cat.subs && cat.subs.length
                ? <Select value={edit.subCategory} onChange={(v) => setEdit({ ...edit, subCategory: v })} options={cat.subs} placeholder="Not specified" />
                : <Text value={edit.subCategory} onChange={(v) => setEdit({ ...edit, subCategory: v })} />}
            </Field>
            <Field label="Severity">
              <Select value={edit.severity} onChange={(v) => setEdit({ ...edit, severity: v })} options={SEVERITIES} allowEmpty={false} />
            </Field>
          </FormGrid>

          {cat && cat.note && <Banner kind="warn" icon={AlertTriangle}>{cat.note}</Banner>}

          <Field label="What the customer reported" error={errors.description} req
            hint="In their words. This is what gets read back to them when it is closed.">
            <TextArea rows={3} value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} error={!!errors.description} />
          </Field>

          <FormGrid cols={3}>
            <Field label="Date raised" error={errors.raisedOn} req>
              <DateInput value={edit.raisedOn} onChange={(v) => setEdit({ ...edit, raisedOn: v })} error={!!errors.raisedOn} />
            </Field>
            <Field label="Channel">
              <Select value={edit.channel} onChange={(v) => setEdit({ ...edit, channel: v })} options={CHANNELS} allowEmpty={false} />
            </Field>
            <Field label="NCR reference" hint="Your own site reference, if you use one.">
              <Text value={edit.ncr} onChange={(v) => setEdit({ ...edit, ncr: v })} />
            </Field>
            <Field label="Status" error={errors.status} req>
              <Select value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })}
                options={STATUSES.map(([k, l]) => [k, l])} allowEmpty={false} error={!!errors.status} />
            </Field>
            <Field label="Assigned to">
              <Select value={edit.assignedTo} onChange={(v) => setEdit({ ...edit, assignedTo: v })}
                options={[
                  ...(cat ? [[cat.ownerRole, `${cat.ownerRole} (default)`]] : []),
                  ...users.filter((u) => u.active).map((u) => [u.name, `${u.name} — ${u.designation || u.role}`]),
                ]}
                placeholder="Unassigned" />
            </Field>
            <Field label="Date closed" error={errors.closedOn}
              hint="Setting this stops the ageing clock and reopens outreach.">
              <DateInput value={edit.closedOn} onChange={(v) => setEdit({ ...edit, closedOn: v })} error={!!errors.closedOn} />
            </Field>
          </FormGrid>

          {!OPEN_STATES.includes(edit.status) && (
            <FormGrid cols={2}>
              <Field label="How it was resolved" wide>
                <TextArea rows={2} value={edit.resolution || ''} onChange={(v) => setEdit({ ...edit, resolution: v })} />
              </Field>
              <Field label="Customer satisfaction (1–5)">
                <Text type="number" value={edit.satisfaction} onChange={(v) => setEdit({ ...edit, satisfaction: v })} min={1} max={5} />
              </Field>
            </FormGrid>
          )}
        </Drawer>
      )}
    </>
  );
}
