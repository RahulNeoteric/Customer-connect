import { useState } from 'react';
import {
  Building2, Plus, Scale, AlertTriangle, TrendingUp, Layers, Trash2, PenLine, FileSignature,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import {
  Field, Text, Select, DateInput, Check, Drawer, FormGrid, Toolbar, Button, DangerButton,
} from '../components/Form.jsx';
import { D, fmtD, isoD, psf, inr, daysTo, TODAY, VAL_STALE_DAYS, ENTITIES } from '../lib/core.js';
import { can } from '../lib/auth.js';

const BLANK = {
  code: '', name: '', entity: '', launch: new Date().getFullYear(),
  lr: '', ask: '', resale: '', circle: '',
  noted: isoD(TODAY), by: 'Finance — Head of Accounts', basis: '', active: true,
};

export default function ProjectMaster() {
  const { projects, saveProject, deleteProject, renoteValuation, base, user } = useApp();
  const [edit, setEdit] = useState(null);
  const [renote, setRenote] = useState(null);
  const [errors, setErrors] = useState({});
  const [newEntity, setNewEntity] = useState('');

  const mayEdit = can(user, 'editMasters');
  const mayValue = can(user, 'editValuation');

  const usage = (p) => base.filter((c) => c.units.some((u) => u.project === p.name)).length;
  const stale = projects.filter((p) => daysTo(p.noted) < -VAL_STALE_DAYS);

  const validate = (d) => {
    const e = {};
    const code = (d.code || '').toUpperCase();
    if (!/^[A-Z0-9]{2,6}$/.test(code)) e.code = 'Two to six letters or digits. It prefixes every unit number.';
    else if (projects.some((p) => p.code === code && p.id !== d.id)) e.code = 'That code is already in use.';
    if (!d.name || d.name.trim().length < 3) e.name = 'Project name is required.';
    else if (projects.some((p) => p.name.toLowerCase() === d.name.trim().toLowerCase() && p.id !== d.id)) {
      e.name = 'A project with that name already exists.';
    }
    if (!d.entity) e.entity = 'Which legal entity books these sales?';
    const y = +d.launch;
    if (!y || y < 1970 || y > TODAY.getFullYear() + 5) e.launch = 'Launch year looks wrong.';
    if (!(+d.resale > 0)) e.resale = 'Resale rate is required — it is what values the portfolio.';
    if (!(+d.circle > 0)) e.circle = 'Circle rate is required — it is the floor under every valuation.';
    if (+d.resale > 0 && +d.circle > 0 && +d.circle > +d.resale) {
      e.circle = 'Circle rate is above the resale rate. Possible but unusual — check it, because valuation takes the higher of the two.';
    }
    if (!d.noted) e.noted = 'A valuation without a date cannot be aged, so it cannot be trusted.';
    else if (D(d.noted) > TODAY) e.noted = 'The note date is in the future.';
    return e;
  };

  const submit = () => {
    const errs = validate(edit);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveProject({
      ...edit,
      code: edit.code.toUpperCase(), name: edit.name.trim(),
      launch: +edit.launch, lr: +edit.lr || 0, ask: +edit.ask || 0,
      resale: +edit.resale, circle: +edit.circle,
    });
    setEdit(null); setErrors({}); setNewEntity('');
  };

  const submitRenote = () => {
    const e = {};
    if (!(+renote.resale > 0)) e.resale = 'Resale rate is required.';
    if (!(+renote.circle > 0)) e.circle = 'Circle rate is required.';
    if (!renote.noted) e.noted = 'Date the note was signed.';
    else if (D(renote.noted) > TODAY) e.noted = 'That date is in the future.';
    if (!renote.basis || renote.basis.trim().length < 8) {
      e.basis = 'State the evidence. "6 registered resales, Towers A–C, Apr–Jun 2026" is a basis; "market rate" is not.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    renoteValuation(renote.id, renote);
    setRenote(null); setErrors({});
  };

  return (
    <>
      <Banner kind="info" icon={Scale} className="mb-4">
        <b>This is the master every valuation hangs off.</b> A unit is valued at the higher of the project's
        resale rate and its circle rate, never at the ask price. When a note here goes past {VAL_STALE_DAYS} days,
        every owner in that project is held out of all outreach automatically — which is the point: a gain
        figure computed on stale evidence must not reach a customer.
      </Banner>

      {stale.length > 0 && (
        <Banner kind="block" icon={AlertTriangle} className="mb-5">
          <b>{stale.length} valuation {stale.length === 1 ? 'note is' : 'notes are'} out of date.</b>{' '}
          {stale.map((p) => p.name).join(', ')} — every owner in {stale.length === 1 ? 'that project' : 'those projects'} is
          currently blocked from outreach. Re-note the valuation to release them.
        </Banner>
      )}

      <StatsCards
        cards={[
          { label: 'Projects', value: projects.length, sub: `${projects.filter((p) => p.active !== false).length} active`, icon: Building2 },
          { label: 'Entities', value: ENTITIES.length, sub: ENTITIES.join(' · ') || 'none yet', icon: Layers },
          { label: 'Units on record', value: base.reduce((s, c) => s + c.units.length, 0), sub: 'across every project', icon: Building2 },
          { label: 'Valuation notes stale', value: stale.length, tone: stale.length ? 'r' : 'g', sub: `older than ${VAL_STALE_DAYS} days`, icon: AlertTriangle },
          { label: 'Base value', value: inr(base.reduce((s, c) => s + c._value, 0)), sub: 'at the current notes', icon: TrendingUp },
        ]}
      />

      <Toolbar>
        <span className="flex-1" />
        {mayEdit && (
          <Button variant="primary" icon={Plus}
            onClick={() => { setEdit({ ...BLANK, entity: ENTITIES[0] || '' }); setErrors({}); }}>
            Add a project
          </Button>
        )}
      </Toolbar>

      <Card title="Project master" hint={`${projects.length} projects`} icon={Building2} pad={false}>
        {!projects.length ? (
          <Empty
            title="No projects yet"
            icon={Building2}
            action={mayEdit && <Button variant="primary" icon={Plus} onClick={() => setEdit({ ...BLANK })}>Add the first project</Button>}
          >
            Nothing can be imported until at least one project exists — a customer row naming a project that
            is not in this master is rejected rather than guessed at.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Code</Th><Th>Project</Th><Th className="hidden md:table-cell">Entity</Th>
                  <Th right className="hidden lg:table-cell">Launch</Th>
                  <Th right className="hidden lg:table-cell">Ask</Th><Th right>Resale</Th><Th right>Circle</Th>
                  <Th right>Valuing at</Th><Th>Noted</Th>
                  <Th right className="hidden sm:table-cell">Owners</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {projects.map((p) => {
                  const isStale = daysTo(p.noted) < -VAL_STALE_DAYS;
                  const age = -daysTo(p.noted);
                  return (
                    <Tr key={p.id}>
                      <Td>
                        <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{p.code}</code>
                      </Td>
                      <Td>
                        <div className="font-bold text-gray-900 dark:text-white">{p.name}</div>
                        {p.active === false && <Badge tone="neutral" className="mt-1">Inactive</Badge>}
                      </Td>
                      <Td className="hidden md:table-cell text-gray-500 dark:text-gray-400">{p.entity}</Td>
                      <Td right className="hidden lg:table-cell tabular">{p.launch}</Td>
                      <Td right className="hidden lg:table-cell tabular text-gray-400 dark:text-gray-500">{psf(p.ask)}</Td>
                      <Td right className="tabular">{psf(p.resale)}</Td>
                      <Td right className="tabular">{psf(p.circle)}</Td>
                      <Td right><b className="tabular text-gray-900 dark:text-white">{psf(Math.max(p.resale, p.circle))}</b></Td>
                      <Td>
                        <div className="tabular">{fmtD(p.noted)}</div>
                        {isStale
                          ? <Badge tone="blocked" className="mt-1">{age}d — stale</Badge>
                          : <div className="text-[11px] text-gray-400 dark:text-gray-500">{age} days old</div>}
                      </Td>
                      <Td right className="hidden sm:table-cell tabular">{usage(p)}</Td>
                      <Td right>
                        <div className="flex gap-1.5 justify-end">
                          {mayValue && (
                            <Button size="sm" variant="ghost" icon={FileSignature}
                              onClick={() => {
                                setRenote({ id: p.id, name: p.name, resale: p.resale, circle: p.circle, ask: p.ask, noted: isoD(TODAY), basis: '', by: p.by });
                                setErrors({});
                              }}>Re-note</Button>
                          )}
                          {mayEdit && (
                            <Button size="sm" variant="ghost" icon={PenLine}
                              onClick={() => { setEdit({ ...p, noted: isoD(p.noted) }); setErrors({}); }}>Edit</Button>
                          )}
                          {mayEdit && usage(p) === 0 && (
                            <DangerButton icon={Trash2} title={`Delete ${p.name}?`}
                              text="No owners hold a unit in this project, so nothing will be orphaned."
                              onConfirm={() => deleteProject(p.id)}>Delete</DangerButton>
                          )}
                        </div>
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
            A project holding owners cannot be deleted — the units would lose the note they are valued
            against. Mark it inactive instead: it disappears from the pickers and stays valid for the records
            that already reference it.
          </p>
        </div>
      </Card>

      {edit && (
        <Drawer
          title={edit.id ? 'Edit project' : 'Add a project'}
          subtitle={edit.id ? edit.name : 'The code prefixes every unit number in this project.'}
          icon={Building2}
          size="lg"
          onClose={() => { setEdit(null); setNewEntity(''); }}
          footer={
            <>
              <Button variant="primary" onClick={submit}>{edit.id ? 'Save changes' : 'Create project'}</Button>
              <Button variant="secondary" onClick={() => { setEdit(null); setNewEntity(''); }}>Cancel</Button>
            </>
          }
        >
          <FormGrid cols={2}>
            <Field label="Project code" error={errors.code} req hint="e.g. GC">
              <Text value={edit.code} onChange={(v) => setEdit({ ...edit, code: v.toUpperCase() })} maxLength={6} error={!!errors.code} />
            </Field>
            <Field label="Project name" error={errors.name} req>
              <Text value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={!!errors.name} />
            </Field>
            <Field label="Entity" error={errors.entity} req>
              <Select value={edit.entity} onChange={(v) => setEdit({ ...edit, entity: v })}
                options={[...new Set([...ENTITIES, ...(edit.entity ? [edit.entity] : [])])]} error={!!errors.entity} />
            </Field>
            <Field label="Or add a new entity" hint="Type a name and press Add.">
              <div className="flex gap-2">
                <Text value={newEntity} onChange={setNewEntity} placeholder="New entity name" />
                <Button variant="ghost" onClick={() => { if (newEntity.trim()) { setEdit({ ...edit, entity: newEntity.trim() }); setNewEntity(''); } }}>Add</Button>
              </div>
            </Field>
            <Field label="Launch year" error={errors.launch} req>
              <Text type="number" value={edit.launch} onChange={(v) => setEdit({ ...edit, launch: v })} error={!!errors.launch} />
            </Field>
            <Field label="Launch rate per sq.ft." hint="What it originally sold at.">
              <Text type="number" value={edit.lr} onChange={(v) => setEdit({ ...edit, lr: v })} />
            </Field>
            <Field label="Current ask per sq.ft." hint="Reference only — never used to value a portfolio.">
              <Text type="number" value={edit.ask} onChange={(v) => setEdit({ ...edit, ask: v })} />
            </Field>
            <Field label="Resale rate per sq.ft." error={errors.resale} req hint="Evidence-led, from registered resales.">
              <Text type="number" value={edit.resale} onChange={(v) => setEdit({ ...edit, resale: v })} error={!!errors.resale} />
            </Field>
            <Field label="Circle rate per sq.ft." error={errors.circle} req hint="The government floor.">
              <Text type="number" value={edit.circle} onChange={(v) => setEdit({ ...edit, circle: v })} error={!!errors.circle} />
            </Field>
            <Field label="Valuation noted on" error={errors.noted} req>
              <DateInput value={edit.noted} onChange={(v) => setEdit({ ...edit, noted: v })} error={!!errors.noted} />
            </Field>
            <Field label="Noted by" wide>
              <Text value={edit.by} onChange={(v) => setEdit({ ...edit, by: v })} />
            </Field>
            <Field label="Basis — the evidence behind the number" wide error={errors.basis}>
              <Text value={edit.basis} onChange={(v) => setEdit({ ...edit, basis: v })}
                placeholder="6 registered resales, Towers A–C, Apr–Jun 2026" />
            </Field>
            <Field wide>
              <Check checked={edit.active !== false} onChange={(v) => setEdit({ ...edit, active: v })}
                label="Active" hint="Appears in pickers and import validation." />
            </Field>
          </FormGrid>

          {+edit.resale > 0 && +edit.circle > 0 && (
            <Banner kind="ok" icon={Scale}>
              Units in this project will be valued at <b>{psf(Math.max(+edit.resale, +edit.circle))}</b> per sq.ft. —
              the higher of resale and circle.
              {+edit.ask > 0 && ` The ask of ${psf(+edit.ask)} is recorded but deliberately not used.`}
            </Banner>
          )}
        </Drawer>
      )}

      {renote && (
        <Drawer
          title="Re-note the valuation"
          subtitle={renote.name}
          icon={FileSignature}
          onClose={() => setRenote(null)}
          footer={
            <>
              <Button variant="primary" onClick={submitRenote}>Sign and apply</Button>
              <Button variant="secondary" onClick={() => setRenote(null)}>Cancel</Button>
            </>
          }
        >
          <Banner kind="warn" icon={AlertTriangle}>
            This rewrites the valuation snapshot on <b>every live unit</b> in {renote.name} and changes the
            gain shown on their statements. It is recorded in the audit trail with your name against it.
          </Banner>
          <FormGrid cols={2}>
            <Field label="Resale rate per sq.ft." error={errors.resale} req>
              <Text type="number" value={renote.resale} onChange={(v) => setRenote({ ...renote, resale: v })} error={!!errors.resale} />
            </Field>
            <Field label="Circle rate per sq.ft." error={errors.circle} req>
              <Text type="number" value={renote.circle} onChange={(v) => setRenote({ ...renote, circle: v })} error={!!errors.circle} />
            </Field>
            <Field label="Ask per sq.ft." hint="Optional. Reference only.">
              <Text type="number" value={renote.ask} onChange={(v) => setRenote({ ...renote, ask: v })} />
            </Field>
            <Field label="Noted on" error={errors.noted} req>
              <DateInput value={renote.noted} onChange={(v) => setRenote({ ...renote, noted: v })} error={!!errors.noted} />
            </Field>
            <Field label="Noted by" wide>
              <Text value={renote.by} onChange={(v) => setRenote({ ...renote, by: v })} />
            </Field>
            <Field label="Basis" wide error={errors.basis} req
              hint="Name the transactions. This is the sentence you would have to defend to a customer who disputes their gain figure.">
              <Text value={renote.basis} onChange={(v) => setRenote({ ...renote, basis: v })}
                placeholder="4 registered resales, Block A, Apr–Jun 2026" error={!!errors.basis} />
            </Field>
          </FormGrid>
        </Drawer>
      )}
    </>
  );
}
