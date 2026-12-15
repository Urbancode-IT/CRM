import { useTheme } from '../context/ThemeContext';

// Status colors follow a fixed status palette (good/warning/critical),
// always paired with an icon + label so meaning never rides on color alone.
const STATUS_STYLES = {
  neutral: { bg: 'bg-slate-100', text: 'text-slate-700', icon: '●' },
  good: { bg: 'bg-[#eaf7ea]', text: 'text-[#0ca30c]', icon: '✓' },
  warning: { bg: 'bg-[#fff6e5]', text: 'text-[#b8790f]', icon: '!' },
  critical: { bg: 'bg-[#fdeaea]', text: 'text-[#d03b3b]', icon: '⚠' },
};

export default function StatCard({ label, value, sublabel, status = 'neutral' }) {
  const { colors, resolvedMode } = useTheme();
  const night = resolvedMode === 'night';
  const style = STATUS_STYLES[status] || STATUS_STYLES.neutral;

  return (
    <div
      className="rounded-xl border p-4 shadow-sm"
      style={{
        backgroundColor: night ? '#0f172a' : '#ffffff',
        borderColor: colors?.[100] || '#dce8ff',
        boxShadow: night ? 'none' : `0 1px 2px ${colors?.[900] || '#1b2c6b'}0d`,
      }}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-xs font-medium uppercase tracking-wide"
          style={{ color: night ? '#94a3b8' : '#64748b' }}
        >
          {label}
        </span>
        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${style.bg} ${style.text}`}>
          {style.icon}
        </span>
      </div>
      <div
        className="mt-2 text-2xl font-semibold"
        style={{ color: night ? '#f8fafc' : colors?.[900] || '#0f172a' }}
      >
        {value}
      </div>
      {sublabel ? (
        <div className="mt-1 text-xs" style={{ color: night ? '#64748b' : '#94a3b8' }}>
          {sublabel}
        </div>
      ) : null}
    </div>
  );
}
