import { useMemo } from 'react';
import { Users, UserPlus, Upload, ArrowUp, ArrowDown, Filter } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, ScoreBar, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap, confTone, SEG_TONE, money,
} from '../components/Ui.jsx';
import { Toolbar, Select, Button, SearchInput } from '../components/Form.jsx';
import CustomerEditor from './CustomerEditor.jsx';
import { cr, fmtD, inr, psf, PROJECTS, ENTITIES } from '../lib/core.js';
import { SEGLBL, STATUSLBL, segDisplay } from '../lib/derived.js';
import { can } from '../lib/auth.js';

const COLS = [
  ['name', 'Owner'],
  ['_project', 'Project / unit', 0, 'hidden md:table-cell'],
  ['_book', 'Booked', 1, 'hidden xl:table-cell'],
  ['_held', 'Held', 1, 'hidden xl:table-cell'],
  ['_rate', 'Rate paid', 1, 'hidden lg:table-cell'],
  ['_vrate', 'Value today', 1, 'hidden lg:table-cell'],
  ['_gain', 'Unrealised gain', 1],
  ['_paidPct', 'Paid', 1, 'hidden sm:table-cell'],
  ['_conf', 'Conf.', 1, 'hidden lg:table-cell'],
  ['_total', 'Score', 1],
  ['_seg', 'Segment'],
];

const ROW_LIMIT = 120;

export default function OwnerBase() {
  const {
    base, filters, setFilters, clearFilters, sort, toggleSort, openCustomer,
    user, editId, setEditId, setView,
  } = useApp();

  const rows = useMemo(() => {
    const f = filters;
    return base
      .filter((c) =>
        (!f.seg || c._seg === f.seg)
        && (!f.proj || c.units.some((u) => u.project === f.proj))
        && (!f.ent || c.units.some((u) => u.entity === f.ent))
        && (!f.status || c.status === f.status)
        && (!f.q || (c.name + c.id + c._unit + c.city + c.mobile).toLowerCase().includes(f.q.toLowerCase())))
      .sort((a, b) => {
        const k = sort.k;
        const av = a[k], bv = b[k];
        if (typeof av === 'string') return av.localeCompare(bv) * -sort.dir;
        return (av - bv) * sort.dir * -1;
      });
  }, [base, filters, sort]);

  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }));
  const anyFilter = Object.values(filters).some(Boolean);

  return (
    <>
      <Toolbar>
        <SearchInput value={filters.q} onChange={set('q')} placeholder="Search name, ID, unit, city, mobile" />
        <div className="w-full sm:w-44">
          <Select value={filters.seg} onChange={set('seg')} allowEmpty emptyLabel="All segments"
            placeholder="All segments" options={['A', 'B', 'C', 'D'].map((k) => [k, SEGLBL[k]])} />
        </div>
        <div className="w-full sm:w-44">
          <Select value={filters.status} onChange={set('status')} allowEmpty emptyLabel="All statuses"
            placeholder="All statuses" options={Object.keys(STATUSLBL).map((k) => [k, STATUSLBL[k]])} />
        </div>
        <div className="w-full sm:w-44">
          <Select value={filters.ent} onChange={set('ent')} allowEmpty emptyLabel="All entities"
            placeholder="All entities" options={ENTITIES} />
        </div>
        <div className="w-full sm:w-44">
          <Select value={filters.proj} onChange={set('proj')} allowEmpty emptyLabel="All projects"
            placeholder="All projects" options={PROJECTS.map((p) => p.name)} />
        </div>
        {anyFilter && <Button size="sm" variant="ghost" icon={Filter} onClick={clearFilters}>Clear</Button>}
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">
          {rows.length} of {base.length} · ₹{cr(rows.reduce((s, c) => s + c._gain, 0)).toFixed(1)} Cr gain in view
        </span>
        {can(user, 'editCustomers') && (
          <Button variant="primary" icon={UserPlus} onClick={() => setEditId('new')}>Add an owner</Button>
        )}
      </Toolbar>

      <Card pad={false}>
        {!base.length ? (
          <Empty
            title="The base is empty"
            icon={Users}
            action={
              <>
                <Button variant="primary" icon={Upload} onClick={() => setView('dataio')}>Import from Excel</Button>
                {can(user, 'editCustomers') && (
                  <Button variant="ghost" icon={UserPlus} onClick={() => setEditId('new')}>Add one by hand</Button>
                )}
              </>
            }
          >
            Download a template from <b>Import &amp; templates</b>, paste your existing customer data into it,
            and upload. Every row is checked before anything is stored.
          </Empty>
        ) : !rows.length ? (
          <Empty
            title="Nothing matches those filters"
            icon={Filter}
            action={<Button variant="ghost" onClick={clearFilters}>Clear the filters</Button>}
          >
            {base.length} owners are on record, but none of them match what you have selected.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  {COLS.map(([k, l, right, hide]) => (
                    <Th
                      key={k}
                      right={right}
                      className={`cursor-pointer select-none hover:text-gray-600 dark:hover:text-gray-300 transition-colors ${hide || ''}`}
                      onClick={() => toggleSort(k)}
                    >
                      <span className={`inline-flex items-center gap-1 ${right ? 'flex-row-reverse' : ''}`}>
                        {l}
                        {sort.k === k && (sort.dir < 0
                          ? <ArrowDown className="w-3 h-3 theme-text" />
                          : <ArrowUp className="w-3 h-3 theme-text" />)}
                      </span>
                    </Th>
                  ))}
                </tr>
              </THead>
              <TBody>
                {rows.slice(0, ROW_LIMIT).map((c) => {
                  const sd = segDisplay(c);
                  return (
                    <Tr key={c.id} onClick={() => openCustomer(c.id)} muted={c._blocked}>
                      <Td>
                        <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                          {c.name}
                          {c._live > 1 && <Badge tone="neutral">{c._live} units</Badge>}
                        </div>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{c.id} · {c.city}</div>
                      </Td>
                      <Td className="hidden md:table-cell">
                        {c._project}
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">
                          {c._unit} · {c.units[0].type} · {c.units[0].saleable} sq.ft.
                        </div>
                      </Td>
                      <Td right className="hidden xl:table-cell tabular">{fmtD(c._book)}</Td>
                      <Td right className="hidden xl:table-cell tabular">{c._held.toFixed(1)} yr</Td>
                      <Td right className="hidden lg:table-cell tabular">{psf(c._rate)}</Td>
                      <Td right className="hidden lg:table-cell tabular">{psf(c._vrate)}</Td>
                      <Td right><b className={`tabular ${money}`}>{inr(c._gain)}</b></Td>
                      <Td right className="hidden sm:table-cell tabular">{c._paidPct.toFixed(0)}%</Td>
                      <Td right className="hidden lg:table-cell">
                        <span className={`tabular font-bold ${confTone(c._conf)}`}>{c._conf}%</span>
                      </Td>
                      <Td right>
                        {c._blocked ? <span className="text-gray-400 dark:text-gray-500">—</span> : <ScoreBar n={c._total} />}
                      </Td>
                      <Td><Badge tone={SEG_TONE[sd.cls] || (sd.cls === 'r' ? 'blocked' : sd.cls === 'w' ? 'pending' : 'neutral')}>{sd.t}</Badge></Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </Card>

      {rows.length > ROW_LIMIT && (
        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3">
          Showing the first {ROW_LIMIT} of {rows.length} rows. Narrow the filters to see the rest.
        </p>
      )}

      {editId && <CustomerEditor id={editId} onClose={() => setEditId(null)} />}
    </>
  );
}
