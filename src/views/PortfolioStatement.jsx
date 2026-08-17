import { Printer, FileText, Sparkles, Ban } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Card, Empty, Micro, Timeline } from '../components/Ui.jsx';
import { Select, Button, Toolbar } from '../components/Form.jsx';
import RateLadder from '../components/RateLadder.jsx';
import { TODAY, fmtD, inr, inrF, psf } from '../lib/core.js';
import { roll } from '../lib/derived.js';

export default function PortfolioStatement() {
  const { base, stmtId, setStmtId, setView } = useApp();

  /* the picker only ever offers owners the gate has cleared */
  const pool = base.filter((c) => !c._blocked && c._live).sort((a, b) => b._gain - a._gain);

  if (!pool.length) {
    return (
      <Card pad={false}>
        <Empty
          title="No owner currently clears the gate"
          icon={Ban}
          action={<Button variant="ghost" onClick={() => setView('base')}>Open the owner base</Button>}
        >
          A statement can only be produced for an owner with marketing consent, no open complaint, a current
          valuation note and a live unit. {base.length ? 'Every owner on the base is currently blocked by one of those.' : 'Load your base first.'}
        </Empty>
      </Card>
    );
  }

  const c = pool.find((x) => x.id === stmtId) || pool[0];
  const r = roll(c);
  const u = r.units[0];
  const y = u.heldYrs.toFixed(1);
  const gainPct = (r.gain / r.consideration) * 100;
  const booked = c.referrals.filter((x) => x.status === 'Booked').length;

  return (
    <>
      <Toolbar className="no-print">
        <div className="w-full sm:w-96">
          <Select
            value={c.id}
            onChange={setStmtId}
            allowEmpty={false}
            alwaysShowSearch
            options={pool.map((x) => ({ value: x.id, label: x.name, sub: `${x._project} ${x._unit} · gain ${inr(x._gain)}` }))}
          />
        </div>
        <Button variant="ghost" icon={Printer} onClick={() => window.print()}>Print / save as PDF</Button>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {base.filter((x) => x._blocked).length} blocked owners are excluded from this picker by design.
        </span>
      </Toolbar>

      {/* The customer-facing sheet. Deliberately light-only: it is
          printed and sent as a PDF, and a dark statement is unreadable
          on paper and wastes a cartridge. */}
      <div className="print-plain max-w-[790px] mx-auto bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
        <div className="flex items-center gap-3 px-6 sm:px-8 py-5 bg-[#17171A] text-white">
          <div className="w-3 h-3 rounded-sm bg-[#F97316] flex-shrink-0" />
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight">Your property, {y} years on</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {u.entity} · Owner portfolio statement · {fmtD(TODAY)}
            </p>
          </div>
        </div>

        <div className="px-6 sm:px-8 py-6 text-gray-900">
          <div className="flex justify-between gap-4 flex-wrap">
            <div>
              <Micro>Prepared for</Micro>
              <p className="text-[15px] font-bold mt-1">{c.salutation} {c.name}</p>
              <p className="text-[11px] text-gray-500">{c.id} · {c.city}</p>
            </div>
            <div className="text-right">
              <Micro>Your unit</Micro>
              <p className="text-[15px] font-bold mt-1">{u.unit}</p>
              <p className="text-[11px] text-gray-500">{u.project} · {u.type} · {u.saleable} sq.ft.</p>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-[#FEF0E5] border border-orange-200 px-5 py-5 text-center">
            <p className="text-xs text-[#8A3B06] font-medium">What your home has gained since you booked it</p>
            <p className="text-4xl font-black text-[#15803D] tabular mt-1.5">{inr(r.gain)}</p>
            <p className="text-xs text-[#8A3B06] tabular mt-1">
              {gainPct.toFixed(0)}% over {y} years · {u.cagr.toFixed(1)}% compounded each year
            </p>
          </div>

          <div className="mt-6">
            <Micro className="mb-2">Rate per sq.ft. — what you paid, what the market says today</Micro>
            <RateLadder u={u} labels={['You paid', 'Govt. circle', 'Recent resale']} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
            {[
              ['You have paid', inrF(r.paid), `${((r.paid / r.consideration) * 100).toFixed(0)}% of ${inrF(r.consideration)}`],
              ['Value today', inrF(r.value), `at recent resale in ${u.project}`],
              ['Booked on', fmtD(u.bookDate), u.regDate ? 'Registered ' + fmtD(u.regDate) : 'Registry pending'],
            ].map(([l, v, s]) => (
              <div key={l} className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-3">
                <p className="text-[11px] text-gray-500">{l}</p>
                <p className="text-base font-bold tabular mt-0.5">{v}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{s}</p>
              </div>
            ))}
          </div>

          <Micro className="mt-6 mb-2">Your journey with us</Micro>
          <ul className="divide-y divide-gray-100">
            <StmtLine d={fmtD(u.bookDate)} t={`Booked ${u.unit} at ${psf(u.rate)} per sq.ft.`} />
            {u.regDate && <StmtLine d={fmtD(u.regDate)} t="Registry completed — the day it legally became yours" />}
            {u.possDate && <StmtLine d={fmtD(u.possDate)} t="Possession handed over" />}
            {!!booked && (
              <StmtLine d="—" t={
                <>You introduced {booked} famil{booked > 1 ? 'ies' : 'y'} who now live here{' '}
                  <b className="text-[#15803D]">Thank you</b></>
              } />
            )}
            <StmtLine d={fmtD(TODAY)} t={<>Assessed value today <b className="text-[#15803D] tabular">{inrF(r.value)}</b></>} />
          </ul>

          <div className="mt-6 rounded-xl border border-orange-200 bg-[#FEF0E5] px-5 py-4">
            <h4 className="text-sm font-bold text-[#8A3B06]">
              Get this every quarter — and unlock what sits underneath it
            </h4>
            <p className="text-[11.5px] text-[#8A3B06] mt-1.5 leading-relaxed">
              Complete your owner profile once and we will send this statement four times a year, along with:
            </p>
            <ul className="mt-2 space-y-1 text-[11.5px] text-[#8A3B06] list-disc pl-4">
              <li>First right on new launches at pre-launch rate, 72 hours before public opening</li>
              <li>Exchange programme — we assess and buy back your unit and set it against your next one</li>
              <li>Referral rewards when someone you introduce books with us</li>
            </ul>
            <p className="text-[11px] text-gray-600 mt-3">
              The profile asks for: date of birth · wedding anniversary · children's dates of birth ·
              occupation · who introduced you to us
            </p>
          </div>

          <p className="mt-6 text-[10.5px] text-gray-500 leading-relaxed">
            Assessed value is derived from registered resale transactions in {u.project} over the last two
            quarters, floored at the prevailing government circle rate, per the valuation note dated{' '}
            {fmtD(u.val.notedOn)}. It is an indicative assessment of market value — not an offer, a
            guarantee, or a projection of future returns. Property values can fall as well as rise.{' '}
            {u.entity} · RERA registration numbers available on request.
          </p>
        </div>
      </div>

      <Card title="Why this page is the whole platform" icon={Sparkles}
            className="max-w-[790px] mx-auto mt-5 no-print">
        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed">
          This single page does three jobs. It is a <b>loyalty product</b> no builder in the city currently
          gives. It is a <b>data-capture mechanism</b> that fills your empty birthday and anniversary fields
          without one form-filling drive. And it is a <b>re-investment pitch</b> that reframes "the flat I
          bought" into "the investment that returned {gainPct.toFixed(0)}%". Ship this before anything else
          on the platform — and pilot on 50, not 1,000, because every statement is also an invitation to
          audit your own ledger.
        </p>
      </Card>
    </>
  );
}

const StmtLine = ({ d, t }) => (
  <li className="flex gap-3 py-2">
    <span className="w-20 flex-shrink-0 text-[11px] tabular text-gray-500">{d}</span>
    <span className="flex-1 min-w-0 text-xs text-gray-800">{t}</span>
  </li>
);
