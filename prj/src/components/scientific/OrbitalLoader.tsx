/**
 * OrbitalLoader — the product's processing signature.
 * A central intelligence node with data elements orbiting through it,
 * representing analysis in motion. Pure SVG/CSS, honors reduced motion
 * via the global rule in base.css.
 */

export function OrbitalLoader({
  size = 44,
  label = 'Processing',
  tone = 'ai',
}: {
  size?: number;
  label?: string;
  tone?: 'ai' | 'accent';
}) {
  const color = tone === 'ai' ? 'var(--ai)' : 'var(--accent)';
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <ellipse
          cx="22" cy="22" rx="18" ry="7.5"
          stroke={color} strokeOpacity="0.35" strokeWidth="1.2"
          transform="rotate(-24 22 22)"
        />
        <g style={{ transformOrigin: '22px 22px', animation: 'meridian-orbit 1.6s linear infinite' }}>
          <ellipse
            cx="22" cy="22" rx="18" ry="7.5"
            stroke={color} strokeWidth="1.4"
            transform="rotate(38 22 22)"
            strokeDasharray="20 90"
            strokeLinecap="round"
          />
        </g>
        <circle cx="22" cy="22" r="4.5" fill={color} fillOpacity="0.16" />
        <circle cx="22" cy="22" r="2" fill={color} />
        <circle cx="36.5" cy="14.5" r="2" fill="var(--measure)" />
      </svg>
      {label && <span className="text-[13px] text-text-2">{label}</span>}
      <style>{`
        @keyframes meridian-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </span>
  );
}
