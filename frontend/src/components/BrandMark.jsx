/** Follows the active theme unless a colour is given. */
export default function BrandMark({ className = 'h-9 w-9', color = 'rgb(var(--brand-600))' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill={color} style={{ fill: color }} />
      <path d="M11 12.5h18M20 12.5V29" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="27.5" cy="26" r="2.6" fill="#fff" />
    </svg>
  );
}
