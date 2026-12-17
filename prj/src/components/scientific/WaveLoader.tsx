/**
 * WaveLoader — waveform used while the AI agent thinks.
 * A quiet, signal-like animated line. Respects reduced motion via base.css.
 */

export function WaveLoader({ width = 120 }: { width?: number }) {
  return (
    <svg
      width={width}
      height="24"
      viewBox={`0 0 ${width} 24`}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d={wavePath(width)}
        stroke="var(--ai)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="4 6"
      >
        <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.9s" repeatCount="indefinite" />
      </path>
      <line x1="0" y1="12" x2={width} y2="12" stroke="var(--border)" strokeDasharray="1 5" />
    </svg>
  );
}

function wavePath(width: number): string {
  const mid = 12;
  const amplitude = 7;
  const wavelength = 26;
  let d = `M 0 ${mid}`;
  for (let x = 0; x < width; x += wavelength) {
    d += ` Q ${x + wavelength * 0.25} ${mid - amplitude}, ${x + wavelength * 0.5} ${mid}`;
    d += ` Q ${x + wavelength * 0.75} ${mid + amplitude}, ${x + wavelength} ${mid}`;
  }
  return d;
}
