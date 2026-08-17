import { useState } from 'react';
import { UserPlus, UserCog, Users2, Home, Landmark, ShieldCheck, MapPin, Activity, Trash2, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Banner, Badge } from '../components/Ui.jsx';
import {
  Field, Text, Select, DateInput, Check, Drawer, FormGrid, Section, Button, IconButton,
} from '../components/Form.jsx';
import { D, PROJECTS, inrF, psf, annivIn, isoD } from '../lib/core.js';
import { FORM_SECTIONS, EMPTY_DRAFT, SAMPLE_DRAFT, validateDraft, customerToDraft } from '../lib/intake.js';

const SECTION_ICON = {
  Identity: UserCog,
  'The family — this is what drives every occasion': Users2,
  'Address & profile': MapPin,
  'The unit': Home,
  Loan: Landmark,
  'Consent — DPDP': ShieldCheck,
};

const REQUIRED = ['name', 'pan', 'mobile', 'project', 'unit', 'saleable', 'rate', 'consideration', 'paid', 'bookDate', 'regDate'];

/* The add / edit form for one owner, as a right-side drawer. */
export default function CustomerEditor({ id, onClose }) {
  const { base, addCustomer, updateCustomer, openCustomer, byId } = useApp();
  const isNew = id === 'new';
  const existing = isNew ? null : byId(id);

  const [draft, setDraft] = useState(() => (existing ? customerToDraft(existing) : EMPTY_DRAFT()));
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);

  const set = (k) => (v) => { setDraft((d) => ({ ...d, [k]: v })); setDirty(true); };

  const submit = () => {
    const errs = validateDraft(draft, base, isNew ? null : id);
    setErrors(errs);
    if (Object.keys(errs).length) {
      /* jump to the first bad field so a 40-field form does not hide
         the one thing that is wrong */
      requestAnimationFrame(() => {
        const first = document.querySelector('[data-bad="1"]');
        if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
      return;
    }
    if (isNew) {
      const c = addCustomer(draft);
      onClose();
      if (c) openCustomer(c.id);
    } else {
      updateCustomer(id, draft);
      onClose();
    }
  };

  /* live reconciliation feedback while they type, so the error shows
     before they press save */
  const sa = +draft.saleable, rt = +draft.rate, dc = +draft.discount || 0, co = +draft.consideration;
  const computed = sa > 0 && rt > 0 ? rt * sa - dc : null;
  const reconciles = computed != null && co > 0 && Math.abs(computed - co) < 1;

  const renderField = ([k, label, type, opts]) => {
    if (type === 'check') {
      return (
        <Field key={k} className="mb-2">
          <Check checked={draft[k]} onChange={set(k)} label={label} />
        </Field>
      );
    }
    const err = errors[k];
    return (
      <div key={k} data-bad={err ? '1' : undefined}>
        <Field
          label={label}
          error={err}
          req={REQUIRED.includes(k)}
          hint={k === 'regDate' ? 'Mandatory. This is what arms the House anniversary.' : undefined}
        >
          {type === 'select' ? (
            <Select value={draft[k]} onChange={set(k)} options={opts ? opts() : []}
                    allowEmpty={k !== 'salutation'} error={!!err} />
          ) : type === 'date' ? (
            <DateInput value={draft[k]} onChange={set(k)} error={!!err} />
          ) : (
            <Text type={type} value={draft[k]} onChange={set(k)} error={!!err} />
          )}
        </Field>
      </div>
    );
  };

  return (
    <Drawer
      title={isNew ? 'Add an owner' : 'Edit owner'}
      subtitle={isNew ? 'Validated on save. Nothing is adjusted to make it fit.' : `${existing ? existing.name : ''} · ${id}`}
      icon={isNew ? UserPlus : UserCog}
      size="xl"
      guard={dirty}
      onClose={onClose}
      footer={
        <>
          <Button variant="primary" onClick={submit}>{isNew ? 'Validate and add' : 'Save changes'}</Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {isNew && (
            <Button variant="ghost" icon={Sparkles}
                    onClick={() => { setDraft(SAMPLE_DRAFT()); setErrors({}); setDirty(true); }}>
              Fill with a sample
            </Button>
          )}
          <span className="flex-1" />
          {computed != null && (
            <span className="hidden sm:flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
              rate × area − discount = <b className="text-gray-800 dark:text-gray-100 tabular">{inrF(computed)}</b>
              {co > 0 && (reconciles
                ? <Badge tone="success">reconciles</Badge>
                : <Badge tone="blocked">off by {inrF(Math.abs(computed - co))}</Badge>)}
            </span>
          )}
        </>
      }
    >
      {!PROJECTS.length && (
        <Banner kind="block" icon={Home}>
          There are no projects in the Project Master yet. Add one first — a unit has to be attached to a
          project to be valued at all.
        </Banner>
      )}

      {FORM_SECTIONS.map((sec) => (
        <Section key={sec.title} title={sec.title} hint={sec.hint} icon={SECTION_ICON[sec.title]}>
          <FormGrid cols={3}>{sec.fields.map(renderField)}</FormGrid>

          {sec.title.startsWith('The family') && (
            <Field label="Children" hint="Each child's birthday becomes a dated reason to make contact.">
              {(draft.children || []).map((k, i) => (
                <div key={i} className="flex gap-2 mb-2 items-start">
                  <div className="flex-1 min-w-0">
                    <Text value={k.n || ''} placeholder="Name"
                      onChange={(v) => { setDirty(true); setDraft((d) => ({ ...d, children: d.children.map((x, j) => (j === i ? { ...x, n: v } : x)) })); }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <DateInput value={k.dob || ''}
                      onChange={(v) => { setDirty(true); setDraft((d) => ({ ...d, children: d.children.map((x, j) => (j === i ? { ...x, dob: v } : x)) })); }} />
                  </div>
                  <IconButton
                    icon={Trash2}
                    label="Remove child"
                    className="mt-1 hover:text-red-500"
                    onClick={() => { setDirty(true); setDraft((d) => ({ ...d, children: d.children.filter((_, j) => j !== i) })); }}
                  />
                </div>
              ))}
              {errors.child0 && <p className="text-xs text-red-500 mt-1">{errors.child0}</p>}
              <Button size="sm" variant="ghost" icon={Plus}
                onClick={() => { setDirty(true); setDraft((d) => ({ ...d, children: [...(d.children || []), { n: '', dob: '' }] })); }}>
                Add a child
              </Button>
            </Field>
          )}

          {sec.title === 'The unit' && draft.project && (() => {
            const p = PROJECTS.find((x) => x.name === draft.project);
            if (!p || !sa) return null;
            const rate = Math.max(p.resale, p.circle);
            const value = rate * sa;
            const gain = co > 0 ? value - co : null;
            return (
              <Banner kind={gain != null && gain < 0 ? 'warn' : 'ok'} icon={Home}>
                At the current note for {p.name} ({psf(rate)}/sq.ft., dated {isoD(p.noted)}), this unit is
                worth <b>{inrF(value)}</b>
                {gain != null && <> — a {gain >= 0 ? 'gain' : 'shortfall'} of <b>{inrF(Math.abs(gain))}</b> against the consideration.</>}
                {draft.regDate && <> The House anniversary falls in <b>{annivIn(D(draft.regDate))} days</b>.</>}
              </Banner>
            );
          })()}
        </Section>
      ))}

      <Section title="Status and service" icon={Activity}>
        <FormGrid cols={3}>
          <Field label="Owner status">
            <Select value={draft.status} onChange={set('status')} allowEmpty={false}
              options={[
                ['ACTIVE', 'Active owner'],
                ['EXITED', 'Exited — no longer an owner'],
                ['TRANSFER_IN_PROGRESS', 'Transfer in progress'],
                ['DECEASED', 'Deceased — transfer pending'],
              ]} />
          </Field>
          <Field label="NPS score (0–10)">
            <Text type="number" value={draft.nps} onChange={set('nps')} min={0} max={10} />
          </Field>
          <Field label="Site visits">
            <Text type="number" value={draft.siteVisits} onChange={set('siteVisits')} />
          </Field>

          {draft.status === 'EXITED' && (
            <>
              <div data-bad={errors.exitDate ? '1' : undefined}>
                <Field label="Exit date" error={errors.exitDate} req hint="The date they sold on the open market.">
                  <DateInput value={draft.exitDate} onChange={set('exitDate')} error={!!errors.exitDate} />
                </Field>
              </div>
              <div data-bad={errors.exitRate ? '1' : undefined}>
                <Field label="Exit rate per sq.ft." error={errors.exitRate} req hint="Drives the commission foregone.">
                  <Text type="number" value={draft.exitRate} onChange={set('exitRate')} error={!!errors.exitRate} />
                </Field>
              </div>
            </>
          )}

          <Field wide className="mb-1">
            <Check checked={draft.litigation} onChange={set('litigation')}
              label="Litigation flag"
              hint="Blocks all contact until legal clears it." />
          </Field>
        </FormGrid>
      </Section>
    </Drawer>
  );
}
