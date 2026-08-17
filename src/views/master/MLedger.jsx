import { Receipt } from 'lucide-react';
import { Card, Badge, Row, KV } from '../../components/Ui.jsx';
import { fmtD, inrF } from '../../lib/core.js';
import { roll } from '../../lib/derived.js';

export default function MLedger({ c }) {
  return (
    <div className="space-y-4 sm:space-y-5">
      {roll(c).all.map((u) => {
        const reconciles = Math.abs(u.rate * u.saleable - u.discount - u.consideration) < 1;
        return (
          <Card
            key={u.unit}
            title={`${u.unit} — payment ledger`}
            icon={Receipt}
            hint={`${u.receipts} receipts${u.bounced ? ' · ' + u.bounced + ' returned' : ''}`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6">
              <KV>
                <Row k="Consideration" v={inrF(u.consideration)} />
                <Row k="Received to date" v={`${inrF(u.paid)} (${u.paidPct.toFixed(0)}%)`} />
                <Row k="Outstanding" v={u.outstanding
                  ? <span className="text-amber-600 dark:text-amber-400">{inrF(u.outstanding)}</span>
                  : inrF(0)} />
                <Row k="Last receipt" v={fmtD(u.lastReceipt)} />
                <Row k="Instruments returned" v={u.bounced
                  ? <span className="text-red-600 dark:text-red-400">{u.bounced}</span>
                  : '0'} />
              </KV>
              <KV>
                <Row k="Funding" v={u.loan.selfFunded ? 'Self-funded' : `${u.loan.bank} · ${u.loan.tenure} yr`} />
                <Row k="EMI started" v={fmtD(u.loan.start) || '—'} />
                <Row k="Scheduled closure" v={fmtD(u.loan.closure) || '—'} />
                <Row k="Actual closure" v={
                  u.loan.closedOn
                    ? <>{fmtD(u.loan.closedOn)} <Badge tone="success">{u.loan.prepaid ? 'foreclosed' : 'closed'}</Badge></>
                    : u.loan.selfFunded ? '—' : <Badge tone="pending">running</Badge>
                } />
                <Row k="Rate × area reconciles"
                     v={reconciles ? <Badge tone="success">yes</Badge> : <Badge tone="blocked">MISMATCH</Badge>} />
              </KV>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-4 leading-relaxed">
              <b>Paid-to-date is derived from the receipt ledger, never keyed in.</b> A hand-typed figure is
              how a reconciliation gap survives an audit — and once it appears on a branded statement in a
              customer's hand it is far harder to walk back than a wrong figure on a demand letter.
            </p>
          </Card>
        );
      })}
    </div>
  );
}
