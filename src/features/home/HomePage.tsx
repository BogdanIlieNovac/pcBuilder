import type { CSSProperties } from 'react';
import { useBuild, progressStore } from '../../app/stores';
import { hrefFor } from '../../app/router';
import { LESSONS, TRACKS, lessonById, lessonsInTrack } from '../../content/tracks';
import { Stage3d } from '../../scene/Stage3d';
import { useHover } from '../../scene/hover';
import { ConnectionsPanel } from '../../models/motherboard/ConnectionsPanel';
import { Panel } from '../../ui/Panel';
import { ButtonLink } from '../../ui/Button';
import { Icon, type IconName } from '../../ui/Icon';
import { StateGlyph, StateLegend } from '../../ui/StateGlyph';
import { ProgressRing } from '../../ui/ProgressRing';
import { buildCount, buildState, guideProgress, lessonState } from '../progress';
import type { ResolvedBuild } from '../../data/build';
import s from './home.module.css';

/** "Meet your build" callouts: a part, the 3D ids it outlines, and the lesson that installs it. */
const CALLOUTS: { label: string; icon: IconName; ids: (b: ResolvedBuild) => string[]; lesson: string; name: (b: ResolvedBuild) => string | undefined }[] = [
  { label: 'Motherboard', icon: 'board', ids: () => ['board'], lesson: 'workspace', name: (b) => b.board.name },
  { label: 'CPU', icon: 'cpu', ids: () => ['cpu', 'socket'], lesson: 'cpu', name: (b) => b.cpu?.name },
  { label: 'Memory', icon: 'ram', ids: (b) => Array.from({ length: b.ram?.modules ?? 0 }, (_, i) => `ram-${i}`), lesson: 'ram', name: (b) => b.ram?.name },
  { label: 'Cooler', icon: 'cooler', ids: () => ['cooler'], lesson: 'cooler', name: (b) => b.cooler?.name },
  { label: 'Graphics card', icon: 'gpu', ids: () => ['gpu'], lesson: 'gpu', name: (b) => b.gpu?.name },
  { label: 'Storage', icon: 'storage', ids: () => ['storage'], lesson: 'ssd', name: (b) => b.storage?.name },
  { label: 'Power supply', icon: 'psu', ids: () => ['psu'], lesson: 'psu', name: (b) => b.psu?.name },
  { label: 'Case', icon: 'case', ids: () => ['case'], lesson: 'mount', name: (b) => b.case?.name },
];

export function HomePage() {
  const { ids, build } = useBuild();
  const progress = progressStore.use();
  const hover = useHover();
  const { done, total } = guideProgress(progress);
  const resume = (progress.last && lessonById(progress.last)) || LESSONS.find((l) => lessonState(l, progress) !== 'done') || LESSONS[0];
  const started = done > 0 || !!progress.last;
  const parts = buildCount(build);

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <h1>Build your own PC</h1>
        <p className={s.lede}>
          A hands-on guide. Pick parts that work together, then put them in one at a time while a 3D model of <em>your</em> build shows exactly where each
          piece goes.
        </p>
        <div className={s.ticks} aria-label={`${done} of ${total} lessons done`}>
          <span className={s.tickRow}>
            {LESSONS.map((l) => (
              <StateGlyph key={l.id} state={lessonState(l, progress)} size={14} />
            ))}
          </span>
          {done} of {total} lessons done
        </div>
      </section>

      <Panel className={s.continue}>
        <div className={s.grow}>
          <span className={s.eyebrow}>{started ? 'Continue' : 'Start here'}</span>
          <h2>{resume.title}</h2>
        </div>
        {parts.picked < parts.total && (
          <ButtonLink href="#/build" variant="ghost">
            Plan your build · {parts.picked}/{parts.total}
          </ButtonLink>
        )}
        <ButtonLink href={hrefFor({ name: 'lesson', id: resume.id })}>
          {started ? 'Continue' : 'Start'} <Icon name="arrowRight" size={18} />
        </ButtonLink>
      </Panel>

      <section className={s.meet} aria-label="Meet your build">
        <Stage3d ids={ids} build={build} className={s.meetStage}>
          <ConnectionsPanel board={build.board} cpu={build.cpu} />
        </Stage3d>
        <div className={s.callouts}>
          <h2>Meet your build</h2>
          {CALLOUTS.map((c) => (
            <a
              key={c.label}
              className={s.callout}
              href={hrefFor({ name: 'lesson', id: c.lesson })}
              onMouseEnter={() => hover?.setHighlighted(c.ids(build))}
              onMouseLeave={() => hover?.setHighlighted([])}
              onFocus={() => hover?.setHighlighted(c.ids(build))}
              onBlur={() => hover?.setHighlighted([])}
            >
              <Icon name={c.icon} />
              <span className={s.calloutText}>
                <strong>{c.label}</strong>
                <small>{c.name(build) ?? 'Not picked yet'}</small>
              </span>
            </a>
          ))}
        </div>
      </section>

      {TRACKS.map((t, ti) => {
        const lessons = lessonsInTrack(t.id);
        const doneInTrack = t.id === 'plan' ? (buildState(build) === 'done' ? 1 : 0) : lessons.filter((l) => lessonState(l, progress) === 'done').length;
        const count = t.id === 'plan' ? 1 : lessons.length;
        return (
          <section key={t.id} className={s.track} style={{ '--track': t.color } as CSSProperties}>
            <div className={s.trackHead}>
              <span className={s.trackIcon}>
                <Icon name={t.icon} />
              </span>
              <div className={s.grow}>
                <h2>
                  {ti + 1}. {t.title}
                </h2>
                <p>{t.blurb}</p>
              </div>
              <ProgressRing value={doneInTrack} total={count} color={t.color} />
            </div>
            <div className={s.tiles}>
              {t.id === 'plan' ? (
                <a className={s.tile} href="#/build">
                  <StateGlyph state={buildState(build)} />
                  <span className={s.tileNum}>
                    {parts.picked} of {parts.total} parts
                  </span>
                  <span className={s.tileTitle}>Choose your parts</span>
                </a>
              ) : (
                lessons.map((l) => (
                  <a key={l.id} className={s.tile} href={hrefFor({ name: 'lesson', id: l.id })}>
                    <StateGlyph state={lessonState(l, progress)} />
                    <span className={s.tileNum}>{String(LESSONS.indexOf(l) + 1).padStart(2, '0')}</span>
                    <span className={s.tileTitle}>{l.title}</span>
                  </a>
                ))
              )}
            </div>
          </section>
        );
      })}

      <StateLegend />
    </div>
  );
}
