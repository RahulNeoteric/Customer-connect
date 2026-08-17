import { useMemo, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { Card, Badge, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap } from './Ui.jsx';
import { Button } from './Form.jsx';
import { cr, inr, fmtD, daysTo, PROJECTS, VAL_STALE_DAYS } from '../lib/core.js';
import { unitCalc } from '../lib/derived.js';

/* Two series, so the palette is categorical and validated:
   #F97316 / #B91C1C — CVD ΔE 20.4 (deutan), normal-vision ΔE 21.0. Orange
   sits at 2.8:1 on white, below the 3:1 mark floor, so every bar carries a
   visible value label and the card ships a table view. Neither is optional. */
const REACH = '#F97316';
const BLOCK = '#B91C1C';

export default function ValueByProject({ base }) {
  const [table, setTable] = useState(false);
  const [tip, setTip] = useState(null);

  const rows = useMemo(() => {
    const m = new Map(PROJECTS.map((p) => [p.name, { p, owners: 0, reachable: 0, blocked: 0 }]));
    base.forEach((c) => {
      const counted = new Set();
      c.units.forEach((u) => {
        if (u.exited) return;
        const e = m.get(u.project);
        if (!e) return;
        const { gain } = unitCalc(u);
        if (c._blocked) e.blocked += gain; else e.reachable += gain;
        if (!counted.has(u.project)) { e.owners++; counted.add(u.project); }
      });
    });
    return [...m.values()]
      .map((e) => ({ ...e, total: e.reachable + e.blocked, stale: daysTo(e.p.noted) < -VAL_STALE_DAYS }))
      .filter((e) => e.owners > 0 || e.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [base]);

  const max = Math.max(...rows.map((r) => r.total), 1);
  const totReach = rows.reduce((s, r) => s + r.reachable, 0);
  const totBlocked = rows.reduce((s, r) => s + r.blocked, 0);
  const grand = totReach + totBlocked;

  /* The KPI above counts active owners only. This chart counts every live
     unit on the book. Two different totals for "unrealised gain" on one
     screen is a defect unless the difference is stated, so state it. */
  const activeGain = useMemo(
    () => base.filter((c) => c.status === 'ACTIVE').reduce((s, c) => s + c._gain, 0),
    [base],
  );
  const heldElsewhere = grand - activeGain;

  const move = (r) => (e) => {
    const box = e.currentTarget.closest('[data-chart]').getBoundingClientRect();
    setTip({ r, x: e.clientX - box.left, y: e.clientY - box.top });
  };

  return (
    <Card
      title="Where the value sits"
      icon={BarChart3}
      actions={
        <Button size="sm" variant="ghost" icon={table ? BarChart3 : Table2} onClick={() => setTable((t) => !t)}>
          {table ? 'Show chart' : 'Show table'}
        </Button>
      }
    >
      {!rows.length ? (
        <Empty title="Nothing to chart yet" icon={BarChart3}>
          Once owners are loaded, this shows unrealised gain by project, split by whether you may contact
          them today.
        </Empty>
      ) : table ? (
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Project</Th><Th right>Owners</Th><Th right>Reachable now</Th>
                <Th right>Behind the gate</Th><Th right>Total gain</Th>
                <Th className="hidden lg:table-cell">Note dated</Th><Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {rows.map((r) => (
                <Tr key={r.p.code}>
                  <Td>
                    <b className="text-gray-900 dark:text-white">{r.p.name}</b>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">{r.p.entity}</div>
                  </Td>
                  <Td right className="tabular">{r.owners}</Td>
                  <Td right className="tabular">{inr(r.reachable)}</Td>
                  <Td right className={`tabular ${r.blocked ? 'text-red-600 dark:text-red-400' : ''}`}>{inr(r.blocked)}</Td>
                  <Td right><b className="tabular">{inr(r.total)}</b></Td>
                  <Td className="hidden lg:table-cell tabular text-gray-500 dark:text-gray-400">{fmtD(r.p.noted)}</Td>
                  <Td>{r.stale ? <Badge tone="blocked">stale — owners held</Badge> : <Badge tone="success">current</Badge>}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      ) : (
        <div className="relative" data-chart>
          <div className="flex flex-wrap gap-4 mb-3 text-[11px] text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: REACH }} />
              Reachable now — ₹{cr(totReach).toFixed(1)} Cr
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: BLOCK }} />
              Behind the gate — ₹{cr(totBlocked).toFixed(1)} Cr
            </span>
          </div>

          {rows.map((r) => (
            <div
              key={r.p.code}
              className="flex items-center gap-3 py-1.5"
              onMouseMove={move(r)}
              onMouseLeave={() => setTip(null)}
            >
              <div className="w-28 sm:w-32 flex-shrink-0 min-w-0">
                <p className="text-xs text-gray-700 dark:text-gray-200 truncate">{r.p.name}</p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  {r.owners} owner{r.owners === 1 ? '' : 's'}
                  {r.stale && <span className="text-red-600 dark:text-red-400 font-bold"> · stale</span>}
                </p>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex gap-0.5 h-4" style={{ width: `${(r.total / max) * 100}%` }}>
                  {r.reachable > 0 && <i className="block h-full min-w-[2px] rounded-l-sm" style={{ flex: r.reachable, background: REACH }} />}
                  {r.blocked > 0 && <i className="block h-full min-w-[2px] rounded-r-sm" style={{ flex: r.blocked, background: BLOCK }} />}
                </div>
              </div>
              <div className="w-16 text-right text-[11px] tabular text-gray-700 dark:text-gray-200 flex-shrink-0">
                {inr(r.total)}
              </div>
            </div>
          ))}

          {tip && (
            <div
              className="absolute z-40 pointer-events-none max-w-[250px] px-2.5 py-2 rounded-lg shadow-2xl
                         bg-gray-900 dark:bg-gray-700 text-white text-[11px] leading-relaxed"
              style={{ left: Math.min(tip.x + 14, 320), top: Math.max(tip.y - 12, 0) }}
            >
              <div className="font-bold mb-1">{tip.r.p.name}</div>
              <div className="flex justify-between gap-4">
                <span><i className="w-2 h-2 rounded-sm inline-block mr-1.5" style={{ background: REACH }} />Reachable now</span>
                <b className="tabular">{inr(tip.r.reachable)}</b>
              </div>
              <div className="flex justify-between gap-4">
                <span><i className="w-2 h-2 rounded-sm inline-block mr-1.5" style={{ background: BLOCK }} />Behind the gate</span>
                <b className="tabular">{inr(tip.r.blocked)}</b>
              </div>
              <div className="flex justify-between gap-4 mt-1">
                <span>{tip.r.owners} owners</span><b className="tabular">{inr(tip.r.total)}</b>
              </div>
              <div className="text-gray-400 mt-1">
                {tip.r.stale
                  ? `Valuation note ${Math.abs(daysTo(tip.r.p.noted))} days old — every owner here is held.`
                  : `Valued at ${fmtD(tip.r.p.noted)} · ${tip.r.p.entity}`}
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
        Unrealised gain on live units, by project, split by whether the owner may be contacted today. The red
        portion is value you hold but cannot act on — a stale valuation note alone holds every owner in that
        project, however clean their record is.
        {heldElsewhere > 0 && (
          <>
            {' '}<b>Basis:</b> ₹{cr(grand).toFixed(1)} Cr across every live unit on the book. The
            ₹{cr(activeGain).toFixed(1)} Cr headline above counts active owners only — the
            ₹{cr(heldElsewhere).toFixed(2)} Cr difference is units still held by owners in transfer or mid-exit.
          </>
        )}
      </p>
    </Card>
  );
}
