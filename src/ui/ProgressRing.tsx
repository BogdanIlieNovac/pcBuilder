import s from './ui.module.css';

/** Circular progress, drawn in the track's colour; the fraction is also given as text. */
export function ProgressRing({ value, total, color = 'var(--copper)', size = 40 }: { value: number; total: number; color?: string; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const f = total ? value / total : 0;
  return (
    <svg className={s.ring} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value} of ${total} done`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3} fill="var(--ink)" fontFamily="var(--font-mono)">
        {value}/{total}
      </text>
    </svg>
  );
}
