import { Network, Users, Coins, UserCheck, AlertTriangle, Lightbulb } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Card, Badge, Empty, SEG_TONE } from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { cr, inr } from '../lib/core.js';

export default function ReferralTree() {
  const { base, openCustomer } = useApp();

  /* who introduced whom — one level of the graph per owner */
  const kids = {};
  base.forEach((c) => {
    if (c.referredBy) (kids[c.referredBy.id] = kids[c.referredBy.id] || []).push(c);
  });
  const byId = (id) => base.find((c) => c.id === id);
  const roots = Object.keys(kids).map(byId).filter(Boolean)
    .sort((a, b) => (kids[b.id] || []).length - (kids[a.id] || []).length);

  const referred = base.filter((c) => c.referredBy);
  const tot = referred.length;
  const val = referred.reduce((s, c) => s + c._consid, 0);
  const open = base.reduce((s, c) => s + c.referrals.filter((r) => r.status.startsWith('Open')).length, 0);
  const advocates = base.filter((c) => c._seg === 'D').length;

  const Branch = ({ c, depth = 0 }) => {
    const k = kids[c.id] || [];
    return (
      <li className={depth ? 'ml-5 pl-4 border-l border-gray-200 dark:border-gray-700' : ''}>
        <button
          onClick={() => openCustomer(c.id)}
          className="w-full text-left py-2 px-2 -mx-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group"
        >
          <span className="flex items-center gap-2 flex-wrap">
            <b className="text-[13px] text-gray-900 dark:text-white group-hover:theme-text transition-colors">{c.name}</b>
            <Badge tone={SEG_TONE[c._seg]}>{c._seg}</Badge>
          </span>
          <span className="block text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">
            {c._project} · {inr(c._consid)}
          </span>
        </button>
        {!!k.length && <ul>{k.map((x) => <Branch key={x.id} c={x} depth={depth + 1} />)}</ul>}
      </li>
    );
  };

  return (
    <>
      <StatsCards
        cards={[
          { label: 'Came via another owner', value: tot, sub: base.length ? `${((tot / base.length) * 100).toFixed(0)}% of the base` : '—', icon: Users },
          { label: 'Value written through referral', value: `₹${cr(val).toFixed(1)} Cr`, tone: 'o', sub: 'no marketing cost attached', icon: Coins },
          { label: 'Active referrers', value: roots.length, sub: 'the people carrying your pipeline', icon: Network },
          { label: 'Referrals sitting unworked', value: open, tone: open ? 'r' : 'g', sub: 'handed to you and dropped', icon: AlertTriangle },
          { label: 'Segment D advocates', value: advocates, sub: 'cannot buy again — can still bring buyers', icon: UserCheck },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-4 sm:gap-5">
        <Card title="Genealogy" icon={Network} hint="top referrers first · click any node" pad={!roots.length}>
          {roots.length ? (
            <div className="p-4 sm:p-5">
              <ul className="space-y-0.5">{roots.slice(0, 12).map((c) => <Branch key={c.id} c={c} />)}</ul>
            </div>
          ) : (
            <Empty title="No referral chains yet" icon={Network}>
              Set <b>Referred by (PAN)</b> on the customer import sheet, or record it on the owner record,
              and the genealogy builds itself.
            </Empty>
          )}
        </Card>

        <Card title="Programme design" icon={Lightbulb}>
          <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed list-disc pl-4 marker:text-gray-300 dark:marker:text-gray-600">
            <li><b>Escalating slab, not flat.</b> 1st referral ₹X · 2nd ₹1.25X · 3rd onward ₹1.5X. A flat rate
              caps effort at one.</li>
            <li><b>Non-cash lane.</b> A doctor or a Class-I officer will not take a cheque. Gold coin, cafe
              hosting, launch-night invite. Note 194R applies to benefits in kind.</li>
            <li><b>Attribution before launch.</b> First tag wins, 90-day validity, disputes to AGM Sales.
              Write it now or arbitrate it later against your own DSAs.</li>
            <li><b>Close the loop.</b> {open} referred lead{open === 1 ? ' is' : 's are'} sitting unworked and
              nobody went back to the referrer. That silence is what kills the second referral.</li>
            <li><b>Segment D is the referral engine.</b> High trust, no capacity. Stop treating them as a dead
              list.</li>
            <li><b>194H TDS applies to cash payouts.</b> Structure it before the first cheque, not after the
              first notice.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
