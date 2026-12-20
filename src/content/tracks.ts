import type { IconName } from '../ui/Icon';
import type { LessonEntry, TrackId } from './lesson';
import { assembleLessons } from './lessons/assemble';
import { powerLessons } from './lessons/power';
import { MAINTENANCE } from './maintenance';

export interface Track {
  id: TrackId;
  title: string;
  blurb: string;
  /** CSS colour token for the track. */
  color: string;
  icon: IconName;
}

/** The guide's table of contents. "Plan" has one item, the part picker, rather than lessons. */
export const TRACKS: Track[] = [
  { id: 'plan', title: 'Plan', blurb: 'Pick parts that work together.', color: 'var(--track-plan)', icon: 'board' },
  { id: 'assemble', title: 'Assemble', blurb: 'Put it together, one part at a time.', color: 'var(--track-assemble)', icon: 'wrench' },
  { id: 'power', title: 'Power on', blurb: 'First boot, BIOS and the operating system.', color: 'var(--track-power)', icon: 'power' },
];

/** Maintenance has its own section (not on the guide map) but uses the same lesson page. */
export const MAINTAIN_TRACK: Track = { id: 'maintain', title: 'Maintenance', blurb: 'Keep it running cool and quiet.', color: 'var(--ok)', icon: 'wrench' };

/** The build guide, in order. Maintenance procedures are kept separate. */
export const LESSONS: LessonEntry[] = [...assembleLessons, ...powerLessons];

/** A guide lesson or a maintenance procedure. */
export const lessonById = (id: string): LessonEntry | undefined => LESSONS.find((l) => l.id === id) ?? MAINTENANCE.find((m) => m.id === id);
export const lessonsInTrack = (track: TrackId) => LESSONS.filter((l) => l.track === track);
export const trackOf = (lesson: LessonEntry) => (lesson.track === 'maintain' ? MAINTAIN_TRACK : TRACKS.find((t) => t.id === lesson.track)!);
/** The sequence a lesson belongs to, for numbering and previous/next. */
export const sequenceOf = (lesson: LessonEntry): LessonEntry[] => (lesson.track === 'maintain' ? MAINTENANCE : LESSONS);
export const nextLesson = (lesson: LessonEntry) => sequenceOf(lesson)[sequenceOf(lesson).indexOf(lesson) + 1];
export const previousLesson = (lesson: LessonEntry) => sequenceOf(lesson)[sequenceOf(lesson).indexOf(lesson) - 1];
