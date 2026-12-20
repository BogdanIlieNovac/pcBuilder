import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { clearTicks, markOpened, progressStore, toggleTick, useBuild } from '../../app/stores';
import { hrefFor } from '../../app/router';
import { lessonById, nextLesson, previousLesson, LESSONS, sequenceOf, trackOf } from '../../content/tracks';
import type { LessonEntry } from '../../content/lesson';
import { lessonContext, resolve, type AssemblyStage, type StagePart } from '../../content/lesson';
import { motherboardLayout } from '../../models/motherboard/layout';
import { ramSlots } from '../../models/ram/RamModule';
import { ConnectionsPanel } from '../../models/motherboard/ConnectionsPanel';
import { Stage3d } from '../../scene/Stage3d';
import { useHover } from '../../scene/hover';
import { Panel } from '../../ui/Panel';
import { Button, ButtonLink } from '../../ui/Button';
import { Icon, type IconName } from '../../ui/Icon';
import type { PartKey } from '../../data/build';
import s from './lesson.module.css';

const PART_LABEL: Record<PartKey, { label: string; icon: IconName }> = {
  cpu: { label: 'CPU', icon: 'cpu' },
  cooler: { label: 'Cooler', icon: 'cooler' },
  ram: { label: 'Memory', icon: 'ram' },
  gpu: { label: 'Graphics card', icon: 'gpu' },
  storage: { label: 'Storage', icon: 'storage' },
  psu: { label: 'Power supply', icon: 'psu' },
  case: { label: 'Case', icon: 'case' },
};

export function LessonPage({ id }: { id: string }) {
  const lesson = lessonById(id);
  const { ids, build } = useBuild();
  const progress = progressStore.use();
  const hover = useHover();
  const layout = useMemo(() => motherboardLayout(build.board), [build.board]);
  const ctx = useMemo(() => lessonContext(build, layout), [build, layout]);
  const ticks = useMemo(() => new Set(progress.ticks[id] ?? []), [progress.ticks, id]);
  // Start on the first step not yet ticked.
  const [active, setActive] = useState(() => {
    const first = lesson?.steps.findIndex((_, i) => !(progress.ticks[id] ?? []).includes(i)) ?? 0;
    return first < 0 ? 0 : first;
  });
  const [replay, setReplay] = useState(0);

  const maintenance = lesson?.track === 'maintain';
  // "Continue" on the guide map only tracks guide lessons, not maintenance.
  useEffect(() => {
    if (lesson && !maintenance) markOpened(lesson.id);
  }, [lesson, maintenance]);

  const step = lesson?.steps[active];
  const focus = useMemo(() => (step?.focus ? resolve(step.focus, ctx).filter(Boolean) : undefined), [step, ctx]);
  const highlight = useMemo(() => (step ? (step.highlight ? resolve(step.highlight, ctx) : focus ?? []) : []), [step, ctx, focus]);
  const air = useMemo(() => (step?.air ? { ids: resolve(step.air.targets, ctx).filter(Boolean), fans: step.air.fans } : undefined), [step, ctx]);

  // Outline what the step is about; cable/slot steps also show the wiring traces.
  const highlightKey = highlight.join('|');
  useEffect(() => {
    hover?.setHighlighted(highlight);
    hover?.setFocused(step?.wiring ?? null);
    // Keyed on the step's targets: `hover` is a new object on every hover.
  }, [highlightKey, step?.wiring]);

  // Cables plugged in by earlier lessons, plus this lesson's steps so far. Maintenance works on a finished build: all in.
  const cables = useMemo(() => {
    if (!lesson || maintenance) return undefined;
    const before = LESSONS.slice(0, LESSONS.indexOf(lesson)).flatMap((l) => l.steps.flatMap((st) => st.plugs ?? []));
    const now = lesson.steps.slice(0, active + 1).flatMap((st) => st.plugs ?? []);
    return { shown: [...before, ...now], plugging: lesson.steps[active]?.plugs ?? [] };
  }, [lesson, active, maintenance]);

  const stage: AssemblyStage | undefined = useMemo(() => (lesson ? stageAt(lesson, active) : undefined), [lesson, active]);

  if (!lesson) {
    return (
      <div className={s.notFound}>
        <h1>Lesson not found</h1>
        <ButtonLink href="#/">Back to the guide</ButtonLink>
      </div>
    );
  }

  const track = trackOf(lesson);
  const sequence = sequenceOf(lesson);
  const prev = previousLesson(lesson);
  const next = nextLesson(lesson);
  const number = sequence.indexOf(lesson) + 1;
  const link = (l: LessonEntry) => hrefFor(l.track === 'maintain' ? { name: 'task', id: l.id } : { name: 'lesson', id: l.id });
  const home = maintenance ? '#/maintenance' : '#/';
  const missing = lesson.needs.filter((k) => !build[k]);
  const gotchas = resolve(lesson.gotchas, ctx);

  return (
    <div className={s.page} style={{ '--track': track.color } as CSSProperties}>
      <article className={s.sheet}>
        <nav className={s.dock} aria-label="Lesson navigation">
          <a className={s.crumb} href={home}>
            <Icon name={track.icon} size={14} />
            {track.title}
          </a>
          <span>
            {maintenance ? 'Task' : 'Lesson'} {number} of {sequence.length}
          </span>
          <span className={s.spacer} />
          {prev && (
            <a href={link(prev)} aria-label={`Previous: ${prev.title}`}>
              <Icon name="arrowLeft" size={16} /> Prev
            </a>
          )}
          {next && (
            <a href={link(next)} aria-label={`Next: ${next.title}`}>
              Next <Icon name="arrowRight" size={16} />
            </a>
          )}
        </nav>

        <header className={s.title}>
          <h1>{lesson.title}</h1>
          <p className={s.goal}>{resolve(lesson.goal, ctx)}</p>
        </header>

        {(lesson.needs.length > 0 || lesson.tools) && (
          <section className={s.section}>
            <h2>You’ll need</h2>
            <div className={s.chips}>
              {lesson.needs.map((k) => {
                const part = build[k];
                return part ? (
                  <span key={k} className={s.chip}>
                    <Icon name={PART_LABEL[k].icon} size={16} />
                    {'brand' in part && !part.name.startsWith(part.brand) ? `${part.brand} ${part.name}` : part.name}
                  </span>
                ) : (
                  <a key={k} className={`${s.chip} ${s.missing}`} href="#/build">
                    <Icon name="warn" size={16} />
                    Pick a {PART_LABEL[k].label.toLowerCase()} in Plan your build →
                  </a>
                );
              })}
            </div>
            {lesson.tools && (
              <ul className={s.tools}>
                {lesson.tools.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className={s.section}>
          <h2 className={s.stepsHead}>
            Steps
            {maintenance && ticks.size > 0 && (
              <Button
                variant="ghost"
                size="small"
                onClick={() => {
                  clearTicks(lesson.id);
                  setActive(0);
                }}
              >
                <Icon name="replay" size={14} /> Start over
              </Button>
            )}
          </h2>
          <ol className={s.steps}>
            {lesson.steps.map((st, i) => {
              const done = ticks.has(i);
              return (
                <li key={i} className={`${s.step} ${done ? s.done : ''}`} aria-current={i === active ? 'step' : undefined}>
                  <input
                    type="checkbox"
                    className={s.tick}
                    checked={done}
                    onChange={() => {
                      toggleTick(lesson.id, i);
                      // Ticking the current step moves on to the next one.
                      if (!done && i === active && i < lesson.steps.length - 1) setActive(i + 1);
                    }}
                    aria-label={`Step ${i + 1} done`}
                  />
                  <div className={s.stepBody}>
                    <button type="button" className={s.stepBody} onClick={() => setActive(i)} aria-label={`Show step ${i + 1}`}>
                      <span className={s.stepNum}>Step {i + 1}</span>
                      <span className={s.stepText}>{resolve(st.text, ctx)}</span>
                    </button>
                    {i === active && st.screws && (
                      <p className={s.screwHint}>
                        <Icon name="wrench" size={16} />
                        {st.screws.action === 'out'
                          ? 'Turn the screwdriver anticlockwise (left) to loosen. Lift the screw out once it turns freely; the 3D view shows where each one is.'
                          : 'Turn the screwdriver clockwise (right) to tighten. Stop when it’s snug: overtightening strips threads.'}
                      </p>
                    )}
                    {i === active && (st.installs || st.removes || st.socket === 'opening' || st.socket === 'closing' || st.latches === 'opening' || st.latches === 'closing' || st.pcieLatch === 'opening' || st.pcieLatch === 'closing' || !!st.plugs?.length) && (
                      <div className={s.stepActions}>
                        <Button variant="ghost" size="small" onClick={() => setReplay((r) => r + 1)}>
                          <Icon name="replay" size={14} /> Replay
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {missing.length > 0 && (
          <p className={s.goal}>
            The 3D view leaves out parts you haven’t picked yet. <a href="#/build">Plan your build</a> to see yours.
          </p>
        )}

        {gotchas.length > 0 && (
          <section className={s.section}>
            <h2>Watch out</h2>
            <div className={s.gotchas}>
              {gotchas.map((g) => (
                <div key={g} className={s.gotcha}>
                  <Icon name="warn" size={18} />
                  <span>{g}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {next ? (
          <Panel className={s.next}>
            <div>
              <span className={s.eyebrow}>Next up</span>
              <h3>{next.title}</h3>
            </div>
            <ButtonLink href={link(next)}>
              {maintenance ? 'Next task' : 'Next lesson'} <Icon name="arrowRight" size={18} />
            </ButtonLink>
          </Panel>
        ) : (
          <Panel className={s.next}>
            <div>
              <span className={s.eyebrow}>{maintenance ? 'All maintenance tasks' : 'That’s the guide'}</span>
              <h3>{maintenance ? 'Back to the schedule' : 'Your PC is built. Enjoy it!'}</h3>
            </div>
            <ButtonLink href={home} variant="ghost">
              {maintenance ? 'Maintenance' : 'Back to the guide'}
            </ButtonLink>
          </Panel>
        )}
      </article>

      <div className={s.stageWrap}>
        <Stage3d
          ids={ids}
          build={build}
          stage={stage}
          installing={step?.installs}
          removing={step?.removes}
          paste={step?.paste}
          air={air}
          replay={replay}
          focus={focus?.length ? focus : undefined}
          screws={step?.screws}
          aside={step?.aside}
          socket={step?.socket}
          latches={
            step?.latches && {
              state: step.latches,
              // The kit's slots, or the usual pair for two sticks if no kit is picked yet.
              slots: ctx.ramSlotIds.length ? ctx.ramSlotIds : ramSlots(layout.dimms.length, 2),
              delay: step.latches === 'closing' && step.installs === 'ram' ? 1 : 0,
            }
          }
          cables={cables}
          pcieLatch={step?.pcieLatch && { state: step.pcieLatch, slots: [0], delay: step.pcieLatch === 'closing' && step.installs === 'gpu' ? 1 : 0 }}
          className={s.stage}
        >
          <ConnectionsPanel board={build.board} cpu={build.cpu} />
        </Stage3d>
      </div>
    </div>
  );
}

/**
 * What the 3D shows at step `active`: the lesson's stage, with parts hidden
 * until the step that installs them (when that's their first appearance) and
 * after the step that removes them, until a later step installs them again.
 * During the installing or removing step itself the part is shown, animating.
 */
export function stageAt(lesson: LessonEntry, active: number): AssemblyStage {
  const visible = new Set<StagePart>(lesson.stage.visible);
  const firstEvent = new Map<StagePart, 'installs' | 'removes'>();
  for (const st of lesson.steps) {
    if (st.installs && !firstEvent.has(st.installs)) firstEvent.set(st.installs, 'installs');
    if (st.removes && !firstEvent.has(st.removes)) firstEvent.set(st.removes, 'removes');
  }
  for (const [part, kind] of firstEvent) if (kind === 'installs') visible.delete(part);
  lesson.steps.forEach((st, i) => {
    if (i > active) return;
    if (st.installs) visible.add(st.installs);
    if (st.removes && i < active) visible.delete(st.removes);
  });
  return { ...lesson.stage, visible: lesson.stage.visible.filter((p) => visible.has(p)) };
}
