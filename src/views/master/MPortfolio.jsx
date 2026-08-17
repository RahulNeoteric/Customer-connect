import { Building2, Scale } from 'lucide-react';
import {
  Card, Badge, Table, THead, TBody, Tr, Th, Td, TableWrap, money,
} from '../../components/Ui.jsx';
import { fmtD, inr, inrF, psf } from '../../lib/core.js';
import { roll } from '../../lib/derived.js';

export default function MPortfolio({ c }) {
  const r = roll(c);

  return (
    <div className="space-y-4 sm:space-y-5">
      <Card title="Units" icon={Building2} hint="rollup across all entities" pad={false}>
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Unit</Th><Th className="hidden lg:table-cell">Milestones</Th>
                <Th right className="hidden md:table-cell">Area</Th><Th right>Rate paid</Th>
                <Th right className="hidden sm:table-cell">Consideration</Th>
                <Th right className="hidden md:table-cell">Paid</Th>
                <Th right>Value today</Th><Th right>Gain</Th><Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {r.all.map((u) => (
                <Tr key={u.unit} className={u.exited ? 'bg-red-50/40 dark:bg-red-900/10' : ''}>
                  <Td>
                    <b className="text-gray-900 dark:text-white">{u.unit}</b>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                      {u.project}<br />{u.entity}
                    </div>
                  </Td>
                  <Td className="hidden lg:table-cell text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                    Booked {fmtD(u.bookDate)}<br />
                    Agreement {fmtD(u.agrDate) || '—'}<br />
                    Registry {u.regDate ? fmtD(u.regDate) : <span className="text-amber-600 dark:text-amber-400">pending</span>}<br />
                    Possession {u.possDate ? fmtD(u.possDate) : <span className="text-amber-600 dark:text-amber-400">pending</span>}
                  </Td>
                  <Td right className="hidden md:table-cell tabular">
                    {u.saleable}
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">carpet {u.carpet} · load {u.loading}%</div>
                  </Td>
                  <Td right className="tabular">
                    {psf(u.rate)}
                    {!!u.discount && <div className="text-[11px] text-gray-400 dark:text-gray-500">less {inr(u.discount)}</div>}
                  </Td>
                  <Td right className="hidden sm:table-cell tabular">{inrF(u.consideration)}</Td>
                  <Td right className="hidden md:table-cell tabular">
                    {inrF(u.paid)}
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                      {u.paidPct.toFixed(0)}%{u.outstanding ? ' · due ' + inr(u.outstanding) : ''}
                    </div>
                  </Td>
                  <Td right className="tabular">
                    {u.exited ? '—' : inrF(u.currentValue)}
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                      {u.exited ? 'sold' : `${psf(u.valueRate)}/sq.ft.`}
                    </div>
                  </Td>
                  <Td right>
                    <b className={`tabular ${u.exited ? 'text-gray-500 dark:text-gray-400' : money}`}>
                      {u.exited ? inr((u.exitRate - u.rate) * u.saleable) : inr(u.gain)}
                    </b>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                      {u.gainPct.toFixed(0)}% · {u.cagr.toFixed(1)}% p.a.
                    </div>
                  </Td>
                  <Td>
                    {u.exited ? <Badge tone="blocked">exited {fmtD(u.exitDate)}</Badge>
                      : u.valStale ? <Badge tone="pending">valuation stale</Badge>
                      : u.regDate ? <Badge tone="success">registered</Badge>
                      : <Badge tone="pending">registry pending</Badge>}
                  </Td>
                </Tr>
              ))}
              {r.units.length > 1 && (
                <Tr className="bg-gray-50 dark:bg-gray-900/40 font-bold">
                  <Td colSpan={4} className="hidden md:table-cell">Rollup — {r.units.length} live units</Td>
                  <Td colSpan={2} className="md:hidden">Rollup</Td>
                  <Td right className="hidden sm:table-cell tabular">{inrF(r.consideration)}</Td>
                  <Td right className="hidden md:table-cell tabular">{inrF(r.paid)}</Td>
                  <Td right className="tabular">{inrF(r.value)}</Td>
                  <Td right className={`tabular ${money}`}>{inr(r.gain)}</Td>
                  <Td />
                </Tr>
              )}
            </TBody>
          </Table>
        </TableWrap>
      </Card>

      <Card title="Valuation basis" icon={Scale} hint="what makes the gain figure defensible" pad={false}>
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Project</Th><Th right className="hidden md:table-cell">Our ask</Th>
                <Th right>Recent resale</Th><Th right>Circle</Th><Th right>We use</Th>
                <Th className="hidden sm:table-cell">Note dated</Th>
                <Th className="hidden lg:table-cell">Basis</Th>
              </tr>
            </THead>
            <TBody>
              {r.all.map((u) => (
                <Tr key={u.unit}>
                  <Td>{u.project}</Td>
                  <Td right className="hidden md:table-cell tabular text-gray-400 dark:text-gray-500">{psf(u.val.ask)}</Td>
                  <Td right className="tabular">{psf(u.val.resale)}</Td>
                  <Td right className="tabular">{psf(u.val.circle)}</Td>
                  <Td right><b className="tabular">{psf(u.valueRate)}</b></Td>
                  <Td className="hidden sm:table-cell tabular">
                    {fmtD(u.val.notedOn)} {u.valStale && <Badge tone="blocked">stale</Badge>}
                  </Td>
                  <Td className="hidden lg:table-cell text-[11px] text-gray-500 dark:text-gray-400">{u.val.basis}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
        <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            Value is taken at recent registered resale and floored at the circle rate. Your own ask price
            appears here for internal reference only and never reaches a customer statement — if a project's
            prices flatten, your own dashboard must not become the buyer's evidence against you.
          </p>
        </div>
      </Card>
    </div>
  );
}
