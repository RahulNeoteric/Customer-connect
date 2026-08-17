/* =====================================================================
   THEMED SELECT — a button plus a portal-rendered popup. Never a native
   <select>.

   The popup goes through createPortal to document.body and is placed
   with getBoundingClientRect() at position:fixed, so it cannot be
   clipped by a scrollable ancestor — a horizontally scrolling table or
   a drawer's overflow-y container would otherwise cut it off. It flips
   upward when there is not 250px below.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { ChevronDown, Check, Search } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

const norm = (o) => (Array.isArray(o) ? { value: o[0], label: o[1] } : (o && typeof o === 'object' ? o : { value: o, label: o }));

export default function ThemedSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Choose',
  allowEmpty = true,
  emptyLabel,
  disabled = false,
  error = false,
  alwaysShowSearch = false,
  className = '',
  id,
  'aria-label': ariaLabel,
}) {
  const { getThemeColor } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rect, setRect] = useState(null);
  const [focused, setFocused] = useState(false);
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const searchRef = useRef(null);

  const items = useMemo(() => options.map(norm), [options]);
  const selected = items.find((o) => String(o.value) === String(value ?? ''));
  const showSearch = alwaysShowSearch || items.length > 8;

  const shown = useMemo(() => {
    if (!q) return items;
    const s = q.toLowerCase();
    return items.filter((o) => String(o.label).toLowerCase().includes(s));
  }, [items, q]);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setRect({
      left: r.left,
      width: r.width,
      top: below < 250 && r.top > 250 ? null : r.bottom + 4,
      bottom: below < 250 && r.top > 250 ? window.innerHeight - r.top + 4 : null,
    });
  };

  useLayoutEffect(() => { if (open) place(); }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    /* Escape closes this popup only. Without stopping propagation the
       drawer's own Escape handler fires too and the whole half-typed
       form disappears behind it. */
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
    if (showSearch) setTimeout(() => searchRef.current?.focus(), 10);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, showSearch]);

  const pick = (v) => { onChange(v); setOpen(false); setQ(''); btnRef.current?.focus(); };

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => !disabled && setOpen((o) => !o)}
        style={focused || open ? { boxShadow: `0 0 0 2px ${getThemeColor()}` } : undefined}
        className={`w-full h-10 px-3 py-2 text-sm text-left rounded-md border shadow-sm flex items-center gap-2
          bg-white dark:bg-gray-800 outline-none transition-colors
          ${error ? 'border-red-400' : 'border-gray-300 dark:border-gray-600'}
          ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      >
        <span className={`flex-1 min-w-0 truncate ${selected ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && rect && ReactDOM.createPortal(
        <div
          ref={popRef}
          className="fixed z-[10100] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700
                     rounded-lg shadow-2xl animate-fade-in-down overflow-hidden"
          style={{ left: rect.left, width: rect.width, top: rect.top ?? undefined, bottom: rect.bottom ?? undefined }}
        >
          {showSearch && (
            <div className="p-2 border-b border-gray-200 dark:border-gray-700 relative">
              <Search className="w-3.5 h-3.5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                ref={searchRef}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search"
                className="w-full pl-8 pr-2 py-1.5 text-sm rounded border border-gray-300 dark:border-gray-600
                           bg-white dark:bg-gray-900 text-gray-900 dark:text-white outline-none
                           [&::-webkit-search-cancel-button]:appearance-none"
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto custom-scrollbar" role="listbox">
            {allowEmpty && (
              <Option onPick={() => pick('')} selected={!selected} label={emptyLabel || placeholder} muted />
            )}
            {shown.map((o) => (
              <Option
                key={String(o.value)}
                onPick={() => pick(o.value)}
                selected={selected && String(selected.value) === String(o.value)}
                label={o.label}
                sub={o.sub}
              />
            ))}
            {!shown.length && (
              <div className="px-3 py-4 text-sm text-gray-400 dark:text-gray-500 text-center">Nothing matches “{q}”.</div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

function Option({ onPick, selected, label, sub, muted }) {
  const { getThemeColor } = useTheme();
  return (
    <button
      type="button"
      role="option"
      aria-selected={!!selected}
      onClick={onPick}
      className="w-full px-3 py-2 text-sm text-left flex items-center gap-2
                 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
    >
      <span className={`flex-1 min-w-0 ${muted ? 'text-gray-400 dark:text-gray-500' : 'text-gray-700 dark:text-gray-200'}`}>
        <span className="block truncate">{label}</span>
        {sub && <span className="block text-[11px] text-gray-400 dark:text-gray-500 truncate">{sub}</span>}
      </span>
      {selected && <Check className="w-4 h-4 flex-shrink-0" style={{ color: getThemeColor() }} />}
    </button>
  );
}
