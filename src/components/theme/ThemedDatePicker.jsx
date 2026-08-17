/* =====================================================================
   THEMED DATE PICKER — same visual language as ThemedSelect: bordered
   trigger, portal popup, theme-coloured selected day.

   Values are exchanged as yyyy-mm-dd strings so every call site keeps
   working exactly as it did with <input type="date">.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(+d) ? null : d;
};
const pretty = (s) => {
  const d = parse(s);
  return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
};

export default function ThemedDatePicker({
  value, onChange, disabled = false, error = false, placeholder = 'dd mmm yyyy', id, className = '',
}) {
  const { getThemeColor } = useTheme();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [rect, setRect] = useState(null);
  const [view, setView] = useState(() => parse(value) || new Date());
  const btnRef = useRef(null);
  const popRef = useRef(null);

  const selected = parse(value);
  useEffect(() => { if (selected) setView(selected); /* eslint-disable-next-line */ }, [value]);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setRect({
      left: Math.min(r.left, window.innerWidth - 300),
      top: below < 340 && r.top > 340 ? null : r.bottom + 4,
      bottom: below < 340 && r.top > 340 ? window.innerHeight - r.top + 4 : null,
    });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    /* Escape closes this calendar only — see ThemedSelect. */
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      btnRef.current?.focus();
    };
    const onMove = () => place();
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  /* Monday-first grid, because that is how an Indian office reads a
     calendar. */
  const cells = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const out = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= days; d++) out.push(new Date(view.getFullYear(), view.getMonth(), d));
    return out;
  }, [view]);

  const today = new Date();
  const same = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => !disabled && setOpen((o) => !o)}
        style={focused || open ? { boxShadow: `0 0 0 2px ${getThemeColor()}` } : undefined}
        className={`w-full h-10 px-3 py-2 text-sm text-left rounded-md border shadow-sm flex items-center gap-2
          bg-white dark:bg-gray-800 outline-none transition-colors
          ${error ? 'border-red-400' : 'border-gray-300 dark:border-gray-600'}
          ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      >
        <Calendar className="w-4 h-4 flex-shrink-0 text-gray-400" />
        <span className={`flex-1 min-w-0 truncate ${selected ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>
          {selected ? pretty(value) : placeholder}
        </span>
        {selected && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Clear date"
            onClick={(e) => { e.stopPropagation(); onChange(''); }}
            className="w-5 h-5 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        )}
      </button>

      {open && rect && ReactDOM.createPortal(
        <div
          ref={popRef}
          className="fixed z-[10100] w-[280px] p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700
                     rounded-lg shadow-2xl animate-fade-in-down"
          style={{ left: rect.left, top: rect.top ?? undefined, bottom: rect.bottom ?? undefined }}
        >
          <div className="flex items-center gap-1 mb-2">
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 active:scale-95 transition-all">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex-1 text-center text-sm font-bold text-gray-900 dark:text-white">
              {MONTHS[view.getMonth()]} {view.getFullYear()}
            </div>
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 active:scale-95 transition-all">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {DOW.map((d, i) => (
              <div key={i} className="h-6 flex items-center justify-center text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((d, i) => d === null ? <div key={i} /> : (
              <button
                key={i}
                type="button"
                onClick={() => { onChange(iso(d)); setOpen(false); }}
                style={same(d, selected) ? { backgroundColor: getThemeColor() } : undefined}
                className={`h-8 rounded-lg text-xs transition-colors
                  ${same(d, selected)
                    ? 'text-white font-bold'
                    : same(d, today)
                      ? 'font-bold theme-text hover:bg-gray-100 dark:hover:bg-gray-700'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
              >
                {d.getDate()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => { onChange(iso(new Date())); setOpen(false); }}
              className="text-xs font-medium theme-text hover:underline">Today</button>
            <span className="flex-1" />
            <button type="button" onClick={() => { onChange(''); setOpen(false); }}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">Clear</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
