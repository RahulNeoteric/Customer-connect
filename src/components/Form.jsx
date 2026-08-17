/* =====================================================================
   FORM PRIMITIVES — Nexora form language. Labels above, red asterisk
   for required, inline error directly under the field, never a summary
   box at the top.

   Selects and date fields go through ThemedSelect / ThemedDatePicker.
   There are no native <select> or <input type="date"> elements in this
   application.
   ===================================================================== */
import { useTheme } from '../context/ThemeContext.jsx';
import ThemedSelect from './theme/ThemedSelect.jsx';
import ThemedDatePicker from './theme/ThemedDatePicker.jsx';
import { confirmDanger } from '../lib/alerts.js';

export { default as ThemedSelect } from './theme/ThemedSelect.jsx';
export { default as ThemedDatePicker } from './theme/ThemedDatePicker.jsx';

/* ---- buttons ---- */
export function Button({
  variant = 'secondary', size = 'md', icon: Icon, children, className = '', disabled, ...rest
}) {
  const { getThemeColor } = useTheme();
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
  };
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const variants = {
    primary:   'text-white hover:opacity-90',
    secondary: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600',
    danger:    'bg-red-600 hover:bg-red-700 text-white',
    dangerGhost: 'border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20',
    success:   'bg-green-600 hover:bg-green-700 text-white',
    ghost:     'border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700',
  };
  return (
    <button
      disabled={disabled}
      style={variant === 'primary' ? { backgroundColor: getThemeColor() } : undefined}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-all
                  disabled:opacity-40 disabled:cursor-not-allowed active:scale-[.98]
                  ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {Icon && <Icon className={`${iconSize} flex-shrink-0`} />}
      {children}
    </button>
  );
}

export const IconButton = ({ icon: Icon, label, className = '', ...rest }) => (
  <button
    aria-label={label}
    title={label}
    className={`w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600
                dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all
                active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0 ${className}`}
    {...rest}
  >
    <Icon className="w-4 h-4" />
  </button>
);

/* Two-step delete replaced by a real confirmation dialog. */
export function DangerButton({ onConfirm, children, title, text, confirmText = 'Delete', size = 'sm', variant = 'dangerGhost', icon }) {
  return (
    <Button
      size={size}
      variant={variant}
      icon={icon}
      onClick={async (e) => {
        e.stopPropagation();
        if (await confirmDanger({ title: title || 'Delete this record?', text: text || 'This cannot be undone.', confirmText })) {
          onConfirm();
        }
      }}
    >
      {children}
    </Button>
  );
}

/* ---- inputs ---- */
export const inputClass = (bad) =>
  `w-full px-3 py-2.5 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm
   placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none transition-colors
   focus:ring-2 focus:ring-blue-500 focus:border-blue-500
   disabled:opacity-60 disabled:cursor-not-allowed
   ${bad ? 'border-red-400' : 'border-gray-300 dark:border-gray-600'}`;

export function Field({ label, error, hint, children, wide, req, className = '' }) {
  return (
    <div className={`mb-4 min-w-0 ${wide ? 'sm:col-span-full' : ''} ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          {label}{req && <span className="text-red-500"> *</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 leading-snug">{hint}</p>}
      {error && <p className="text-xs text-red-500 mt-1 leading-snug">{error}</p>}
    </div>
  );
}

export const Text = ({ value, onChange, type = 'text', error, className = '', ...rest }) => (
  <input
    type={type}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value)}
    className={`${inputClass(error)} ${className}`}
    {...rest}
  />
);

export const TextArea = ({ value, onChange, rows = 3, error, className = '', ...rest }) => (
  <textarea
    rows={rows}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value)}
    className={`${inputClass(error)} resize-y ${className}`}
    {...rest}
  />
);

/* Kept named Select so call sites read naturally — it renders
   ThemedSelect, never a native control. */
export const Select = (props) => <ThemedSelect {...props} />;
export const DateInput = (props) => <ThemedDatePicker {...props} />;

export function Check({ checked, onChange, label, hint, disabled }) {
  const { getThemeColor } = useTheme();
  return (
    <label className={`flex items-start gap-2.5 py-1.5 ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={!!checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{ accentColor: getThemeColor() }}
        className="w-4 h-4 mt-0.5 flex-shrink-0 rounded"
      />
      <span className="min-w-0">
        <span className="block text-sm text-gray-700 dark:text-gray-300">{label}</span>
        {hint && <span className="block text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}

/* ---- layout ---- */
const COLS = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4', 6: 'sm:grid-cols-6' };
export const FormGrid = ({ cols = 3, children, className = '' }) => (
  <div className={`grid grid-cols-1 ${COLS[cols] || COLS[3]} gap-x-4 ${className}`}>{children}</div>
);

export const Section = ({ title, hint, icon: Icon, children }) => (
  <section>
    <div className="flex items-baseline gap-2 mb-3 flex-wrap">
      {Icon && <Icon className="w-3.5 h-3.5 text-gray-400 self-center" />}
      <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">{title}</h3>
      {hint && <p className="text-[11px] text-gray-400 dark:text-gray-500 flex-1 min-w-[180px]">{hint}</p>}
    </div>
    {children}
  </section>
);

export const Toolbar = ({ children, className = '' }) => (
  <div className={`flex flex-wrap items-center gap-2 sm:gap-3 mb-4 ${className}`}>{children}</div>
);

/* Search box with the icon inside, type=search so Chrome's address
   heuristics do not offer to autofill a street name into it. */
export function SearchInput({ value, onChange, placeholder = 'Search', className = '' }) {
  return (
    <div className={`relative flex-1 min-w-[200px] max-w-sm ${className}`}>
      <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
           viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${inputClass(false)} pl-9 h-10 py-0 [&::-webkit-search-cancel-button]:appearance-none`}
      />
    </div>
  );
}

export { default as Drawer } from './Drawer.jsx';
export { Empty } from './Ui.jsx';
