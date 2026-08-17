import { Scale, ShieldCheck, AlertTriangle, FileSignature, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import { Button } from '../components/Form.jsx';
import { fmtD, daysTo, psf, PROJECTS, VAL_STALE_DAYS } from '../lib/core.js';
import { can } from '../lib/auth.js';

export default function ValuationRegister() {
  const { base, setView, user } = useApp();
  const anyStale = PROJECTS.some((p) => daysTo(p.noted) < -VAL_STALE_DAYS);

  return (
    <>
      <Banner kind={anyStale ? 'warn' : 'good'} icon={anyStale ? AlertTriangle : ShieldCheck} className="mb-5">
        <b>Every gain figure in this system traces to one of these notes.</b> There is no market data feed
        for Gwalior, so the note is the evidence — the registered resales it is built on, the date, and the
        named person who signed it. A note older than {VAL_STALE_DAYS} days automatically holds every owner
        in that project out of all outreach, because a gain figure computed on stale evidence should not
        reach a customer.
      </Banner>

      <Card pad={false} className="mb-5">
        {!PROJECTS.length ? (
          <Empty
            title="No projects to value"
            icon={Building2}
            action={can(user, 'editMasters') && (
              <Button variant="primary" onClick={() => setView('mproject')}>Open the Project Master</Button>
            )}
          >
            Valuation notes live on the project record. Add a project first.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Project</Th><Th className="hidden lg:table-cell">Entity</Th>
                  <Th right className="hidden xl:table-cell">Launch rate</Th>
                  <Th right className="hidden lg:table-cell">Our ask</Th>
                  <Th right>Recent resale</Th><Th right>Circle rate</Th><Th right>System uses</Th>
                  <Th>Noted on</Th><Th className="hidden xl:table-cell">Signed by</Th>
                  <Th className="hidden xl:table-cell">Basis</Th><Th>Status</Th>
                </tr>
              </THead>
              <TBody>
                {PROJECTS.map((p) => {
                  const stale = daysTo(p.noted) < -VAL_STALE_DAYS;
                  const n = base.filter((c) => c.units.some((u) => u.project === p.name)).length;
                  return (
                    <Tr key={p.code}>
                      <Td>
                        <b className="text-gray-900 dark:text-white">{p.name}</b>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{n} owners · launched {p.launch}</div>
                      </Td>
                      <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">{p.entity}</Td>
                      <Td right className="hidden xl:table-cell tabular text-gray-400 dark:text-gray-500">{psf(p.lr)}</Td>
                      <Td right className="hidden lg:table-cell tabular text-gray-400 dark:text-gray-500">{psf(p.ask)}</Td>
                      <Td right className="tabular">{psf(p.resale)}</Td>
                      <Td right className="tabular">{psf(p.circle)}</Td>
                      <Td right><b className="tabular">{psf(Math.max(p.circle, p.resale))}</b></Td>
                      <Td>
                        <span className="tabular">{fmtD(p.noted)}</span>
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">{Math.abs(daysTo(p.noted))} days ago</div>
                      </Td>
                      <Td className="hidden xl:table-cell text-gray-500 dark:text-gray-400">{p.by}</Td>
                      <Td className="hidden xl:table-cell text-[11px] text-gray-500 dark:text-gray-400 max-w-[220px]">{p.basis}</Td>
                      <Td>{stale ? <Badge tone="blocked">stale — owners held</Badge> : <Badge tone="success">current</Badge>}</Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          </TableWrap>
        )}
        {can(user, 'editValuation') && !!PROJECTS.length && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700 flex items-center gap-3 flex-wrap">
            <Button size="sm" variant="ghost" icon={FileSignature} onClick={() => setView('mproject')}>
              Re-note a valuation in the Project Master
            </Button>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Re-noting rewrites the snapshot on every live unit in that project and is written to the audit trail.
            </p>
          </div>
        )}
      </Card>

      <Card title="Valuation policy" icon={Scale} hint="write this before the first statement">
        <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed list-disc pl-4 marker:text-gray-300 dark:marker:text-gray-600">
          <li><b>Value at registered resale, floored at circle rate.</b> Never your own ask price. If a
            project's prices flatten, your own dashboard must not become the buyer's evidence against you.</li>
          <li><b>Refreshed monthly, signed by a named person.</b> Unsigned numbers are indefensible the moment
            a customer challenges one.</li>
          <li><b>Record the transactions the note is built on.</b> A project with no resale history yet sits at
            circle rate — and that is the honest answer, not a gap to fill with an estimate.</li>
          <li><b>Thin evidence is disclosed, not smoothed.</b> A note resting on a single transaction should
            say so. Either widen the window or state the limitation.</li>
          <li><b>Once you publish a number you have set a floor.</b> The day you start buying units back, every
            assessed value you have ever quoted becomes a negotiating position. Decide the policy before the
            first trade, not after the third argument.</li>
        </ul>
      </Card>
    </>
  );
}
