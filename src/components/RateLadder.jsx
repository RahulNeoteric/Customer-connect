import { psf } from '../lib/core.js';

/* The three-band rate ladder: what was paid, the government circle rate,
   and the recent registered resale. Used on the customer master and on
   the customer-facing statement, with different label wording. */
export default function RateLadder({ u, labels = ['paid', 'circle', 'resale'], className = '' }) {
  const w1 = Math.max(8, (u.rate / u.valueRate) * 100);
  const w2 = Math.max(0, ((Math.min(u.val.circle, u.valueRate) - u.rate) / u.valueRate) * 100);
  const w3 = Math.max(0, 100 - w1 - w2);

  return (
    <div className={className}>
      <div className="flex h-2.5 rounded-sm overflow-hidden bg-gray-100 dark:bg-gray-700">
        <div className="h-full bg-gray-900 dark:bg-gray-300" style={{ width: `${w1}%` }} />
        <div className="h-full bg-gray-300 dark:bg-gray-500" style={{ width: `${w2}%` }} />
        <div className="h-full theme-bg" style={{ width: `${w3}%` }} />
      </div>
      <div className="flex mt-1.5 text-[10px] text-gray-400 dark:text-gray-500">
        <div style={{ width: `${w1}%` }} className="min-w-0">
          <span className="block truncate">{labels[0]}</span>
          <b className="block tabular text-gray-700 dark:text-gray-200 truncate">{psf(u.rate)}</b>
        </div>
        <div style={{ width: `${w2}%` }} className="min-w-0">
          <span className="block truncate">{labels[1]}</span>
          <b className="block tabular text-gray-700 dark:text-gray-200 truncate">{psf(u.val.circle)}</b>
        </div>
        <div style={{ width: `${w3}%` }} className="min-w-0 text-right">
          <span className="block truncate">{labels[2]}</span>
          <b className="block tabular text-gray-700 dark:text-gray-200 truncate">{psf(u.val.resale)}</b>
        </div>
      </div>
    </div>
  );
}
