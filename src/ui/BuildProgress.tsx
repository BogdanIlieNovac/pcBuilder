import s from './buildProgress.module.css';

export interface BuildStep {
  key: string;
  label: string;
  /** Picked (not None). */
  done: boolean;
  /** Name of the selected part, for the tooltip. */
  detail?: string;
}

/** One segment per hardware category, filled when that part is picked. */
export function BuildProgress({ steps }: { steps: BuildStep[] }) {
  const done = steps.filter((st) => st.done).length;
  const complete = done === steps.length;
  return (
    <div className={s.wrap} role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Build progress">
      <div className={s.summary}>
        <strong>{complete ? 'Build complete' : 'Build progress'}</strong>
        <span>
          {done} of {steps.length} parts · {Math.round((done / steps.length) * 100)}%
        </span>
      </div>
      <div className={s.track}>
        {steps.map((st) => (
          <span key={st.key} className={`${s.segment} ${st.done ? (complete ? s.complete : s.filled) : ''}`} title={st.done ? `${st.label}: ${st.detail}` : `${st.label}: not selected`} />
        ))}
      </div>
    </div>
  );
}
