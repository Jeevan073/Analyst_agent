/**
 * DataJourney — the Overview hero.
 * DATA → UNDERSTANDING → ANALYSIS → VISUALIZATION → INSIGHT rendered as a
 * beam passing through five measurement stations: raw scattered points at
 * the left converge, resolve into a wave, and exit as a single clear signal.
 * Pure SVG with one orchestrated page-load animation; reduced-motion aware.
 */

const STAGES = [
  { label: 'Data', detail: 'raw files' },
  { label: 'Understanding', detail: 'profile & domain' },
  { label: 'Analysis', detail: 'agent & engine' },
  { label: 'Visualization', detail: 'charts & tables' },
  { label: 'Insight', detail: 'decision-ready' },
];

export function DataJourney() {
  return (
    <figure aria-label="Diagram: raw data becomes understanding, analysis, visualization, and finally insight" className="w-full">
      <svg viewBox="0 0 640 150" className="w-full" fill="none" role="presentation">
        <defs>
          <linearGradient id="mj-beam" x1="0" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="var(--accent)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--measure)" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="mj-node" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="var(--measure)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--measure)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Scattered raw data points (Data stage) */}
        <g>
          {[
            [18, 38], [34, 92], [46, 62], [28, 116], [52, 30], [40, 44],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.6" fill="var(--accent)" fillOpacity="0.55">
              <animate
                attributeName="fill-opacity"
                values="0.25;0.65;0.25"
                dur={`${2.4 + i * 0.3}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}
          <path d="M14 32c3 4 2 8 5 12M50 24c-2 5 1 8-2 13M30 84c4-2 7 1 11-2" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="2 3" />
        </g>

        {/* Converging beam into first station */}
        <path d="M56 75 C 96 75, 116 75, 150 75" stroke="url(#mj-beam)" strokeWidth="1.6" strokeDasharray="5 4">
          <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
        </path>

        {/* Station 1: Understanding — column profile bars resolving */}
        <g transform="translate(150 52)">
          <rect x="0" y="30" width="5" height="16" rx="1" fill="var(--copper)" fillOpacity="0.75" />
          <rect x="8" y="20" width="5" height="26" rx="1" fill="var(--copper)" fillOpacity="0.75" />
          <rect x="16" y="36" width="5" height="10" rx="1" fill="var(--copper)" fillOpacity="0.75" />
          <rect x="24" y="12" width="5" height="34" rx="1" fill="var(--copper)" fillOpacity="0.75" />
          <line x1="-4" y1="46.5" x2="32" y2="46.5" stroke="var(--border-strong)" strokeWidth="1" />
          <path d="M36 23 C 60 23, 76 23, 96 23" stroke="url(#mj-beam)" strokeWidth="1.6" strokeDasharray="5 4">
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
          </path>
        </g>

        {/* Station 2: Analysis — orbital processing node */}
        <g transform="translate(282 75)">
          <ellipse rx="26" ry="10" stroke="var(--ai)" strokeOpacity="0.4" strokeWidth="1.2" transform="rotate(-22)" />
          <ellipse rx="26" ry="10" stroke="var(--ai)" strokeWidth="1.5" strokeDasharray="12 55" strokeLinecap="round" transform="rotate(40)">
            <animateTransform attributeName="transform" type="rotate" from="40" to="400" dur="3.4s" repeatCount="indefinite" />
          </ellipse>
          <circle r="4" fill="var(--ai)" />
          <circle cx="22" cy="-9" r="2" fill="var(--measure)" />
          <path d="M28 0 C 52 0, 68 0, 88 0" stroke="url(#mj-beam)" strokeWidth="1.6" strokeDasharray="5 4" transform="translate(0 0)">
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
          </path>
        </g>

        {/* Station 3: Visualization — axis frame with chart strokes */}
        <g transform="translate(408 47)">
          <path d="M0 56 h56 M0 0 v56" stroke="var(--border-strong)" strokeWidth="1" />
          <path d="M4 48 L18 34 L32 40 L46 18" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 52 L18 44 L32 46 L46 30" stroke="var(--ai)" strokeWidth="1.4" strokeDasharray="3 3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M60 28 C 84 28, 100 28, 120 28" stroke="url(#mj-beam)" strokeWidth="1.6" strokeDasharray="5 4">
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
          </path>
        </g>

        {/* Station 4: Insight — resolved clean signal */}
        <g transform="translate(556 75)">
          <circle r="30" fill="url(#mj-node)" />
          <path d="M-26 0 C -18 0, -14 -12, -6 -12 S 6 12, 14 12 22 2 26 0" stroke="var(--measure)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="0" cy="0" r="2.2" fill="var(--measure)" />
        </g>

        {/* Stage labels with measurement ticks */}
        {[
          { x: 40, label: STAGES[0] },
          { x: 168, label: STAGES[1] },
          { x: 282, label: STAGES[2] },
          { x: 436, label: STAGES[3] },
          { x: 556, label: STAGES[4] },
        ].map(({ x, label }, i) => (
          <g key={label.label} transform={`translate(${x} 128)`} className="text-left">
            <line x1="0" y1="-6" x2="0" y2="-2" stroke="var(--border-strong)" strokeWidth="1" />
            <text
              x={i === 0 ? -24 : i === 4 ? -26 : -26}
              y="10"
              textAnchor="start"
              fill="var(--text-2)"
              fontSize="11.5"
              fontFamily="'IBM Plex Mono', monospace"
              letterSpacing="0.5"
            >
              {label.label.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Raw data becomes understanding, analysis, visualization, and finally insight.
      </figcaption>
    </figure>
  );
}
