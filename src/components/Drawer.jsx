/* =====================================================================
   DRAWER — side drawers, not centred modals, for every create / edit /
   details view. This is the pattern to replicate.

   Header and footer are flex-shrink-0 so they stay put; only the middle
   section scrolls. The backdrop click closes, but a half-typed form is
   worth protecting, so a drawer marked `guard` asks first.
   ===================================================================== */
import { useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { confirmDiscard } from '../lib/alerts.js';

const WIDTH = {
  sm: 'max-w-xl',
  md: 'max-w-2xl',   // details and simple forms
  lg: 'max-w-3xl',   // longer forms
  xl: 'max-w-5xl',   // complex multi-section forms
};

export default function Drawer({
  title,
  subtitle,
  icon: Icon,
  onClose,
  children,
  footer,
  size = 'md',
  guard = false,
  headerActions,
  z = 10000,
}) {
  const { getThemeColor } = useTheme();
  const bodyRef = useRef(null);

  const attemptClose = async () => {
    if (guard && !(await confirmDiscard())) return;
    onClose();
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') attemptClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = bodyRef.current?.querySelector('input,select,textarea,button');
    if (first) first.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ReactDOM.createPortal(
    <div className="fixed inset-0 flex justify-end" style={{ zIndex: z }}>
      <div
        className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={attemptClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative bg-white dark:bg-gray-800 w-full ${WIDTH[size] || WIDTH.md} h-full shadow-2xl
                    flex flex-col border-l border-gray-200 dark:border-gray-700`}
        style={{ animation: 'slideInRight 0.3s ease-out' }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700
                        flex-shrink-0 bg-white dark:bg-gray-800 z-10">
          <div className="flex items-center gap-3 min-w-0">
            {Icon && (
              <div className="w-10 h-10 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0"
                   style={{ backgroundColor: getThemeColor() }}>
                <Icon className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-tight truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {headerActions}
            <button
              onClick={attemptClose}
              aria-label="Close"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600
                         dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={bodyRef} className="flex-1 overflow-y-auto custom-scrollbar px-6 py-6 space-y-6">
          {children}
        </div>

        {footer && (
          <div className="flex items-center gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700
                          flex-shrink-0 bg-white dark:bg-gray-800">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
