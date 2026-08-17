/* =====================================================================
   HEADER — fixed h-16 row aligned with the sidebar logo block, with a
   right-aligned cluster of icon buttons and the profile dropdown.
   ===================================================================== */
import { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { Menu, Sun, Moon, Maximize2, Minimize2, LogOut, ShieldCheck, CalendarDays } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { roleLabel } from '../lib/auth.js';
import { fmtD, TODAY } from '../lib/core.js';
import { confirmAction } from '../lib/alerts.js';

const initials = (n) =>
  (n || '?').replace(/^(Dr|Mr|Mrs|Ms|Smt|Shri)\.?\s+/i, '')
    .split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export default function Header({ title, description, onOpenMobile }) {
  const { user, signOut, base, settings } = useApp();
  const { isDark, toggleTheme, getThemeColor } = useTheme();
  const [menu, setMenu] = useState(false);
  const [rect, setRect] = useState(null);
  const [full, setFull] = useState(false);
  const btnRef = useRef(null);
  const popRef = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setMenu(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [menu]);

  const openMenu = () => {
    const r = btnRef.current.getBoundingClientRect();
    setRect({ top: r.bottom + 8, right: window.innerWidth - r.right });
    setMenu((m) => !m);
  };

  const toggleFull = () => {
    if (document.fullscreenElement) { document.exitFullscreen?.(); setFull(false); }
    else { document.documentElement.requestFullscreen?.(); setFull(true); }
  };

  const doSignOut = async () => {
    setMenu(false);
    if (await confirmAction({ title: 'Sign out?', text: 'Your data stays on this machine.', confirmText: 'Sign out' })) {
      signOut();
    }
  };

  return (
    <header className="h-16 flex-shrink-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700
                       flex items-center gap-3 px-4 sm:px-6 sticky top-0 z-[500]">
      <button
        onClick={onOpenMobile}
        className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg text-gray-400
                   hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700
                   transition-all active:scale-95"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate leading-tight">{title}</h1>
        {description && (
          <p className="hidden sm:block text-[11px] text-gray-500 dark:text-gray-400 truncate">{description}</p>
        )}
      </div>

      <div className="hidden md:flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500 mr-1">
        <CalendarDays className="w-3.5 h-3.5" />
        <span className="tabular">{fmtD(TODAY)}</span>
        {settings.pinnedToday && <span className="text-amber-500" title="The clock is pinned in settings">· pinned</span>}
        <span className="text-gray-300 dark:text-gray-600">|</span>
        <span className="tabular">{base.length} {base.length === 1 ? 'owner' : 'owners'}</span>
      </div>

      <button
        onClick={toggleTheme}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600
                   dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all active:scale-95"
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Light mode' : 'Dark mode'}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <button
        onClick={toggleFull}
        className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-gray-400 hover:text-gray-600
                   dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all active:scale-95"
        aria-label="Toggle fullscreen"
      >
        {full ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
      </button>

      <button
        ref={btnRef}
        onClick={openMenu}
        className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700
                   transition-all active:scale-95"
        aria-label="Profile"
      >
        <span
          className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${getThemeColor()}, ${getThemeColor()}99)` }}
        >
          {initials(user?.name)}
        </span>
        <span className="hidden sm:block text-xs font-medium text-gray-700 dark:text-gray-300 max-w-[120px] truncate">
          {user?.name}
        </span>
      </button>

      {menu && rect && ReactDOM.createPortal(
        <div
          ref={popRef}
          className="fixed z-[10100] w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700
                     rounded-lg shadow-2xl animate-fade-in-down overflow-hidden"
          style={{ top: rect.top, right: rect.right }}
        >
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium theme-text">
              <ShieldCheck className="w-3.5 h-3.5" />
              {roleLabel(user?.role)}
            </p>
          </div>
          <button
            onClick={doSignOut}
            className="w-full px-4 py-2.5 text-sm text-left flex items-center gap-2 text-red-600 dark:text-red-400
                       hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>,
        document.body,
      )}
    </header>
  );
}
