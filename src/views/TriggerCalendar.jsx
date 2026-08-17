import { useState } from 'react';
import { Home, Cake, Building2, Coins, CalendarClock, Ban, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Card, Badge, Banner, Timeline, Empty, SEG_TONE } from '../components/Ui.jsx';
import StatsCards from '../components/StatsCards.jsx';
import { Toolbar, Select } from '../components/Form.jsx';
import { inr, nextFest } from '../lib/core.js';
import { triggerList, TRIGGER_KINDS } from '../lib/derived.js';

/* House anniversaries get the brand colour. They are the occasion the
   whole registry-date rule exists to produce. */
const KIND_TONE = { home: 'variance', personal: 'purple', portfolio: 'progress', money: 'success' };
const KIND_ICON = { home: Home, personal: Cake, portfolio: Building2, money: Coins };

function Box({ title, list, openCustomer }) {
  return (
    <Card title={title} icon={CalendarClock} hint={<span className="tabular">{list.length}</span>}>
      <Timeline>
        {list.length ? list.slice(0, 16).map((x, i) => {
          const Icon = KIND_ICON[x.kind] || CalendarClock;
          return (
            <li key={i} onClick={() => openCustomer(x.c.id)} className="flex gap-3 py-2.5 cursor-pointer group">
              <span className="w-12 flex-shrink-0 text-[11px] tabular text-gray-400 dark:text-gray-500 pt-0.5">
                {x.days === 0 ? 'today' : `${x.days}d`}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2 flex-wrap">
                  <b className="text-[13px] text-gray-900 dark:text-white group-hover:theme-text transition-colors">
                    {x.c.name}
                  </b>
                  <Badge tone={KIND_TONE[x.kind]}>
                    <Icon className="w-3 h-3" />{TRIGGER_KINDS[x.kind] || x.kind}
                  </Badge>
                </span>
                <span className="block text-[11.5px] text-gray-600 dark:text-gray-300 mt-0.5">{x.label}</span>
                <span className="flex items-center gap-2 mt-1">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">
                    {x.c._project} · gain {inr(x.c._gain)}
                  </span>
                  <Badge tone={SEG_TONE[x.c._seg]}>{x.c._seg}</Badge>
                </span>
              </span>
            </li>
          );
        }) : (
          <li className="py-3 text-xs text-gray-400 dark:text-gray-500">Nothing in this window.</li>
        )}
      </Timeline>
    </Card>
  );
}

export default function TriggerCalendar() {
  const { base, openCustomer } = useApp();
  const [kind, setKind] = useState('');
  const all = triggerList(base);
  const t = kind ? all.filter((x) => x.kind === kind) : all;
  const nf = nextFest();
  const bk = (lo, hi) => t.filter((x) => x.days >= lo && x.days <= hi);
  const blocked = base.filter((c) => c._blocked).length;
  const count = (k) => all.filter((x) => x.kind === k).length;

  return (
    <>
      <Banner kind="info" icon={Ban} className="mb-5">
        <b>Gate applied.</b> {blocked} {blocked === 1 ? 'owner is' : 'owners are'} removed from every list on
        this page — exited, in transfer, in litigation, with an open complaint, without marketing consent, or
        sitting on a stale valuation note. They receive nothing until the block clears, and they return
        automatically when it does.
        {nf && <> Next auspicious window: <b>{nf.n}</b>, {nf.days} days out.</>}
      </Banner>

      <StatsCards
        cards={[
          { key: 'home', label: 'House anniversaries', value: count('home'), tone: 'o', sub: 'from the date of registry', icon: Home },
          { key: 'personal', label: 'Personal occasions', value: count('personal'), sub: 'birthdays, children, anniversaries', icon: Cake },
          { key: 'portfolio', label: 'Portfolio milestones', value: count('portfolio'), sub: 'booking and possession', icon: Building2 },
          { key: 'money', label: 'Financial windows', value: count('money'), sub: 'loan closure, LTCG', icon: Coins },
          { label: 'In the next 7 days', value: all.filter((x) => x.days <= 7).length, tone: 'o', sub: 'act on these first', icon: CalendarClock },
        ]}
        activeFilter={kind}
        onCardClick={(k) => setKind(k ?? '')}
      />

      <Toolbar>
        <div className="w-full sm:w-72">
          <Select value={kind} onChange={setKind} allowEmpty emptyLabel="Every kind of occasion"
            placeholder="Every kind of occasion"
            options={Object.entries(TRIGGER_KINDS).map(([k, l]) => [k, `${l} — ${count(k)}`])} />
        </div>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">
          {t.length} dated reasons over 90 days
        </span>
      </Toolbar>

      {!all.length ? (
        <Card pad={false} className="mb-5">
          <Empty title="Nothing dated in the next 90 days" icon={CalendarClock}>
            Triggers are computed from dates on the record: the date of registry gives the house anniversary,
            and dates of birth give the birthdays. If the base is loaded but this is empty, those dates are
            missing — the exceptions queue will tell you for whom.
          </Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 mb-5">
          <Box title="Next 7 days" list={bk(0, 7)} openCustomer={openCustomer} />
          <Box title="8 – 30 days" list={bk(8, 30)} openCustomer={openCustomer} />
          <Box title="31 – 90 days" list={bk(31, 90)} openCustomer={openCustomer} />
        </div>
      )}

      <Card title="Why the house anniversary is the one that matters" icon={Home}>
        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed">
          A birthday message is one of forty a person receives that day. The anniversary of the day their
          registry was executed is one nobody else in their life knows about — and it is about the single
          largest purchase the family has ever made. It is the only date in this system that is
          simultaneously personal, financial and exclusively yours to know. That is why the date of registry
          is mandatory on every record: without it, this call can never be made.
        </p>
      </Card>
    </>
  );
}
