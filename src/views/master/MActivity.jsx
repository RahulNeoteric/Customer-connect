import { History } from 'lucide-react';
import { Card, Badge, Timeline } from '../../components/Ui.jsx';
import { fmtD } from '../../lib/core.js';
import { activityFor } from '../../lib/derived.js';

const tone = (w) =>
  w === 'System' ? 'purple'
  : w === 'Service' || w === 'Legal' ? 'blocked'
  : w === 'Referral' || w === 'Event' || w === 'Statement' ? 'variance'
  : 'neutral';

export default function MActivity({ c }) {
  const rows = activityFor(c);
  return (
    <Card title="Activity log" icon={History} hint="every touch, by name">
      {rows.length ? (
        <Timeline>
          {rows.map((a, i) => (
            <li key={i} className="flex gap-3 py-2.5">
              <span className="w-20 flex-shrink-0 text-[11px] tabular text-gray-400 dark:text-gray-500 pt-0.5">{fmtD(a.d)}</span>
              <span className="flex-1 min-w-0">
                <span className="text-xs text-gray-700 dark:text-gray-200">
                  <Badge tone={tone(a.w)} className="mr-1.5">{a.w}</Badge>
                  {a.t}
                </span>
                <span className="block text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">by {a.by}</span>
              </span>
            </li>
          ))}
        </Timeline>
      ) : (
        <p className="text-[13px] text-gray-500 dark:text-gray-400">Nothing logged against this owner yet.</p>
      )}
      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-4 leading-relaxed">
        This log is the only thing that will ever let you re-fit the four weights against real second
        purchases. Until you have two quarters of outcomes here, 40/25/20/15 is a written, testable guess
        and nothing more.
      </p>
    </Card>
  );
}
