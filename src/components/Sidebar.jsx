/* =====================================================================
   SIDEBAR — floating card, not flush to the viewport edge. Expanded
   lg:w-64, collapsed lg:w-20 icon-only with a portal-rendered flyout so
   the tooltip is never clipped by the rail's own overflow.
   ===================================================================== */
import { Fragment, useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import {
  LayoutDashboard, Users, UserSquare2, CalendarClock, Wrench, KeyRound, Network,
  FileText, Send, Upload, AlertTriangle, Scale, LogOut as ExitIcon,
  Building2, ListTree, ShieldCheck, SlidersHorizontal, BookMarked, Lock,
  ChevronsLeft, ChevronsRight, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { VAL_STALE_DAYS, daysTo } from '../lib/core.js';
import { triggerList } from '../lib/derived.js';
import { exceptions } from '../lib/intake.js';
import { isOpen, ageOf } from '../lib/aftersales.js';
import { isLive } from '../lib/resale.js';
import { canView } from '../lib/auth.js';

export const NAV = [
  ['Read', 'command', 'Command centre', LayoutDashboard],
  ['Read', 'base', 'Owner base', Users],
  ['Read', 'master', 'Customer master', UserSquare2],
  ['Act', 'triggers', 'Trigger calendar', CalendarClock],
  ['Act', 'aftersales', 'After-sales register', Wrench],
  ['Act', 'resale', 'Resale & leasing', KeyRound],
  ['Act', 'referrals', 'Referral tree', Network],
  ['Act', 'statement', 'Portfolio statement', FileText],
  ['Act', 'sendlog', 'Statement send log', Send],
  ['Data', 'dataio', 'Import & templates', Upload],
  ['Data', 'intake', 'Exceptions queue', AlertTriangle],
  ['Data', 'valuation', 'Valuation register', Scale],
  ['Data', 'exits', 'Exit register', ExitIcon],
  ['Masters', 'mproject', 'Project master', Building2],
  ['Masters', 'mcategory', 'After-sales master', ListTree],
  ['Masters', 'muser', 'User master', ShieldCheck],
  ['Build', 'engine', 'Scoring engine', SlidersHorizontal],
  ['Build', 'dict', 'Field dictionary', BookMarked],
  ['Build', 'access', 'Access & governance', Lock],
];

const initials = (n) => (n || 'NC').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export default function Sidebar({ mobileOpen, onCloseMobile, collapsed, onToggleCollapsed }) {
  const { base, view, setView, user, projects, complaints, categories, mandates, settings } = useApp();
  const { getThemeColor } = useTheme();
  const [flyout, setFlyout] = useState(null);
  const itemRefs = useRef({});

  const ex = exceptions(base).length;
  const stale = projects.filter((p) => daysTo(p.noted) < -VAL_STALE_DAYS).length;
  const open = complaints.filter(isOpen);
  const breached = open.filter((k) => ageOf(k, categories).breached).length;

  const counts = {
    base: base.length || '',
    triggers: triggerList(base).length || '',
    aftersales: open.length || '',
    resale: mandates.filter(isLive).length || '',
    intake: ex || '',
    valuation: stale || '',
    exits: base.filter((c) => c.status === 'EXITED').length || '',
    mproject: projects.length || '',
    mcategory: categories.length || '',
  };
  const alerts = { intake: !!ex, valuation: !!stale, aftersales: !!breached };

  const visible = NAV.filter(([, id]) => canView(user, id));
  let lastGroup = null;

  const showFlyout = (id, label) => {
    if (!collapsed) return;
    const el = itemRefs.current[id];
    if (!el) return;
    const r = el.getBoundingClientRect();
    setFlyout({ label, top: r.top + r.height / 2, left: r.right + 10 });
  };

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-[900] bg-black/50 backdrop-blur-sm lg:hidden" onClick={onCloseMobile} />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-[901] w-80 max-w-[85vw] transition-transform duration-300
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:static lg:translate-x-0 lg:my-1 lg:ml-1 lg:rounded-xl lg:max-w-none
          ${collapsed ? 'lg:w-20' : 'lg:w-64'}
          bg-white/90 dark:bg-gray-800/95 backdrop-blur-xl border-r lg:border border-gray-200 dark:border-gray-700
          shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col flex-shrink-0
        `}
      >
        {/* logo block — fixed h-16, matches the header row */}
        <div className={`h-16 flex items-center gap-3 flex-shrink-0 border-b border-gray-200 dark:border-gray-700
                         ${collapsed ? 'lg:justify-center lg:px-0' : ''} px-4`}>
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm"
            style={{ background: `linear-gradient(135deg, ${getThemeColor()}, ${getThemeColor()}99)` }}
          >
            {initials(settings.orgName)}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold text-gray-900 dark:text-white truncate leading-tight">
                {settings.orgName || 'Neoteric Connect'}
              </p>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                Owner Portfolio
              </p>
            </div>
          )}
          <button
            onClick={onCloseMobile}
            className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg text-gray-400
                       hover:bg-gray-100 dark:hover:bg-gray-700 active:scale-95 transition-all"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar py-3 px-2">
          {visible.map(([grp, id, lbl, Icon]) => {
            const head = grp !== lastGroup ? grp : null;
            lastGroup = grp;
            const on = view === id;
            return (
              <Fragment key={id}>
                {head && !collapsed && (
                  <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-2.5 pt-4 pb-1.5 pointer-events-none">
                    {head}
                  </div>
                )}
                {head && collapsed && <div className="h-3 border-t border-gray-100 dark:border-gray-700/60 mt-3 mx-2" />}
                <button
                  ref={(el) => { itemRefs.current[id] = el; }}
                  onClick={() => { setView(id); onCloseMobile?.(); }}
                  onMouseEnter={() => showFlyout(id, lbl)}
                  onMouseLeave={() => setFlyout(null)}
                  className={`w-full flex items-center gap-3 py-2 px-2.5 rounded-lg text-[15px] transition-colors
                    ${collapsed ? 'lg:justify-center' : ''}
                    ${on
                      ? 'font-semibold theme-text'
                      : 'text-gray-600 dark:text-gray-300 theme-nav-hover'}`}
                  style={on ? { backgroundColor: `${getThemeColor()}1a` } : undefined}
                >
                  <Icon className="w-[18px] h-[18px] flex-shrink-0" strokeWidth={on ? 2.4 : 2} />
                  {!collapsed && <span className="flex-1 text-left truncate">{lbl}</span>}
                  {!collapsed && counts[id] !== '' && counts[id] != null && (
                    <span className={`text-[11px] tabular flex-shrink-0 font-medium
                      ${alerts[id] ? 'text-orange-500 font-bold' : 'text-gray-400 dark:text-gray-500'}`}>
                      {counts[id]}
                    </span>
                  )}
                  {collapsed && alerts[id] && (
                    <span className="absolute ml-6 -mt-4 w-1.5 h-1.5 rounded-full bg-orange-500" />
                  )}
                </button>
              </Fragment>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center px-2 py-2 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
          <button
            onClick={onToggleCollapsed}
            className={`w-full flex items-center gap-2 py-2 px-2.5 rounded-lg text-gray-400 hover:text-gray-600
                        dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all
                        ${collapsed ? 'justify-center' : ''}`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" /> : <><ChevronsLeft className="w-4 h-4" /><span className="text-xs">Collapse</span></>}
          </button>
        </div>
      </aside>

      {/* collapsed-rail flyout, portalled so nothing clips it */}
      {flyout && collapsed && ReactDOM.createPortal(
        <div
          className="fixed z-[950] -translate-y-1/2 pointer-events-none animate-fade-in-down"
          style={{ top: flyout.top, left: flyout.left }}
        >
          <div
            className="relative bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-[13px] font-medium
                       px-3 py-2 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 whitespace-nowrap"
            style={{ borderLeft: `3px solid ${getThemeColor()}` }}
          >
            {flyout.label}
            <span className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-2 h-2 rotate-45
                             bg-white dark:bg-gray-800 border-l border-b border-gray-200 dark:border-gray-700" />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
