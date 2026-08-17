/* =====================================================================
   STAT CARDS — the clickable KPI grid at the top of every list page.

   GRID_COLS holds literal Tailwind classes rather than a template
   string, so the JIT scanner can actually find them. Building the class
   with `grid-cols-${n}` silently produces an unstyled grid in a
   production build.
   ===================================================================== */
const GRID_COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
  6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
};

const TONE = {
  '':  'text-gray-900 dark:text-white',
  g:   'text-green-600 dark:text-green-400',
  o:   'text-orange-600 dark:text-orange-400',
  r:   'text-red-600 dark:text-red-400',
  b:   'text-blue-600 dark:text-blue-400',
};

const RING = {
  '': 'ring-gray-300 dark:ring-gray-500',
  g:  'ring-green-500',
  o:  'ring-orange-500',
  r:  'ring-red-500',
  b:  'ring-blue-500',
};

export default function StatsCards({ cards = [], activeFilter, onCardClick, className = '' }) {
  const cols = GRID_COLS[Math.min(cards.length, 6)] || GRID_COLS[5];

  return (
    <div className={`grid ${cols} gap-3 sm:gap-4 mb-4 sm:mb-6 ${className}`}>
      {cards.map((c) => {
        const Icon = c.icon;
        const active = activeFilter != null && c.key != null && activeFilter === c.key;
        const clickable = !!onCardClick && c.key != null;
        const Tag = clickable ? 'button' : 'div';
        return (
          <Tag
            key={c.key ?? c.label}
            type={clickable ? 'button' : undefined}
            onClick={clickable ? () => onCardClick(active ? null : c.key) : undefined}
            className={`h-full bg-white dark:bg-gray-800 rounded-lg p-3 sm:p-4 shadow border border-gray-200
                        dark:border-gray-700 text-left relative overflow-hidden group transition-all duration-200
                        ${clickable ? 'hover:shadow-lg cursor-pointer' : ''}
                        ${active ? `ring-2 ${RING[c.tone || '']}` : ''}`}
          >
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 pr-7">{c.label}</p>
            <p className={`text-2xl sm:text-3xl font-medium mt-2 tabular ${TONE[c.tone || '']}`}>{c.value}</p>
            {c.sub && <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 leading-snug">{c.sub}</p>}
            {Icon && (
              <Icon
                className="absolute bottom-2 right-2 w-6 h-6 text-gray-400 transition-all duration-300 group-hover:scale-110"
                strokeWidth={2.5}
              />
            )}
          </Tag>
        );
      })}
    </div>
  );
}
