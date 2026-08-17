import { CheckCircle2, Ban, Info, Home, Target } from 'lucide-react';
import { Card, Banner, Row, KV, Empty, money } from '../../components/Ui.jsx';
import RateLadder from '../../components/RateLadder.jsx';
import { inr, fmtD } from '../../lib/core.js';
import { roll, STATUSLBL } from '../../lib/derived.js';

const segNote = (seg) =>
  seg === 'A' ? 'this call is made by the CEO or GM personally, not by a telecaller.'
  : seg === 'D' ? 'no second-purchase capacity; work as a referral source.'
  : 'quarterly statement and event circuit until capacity or timing moves.';

const fixAction = (g, c) =>
  g.code === 'OPEN_COMPLAINT' ? 'Close ' + c.openComplaints[0].ncr
  : g.code === 'TRANSFER_IN_PROGRESS' ? 'Collect succession documents and nominee KYC'
  : g.code === 'NO_MARKETING_CONSENT' ? 'Seek marketing consent at next service touch'
  : g.code === 'STALE_VALUATION' ? 'Refresh the valuation note for this project'
  : 'Suppress from all lists';

const fixOwner = (g, c) =>
  g.code === 'OPEN_COMPLAINT' ? c.openComplaints[0].owner
  : g.code === 'TRANSFER_IN_PROGRESS' ? 'Legal'
  : g.code === 'STALE_VALUATION' ? 'Finance'
  : 'CRM';

export default function MOverview({ c }) {
  const g = c._g;
  const r = roll(c);

  return (
    <div className="space-y-4 sm:space-y-5">
      {g.open ? (
        <Banner kind="ok" icon={CheckCircle2}>
          <b>Contact open.</b> {g.why} Segment {c._seg} — {segNote(c._seg)}
        </Banner>
      ) : (
        <Banner kind="block" icon={Ban}>
          <b>Do not contact.</b>{' '}
          <code className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/40 text-[11px]">{g.code}</code>{' '}
          {g.why}
        </Banner>
      )}

      {c.statusNote && (
        <Banner kind="warn" icon={Info}>
          <b>{STATUSLBL[c.status]}{c.statusSince ? ', ' + fmtD(c.statusSince) : ''}.</b> {c.statusNote}
        </Banner>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <Card title="Position" icon={Home} hint={`${r.units.length} live unit${r.units.length === 1 ? '' : 's'}`}>
          {r.units.length ? r.units.map((u) => (
            <div key={u.unit} className="mb-5 last:mb-0">
              <div className="flex items-baseline justify-between gap-3 flex-wrap">
                <b className="text-gray-900 dark:text-white">{u.unit}</b>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">
                  {u.project} · {u.type} · {u.saleable} sq.ft.
                </span>
              </div>
              <RateLadder u={u} className="mt-2" />
              <p className={`mt-2 text-lg font-bold tabular ${money}`}>
                {inr(u.gain)}
                <span className="text-[11px] font-normal text-gray-400 dark:text-gray-500">
                  {' '}· {u.gainPct.toFixed(0)}% over {u.heldYrs.toFixed(1)} yrs · {u.cagr.toFixed(1)}% p.a.
                </span>
              </p>
            </div>
          )) : (
            <Empty title="No live units held" icon={Home}>
              Every unit on this record has been sold or transferred.
            </Empty>
          )}
        </Card>

        <Card title="Next action" icon={Target}>
          {g.open ? (
            <>
              <KV>
                <Row k="Action" v={
                  c._seg === 'A' ? 'Personal call — CEO or GM'
                  : c._seg === 'D' ? 'Referral programme invite'
                  : 'Quarterly statement + event invite'} />
                <Row k="Owner" v="Rahul / GM Sales" />
                <Row k="Due" v="Within 14 days" />
                <Row k="Lead with" v={`${inr(r.gain)} unrealised gain`} />
                <Row k="Do not lead with" v="A discount" />
              </KV>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
                Every action here writes to the activity log. Without outcome data the four weights stay a
                guess and can never be re-fit against real second purchases.
              </p>
            </>
          ) : (
            <>
              <KV>
                <Row k="Action" v={fixAction(g, c)} />
                <Row k="Owner" v={fixOwner(g, c)} />
                <Row k="Sales may contact" v="No" />
              </KV>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
                This record returns to outreach lists automatically once the block clears. No manual
                re-entry, and no way for a keen RM to override it.
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
