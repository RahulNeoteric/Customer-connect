import {
  Users, Wallet, TrendingUp, Coins, Ban, PhoneCall, CalendarClock, Activity,
  ClipboardCheck, ArrowRight, Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, ScoreBar, Timeline, Meter, Table, THead, TBody, Tr, Th, Td, TableWrap,
  Empty, healthMeterCls, SEG_TONE, money,
} from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { Button } from '../components/Form.jsx';
import ValueByProject from '../components/ValueByProject.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { cr, inr, annivIn, daysTo, nextFest, PROJECTS, VAL_STALE_DAYS } from '../lib/core.js';
import { GATE_ORDER, SEGLBL, SEGMETA, roll, triggerList } from '../lib/derived.js';
import { exceptions } from '../lib/intake.js';

/* Three of the six gate codes are things your own teams can close out;
   the other three are facts about the owner that no amount of service
   recovery changes. */
const CLEARABLE = new Set(['OPEN_COMPLAINT', 'NO_MARKETING_CONSENT', 'STALE_VALUATION']);

/* the three strongest dated reasons to pick up the phone today */
function whyNow(c) {
  const r = [];
  const rr = roll(c);
  if (rr.units.every((u) => u.loan.closed || u.loan.selfFunded)) r.push('loan closed');
  else if (rr.units.some((u) => u.loan.prepaid)) r.push('prepaying');
  if (c._held >= 2) r.push('LTCG clear');
  if (c.referrals.length >= 2) r.push(c.referrals.length + ' referrals given');
  if (c._houseAnnivIn != null && c._houseAnnivIn <= 45) r.push('house anniversary in ' + c._houseAnnivIn + 'd');
  if (c.dob && annivIn(c.dob) <= 45) r.push('birthday in ' + annivIn(c.dob) + 'd');
  if (c._paidPct >= 99) r.push('fully paid');
  return r.slice(0, 3).join(' · ') || 'score-led';
}

/* Read straight off the record rather than a separate "captured" flag —
   a field is captured when it holds a value, and nothing else can drift
   out of step with that. */
const HEALTH_FIELDS = [
  ['Date of registry', (c) => !c._noRegistry],
  ['Date of birth', (c) => !!c.dob],
  ['Wedding anniversary', (c) => !!c.anniversary || !c.coApplicant],
  ["Children's DOB", (c) => (c.children || []).length > 0 && !c.children.some((k) => !k.dob)],
  ['Occupation / income band', (c) => !!c.incomeBand && c.occupation !== 'Not captured'],
  ['Address current', (c) => !!c.corrAddr && !c.corrAddr.includes('not updated')],
];

const SEG_ACCENT = {
  A: 'border-t-orange-500', B: 'border-t-blue-500',
  C: 'border-t-red-500', D: 'border-t-purple-500',
};

export default function CommandCentre() {
  const { base, openCustomer, openSegment, setView } = useApp();
  const { getThemeColor } = useTheme();

  const tot = base.length;
  const live = base.filter((c) => c.status === 'ACTIVE');
  const inv = live.reduce((s, c) => s + c._consid, 0);
  const val = live.reduce((s, c) => s + c._value, 0);
  const gain = val - inv;
  const gainPct = inv ? (gain / inv) * 100 : 0;

  const segGain = (k) => base.filter((c) => c._seg === k).reduce((s, c) => s + c._gain, 0);
  const cnt = (k) => base.filter((c) => c._seg === k).length;

  const A = base.filter((c) => c._seg === 'A').sort((a, b) => b._total - a._total);
  const blk = base.filter((c) => c._blocked);
  const nf = nextFest();
  const ex = exceptions(base);
  const staleNotes = PROJECTS.filter((p) => daysTo(p.noted) < -VAL_STALE_DAYS);

  const gateRows = GATE_ORDER.map(([code, label]) => {
    const hits = blk.filter((c) => c._g.code === code);
    return { code, label, n: hits.length, gain: hits.reduce((s, c) => s + c._gain, 0), clearable: CLEARABLE.has(code) };
  });
  const recoverable = gateRows.filter((r) => r.clearable).reduce((s, r) => s + r.gain, 0);
  const blockedGain = blk.reduce((s, c) => s + c._gain, 0);

  const sent = base.filter((c) => c.statements.length);
  const disputed = sent.filter((c) => c.statements[0].disputed).length;
  const noConsent = base.filter((c) => c.status === 'ACTIVE' && !c.consent.marketing).length;
  const exited = base.filter((c) => c.status === 'EXITED').length;
  const soon = triggerList(base).filter((t) => t.days <= 30).slice(0, 7);

  if (!tot) {
    return (
      <Card pad={false}>
        <Empty
          title="Nothing on book yet"
          icon={Users}
          action={<Button variant="primary" onClick={() => setView('dataio')}>Import your customer file</Button>}
        >
          The command centre answers where the value is and how much of it is locked up. Load your owners
          from <b>Import &amp; templates</b> and it fills in.
        </Empty>
      </Card>
    );
  }

  return (
    <>
      <StatsCards
        cards={[
          { label: 'Owners on book', value: tot, sub: `${live.length} active · ${tot - live.length} exited or in transfer`, icon: Users },
          { label: 'Original consideration', value: `₹${cr(inv).toFixed(1)} Cr`, sub: 'what they paid us', icon: Wallet },
          { label: 'Value held today', value: `₹${cr(val).toFixed(1)} Cr`, sub: 'at resale, floored at circle rate', icon: TrendingUp },
          { label: 'Unrealised gain', value: `₹${cr(gain).toFixed(1)} Cr`, tone: 'g', sub: `${gainPct.toFixed(0)}% — and most have not been told`, icon: Coins },
          { label: 'Contact-blocked', value: blk.length, tone: 'r', sub: `${((blk.length / tot) * 100).toFixed(0)}% · ₹${cr(blockedGain).toFixed(1)} Cr locked`, icon: Ban },
        ]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
        {['A', 'B', 'C', 'D'].map((k) => (
          <button
            key={k}
            onClick={() => openSegment(k)}
            className={`text-left bg-white dark:bg-gray-800 rounded-xl shadow hover:shadow-lg border border-gray-200
                        dark:border-gray-700 border-t-[3px] ${SEG_ACCENT[k]} p-4 transition-all duration-200`}
          >
            <p className="text-xs font-bold text-gray-700 dark:text-gray-200">{SEGLBL[k]}</p>
            <p className="text-3xl font-medium text-gray-900 dark:text-white mt-2 tabular">{cnt(k)}</p>
            <p className="text-xs font-bold tabular mt-0.5 text-gray-500 dark:text-gray-400">{inr(segGain(k))} held</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2 leading-snug">{SEGMETA[k].w}</p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5 uppercase tracking-wider font-bold">{SEGMETA[k].o}</p>
          </button>
        ))}
      </div>

      <Card
        title="Segment A — call list"
        icon={PhoneCall}
        hint={`${A.length} owners holding ₹${cr(segGain('A')).toFixed(1)} Cr of unrealised gain`}
        pad={false}
        className="mb-5"
      >
        {!A.length ? (
          <Empty title="Nobody in Segment A yet" icon={PhoneCall}>
            Segment A needs a score of 76+, a clean service record and capacity present. As the base fills
            in, they appear here.
          </Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Owner</Th><Th className="hidden md:table-cell">Holding</Th>
                  <Th right className="hidden sm:table-cell">Paid</Th><Th right>Gain</Th>
                  <Th right>Score</Th><Th className="hidden lg:table-cell">Why now</Th>
                </tr>
              </THead>
              <TBody>
                {A.slice(0, 9).map((c) => (
                  <Tr key={c.id} onClick={() => openCustomer(c.id)}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{c.city} · {c.occupation}</div>
                    </Td>
                    <Td className="hidden md:table-cell">
                      {c._project}
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">
                        {c._unit}{c._live > 1 ? ` +${c._live - 1} more` : ''}
                      </div>
                    </Td>
                    <Td right className="hidden sm:table-cell tabular">{c._paidPct.toFixed(0)}%</Td>
                    <Td right><b className={`tabular ${money}`}>{inr(c._gain)}</b></Td>
                    <Td right><ScoreBar n={c._total} /></Td>
                    <Td className="hidden lg:table-cell text-[11px] text-gray-500 dark:text-gray-400">{whyNow(c)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
        {!!A.length && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700 flex items-center gap-3 flex-wrap">
            <Button size="sm" variant="ghost" icon={ArrowRight} onClick={() => openSegment('A')}>
              See all {A.length} in the owner base
            </Button>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Showing the top 9 by score. These calls are made personally — never handed to a telecaller.
            </p>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4 sm:gap-5 mb-5">
        <ValueByProject base={base} />

        <Card title="Why records are blocked" hint="gate order, first match wins" icon={Ban}>
          <TableWrap>
            <Table>
              <THead>
                <tr><Th>Block</Th><Th right>Owners</Th><Th right>Gain locked</Th><Th right /></tr>
              </THead>
              <TBody>
                {gateRows.map((r) => (
                  <Tr key={r.code}>
                    <Td>
                      {r.label}
                      <div className="mt-0.5">
                        <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{r.code}</code>
                      </div>
                    </Td>
                    <Td right className="tabular">{r.n}</Td>
                    <Td right className={`tabular ${r.gain ? 'font-bold' : ''}`}>
                      {r.gain ? inr(r.gain) : <span className="text-gray-400 dark:text-gray-500">—</span>}
                    </Td>
                    <Td right>
                      <Badge tone={r.clearable ? 'pending' : 'neutral'}>{r.clearable ? 'clearable' : 'structural'}</Badge>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>

          <Banner kind="ok" icon={Sparkles} className="mt-4">
            <b>₹{cr(recoverable).toFixed(1)} Cr of gain sits behind blocks your own teams can clear.</b>{' '}
            Close the complaints, capture consent at the next service touch, refresh the valuation notes, and
            those owners return to every outreach list automatically. The structural rows will not move, and
            should not be worked.
          </Banner>

          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
            The gate returns a machine-readable code so the send layer enforces it independently. A rule that
            lives only in the screen gets overridden by a keen RM with an Excel export.
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <Card title="Next 30 days" hint="post-gate" icon={CalendarClock}>
          <Timeline>
            {soon.length ? soon.map((t, i) => (
              <li key={i} onClick={() => openCustomer(t.c.id)}
                  className="flex gap-3 py-2.5 cursor-pointer group">
                <span className="w-14 flex-shrink-0 text-[11px] tabular text-gray-400 dark:text-gray-500 pt-0.5">
                  {t.days === 0 ? 'today' : `in ${t.days}d`}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="text-xs text-gray-700 dark:text-gray-200">
                    <b className="text-gray-900 dark:text-white group-hover:theme-text transition-colors">{t.c.name}</b> — {t.label}
                  </span>
                  <span className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] text-gray-400 dark:text-gray-500">{t.c._project}</span>
                    <Badge tone={SEG_TONE[t.c._seg]}>{t.c._seg}</Badge>
                  </span>
                </span>
              </li>
            )) : (
              <li className="py-3 text-xs text-gray-400 dark:text-gray-500">Nothing dated in the next 30 days.</li>
            )}
          </Timeline>
          <Button size="sm" variant="ghost" icon={ArrowRight} className="mt-3" onClick={() => setView('triggers')}>
            Open the trigger calendar
          </Button>
        </Card>

        <Card title="Data health" hint="the real constraint" icon={Activity}>
          {HEALTH_FIELDS.map(([l, test]) => {
            const n = base.filter(test).length;
            const p = tot ? Math.round((n / tot) * 100) : 0;
            return <Meter key={l} label={l} value={`${p}%`} sub={`${n} of ${tot}`} cls={healthMeterCls(p)} width={p} />;
          })}
          <Banner kind="ok" icon={Sparkles} className="mt-4">
            <b>Do not run a data-collection drive.</b> Nobody fills a form for their builder. They will
            complete a profile to unlock a statement telling them their flat has appreciated{' '}
            {gainPct.toFixed(0)}%. Ship the statement first; the fields follow.
          </Banner>
        </Card>

        <Card title="What needs your decision" icon={ClipboardCheck}>
          <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed">
            {!!ex.length && (
              <li className="flex gap-2">
                <span className="theme-text mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
                <span><b>{ex.length} records are held in the exceptions queue</b> and cannot be shown to a
                  customer until reconciled.</span>
              </li>
            )}
            {!!staleNotes.length && (
              <li className="flex gap-2">
                <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
                <span><b>{staleNotes.length} valuation note{staleNotes.length > 1 ? 's are' : ' is'} over {VAL_STALE_DAYS} days old</b>,
                  holding {inr(gateRows.find((r) => r.code === 'STALE_VALUATION').gain)} of gain out of reach.</span>
              </li>
            )}
            <li className="flex gap-2">
              <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
              <span><b>{exited} owners sold without you.</b> You earned nothing on those trades. The exit
                register puts a number on the missing resale desk.</span>
            </li>
            {!!disputed && (
              <li className="flex gap-2">
                <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
                <span><b>{disputed} of {sent.length} statements sent were disputed on a figure.</b> That ratio
                  decides whether you go to 1,000 or go back to the ledger.</span>
              </li>
            )}
            <li className="flex gap-2">
              <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
              <span><b>{noConsent} active owners have no marketing consent.</b> They are legally out of reach
                until the next service touch captures it.</span>
            </li>
            {nf && (
              <li className="flex gap-2">
                <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ backgroundColor: getThemeColor() }} />
                <span><b>{nf.n} is {nf.days} days out.</b> Statements should land three to four weeks before,
                  not during.</span>
              </li>
            )}
          </ul>
        </Card>
      </div>
    </>
  );
}
