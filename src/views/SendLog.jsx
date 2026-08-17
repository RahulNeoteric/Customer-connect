import { Send, MailOpen, ClipboardCheck, Sparkles, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { D, fmtD, inr } from '../lib/core.js';

export default function SendLog() {
  const { base, openCustomer } = useApp();

  const sent = base.filter((c) => c.statements.length).map((c) => ({ c, s: c.statements[0] }));
  const n = sent.length;
  const pc = (k) => (n ? Math.round((sent.filter((x) => x.s[k]).length / n) * 100) : 0);
  const supp = base.filter((c) => c._blocked).length;
  const disputeRate = pc('disputed');

  return (
    <>
      <StatsCards
        cards={[
          { label: 'Statements sent', value: n, sub: 'pilot cohort', icon: Send },
          { label: 'Opened', value: `${pc('opened')}%`, sub: 'WhatsApp PDF outperforms email', icon: MailOpen },
          { label: 'Profile completed', value: `${pc('profileDone')}%`, tone: 'g', sub: 'fields you could not collect any other way', icon: ClipboardCheck },
          { label: 'Asked about a new project', value: `${pc('askedNewProject')}%`, tone: 'o', sub: 'unprompted', icon: Sparkles },
          { label: 'Disputed a figure', value: `${disputeRate}%`, tone: disputeRate > 10 ? 'r' : 'g', sub: 'this number decides whether you scale', icon: AlertTriangle },
        ]}
      />

      {n > 0 && (
        <Banner kind={disputeRate > 10 ? 'block' : 'good'} icon={disputeRate > 10 ? AlertTriangle : ShieldCheck} className="mb-5">
          <b>{disputeRate}% dispute rate on {n} statements.</b>{' '}
          {disputeRate > 10
            ? 'Too high to scale. Every disputed figure is a customer auditing your ledger and finding it wrong — and a wrong number on a branded statement is far harder to walk back than a wrong number on a demand letter. Go back to reconciliation before sending another batch.'
            : 'Inside tolerance. Reconcile the disputes individually, then widen the next batch.'}{' '}
          Separately, <b>{pc('askedToSell')}% asked how to sell.</b> Capture those in the resale register
          before they go to a broker and you lose the commission and the relationship.
        </Banner>
      )}

      <Card title="Send history" icon={Send} hint={`${supp} records suppressed at send time by the gate`} pad={false} className="mb-5">
        {!n ? (
          <Empty title="No statements sent yet" icon={Send}>
            The portfolio statement is the loyalty product and the data-capture mechanism at once. Once you
            start sending, every open, profile completion and dispute lands here.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Owner</Th><Th>Sent</Th><Th className="hidden sm:table-cell">Version</Th>
                  <Th className="hidden lg:table-cell">Channel</Th><Th right>Gain shown</Th>
                  <Th className="hidden md:table-cell">Opened</Th>
                  <Th className="hidden md:table-cell">Profile</Th><Th>Outcome</Th>
                </tr>
              </THead>
              <TBody>
                {sent.sort((a, b) => D(b.s.d) - D(a.s.d)).slice(0, 25).map(({ c, s }) => (
                  <Tr key={c.id} onClick={() => openCustomer(c.id)}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{c.id} · {c._project}</div>
                    </Td>
                    <Td className="tabular">{fmtD(s.d)}</Td>
                    <Td className="hidden sm:table-cell">
                      <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{s.v}</code>
                    </Td>
                    <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">{s.ch}</Td>
                    <Td right className="tabular">{inr(c._gain)}</Td>
                    <Td className="hidden md:table-cell">
                      {s.opened ? <Badge tone="success">yes</Badge> : <Badge tone="neutral">no</Badge>}
                    </Td>
                    <Td className="hidden md:table-cell">
                      {s.profileDone ? <Badge tone="success">completed</Badge> : <Badge tone="neutral">pending</Badge>}
                    </Td>
                    <Td>
                      {s.disputed ? <Badge tone="blocked">figure disputed</Badge>
                        : s.askedToSell ? <Badge tone="pending">asked to sell</Badge>
                        : s.askedNewProject ? <Badge tone="variance">asked about launch</Badge>
                        : <Badge tone="neutral">no reply</Badge>}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </Card>

      <Card title="Rules the send layer enforces" icon={ShieldCheck}>
        <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed list-disc pl-4 marker:text-gray-300 dark:marker:text-gray-600">
          <li><b>The gate is re-evaluated at send time, not at list-build time.</b> A complaint raised the
            morning of the send stops that statement.</li>
          <li><b>Every statement is versioned and archived exactly as the customer saw it.</b> When a figure is
            disputed you need to know what was on the page, not what the database says today.</li>
          <li><b>Statements go as PDF or image, never as a link.</b> Half your base will not open a link, and
            older buyers will not log in.</li>
          <li><b>Every message carries a withdrawal path.</b> DPDP requires it and it costs you nothing.</li>
          <li><b>A named person signs off every batch before it leaves.</b> At 50 that is possible. At 1,000 it
            needs to be a sampling rule with a named auditor.</li>
        </ul>
      </Card>
    </>
  );
}
