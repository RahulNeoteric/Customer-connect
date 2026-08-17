import { useState } from 'react';
import {
  AlertTriangle, ShieldCheck, FileWarning, CalendarX2, Cake, UserPlus,
  Wrench, Trash2, Upload, ListChecks,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap, confTone,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { Toolbar, Select, Button, DangerButton } from '../components/Form.jsx';
import CustomerEditor from './CustomerEditor.jsx';
import { CHECKS, exceptions, fixOwner } from '../lib/intake.js';
import { can } from '../lib/auth.js';
import { fmtD } from '../lib/core.js';

/* The exceptions queue: everything already in the base that does not
   stand up. A record here is not hidden — it is flagged, with the
   failing check and the team that owns the fix named against it. */
export default function Intake() {
  const { base, openCustomer, deleteCustomer, user, editId, setEditId, setView } = useApp();
  const [filter, setFilter] = useState('');

  const mayEdit = can(user, 'editCustomers');
  const ex = exceptions(base);
  const byCode = {};
  ex.forEach((x) => x.fails.forEach(([code]) => { byCode[code] = (byCode[code] || 0) + 1; }));

  const shown = filter ? ex.filter((x) => x.fails.some(([c]) => c === filter)) : ex;
  const clean = base.length - ex.length;

  return (
    <>
      <Banner kind="info" icon={ListChecks} className="mb-5">
        <b>Everything here is already in the base but does not stand up.</b> A record in this queue is not
        hidden — it is flagged, with the failing check and the team that owns the fix named against it.
        That is the difference between a list of problems and a work queue.
      </Banner>

      <StatsCards
        cards={[
          { key: null, label: 'Owners on record', value: base.length, sub: `${base.reduce((s, c) => s + c.units.length, 0)} units`, icon: ShieldCheck },
          { key: null, label: 'Clean', value: clean, tone: 'g', sub: base.length ? `${Math.round((clean / base.length) * 100)}% of the base` : '—', icon: ShieldCheck },
          { key: '', label: 'Held', value: ex.length, tone: ex.length ? 'o' : 'g', sub: 'failing at least one check', icon: FileWarning },
          { key: 'REGISTRY_DATE', label: 'Missing registry', value: byCode.REGISTRY_DATE || 0, tone: byCode.REGISTRY_DATE ? 'r' : 'g', sub: 'House anniversary cannot fire', icon: CalendarX2 },
          { key: 'DOB', label: 'Missing date of birth', value: byCode.DOB || 0, tone: byCode.DOB ? 'o' : 'g', sub: 'birthday trigger cannot fire', icon: Cake },
        ]}
        activeFilter={filter}
        onCardClick={(k) => setFilter(k ?? '')}
      />

      <Toolbar>
        <div className="w-full sm:w-72">
          <Select
            value={filter}
            onChange={setFilter}
            allowEmpty
            emptyLabel="All failing checks"
            placeholder="All failing checks"
            options={CHECKS.filter(([c]) => byCode[c]).map(([c, l]) => [c, `${l} — ${byCode[c]}`])}
          />
        </div>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">{shown.length} held</span>
        {mayEdit && <Button variant="primary" icon={UserPlus} onClick={() => setEditId('new')}>Add an owner</Button>}
      </Toolbar>

      <Card title="Validation rules" hint="applied to every record, every render" icon={ListChecks} className="mb-5" pad={false}>
        <TableWrap>
          <Table>
            <TBody>
              {CHECKS.map(([code, l]) => (
                <Tr key={code}>
                  <Td className="w-48">
                    <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{code}</code>
                  </Td>
                  <Td>{l}</Td>
                  <Td right>
                    {byCode[code]
                      ? <Button size="sm" variant="dangerGhost" onClick={() => setFilter(code)}>{byCode[code]} failing</Button>
                      : <Badge tone="success">all clear</Badge>}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
        <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            <b>Date of registry</b> is checked first because everything downstream depends on it: the House
            anniversary, the ownership timeline on the statement, and the legal basis for calling somebody an
            owner at all.
          </p>
        </div>
      </Card>

      <Card title="Exceptions queue" hint={`${ex.length} held · ${clean} clean`} icon={AlertTriangle} pad={false}>
        {!base.length ? (
          <Empty
            title="No owners yet"
            icon={Upload}
            action={
              <>
                <Button variant="primary" icon={Upload} onClick={() => setView('dataio')}>Import from Excel</Button>
                {mayEdit && <Button variant="ghost" icon={UserPlus} onClick={() => setEditId('new')}>Add the first owner</Button>}
              </>
            }
          >
            Import your existing customer file from <b>Import &amp; templates</b>, or add owners one at a time here.
          </Empty>
        ) : !shown.length ? (
          <Empty title="Nothing held" icon={ShieldCheck}>
            Every record passes every check. That is rarer than it sounds — keep it that way.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Owner</Th><Th>Unit</Th><Th>Registry</Th><Th right>Confidence</Th>
                  <Th>Failing checks</Th><Th>Owner of the fix</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {shown.slice(0, 60).map(({ c, fails }) => (
                  <Tr key={c.id} onClick={() => openCustomer(c.id)}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{c.id} · {c.mobile}</div>
                    </Td>
                    <Td>
                      {c._unit}
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{c._project}</div>
                    </Td>
                    <Td>{c._noRegistry ? <Badge tone="blocked">missing</Badge> : <span className="tabular">{fmtD(c._reg)}</span>}</Td>
                    <Td right><span className={`tabular font-bold ${confTone(c._conf)}`}>{c._conf}%</span></Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {fails.map(([code]) => (
                          <code key={code} className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                            {code}
                          </code>
                        ))}
                      </div>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                        <Wrench className="w-3 h-3" />{fixOwner(fails)}
                      </span>
                    </Td>
                    <Td right onClick={(e) => e.stopPropagation()}>
                      {mayEdit && (
                        <div className="flex gap-1.5 justify-end">
                          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setEditId(c.id); }}>Fix</Button>
                          <DangerButton
                            icon={Trash2}
                            title={`Delete ${c.name}?`}
                            text="Their complaints and mandates go with them. This cannot be undone."
                            onConfirm={() => deleteCustomer(c.id)}
                          >
                            Delete
                          </DangerButton>
                        </div>
                      )}
                    </Td>
                  </Tr>
                ))}
                {shown.length > 60 && (
                  <Tr>
                    <Td colSpan={7} className="text-center text-gray-400 dark:text-gray-500 py-4">
                      …and {shown.length - 60} more. Filter by a failing check to work through them.
                    </Td>
                  </Tr>
                )}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {editId && <CustomerEditor id={editId} onClose={() => setEditId(null)} />}
    </>
  );
}
