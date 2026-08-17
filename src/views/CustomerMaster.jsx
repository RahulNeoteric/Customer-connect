import {
  UserSquare2, PenLine, FileText, Mail, PhoneCall, RefreshCw, Upload, UserPlus,
  ShieldCheck, Gauge, IdCard,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Row, KV, Meter, Micro, Empty, Dot, confMeterCls, SEG_TONE, money,
} from '../components/Ui.jsx';
import { Select, Button, IconButton } from '../components/Form.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import CustomerEditor from './CustomerEditor.jsx';
import { initials, inrF, fmtD } from '../lib/core.js';
import { roll, confidence, STATUSLBL, segDisplay } from '../lib/derived.js';
import { can } from '../lib/auth.js';

import MOverview from './master/MOverview.jsx';
import MPortfolio from './master/MPortfolio.jsx';
import MLedger from './master/MLedger.jsx';
import MRelationship from './master/MRelationship.jsx';
import MTriggers from './master/MTriggers.jsx';
import MDocuments from './master/MDocuments.jsx';
import MActivity from './master/MActivity.jsx';
import MGovernance from './master/MGovernance.jsx';

const CTABS = [
  ['overview', 'Overview'], ['portfolio', 'Portfolio'], ['ledger', 'Ledger'],
  ['relationship', 'Relationship'], ['triggers', 'Trigger dates'], ['documents', 'Documents'],
  ['activity', 'Activity log'], ['governance', 'Consent & gate'],
];

const TAB_VIEWS = {
  overview: MOverview, portfolio: MPortfolio, ledger: MLedger, relationship: MRelationship,
  triggers: MTriggers, documents: MDocuments, activity: MActivity, governance: MGovernance,
};

const segTone = (sd) => SEG_TONE[sd.cls] || (sd.cls === 'r' ? 'blocked' : sd.cls === 'w' ? 'pending' : 'neutral');

export default function CustomerMaster() {
  const {
    base, cid, setCid, tab, setTab, weights, openStatement, user, editId, setEditId, setView,
  } = useApp();
  const { getThemeColor } = useTheme();

  /* land on the strongest Segment A record when nobody has been picked */
  const c = base.find((x) => x.id === cid) || base.find((x) => x._seg === 'A') || base[0];

  if (!c) {
    return (
      <Card pad={false}>
        <Empty
          title="No owners on book"
          icon={UserSquare2}
          action={
            <>
              <Button variant="primary" icon={Upload} onClick={() => setView('dataio')}>Import your customer file</Button>
              {can(user, 'editCustomers') && (
                <Button variant="ghost" icon={UserPlus} onClick={() => { setView('intake'); setEditId('new'); }}>
                  Add one by hand
                </Button>
              )}
            </>
          }
        >
          Nothing has been loaded yet. Download a template from <b>Import &amp; templates</b>, fill it from
          your existing Excel file, and upload it.
        </Empty>
      </Card>
    );
  }

  const r = roll(c);
  const cf = confidence(c);
  const sd = segDisplay(c);
  const g = c._g;
  const s = c._s;
  const Tab = TAB_VIEWS[tab];

  return (
    <>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 mb-5">
        <div className="p-4 sm:p-5 flex flex-wrap items-start gap-4">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-base font-bold flex-shrink-0 shadow-sm"
            style={{ background: `linear-gradient(135deg, ${getThemeColor()}, ${getThemeColor()}99)` }}
          >
            {initials(c.name)}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">
              {c.salutation} {c.name}
            </h2>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Badge tone={segTone(sd)}>{sd.t}</Badge>
              <Badge tone={c.status === 'ACTIVE' ? 'success' : 'blocked'}>{STATUSLBL[c.status]}</Badge>
              <Badge tone={g.open ? 'success' : 'blocked'}>{g.open ? 'contact open' : 'gate closed'}</Badge>
              {c._live > 1 && <Badge tone="purple">{c._live} units</Badge>}
              <Badge tone={cf.pct >= 80 ? 'success' : cf.pct >= 60 ? 'pending' : 'blocked'}>
                data confidence {cf.pct}%
              </Badge>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2">
              {c.id} · {c.city} · {c.occupation && c.occupation !== 'Not captured' ? c.occupation : 'occupation not captured'} · {c.mobile}
            </p>
          </div>
          <div className="flex items-start gap-2 flex-wrap">
            {can(user, 'editCustomers') && (
              <Button size="sm" variant="ghost" icon={PenLine} onClick={() => setEditId(c.id)}>Edit record</Button>
            )}
            <div className="w-56">
              <Select
                value={c.id}
                onChange={(v) => { setCid(v); setTab('overview'); }}
                allowEmpty={false}
                alwaysShowSearch
                options={base.map((x) => ({ value: x.id, label: x.name, sub: `${x._unit} · ${STATUSLBL[x.status]}` }))}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 border-t border-gray-200 dark:border-gray-700">
          <Strip label="Units held" v={
            <>
              {c._live}
              {c.units.length > c._live && (
                <span className="text-[11px] font-normal text-gray-400 dark:text-gray-500"> (+{c.units.length - c._live} exited)</span>
              )}
            </>
          } />
          <Strip label="Consideration" v={c._live ? inrF(r.consideration) : '—'} />
          <Strip label="Paid" v={c._live ? inrF(r.paid) : '—'} />
          <Strip label="Outstanding" v={c._live ? inrF(r.outstanding) : '—'}
                 tone={r.outstanding > 0 ? 'text-orange-600 dark:text-orange-400' : ''} />
          <Strip label="Value today" v={c._live ? inrF(r.value) : '—'} />
          <Strip label="Unrealised gain" v={c._live ? inrF(r.gain) : '—'} tone={money} />
          <Strip label="Propensity" v={g.open ? s.total : '—'} />
        </div>

        <div className="flex gap-1 px-2 border-t border-gray-200 dark:border-gray-700 overflow-x-auto no-scrollbar">
          {CTABS.map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors
                ${tab === k
                  ? 'font-semibold theme-text'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
              style={tab === k ? { borderBottomColor: getThemeColor() } : undefined}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-4 sm:gap-5 items-start">
        <div className="w-full xl:w-[300px] xl:flex-shrink-0 space-y-4 sm:space-y-5">
          <Rail c={c} cf={cf} weights={weights} onStatement={() => openStatement(c.id)} />
        </div>
        <div className="flex-1 min-w-0 w-full"><Tab c={c} /></div>
      </div>

      {editId && <CustomerEditor id={editId} onClose={() => setEditId(null)} />}
    </>
  );
}

const Strip = ({ label, v, tone = '' }) => (
  <div className="px-4 py-3 border-r border-b sm:border-b-0 border-gray-200 dark:border-gray-700 last:border-r-0">
    <Micro>{label}</Micro>
    <p className={`text-sm font-bold tabular mt-1 ${tone || 'text-gray-900 dark:text-white'}`}>{v}</p>
  </div>
);

function Rail({ c, cf, weights, onStatement }) {
  const g = c._g;
  const s = c._s;
  const addrOk = !!c.corrAddr && !c.corrAddr.includes('not updated');
  const miss = [
    c._noRegistry && 'date of registry',
    !c.dob && 'date of birth',
    !c.anniversary && c.coApplicant && 'wedding anniversary',
    (c.children || []).some((k) => !k.dob) && "a child's date of birth",
    !c.incomeBand && 'income band',
    !addrOk && 'current address',
  ].filter(Boolean);

  return (
    <>
      <Card title="Identity" icon={IdCard}>
        <KV>
          <Row k="Customer ID" v={c.id} />
          <Row k="PAN" v={c.pan} />
          <Row k="KYC completed" v={fmtD(c.kycDate)} />
          <Row
            k="Co-applicant"
            miss={!c.coApplicant}
            v={c.coApplicant ? (
              <>
                {c.coApplicant}
                <span className="block text-[10px] font-normal text-gray-400 dark:text-gray-500">
                  {c.coRelation}{c.coOnAgreement ? ', on agreement' : ', not on agreement'}
                </span>
              </>
            ) : null}
          />
          <Row k="Mobile" v={c.mobile} />
          <Row k="Community" v={c.community} />
          <Row k="Source" v={c.source} />
          <Row k="Referred by" v={c.referredBy ? c.referredBy.n : '—'} />
          <Row k="Address" v={addrOk ? c.corrAddr : null} miss={!addrOk} />
        </KV>
      </Card>

      <Card title="Data confidence" icon={ShieldCheck} hint={<span className="tabular">{cf.pass}/{cf.total}</span>}>
        <Meter label="Ready to show the customer" value={`${cf.pct}%`} cls={confMeterCls(cf.pct)} width={cf.pct} />
        <div className="mt-3 space-y-1">
          {cf.checks.map(([l, ok]) => (
            <div key={l} className="flex items-start gap-2 text-[11.5px]">
              <span className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className={ok ? 'text-gray-600 dark:text-gray-300' : 'text-red-600 dark:text-red-400'}>{l}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Propensity"
        icon={Gauge}
        hint={`${weights.capacity}/${weights.trust}/${weights.timing}/${weights.engagement}`}
      >
        {g.open ? (
          [['capacity', 'Capacity'], ['trust', 'Trust'], ['timing', 'Timing'], ['engagement', 'Engagement']]
            .map(([k, l]) => (
              <Meter key={k} label={l} value={Math.round(s[k])} cls={s[k] >= 65 ? 'o' : ''} width={s[k]} />
            ))
        ) : (
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            Not scored. The gate is closed, so segment is set by rule. The score is meaningless until the
            block clears.
          </p>
        )}
      </Card>

      <Card title="Actions">
        <div className="space-y-2">
          <Button variant="primary" icon={FileText} className="w-full" disabled={!g.open} onClick={onStatement}>
            Generate portfolio statement
          </Button>
          <Button variant="ghost" icon={Mail} className="w-full" disabled={!g.open}>Add to launch invite list</Button>
          <Button variant="ghost" icon={PhoneCall} className="w-full">Log a call</Button>
          <Button variant="ghost" icon={RefreshCw} className="w-full">Request profile update</Button>
        </div>
        {!g.open && (
          <p className="text-[11px] text-red-600 dark:text-red-400 mt-3 leading-relaxed">
            Outbound disabled by the gate — enforced at send time as well as here.
          </p>
        )}
        {!!miss.length && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-2.5 leading-relaxed">
            Missing: {miss.join(', ')}.
          </p>
        )}
      </Card>
    </>
  );
}
