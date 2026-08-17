/* =====================================================================
   UI PRIMITIVES — the Nexora surface language: white/gray-800 cards,
   rounded-lg buttons and inputs, rounded-xl panels, every colour with a
   paired dark: variant. A bg-white without a dark:bg-gray-800 is a bug.
   ===================================================================== */
import { useTheme } from '../context/ThemeContext.jsx';

/* ---- status badges -------------------------------------------------
   One fixed light/dark map. Reuse it for any new status; do not invent
   colours. amber = pending, blue/indigo = in progress, green/teal =
   complete, red = blocked, gray/slate = neutral, orange = variance. */
export const STATUS_BADGE = {
  neutral:  'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  pending:  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  indigo:   'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  teal:     'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  variance: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  cyan:     'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
  success:  'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  paused:   'bg-slate-200 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300',
  blocked:  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  purple:   'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
};

/* The four segments map onto the status palette rather than getting
   colours of their own. */
export const SEG_TONE = { A: 'variance', B: 'progress', C: 'blocked', D: 'purple' };

export const Badge = ({ tone = 'neutral', children, className = '' }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap
                    ${STATUS_BADGE[tone] || STATUS_BADGE.neutral} ${className}`}>
    {children}
  </span>
);

/* kept as `Chip` too — a lot of call sites read better that way */
export const Chip = Badge;

/* ---- cards ---- */
export function Card({ title, hint, icon: Icon, children, className = '', bodyClass = 'p-4 sm:p-5', pad = true, actions }) {
  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 ${className}`}>
      {(title || actions) && (
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-gray-200 dark:border-gray-700">
          {Icon && <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />}
          <h3 className="text-base font-bold text-gray-900 dark:text-white min-w-0 truncate">{title}</h3>
          {hint && <span className="ml-auto text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">{hint}</span>}
          {actions && <div className={`flex items-center gap-2 flex-shrink-0 ${hint ? '' : 'ml-auto'}`}>{actions}</div>}
        </div>
      )}
      {pad ? <div className={bodyClass}>{children}</div> : children}
    </div>
  );
}

/* Inset panel inside a drawer, grouping related fields. */
export const Panel = ({ children, className = '' }) => (
  <div className={`bg-gray-50 dark:bg-gray-900/40 p-3 rounded-lg border border-gray-200 dark:border-gray-700 ${className}`}>
    {children}
  </div>
);

/* ---- coloured info / alert panel ---- */
const BANNER = {
  info:  ['bg-blue-50 dark:bg-blue-900/10',   'border-blue-200 dark:border-blue-800/40',   'text-blue-900 dark:text-blue-200',   'bg-blue-100 dark:bg-blue-900/30',   'text-blue-500'],
  warn:  ['bg-amber-50 dark:bg-amber-900/10', 'border-amber-200 dark:border-amber-800/40', 'text-amber-900 dark:text-amber-200', 'bg-amber-100 dark:bg-amber-900/30', 'text-amber-500'],
  block: ['bg-red-50 dark:bg-red-900/10',     'border-red-200 dark:border-red-800/40',     'text-red-900 dark:text-red-200',     'bg-red-100 dark:bg-red-900/30',     'text-red-500'],
  good:  ['bg-green-50 dark:bg-green-900/10', 'border-green-200 dark:border-green-800/40', 'text-green-900 dark:text-green-200', 'bg-green-100 dark:bg-green-900/30', 'text-green-500'],
  ok:    ['bg-orange-50 dark:bg-orange-900/10', 'border-orange-200 dark:border-orange-800/40', 'text-orange-900 dark:text-orange-200', 'bg-orange-100 dark:bg-orange-900/30', 'text-orange-500'],
};

export function Banner({ kind = 'info', icon: Icon, children, className = '' }) {
  const [bg, border, text, tile, iconColor] = BANNER[kind] || BANNER.info;
  return (
    <div className={`${bg} ${border} ${text} border rounded-xl p-3.5 text-[13px] leading-relaxed flex gap-3 ${className}`}>
      {Icon && (
        <div className={`w-8 h-8 ${tile} rounded-lg flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/* ---- micro-label + value, the pattern used everywhere ---- */
export const Micro = ({ children, className = '' }) => (
  <p className={`text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ${className}`}>{children}</p>
);

export const Row = ({ k, v, miss }) => (
  <div className="flex items-baseline gap-3 py-2 border-b border-gray-100 dark:border-gray-700/60 last:border-0">
    <span className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">{k}</span>
    <span className={`ml-auto text-[13px] font-bold text-right min-w-0
      ${miss || v == null || v === '' ? 'text-gray-400 dark:text-gray-500 font-medium italic' : 'text-gray-800 dark:text-gray-100'}`}>
      {v == null || v === '' ? 'not captured' : v}
    </span>
  </div>
);

export const KV = ({ children }) => <div>{children}</div>;

/* A labelled metadata grid — never cram metadata into one wrapped line. */
export const MetaGrid = ({ cols = 6, children, className = '' }) => (
  <div className={`grid grid-cols-3 gap-x-3 gap-y-2 sm:grid-cols-${cols} ${className}`}>{children}</div>
);
export const Meta = ({ label, value, tone = '' }) => (
  <div className="min-w-0">
    <Micro>{label}</Micro>
    <p className={`text-xs font-semibold mt-0.5 truncate ${tone || 'text-gray-800 dark:text-gray-200'}`}>{value}</p>
  </div>
);

/* ---- meters and scores ---- */
export const Meter = ({ label, value, sub, cls = 'g', width }) => {
  const bar = cls === 'r' ? 'bg-red-500' : cls === 'o' ? 'bg-amber-500' : 'bg-green-500';
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <span className="text-xs text-gray-600 dark:text-gray-300 min-w-0 truncate">
          {label}{sub && <span className="text-gray-400 dark:text-gray-500"> · {sub}</span>}
        </span>
        <b className="text-xs tabular text-gray-900 dark:text-white flex-shrink-0">{value}</b>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
        <div className={`h-full rounded-full ${bar} transition-all duration-300`} style={{ width: `${Math.max(0, Math.min(100, width))}%` }} />
      </div>
    </div>
  );
};

export function ScoreBar({ n }) {
  const { getThemeColor } = useTheme();
  return (
    <div className="flex items-center gap-2 justify-end">
      <span className="text-xs font-bold tabular text-gray-900 dark:text-white w-6 text-right">{n}</span>
      <div className="w-16 h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${n}%`, backgroundColor: n < 50 ? '#9ca3af' : getThemeColor() }}
        />
      </div>
    </div>
  );
}

/* ---- timeline ---- */
export const Timeline = ({ children }) => <ul className="divide-y divide-gray-100 dark:divide-gray-700/60">{children}</ul>;

export const Dot = ({ tone = '' }) => {
  const c = tone === 'g' ? 'bg-green-500' : tone === 'r' ? 'bg-red-500' : tone === 'o' ? 'theme-bg' : 'bg-gray-400';
  return <span className={`inline-block w-1.5 h-1.5 rounded-full mr-2 align-middle ${c}`} />;
};

/* ---- tables ---- */
export const TableWrap = ({ children, className = '' }) => (
  <div className={`overflow-x-auto custom-horizontal-scrollbar ${className}`}>{children}</div>
);

export const Th = ({ children, right, className = '', ...rest }) => (
  <th className={`px-3 sm:px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500
                  ${right ? 'text-right' : 'text-left'} ${className}`} {...rest}>{children}</th>
);

export const Td = ({ children, right, className = '', ...rest }) => (
  <td className={`px-3 sm:px-4 py-3 text-xs text-gray-700 dark:text-gray-200 ${right ? 'text-right' : ''} ${className}`} {...rest}>
    {children}
  </td>
);

export const THead = ({ children }) => (
  <thead className="bg-gray-50 dark:bg-gray-900/40 border-b border-gray-200 dark:border-gray-700">{children}</thead>
);

export const TBody = ({ children }) => (
  <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">{children}</tbody>
);

/* Rows are entirely clickable where they open a detail view — action
   buttons inside must stopPropagation. */
export const Tr = ({ onClick, children, className = '', muted }) => (
  <tr
    onClick={onClick}
    className={`transition-colors ${onClick ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50' : ''}
                ${muted ? 'opacity-60' : ''} ${className}`}
  >
    {children}
  </tr>
);

export const Table = ({ children, className = '' }) => (
  <table className={`w-full ${className}`}>{children}</table>
);

/* ---- empty states ---- */
export function Empty({ title, icon: Icon, children, action }) {
  return (
    <div className="text-center px-6 py-14">
      {Icon && (
        <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gray-100 dark:bg-gray-700/50 flex items-center justify-center">
          <Icon className="w-6 h-6 text-gray-400" />
        </div>
      )}
      <p className="text-base font-bold text-gray-900 dark:text-white mb-1.5">{title}</p>
      <div className="text-sm text-gray-500 dark:text-gray-400 max-w-lg mx-auto leading-relaxed">{children}</div>
      {action && <div className="mt-5 flex items-center justify-center gap-2 flex-wrap">{action}</div>}
    </div>
  );
}

/* ---- shared colour ramps ---- */
export const confTone = (p) => (p >= 80 ? 'text-green-600 dark:text-green-400' : p >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500');
export const confMeterCls = (p) => (p >= 80 ? 'g' : p >= 60 ? 'o' : 'r');
export const healthMeterCls = (p) => (p >= 60 ? 'g' : p >= 40 ? 'o' : 'r');
export const money = 'text-green-600 dark:text-green-400';
export const negative = 'text-red-500';
