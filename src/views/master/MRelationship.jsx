import { Network, HeartHandshake, AlertTriangle } from 'lucide-react';
import { Card, Badge, Banner, Row, KV, Timeline, Micro } from '../../components/Ui.jsx';
import { fmtD } from '../../lib/core.js';

export default function MRelationship({ c }) {
  const hasOpenRef = c.referrals.some((x) => x.status.startsWith('Open'));
  const avgClose = c.complaints.length
    ? Math.round(c.complaints.reduce((s, x) => s + x.days, 0) / c.complaints.length) + ' days'
    : '—';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
      <Card title="Referrals given" icon={Network} hint={c.referrals.length}>
        {c.referrals.length ? (
          <>
            <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
              {c.referrals.map((x, i) => (
                <div key={i} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <b className="text-gray-900 dark:text-white text-[13px]">{x.n}</b>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">{fmtD(x.date)}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {x.status.startsWith('Booked') ? <Badge tone="success">booked</Badge>
                      : x.status.startsWith('Open') ? <Badge tone="pending">open</Badge>
                      : <Badge tone="neutral">lost</Badge>}
                    <div className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">{x.status}</div>
                  </div>
                </div>
              ))}
            </div>
            {hasOpenRef && (
              <Banner kind="warn" icon={AlertTriangle} className="mt-4">
                <b>A referral is sitting unworked</b>, and nobody has gone back to the referrer either. That
                silence is what stops the next referral — close the loop even when the answer is no.
              </Banner>
            )}
          </>
        ) : (
          <p className="text-[13px] text-gray-500 dark:text-gray-400">No referrals given.</p>
        )}

        {c.referredBy && (
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3">
            This owner was introduced by <b className="text-gray-700 dark:text-gray-200">{c.referredBy.n}</b>.
          </p>
        )}
      </Card>

      <Card title="Service history" icon={HeartHandshake}>
        <KV>
          <Row k="NPS" miss={!c.nps}
            v={c.nps ? <>{c.nps}/10 <span className="text-[10px] font-normal text-gray-400 dark:text-gray-500">({fmtD(c.npsDate)})</span></> : null} />
          <Row k="Open complaints" v={c.openComplaints.length
            ? <span className="text-red-600 dark:text-red-400">{c.openComplaints.length}</span>
            : '0'} />
          <Row k="Closed complaints" v={c.complaints.length} />
          <Row k="Average closure time" v={avgClose} />
          <Row k="Events attended" v={c.events.length} />
          <Row k="Site visits since booking" v={c.siteVisits} />
          <Row k="Portal" v={c.portalLast ? 'last seen ' + fmtD(c.portalLast) : 'never logged in'} />
        </KV>

        {c.openComplaints.map((o) => (
          <Banner key={o.ncr} kind="block" icon={AlertTriangle} className="mt-4">
            <b>{o.t}</b><br />
            Raised {fmtD(o.raised)} · ageing <b>{o.days} days</b> · {o.ncr} · owner {o.owner}
          </Banner>
        ))}

        {!!c.complaints.length && (
          <div className="mt-4">
            <Micro className="mb-1.5">Closed</Micro>
            <Timeline>
              {c.complaints.map((x, i) => (
                <li key={i} className="flex gap-3 py-2">
                  <span className="w-20 flex-shrink-0 text-[11px] tabular text-gray-400 dark:text-gray-500">{fmtD(x.raised)}</span>
                  <span className="flex-1 min-w-0 text-xs text-gray-700 dark:text-gray-200">
                    {x.t}
                    <span className="block text-[11px] text-gray-400 dark:text-gray-500">closed in {x.days} days</span>
                  </span>
                </li>
              ))}
            </Timeline>
          </div>
        )}
      </Card>
    </div>
  );
}
