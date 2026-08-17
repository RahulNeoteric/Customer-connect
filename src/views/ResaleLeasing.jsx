import { useMemo, useState } from 'react';
import {
  KeyRound, Plus, Building, TrendingUp, Coins, AlertTriangle, Trash2, PenLine, Home, Users2, DoorOpen,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import {
  Field, Text, TextArea, Select, DateInput, Check, Drawer, FormGrid, Toolbar, Button, DangerButton, SearchInput,
} from '../components/Form.jsx';
import { isoD, inr, inrF, psf, TODAY } from '../lib/core.js';
import {
  KINDS, STAGES, stage, isLive, REASONS, FURNISHING,
  validateMandate, brokerage, ageOf, askVsValuation, summarise,
} from '../lib/resale.js';
import { can } from '../lib/auth.js';

const STAGE_TONE = {
  ENQUIRY: 'neutral', MANDATE: 'neutral', LISTED: 'pending', VIEWINGS: 'pending',
  OFFER: 'pending', NEGOTIATION: 'pending', AGREEMENT: 'variance',
  CLOSED: 'success', WITHDRAWN: 'neutral', LOST: 'blocked',
};

const BLANK = () => ({
  kind: 'RESALE', customerId: '', unit: '', stage: 'ENQUIRY',
  raisedOn: isoD(TODAY), targetDate: '', closedOn: '',
  expectedPrice: '', expectedRent: '', achievedPrice: '', achievedRent: '',
  agencyId: '', agentName: '', agentMobile: '', brokeragePct: '',
  reason: '', furnishing: '', tenantName: '', leaseMonths: '', exclusive: false, notes: '',
});

export default function ResaleLeasing() {
  const { mandates, agencies, base, saveMandate, deleteMandate, saveAgency, deleteAgency, openCustomer, user } = useApp();
  const [edit, setEdit] = useState(null);
  const [agencyEdit, setAgencyEdit] = useState(null);
  const [errors, setErrors] = useState({});
  const [q, setQ] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('LIVE');

  const mayEdit = can(user, 'editMandates');
  const sum = summarise(mandates, agencies);
  const custById = useMemo(() => new Map(base.map((c) => [c.id, c])), [base]);
  const agById = useMemo(() => new Map(agencies.map((a) => [a.id, a])), [agencies]);

  const shown = mandates
    .filter((m) => {
      if (kindFilter && m.kind !== kindFilter) return false;
      if (stageFilter === 'LIVE' && !isLive(m)) return false;
      if (stageFilter === 'UNASSIGNED' && (!isLive(m) || m.agencyId)) return false;
      if (stageFilter === 'STALE' && !(isLive(m) && ageOf(m) > 120)) return false;
      if (stageFilter && !['LIVE', 'UNASSIGNED', 'STALE', ''].includes(stageFilter) && m.stage !== stageFilter) return false;
      if (!q) return true;
      const c = custById.get(m.customerId);
      const s = q.toLowerCase();
      return (m.unit || '').toLowerCase().includes(s)
        || (c && c.name.toLowerCase().includes(s))
        || ((agById.get(m.agencyId) || {}).name || '').toLowerCase().includes(s);
    })
    .sort((a, b) => {
      if (isLive(a) !== isLive(b)) return isLive(a) ? -1 : 1;
      return stage(b.stage).pct - stage(a.stage).pct || ageOf(b) - ageOf(a);
    });

  const cust = edit ? custById.get(edit.customerId) : null;
  const priceCheck = edit && cust ? askVsValuation(edit, cust) : null;

  const submit = () => {
    const errs = validateMandate(edit, base);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveMandate(edit);
    setEdit(null); setErrors({});
  };

  const exited = base.filter((c) => c.status === 'EXITED');
  const foregone = exited.reduce((s, c) => {
    const u = c.units.find((x) => x.exited);
    return s + (u && u.exitRate ? u.exitRate * u.saleable * 0.02 : 0);
  }, 0);

  const liveStages = STAGES.filter((s) => !s.terminal);

  return (
    <>
      <Banner kind="info" icon={KeyRound} className="mb-4">
        <b>The other half of the exit register.</b> An owner who wants to sell will sell — the only question
        is whether you knew about it. Capture the intent here the moment it is known, hand it to an agency by
        name, and the trade happens inside the relationship instead of behind your back.
      </Banner>

      {exited.length > 0 && (
        <Banner kind="block" icon={DoorOpen} className="mb-5">
          <b>{exited.length} {exited.length === 1 ? 'owner has' : 'owners have'} already sold without you</b>,
          worth roughly <b>{inr(foregone)}</b> in brokerage at 2%. Every one of them was a resale mandate
          nobody captured.
        </Banner>
      )}

      <StatsCards
        cards={[
          { key: 'LIVE', label: 'Live mandates', value: sum.live, sub: `${sum.resaleLive} resale · ${sum.leaseLive} lease`, icon: KeyRound },
          { label: 'Resale pipeline', value: inr(sum.pipelineValue), sub: "at owners' expected prices", icon: TrendingUp },
          { label: 'Monthly rent pipeline', value: inrF(sum.monthlyRentPipeline), sub: 'across live lease mandates', icon: Home },
          { label: 'Brokerage at stake', value: inr(sum.brokerageLive), tone: 'o', sub: `${inr(sum.brokerageEarned)} earned to date`, icon: Coins },
          { key: 'UNASSIGNED', label: 'Needs attention', value: sum.unassigned + sum.stale, tone: sum.unassigned + sum.stale ? 'r' : 'g', sub: `${sum.unassigned} unassigned · ${sum.stale} over 120 days`, icon: AlertTriangle },
        ]}
        activeFilter={stageFilter}
        onCardClick={(k) => setStageFilter(k ?? '')}
      />

      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search owner, unit or agency" />
        <div className="w-full sm:w-56">
          <Select value={kindFilter} onChange={setKindFilter} allowEmpty emptyLabel="Resale and lease"
            placeholder="Resale and lease" options={KINDS.map(([k, l]) => [k, l])} />
        </div>
        <div className="w-full sm:w-56">
          <Select value={stageFilter} onChange={setStageFilter} allowEmpty={false}
            options={[
              ['LIVE', 'Live only'], ['UNASSIGNED', 'No agency assigned'], ['STALE', 'Over 120 days'], ['', 'Everything'],
              ...STAGES.map((s) => [s.key, s.label]),
            ]} />
        </div>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">{shown.length} shown</span>
        {mayEdit && (
          <>
            <Button variant="ghost" icon={Users2}
              onClick={() => setAgencyEdit({ name: '', contact: '', mobile: '', brokeragePct: 2, leasePctOfMonth: 100, active: true, note: '' })}>
              Agencies
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => { setEdit(BLANK()); setErrors({}); }}>Add a mandate</Button>
          </>
        )}
      </Toolbar>

      <Card title="Mandate register" hint={`${sum.live} live · ${sum.closed} closed · ${sum.lost} lost`}
            icon={KeyRound} pad={false} className="mb-5">
        {!shown.length ? (
          <Empty
            title={mandates.length ? 'Nothing matches those filters' : 'No mandates yet'}
            icon={KeyRound}
            action={mayEdit && !mandates.length && (
              <Button variant="primary" icon={Plus} onClick={() => { setEdit(BLANK()); setErrors({}); }}>Capture the first one</Button>
            )}
          >
            {mandates.length
              ? 'Widen the stage filter to see closed and lost mandates.'
              : 'The moment an owner mentions selling or letting — even in passing — put it here. An enquiry you logged is a deal you can still win.'}
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th className="hidden sm:table-cell">Ref</Th><Th>Owner</Th><Th>Unit</Th>
                  <Th className="hidden md:table-cell">Type</Th><Th>Stage</Th>
                  <Th right>Expected</Th><Th right className="hidden lg:table-cell">vs valuation</Th>
                  <Th className="hidden lg:table-cell">Agency</Th>
                  <Th right className="hidden md:table-cell">Age</Th><Th right>Brokerage</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {shown.map((m) => {
                  const c = custById.get(m.customerId);
                  const st = stage(m.stage);
                  const chk = c ? askVsValuation(m, c) : null;
                  const age = ageOf(m);
                  return (
                    <Tr key={m.id} onClick={() => c && openCustomer(c.id)}>
                      <Td className="hidden sm:table-cell">
                        <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{m.id}</code>
                      </Td>
                      <Td>
                        <div className="font-bold text-gray-900 dark:text-white">{c ? c.name : <em className="text-gray-400">deleted owner</em>}</div>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{c ? c.mobile : m.customerId}</div>
                      </Td>
                      <Td>
                        {m.unit}
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{m.project}</div>
                      </Td>
                      <Td className="hidden md:table-cell">
                        <Badge tone={m.kind === 'RESALE' ? 'variance' : 'progress'}>{m.kind === 'RESALE' ? 'Resale' : 'Lease'}</Badge>
                      </Td>
                      <Td className="min-w-[150px]">
                        <div className="flex gap-0.5 mb-1.5">
                          {liveStages.map((s) => (
                            <i key={s.key} className={`h-1 flex-1 rounded-sm block
                              ${s.pct < st.pct ? 'bg-green-500' : s.pct === st.pct ? 'theme-bg' : 'bg-gray-200 dark:bg-gray-600'}`} />
                          ))}
                        </div>
                        <Badge tone={STAGE_TONE[m.stage] || 'neutral'}>{st.label}</Badge>
                      </Td>
                      <Td right className="tabular">
                        {m.kind === 'RESALE'
                          ? inr(m.achievedPrice || m.expectedPrice || 0)
                          : `${inrF(m.achievedRent || m.expectedRent || 0)}/mo`}
                        {(m.achievedPrice || m.achievedRent) ? <div className="text-[11px] text-gray-400 dark:text-gray-500">achieved</div> : null}
                      </Td>
                      <Td right className="hidden lg:table-cell">
                        {chk
                          ? <Badge tone={chk.over ? 'blocked' : chk.under ? 'pending' : 'success'}>
                              {chk.delta > 0 ? '+' : ''}{chk.delta.toFixed(0)}%
                            </Badge>
                          : <span className="text-gray-400 dark:text-gray-500">—</span>}
                      </Td>
                      <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">
                        {m.agencyId
                          ? <>{(agById.get(m.agencyId) || {}).name}{m.agentName && <div className="text-[11px]">{m.agentName}</div>}</>
                          : isLive(m) ? <Badge tone="blocked">Unassigned</Badge> : '—'}
                      </Td>
                      <Td right className="hidden md:table-cell">
                        {isLive(m) && age > 120 ? <Badge tone="pending">{age}d</Badge> : <span className="tabular">{age}d</span>}
                      </Td>
                      <Td right className="tabular">{inr(brokerage(m, agencies))}</Td>
                      <Td right onClick={(e) => e.stopPropagation()}>
                        {mayEdit && (
                          <div className="flex gap-1.5 justify-end">
                            <Button size="sm" variant="ghost" icon={PenLine}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEdit({
                                  ...m,
                                  raisedOn: isoD(m.raisedOn), targetDate: isoD(m.targetDate), closedOn: isoD(m.closedOn),
                                  expectedPrice: m.expectedPrice ?? '', expectedRent: m.expectedRent ?? '',
                                  achievedPrice: m.achievedPrice ?? '', achievedRent: m.achievedRent ?? '',
                                  brokeragePct: m.brokeragePct ?? '', leaseMonths: m.leaseMonths ?? '',
                                });
                                setErrors({});
                              }}>Edit</Button>
                            <DangerButton icon={Trash2} title="Delete this mandate?"
                              text="The intent and its history are removed."
                              onConfirm={() => deleteMandate(m.id)}>Delete</DangerButton>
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

      <Card title="Agencies" hint={`${agencies.filter((a) => a.active !== false).length} active`} icon={Users2} pad={false}>
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Agency</Th><Th className="hidden md:table-cell">Contact</Th>
                <Th right>Resale brokerage</Th><Th right className="hidden sm:table-cell">Lease brokerage</Th>
                <Th right>Live</Th><Th right className="hidden sm:table-cell">Closed</Th><Th right>Actions</Th>
              </tr>
            </THead>
            <TBody>
              {agencies.map((a) => {
                const mine = mandates.filter((m) => m.agencyId === a.id);
                return (
                  <Tr key={a.id}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">{a.name}</div>
                      {a.note && <div className="text-[11px] text-gray-400 dark:text-gray-500">{a.note}</div>}
                      {a.active === false && <Badge tone="neutral" className="mt-1">Inactive</Badge>}
                    </Td>
                    <Td className="hidden md:table-cell text-gray-500 dark:text-gray-400">
                      {a.contact}{a.mobile && <div className="text-[11px]">{a.mobile}</div>}
                    </Td>
                    <Td right className="tabular">{a.brokeragePct}%</Td>
                    <Td right className="hidden sm:table-cell tabular">{a.leasePctOfMonth}% of a month</Td>
                    <Td right className="tabular">{mine.filter(isLive).length}</Td>
                    <Td right className="hidden sm:table-cell tabular">{mine.filter((m) => m.stage === 'CLOSED').length}</Td>
                    <Td right>
                      {mayEdit && (
                        <div className="flex gap-1.5 justify-end">
                          <Button size="sm" variant="ghost" icon={PenLine} onClick={() => setAgencyEdit({ ...a })}>Edit</Button>
                          {!mine.length && (
                            <DangerButton icon={Trash2} title={`Delete ${a.name}?`}
                              text="No mandates are assigned to them."
                              onConfirm={() => deleteAgency(a.id)}>Delete</DangerButton>
                          )}
                        </div>
                      )}
                    </Td>
                  </Tr>
                );
              })}
              {!agencies.length && (
                <Tr>
                  <Td colSpan={7} className="text-center text-gray-400 dark:text-gray-500 py-6">
                    No agencies yet. Add one before moving a mandate past enquiry.
                  </Td>
                </Tr>
              )}
            </TBody>
          </Table>
        </TableWrap>
      </Card>

      {edit && (
        <Drawer
          title={edit.id ? 'Edit mandate' : 'Capture a resale or lease intent'}
          subtitle={edit.id ? edit.id : 'Log it even if it is only a conversation. An enquiry on record is a deal you can still win.'}
          icon={KeyRound}
          size="lg"
          onClose={() => setEdit(null)}
          footer={
            <>
              <Button variant="primary" onClick={submit}>{edit.id ? 'Save changes' : 'Create mandate'}</Button>
              <Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
              <span className="flex-1" />
              <span className="hidden sm:block text-[11px] text-gray-500 dark:text-gray-400">
                Brokerage: <b className="text-gray-800 dark:text-gray-100">{inr(brokerage(edit, agencies))}</b>
              </span>
            </>
          }
        >
          <FormGrid cols={3}>
            <Field label="Type" error={errors.kind} req>
              <Select value={edit.kind} onChange={(v) => setEdit({ ...edit, kind: v })}
                options={KINDS.map(([k, l]) => [k, l])} allowEmpty={false} />
            </Field>
            <Field label="Owner" error={errors.customerId} req wide>
              <Select value={edit.customerId}
                onChange={(v) => setEdit({ ...edit, customerId: v, unit: '', project: '' })}
                options={base.map((c) => ({ value: c.id, label: c.name, sub: `${c.mobile} · ${c._unit}` }))}
                placeholder="Choose the owner" alwaysShowSearch error={!!errors.customerId} />
            </Field>
            <Field label="Unit" error={errors.unit} req>
              <Select value={edit.unit}
                onChange={(v) => {
                  const u = cust && cust.units.find((x) => x.unit === v);
                  setEdit({ ...edit, unit: v, project: u ? u.project : '' });
                }}
                options={cust ? cust.units.filter((u) => !u.exited).map((u) => [u.unit, `${u.unit} — ${u.project} — ${u.saleable} sq.ft.`]) : []}
                placeholder={cust ? 'Choose the unit' : 'Choose an owner first'} error={!!errors.unit} />
            </Field>
            <Field label="Stage" req>
              <Select value={edit.stage} onChange={(v) => setEdit({ ...edit, stage: v })}
                options={STAGES.map((s) => [s.key, s.label])} allowEmpty={false} />
            </Field>
            <Field label="Intent captured on" error={errors.raisedOn} req>
              <DateInput value={edit.raisedOn} onChange={(v) => setEdit({ ...edit, raisedOn: v })} error={!!errors.raisedOn} />
            </Field>
          </FormGrid>

          {edit.kind === 'RESALE' ? (
            <FormGrid cols={3}>
              <Field label="Owner's expected price" error={errors.expectedPrice} req hint="Total, not per sq.ft.">
                <Text type="number" value={edit.expectedPrice} onChange={(v) => setEdit({ ...edit, expectedPrice: v })} error={!!errors.expectedPrice} />
              </Field>
              <Field label="Achieved price" error={errors.achievedPrice} hint="Fill in when it closes.">
                <Text type="number" value={edit.achievedPrice} onChange={(v) => setEdit({ ...edit, achievedPrice: v })} error={!!errors.achievedPrice} />
              </Field>
              <Field label="Why they are selling">
                <Select value={edit.reason} onChange={(v) => setEdit({ ...edit, reason: v })} options={REASONS} />
              </Field>
            </FormGrid>
          ) : (
            <FormGrid cols={3}>
              <Field label="Expected monthly rent" error={errors.expectedRent} req>
                <Text type="number" value={edit.expectedRent} onChange={(v) => setEdit({ ...edit, expectedRent: v })} error={!!errors.expectedRent} />
              </Field>
              <Field label="Achieved monthly rent" error={errors.achievedRent}>
                <Text type="number" value={edit.achievedRent} onChange={(v) => setEdit({ ...edit, achievedRent: v })} error={!!errors.achievedRent} />
              </Field>
              <Field label="Furnishing">
                <Select value={edit.furnishing} onChange={(v) => setEdit({ ...edit, furnishing: v })} options={FURNISHING} />
              </Field>
              <Field label="Lease term (months)">
                <Text type="number" value={edit.leaseMonths} onChange={(v) => setEdit({ ...edit, leaseMonths: v })} />
              </Field>
              <Field label="Tenant name" hint="Once agreed.">
                <Text value={edit.tenantName} onChange={(v) => setEdit({ ...edit, tenantName: v })} />
              </Field>
            </FormGrid>
          )}

          {priceCheck && (
            <Banner kind={priceCheck.over ? 'warn' : priceCheck.under ? 'info' : 'good'} icon={Building}>
              The valuation note puts this unit at <b>{inr(priceCheck.fair)}</b> ({psf(priceCheck.rate)}/sq.ft.).
              The owner is asking <b>{priceCheck.delta > 0 ? '+' : ''}{priceCheck.delta.toFixed(0)}%</b> against that.
              {priceCheck.over && ' An ask this far over the comparable is the single most common reason a mandate sits unsold for a year. Have the conversation now, not in month nine.'}
              {priceCheck.under && ' That is below the comparable — check they are not being rushed into a bad trade.'}
            </Banner>
          )}

          <FormGrid cols={3}>
            <Field label="Agency" error={errors.agencyId} hint="Required from the Listed stage onwards.">
              <Select value={edit.agencyId} onChange={(v) => setEdit({ ...edit, agencyId: v })}
                options={agencies.filter((a) => a.active !== false).map((a) => [a.id, a.name])}
                placeholder="Not yet assigned" error={!!errors.agencyId} />
            </Field>
            <Field label="Agent name">
              <Text value={edit.agentName} onChange={(v) => setEdit({ ...edit, agentName: v })} />
            </Field>
            <Field label="Agent mobile">
              <Text value={edit.agentMobile} onChange={(v) => setEdit({ ...edit, agentMobile: v })} />
            </Field>
            <Field label="Brokerage %"
              hint={edit.kind === 'LEASE' ? '% of one month’s rent. Blank uses the agency default.' : '% of the sale price. Blank uses the agency default.'}>
              <Text type="number" value={edit.brokeragePct} onChange={(v) => setEdit({ ...edit, brokeragePct: v })} />
            </Field>
            <Field label="Target close date" error={errors.targetDate}>
              <DateInput value={edit.targetDate} onChange={(v) => setEdit({ ...edit, targetDate: v })} error={!!errors.targetDate} />
            </Field>
            <Field label="Closed on" error={errors.closedOn} hint="Required once closed, withdrawn or lost.">
              <DateInput value={edit.closedOn} onChange={(v) => setEdit({ ...edit, closedOn: v })} error={!!errors.closedOn} />
            </Field>
          </FormGrid>

          <Check checked={edit.exclusive} onChange={(v) => setEdit({ ...edit, exclusive: v })}
            label="Exclusive mandate" hint="This agency only." />

          <Field label="Notes">
            <TextArea rows={2} value={edit.notes} onChange={(v) => setEdit({ ...edit, notes: v })} />
          </Field>
        </Drawer>
      )}

      {agencyEdit && (
        <Drawer
          title={agencyEdit.id ? 'Edit agency' : 'Add an agency'}
          icon={Users2}
          onClose={() => setAgencyEdit(null)}
          footer={
            <>
              <Button variant="primary" onClick={() => {
                if (!agencyEdit.name || agencyEdit.name.trim().length < 3) { setErrors({ agName: 'Name the agency.' }); return; }
                saveAgency({ ...agencyEdit, brokeragePct: +agencyEdit.brokeragePct || 0, leasePctOfMonth: +agencyEdit.leasePctOfMonth || 0 });
                setAgencyEdit(null); setErrors({});
              }}>Save</Button>
              <Button variant="secondary" onClick={() => setAgencyEdit(null)}>Cancel</Button>
            </>
          }
        >
          <FormGrid cols={2}>
            <Field label="Agency name" error={errors.agName} req wide>
              <Text value={agencyEdit.name} onChange={(v) => setAgencyEdit({ ...agencyEdit, name: v })} error={!!errors.agName} />
            </Field>
            <Field label="Contact person">
              <Text value={agencyEdit.contact} onChange={(v) => setAgencyEdit({ ...agencyEdit, contact: v })} />
            </Field>
            <Field label="Mobile">
              <Text value={agencyEdit.mobile} onChange={(v) => setAgencyEdit({ ...agencyEdit, mobile: v })} />
            </Field>
            <Field label="Resale brokerage %" hint="Of the sale price.">
              <Text type="number" value={agencyEdit.brokeragePct} onChange={(v) => setAgencyEdit({ ...agencyEdit, brokeragePct: v })} />
            </Field>
            <Field label="Lease brokerage %" hint="Of one month's rent. 100 means one month.">
              <Text type="number" value={agencyEdit.leasePctOfMonth} onChange={(v) => setAgencyEdit({ ...agencyEdit, leasePctOfMonth: v })} />
            </Field>
            <Field label="Note" wide>
              <Text value={agencyEdit.note} onChange={(v) => setAgencyEdit({ ...agencyEdit, note: v })} />
            </Field>
          </FormGrid>
          <Check checked={agencyEdit.active !== false} onChange={(v) => setAgencyEdit({ ...agencyEdit, active: v })}
            label="Active" hint="Can be assigned new mandates." />
        </Drawer>
      )}
    </>
  );
}
