import s from './ui.module.css';

export type LessonState = 'done' | 'progress' | 'todo';

const LABELS: Record<LessonState, string> = { done: 'Done', progress: 'In progress', todo: 'Not started' };

/** Lesson state as a shape (tick / half pad / ring) with an accessible name: never colour alone. */
export function StateGlyph({ state, size = 18 }: { state: LessonState; size?: number }) {
  return (
    <svg className={s.glyph} width={size} height={size} viewBox="0 0 20 20" role="img" aria-label={LABELS[state]}>
      {state === 'done' && (
        <>
          <circle cx="10" cy="10" r="9" fill="var(--ok)" />
          <path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="var(--surface)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === 'progress' && (
        <>
          <circle cx="10" cy="10" r="8" fill="none" stroke="var(--copper)" strokeWidth="2" />
          <path d="M10 2a8 8 0 0 1 0 16z" fill="var(--copper)" />
        </>
      )}
      {state === 'todo' && <circle cx="10" cy="10" r="8" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeDasharray="3 2.4" />}
    </svg>
  );
}

export function StateLegend() {
  return (
    <div className={s.legend}>
      {(['done', 'progress', 'todo'] as LessonState[]).map((st) => (
        <span key={st}>
          <StateGlyph state={st} size={14} />
          {LABELS[st]}
        </span>
      ))}
    </div>
  );
}
