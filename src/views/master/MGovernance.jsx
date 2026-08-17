import { ShieldCheck, Ban, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Banner, Row, KV, Timeline, Micro } from '../../components/Ui.jsx';
import { fmtD } from '../../lib/core.js';
import { GATE_ORDER } from '../../lib/derived.js';

const YN = ({ on }) => (on ? <Badge tone="success">yes</Badge> : <Badge tone="neutral">no</Badge>);

export default function MGovernance({ c }) {
  const g = c._g;
  const cs = c.consent;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
      <Card title="Consent — DPDP" icon={ShieldCheck}>
        <KV>
          <Row k="WhatsApp" v={<YN on={cs.whatsapp} />} />
          <Row k="SMS" v={<YN on={cs.sms} />} />
          <Row k="Email" v={<YN on={cs.email} />} />
          <Row k="Marketing" v={cs.marketing ? <Badge tone="success">yes</Badge> : <Badge tone="blocked">declined</Badge>} />
          <Row k="Recorded on" v={fmtD(cs.date)} miss={!cs.date} />
          <Row k="Children's data held" v={cs.children ? <Badge tone="pending">yes</Badge> : <Badge tone="neutral">no</Badge>} />
        </KV>

        {cs.purpose && (
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
            <b>Purpose stated:</b> {cs.purpose}
          </p>
        )}

        {!cs.marketing && (
          <Banner kind="block" icon={Ban} className="mt-4">
            <b>No marketing consent.</b> Service and transactional messages only. A legal block, not a
            preference — it overrides any score and is enforced at send time.
          </Banner>
        )}

        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
          Marketing consent is captured separately from service consent, with the purpose stated and a
          withdrawal path on every message. Children's dates of birth need verifiable parental consent —
          worth asking whether that field earns its regulatory weight at all.
        </p>
      </Card>

      <Card title="Contact gate" icon={g.open ? CheckCircle2 : Ban}>
        <Banner kind={g.open ? 'ok' : 'block'} icon={g.open ? CheckCircle2 : Ban}>
          <b>{g.open ? 'OPEN' : 'CLOSED'}</b> ·{' '}
          <code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[11px]">{g.code}</code>
          <br />{g.why}
        </Banner>

        <div className="mt-4">
          <Micro className="mb-2">Evaluation order — first match wins</Micro>
          <Timeline>
            {GATE_ORDER.map(([code, label, test]) => (
              <li key={code} className="flex gap-3 py-2 items-start">
                <span className="w-16 flex-shrink-0">
                  {test(c) ? <Badge tone="blocked">blocks</Badge> : <Badge tone="success">clear</Badge>}
                </span>
                <span className="flex-1 min-w-0 text-xs text-gray-700 dark:text-gray-200">
                  {label}
                  <span className="block mt-0.5">
                    <code className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400">{code}</code>
                  </span>
                </span>
              </li>
            ))}
          </Timeline>
        </div>
      </Card>
    </div>
  );
}
