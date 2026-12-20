import { hrefFor } from '../../app/router';
import { progressStore } from '../../app/stores';
import { FREQUENCY_LABEL, MAINTENANCE, type Frequency, type MaintenanceEntry } from '../../content/maintenance';
import { Panel } from '../../ui/Panel';
import { Icon } from '../../ui/Icon';
import { StateGlyph, type LessonState } from '../../ui/StateGlyph';
import s from './maintenance.module.css';

const ORDER: Frequency[] = ['monthly', 'quarterly', 'yearly', 'years', 'as-needed'];

function taskState(task: MaintenanceEntry, ticks: Record<string, number[]>): LessonState {
  const n = ticks[task.id]?.length ?? 0;
  return n >= task.steps.length ? 'done' : n > 0 ? 'progress' : 'todo';
}

export function MaintenancePage() {
  const { ticks } = progressStore.use();
  const components = [...new Set(MAINTENANCE.map((m) => m.component))];
  const link = (t: MaintenanceEntry) => hrefFor({ name: 'task', id: t.id });

  return (
    <div className={s.page}>
      <section className={s.hero}>
        <h1>Maintenance</h1>
        <p className={s.lede}>
          A little care keeps a PC cool, quiet and reliable for years. Each task walks you through it step by step on a 3D model of your own build.
        </p>
      </section>

      <Panel className={s.safety} as="div">
        <Icon name="warn" size={22} />
        <div>
          <strong>Before you open the case</strong>
          <ul>
            <li>Shut down, switch the PSU off at the back and unplug it. Press the power button to drain what’s left.</li>
            <li>Touch bare metal to discharge static before handling parts.</li>
            <li>Never open the power supply itself: its capacitors stay charged.</li>
          </ul>
        </div>
      </Panel>

      <section>
        <h2 className={s.sectionTitle}>Schedule</h2>
        <div className={s.schedule}>
          {ORDER.map((f) => (
            <div key={f} className={s.slot}>
              <h3>{FREQUENCY_LABEL[f]}</h3>
              <ul>
                {MAINTENANCE.filter((m) => m.frequency === f).map((m) => (
                  <li key={m.id}>
                    <a href={link(m)}>
                      <StateGlyph state={taskState(m, ticks)} size={14} />
                      {m.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className={s.sectionTitle}>By component</h2>
        <div className={s.groups}>
          {components.map((c) => {
            const tasks = MAINTENANCE.filter((m) => m.component === c);
            return (
              <div key={c} className={s.group}>
                <div className={s.groupHead}>
                  <span className={s.groupIcon}>
                    <Icon name={tasks[0].icon} />
                  </span>
                  <h2>{c}</h2>
                </div>
                {tasks.map((t) => (
                  <a key={t.id} className={s.task} href={link(t)}>
                    <StateGlyph state={taskState(t, ticks)} />
                    <span className={s.taskTitle}>{t.title}</span>
                    <span className={s.taskMeta}>{t.when[0].toUpperCase() + t.when.slice(1)}</span>
                    <span className={s.chips}>
                      <span className={s.chip}>~{t.minutes} min</span>
                      <span className={s.chip}>{t.difficulty}</span>
                      <span className={s.chip}>{t.steps.length} steps</span>
                    </span>
                  </a>
                ))}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
