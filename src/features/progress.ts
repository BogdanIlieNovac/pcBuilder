import type { LessonEntry } from '../content/lesson';
import type { ResolvedBuild } from '../data/build';
import type { LessonState } from '../ui/StateGlyph';
import { LESSONS } from '../content/tracks';
import type { Progress } from '../app/stores';

export function lessonState(lesson: LessonEntry, progress: Progress): LessonState {
  const ticked = progress.ticks[lesson.id]?.length ?? 0;
  if (ticked >= lesson.steps.length) return 'done';
  return ticked > 0 ? 'progress' : 'todo';
}

/** Parts picked, out of the 8 categories (the motherboard always counts). */
export function buildCount(build: ResolvedBuild) {
  const picked = 1 + (['cpu', 'cooler', 'ram', 'gpu', 'storage', 'psu', 'case'] as const).filter((k) => build[k]).length;
  return { picked, total: 8 };
}

export function buildState(build: ResolvedBuild): LessonState {
  const { picked, total } = buildCount(build);
  return picked === total ? 'done' : picked > 1 ? 'progress' : 'todo';
}

export function guideProgress(progress: Progress) {
  const done = LESSONS.filter((l) => lessonState(l, progress) === 'done').length;
  return { done, total: LESSONS.length };
}
