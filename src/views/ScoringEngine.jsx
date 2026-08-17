import { SlidersHorizontal, Calculator, ShieldAlert, RotateCcw, Beaker } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Card, Banner } from '../components/Ui.jsx';
import { Button } from '../components/Form.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { DEFAULT_W, TRUST_HEAVY_W } from '../lib/derived.js';
import { can } from '../lib/auth.js';

const PILLARS = [
  ['capacity', 'Capacity', 'Can they write the cheque'],
  ['trust', 'Trust', 'Should we even be talking'],
  ['timing', 'Timing', 'Is the window open now'],
  ['engagement', 'Engagement', 'Are they already an advocate'],
];

const SEG_ACCENT = {
  A: 'border-t-orange-500', B: 'border-t-blue-500',
  C: 'border-t-red-500', D: 'border-t-purple-500',
};

export default function ScoringEngine() {
  const { base, weights, setWeights, user } = useApp();
  const { getThemeColor } = useTheme();
  const cnt = (k) => base.filter((c) => c._seg === k).length;
  const mayEdit = can(user, 'editWeights');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.1fr] gap-4 sm:gap-5">
      <Card title="Weights" icon={SlidersHorizontal} hint="segments redraw live">
        {PILLARS.map(([k, l, d]) => (
          <div key={k} className="mb-4 last:mb-0">
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-gray-900 dark:text-white">{l}</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">{d}</p>
              </div>
              <b className="text-sm tabular text-gray-900 dark:text-white flex-shrink-0">{weights[k]}%</b>
            </div>
            <input
              type="range" min="0" max="60" value={weights[k]}
              aria-label={`${l} weight`}
              disabled={!mayEdit}
              onChange={(e) => setWeights((w) => ({ ...w, [k]: +e.target.value }))}
              style={{ accentColor: getThemeColor() }}
              className="w-full h-1.5 rounded-full appearance-none bg-gray-200 dark:bg-gray-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        ))}

        {mayEdit && (
          <div className="flex gap-2 flex-wrap mt-5">
            <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => setWeights(DEFAULT_W)}>
              Reset to 40 / 25 / 20 / 15
            </Button>
            <Button size="sm" variant="ghost" icon={Beaker} onClick={() => setWeights(TRUST_HEAVY_W)}>
              Try trust-heavy
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
          {['A', 'B', 'C', 'D'].map((k) => (
            <div key={k} className={`rounded-lg border border-gray-200 dark:border-gray-700 border-t-[3px]
                                     ${SEG_ACCENT[k]} bg-gray-50 dark:bg-gray-900/40 p-3`}>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">Segment {k}</p>
              <p className="text-2xl font-medium tabular text-gray-900 dark:text-white mt-1">{cnt(k)}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="What each pillar is made of" icon={Calculator}>
        <div className="bg-gray-50 dark:bg-gray-900/40 p-3.5 rounded-lg border border-gray-200 dark:border-gray-700
                        text-[12px] leading-relaxed text-gray-600 dark:text-gray-300 space-y-1.5">
          <p><b className="text-gray-900 dark:text-white">Capacity</b> = paid-up ratio (30) + loan-closure proximity (25) + unrealised gain quantum (25) + occupation band (20)</p>
          <p><b className="text-gray-900 dark:text-white">Trust</b> = zero open complaints (35) + NPS (30) + payment discipline less cheque returns (25) + no litigation (10)</p>
          <p><b className="text-gray-900 dark:text-white">Timing</b> = holding ≥ 24 months (30) + loan closed or prepaying (25) + life-stage trigger within 45 days (25) + festive window (20)</p>
          <p><b className="text-gray-900 dark:text-white">Engagement</b> = referrals given (40) + events attended (30) + site visits and portal logins (30)</p>
        </div>

        <h4 className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mt-5 mb-3">
          Rules the score cannot override
        </h4>
        <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed list-disc pl-4 marker:text-gray-300 dark:marker:text-gray-600">
          <li><b>The gate runs first, in fixed order.</b> Exited, transfer pending, litigation, open complaint,
            no consent, stale valuation. Any hit forces Segment C regardless of score.</li>
          <li><b>Segment A never goes to a telecaller.</b> These are ₹40 L to ₹1 Cr second purchases from people
            who already trust you. The CEO or GM calls personally, or nobody does.</li>
          <li><b>Segment D is not a failure bucket.</b> High trust, low capacity — the referral engine, and the
            programme is built for them, not for sales.</li>
          <li><b>Valuation is resale-led and floored at circle rate.</b> Never your own ask price.</li>
          <li><b>Weights are a hypothesis.</b> Re-fit them against actual second-purchase conversions after two
            quarters. Whatever you set today is a written, testable guess and nothing more.</li>
        </ul>

        {!mayEdit && (
          <Banner kind="info" icon={ShieldAlert} className="mt-4">
            Your role can see the weights but not change them. Only an administrator, the CEO or the GM can
            move them, because moving a weight redraws every segment in the system at once.
          </Banner>
        )}
      </Card>
    </div>
  );
}
