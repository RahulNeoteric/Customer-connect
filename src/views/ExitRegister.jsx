import { DoorOpen, Coins, TrendingDown, AlertTriangle, KeyRound, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { Button } from '../components/Form.jsx';
import { cr, fmtD, inr, psf, projByName } from '../lib/core.js';
import { unitCalc } from '../lib/derived.js';

const COMMISSION = 0.02;

export default function ExitRegister() {
  const { base, openCustomer, setView, mandates } = useApp();

  const ex = base.filter((c) => c.status === 'EXITED');
  const rows = ex.map((c) => {
    const u = c.units.find((x) => x.exited);
    const uc = unitCalc(u);
    /* The project may since have been removed from the master; the
       unit's own valuation snapshot is the fallback. */
    const p = projByName(u.project);
    const askValue = u.saleable * ((p && p.resale) || u.val.resale || 0);
    const soldValue = u.saleable * (u.exitRate || 0);
    return { c, u: uc, soldValue, askValue, gap: askValue - soldValue, comm: soldValue * COMMISSION };
  });

  const totComm = rows.reduce((s, r) => s + r.comm, 0);
  const totGap = rows.reduce((s, r) => s + r.gap, 0);
  const totSold = rows.reduce((s, r) => s + r.soldValue, 0);
  const askedToSell = base.filter((c) => c.statements.length && c.statements[0].askedToSell).length;

  return (
    <>
      <StatsCards
        cards={[
          { label: 'Owners who exited', value: ex.length, tone: ex.length ? 'r' : 'g', sub: 'sold without you', icon: DoorOpen },
          { label: 'Value transacted', value: `₹${cr(totSold).toFixed(2)} Cr`, sub: 'in your own projects', icon: Coins },
          { label: 'Commission foregone', value: inr(totComm), tone: 'o', sub: 'at 2% — the cost of no resale desk', icon: TrendingDown },
          { label: 'Sold below your assessed value', value: inr(totGap), sub: 'the discount a broker sale costs your customer', icon: TrendingDown },
          { label: 'Statement readers asking to sell', value: askedToSell, tone: askedToSell ? 'r' : 'g', sub: 'the next wave, if you have nowhere to send them', icon: AlertTriangle },
        ]}
      />

      <Banner kind={ex.length || askedToSell ? 'block' : 'good'} icon={ex.length || askedToSell ? AlertTriangle : ShieldCheck} className="mb-5">
        <b>The statement creates sellers as well as buyers.</b> {askedToSell} owner{askedToSell === 1 ? '' : 's'} in
        the pilot cohort asked how to sell after reading their gain. With no exit desk they list with a
        broker, take a discount, and you lose the commission and the relationship at once.{' '}
        {mandates.length
          ? `You currently have ${mandates.length} mandate${mandates.length === 1 ? '' : 's'} on record — that is the desk working.`
          : 'The resale & leasing register is that desk. Nothing is captured there yet.'}
      </Banner>

      <Card title="Exits recorded" icon={DoorOpen} hint="from registry searches, not customer disclosure" pad={false}>
        {!rows.length ? (
          <Empty
            title="No exits recorded"
            icon={ShieldCheck}
            action={<Button variant="ghost" icon={KeyRound} onClick={() => setView('resale')}>Open resale &amp; leasing</Button>}
          >
            Nobody on the base is marked as exited. When an owner sells on the open market, set their status
            to <b>EXITED</b> with the exit date and rate, and the commission foregone is counted here.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Owner</Th><Th>Unit</Th><Th right className="hidden md:table-cell">Booked at</Th>
                  <Th right>Sold at</Th><Th right className="hidden lg:table-cell">Our assessed rate</Th>
                  <Th right className="hidden sm:table-cell">Their gain</Th>
                  <Th right>Commission foregone</Th><Th className="hidden md:table-cell">Exited</Th>
                </tr>
              </THead>
              <TBody>
                {rows.map(({ c, u, comm }) => (
                  <Tr key={c.id} onClick={() => openCustomer(c.id)}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{c.id} · {c.city}</div>
                    </Td>
                    <Td>
                      {u.unit}
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{u.project} · {u.saleable} sq.ft.</div>
                    </Td>
                    <Td right className="hidden md:table-cell tabular">{psf(u.rate)}</Td>
                    <Td right className="tabular">{psf(u.exitRate)}</Td>
                    <Td right className="hidden lg:table-cell tabular text-gray-400 dark:text-gray-500">{psf(u.valueRate)}</Td>
                    <Td right className="hidden sm:table-cell tabular">{inr(((u.exitRate || 0) - u.rate) * u.saleable)}</Td>
                    <Td right><b className="tabular text-orange-600 dark:text-orange-400">{inr(comm)}</b></Td>
                    <Td className="hidden md:table-cell tabular">{fmtD(u.exitDate)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
