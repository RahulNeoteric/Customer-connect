import { CalendarClock, Ban, AlertTriangle, Home } from 'lucide-react';
import { Card, Banner, Badge, Timeline } from '../../components/Ui.jsx';
import { fmtD, fmtDM, annivIn, annivNo, ageOn, daysTo } from '../../lib/core.js';
import { roll } from '../../lib/derived.js';

const when = (d) =>
  d < 0 ? Math.abs(Math.round(d / 365)) + ' yr ago'
  : d === 0 ? 'today'
  : d < 400 ? 'in ' + d + 'd'
  : 'in ' + (d / 365).toFixed(1) + ' yr';

const KIND_TONE = { home: 'variance', personal: 'purple', portfolio: 'progress', money: 'success' };

export default function MTriggers({ c }) {
  const r = roll(c);
  const g = c._g;
  const t = [];

  /* The house anniversary comes first because it is the strongest
     occasion the business has: the day this family legally owned a
     home here. */
  r.units.forEach((u) => {
    if (u.regDate) {
      t.push([`House anniversary — ${annivNo(u.regDate)} ${annivNo(u.regDate) === 1 ? 'year' : 'years'} in ${u.unit}`,
        annivIn(u.regDate), fmtDM(u.regDate), 'home']);
    }
  });

  if (c.dob) t.push(['Birthday', annivIn(c.dob), fmtDM(c.dob), 'personal']);
  if (c.anniversary) t.push([`Wedding anniversary — ${annivNo(c.anniversary)} years`, annivIn(c.anniversary), fmtDM(c.anniversary), 'personal']);
  if (c.spouseDob && c.coApplicant) t.push([`${c.coApplicant}'s birthday`, annivIn(c.spouseDob), fmtDM(c.spouseDob), 'personal']);
  (c.children || []).forEach((k) => {
    if (k.dob) t.push([`${k.n}'s birthday — turns ${(ageOn(k.dob) ?? 0) + 1}`, annivIn(k.dob), fmtDM(k.dob), 'personal']);
  });

  r.units.forEach((u) => {
    t.push(['Booking anniversary — ' + u.unit, annivIn(u.bookDate), fmtDM(u.bookDate), 'portfolio']);
    if (u.possDate) t.push(['Possession anniversary — ' + u.unit, annivIn(u.possDate), fmtDM(u.possDate), 'portfolio']);
    if (!u.loan.closed && u.loan.closure) t.push(['Loan closure — ' + u.unit, daysTo(u.loan.closure), fmtD(u.loan.closure), 'money']);
    t.push(['LTCG / 54F window — ' + u.unit, daysTo(u.ltcg), fmtD(u.ltcg), 'money']);
  });
  t.sort((a, b) => a[1] - b[1]);

  const miss = [
    c._noRegistry && 'date of registry — no house anniversary can fire',
    !c.dob && 'date of birth',
    !c.anniversary && c.coApplicant && 'wedding anniversary',
    !(c.children || []).length && "children's dates of birth",
    (c.children || []).some((k) => !k.dob) && "a child's date of birth",
  ].filter(Boolean);

  return (
    <div className="space-y-4 sm:space-y-5">
      {!g.open && (
        <Banner kind="block" icon={Ban}>
          <b>All triggers suppressed.</b> The dates are still tracked, but nothing fires while the gate is
          closed. A birthday message to someone with an open seepage complaint is worse than silence.
        </Banner>
      )}

      <Card title="Dated reasons to make contact" icon={CalendarClock} hint={`${t.length} tracked`}>
        <Timeline>
          {t.map(([l, d, dt, k], i) => (
            <li key={i} className="flex gap-3 py-2.5">
              <span className="w-20 flex-shrink-0 text-[11px] tabular text-gray-400 dark:text-gray-500 pt-0.5">{when(d)}</span>
              <span className="flex-1 min-w-0">
                <span className="text-xs text-gray-700 dark:text-gray-200">{l}</span>
                <span className="flex items-center gap-2 mt-1">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">{dt}</span>
                  <Badge tone={KIND_TONE[k] || 'neutral'}>{k}</Badge>
                </span>
              </span>
            </li>
          ))}
        </Timeline>

        {!!miss.length && (
          <Banner kind="warn" icon={AlertTriangle} className="mt-4">
            <b>Not captured: {miss.join(', ')}.</b> These come from the owner profile, and the owner profile
            is unlocked by the portfolio statement. Do not run a separate data-collection drive.
          </Banner>
        )}
      </Card>

      <Card title="Why the house anniversary matters most" icon={Home}>
        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed">
          A birthday message is one of forty a person receives that day. The anniversary of the day their
          registry was executed is one nobody else in their life knows about — and it is about the single
          largest purchase the family has ever made. It is the only date in this system that is
          simultaneously personal, financial and exclusively yours to know.
        </p>
      </Card>
    </div>
  );
}
