import { useEffect, useRef, useState } from 'react';
import { HoverProvider, HoverTooltip, useHover } from '../scene/hover';
import { Icon } from '../ui/Icon';
import { applyTheme, qualityStore, themeStore, type QualityChoice, type Theme } from './stores';
import { resolveTier } from '../scene/quality';
import { useRoute, type Route } from './router';
import { HomePage } from '../features/home/HomePage';
import { BuildPage } from '../features/build/BuildPage';
import { LessonPage } from '../features/lesson/LessonPage';
import { PartsHome } from '../features/parts/PartsHome';
import { CategoryPage } from '../features/parts/CategoryPage';
import { PartPage } from '../features/parts/PartPage';
import { ComparePage } from '../features/parts/ComparePage';
import { MaintenancePage } from '../features/maintenance/MaintenancePage';
import s from './shell.module.css';

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const;

function ThemeToggle() {
  const theme = themeStore.use();
  useEffect(() => applyTheme(theme), [theme]);
  return (
    <button type="button" className={s.iconButton} onClick={() => themeStore.set(NEXT_THEME[theme])} aria-label={`Theme: ${theme}. Switch to ${NEXT_THEME[theme]}`} title={`Theme: ${theme}`}>
      <Icon name={THEME_ICON[theme]} size={18} />
    </button>
  );
}

const QUALITY_OPTIONS: { value: QualityChoice; label: string; hint: string }[] = [
  { value: 'auto', label: 'Auto', hint: 'Picks a level for this device and steps down if it struggles' },
  { value: 'high', label: 'High', hint: 'All lighting effects and soft shadows' },
  { value: 'balanced', label: 'Balanced', hint: 'Lighter effects, smaller shadows' },
  { value: 'low', label: 'Low', hint: 'For weaker or built-in GPUs: no shadow/lighting effects, 30 fps animations' },
];
const TIER_LABEL = { high: 'High', balanced: 'Balanced', low: 'Low' } as const;

/** Graphics quality menu: Auto (with the detected level shown) or a fixed tier. */
function GraphicsMenu() {
  const q = qualityStore.use();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);
  const current = q.choice === 'auto' ? `Auto · ${TIER_LABEL[resolveTier(q)]}` : TIER_LABEL[q.choice];
  return (
    <div className={s.menuWrap} ref={wrap}>
      <button type="button" className={s.iconButton} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" aria-label={`Graphics quality: ${current}`} title={`Graphics: ${current}`}>
        <Icon name="gauge" size={18} />
      </button>
      {open && (
        <div className={s.menu} role="group" aria-label="Graphics quality">
          <strong>Graphics quality</strong>
          {QUALITY_OPTIONS.map((o) => (
            <label key={o.value} className={s.option}>
              <input type="radio" name="quality" checked={q.choice === o.value} onChange={() => qualityStore.set((cur) => ({ ...cur, choice: o.value }))} />
              <span>
                {o.value === 'auto' ? `Auto (${TIER_LABEL[resolveTier({ choice: 'auto', detected: q.detected })]})` : o.label}
                <small>{o.hint}</small>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function TopBar({ route }: { route: Route }) {
  const guide = route.name === 'home' || route.name === 'lesson';
  return (
    <header className={s.topbar}>
      <a className={s.brand} href="#/">
        <Icon name="cpu" size={22} />
        <span className={s.brandText}>PC Build Guide</span>
      </a>
      <nav className={s.nav} aria-label="Sections">
        <a href="#/" aria-current={guide ? 'page' : undefined}>
          Guide
        </a>
        <a href="#/build" aria-current={route.name === 'build' ? 'page' : undefined}>
          Build
        </a>
        <a href="#/parts" aria-current={['parts', 'category', 'part', 'compare'].includes(route.name) ? 'page' : undefined}>
          Parts
        </a>
        <a href="#/maintenance" aria-current={route.name === 'maintenance' || route.name === 'task' ? 'page' : undefined}>
          Maintenance
        </a>
      </nav>
      <GraphicsMenu />
      <ThemeToggle />
    </header>
  );
}

/** Clears wiring focus and step highlights when the page changes. */
function ResetSceneState({ route }: { route: Route }) {
  const api = useHover();
  const key = routeKey(route);
  useEffect(() => {
    api?.setFocused(null);
    api?.setHighlighted([]);
    // Keyed on the page only: `api` is a new object on every hover.
  }, [key]);
  return null;
}

/** Identifies a page; changes when the user navigates to a different one. */
function routeKey(route: Route): string {
  if (route.name === 'lesson') return `lesson:${route.id}`;
  if (route.name === 'category') return `category:${route.slug}`;
  if (route.name === 'part') return `part:${route.slug}/${route.id}`;
  if (route.name === 'compare') return `compare:${route.slug}`;
  if (route.name === 'task') return `task:${route.id}`;
  return route.name;
}

export function AppShell() {
  const route = useRoute();
  const key = routeKey(route);
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }, [key]);
  return (
    <HoverProvider>
      <ResetSceneState route={route} />
      <TopBar route={route} />
      <main className={s.main}>
        {route.name === 'home' && <HomePage />}
        {route.name === 'build' && <BuildPage />}
        {route.name === 'lesson' && <LessonPage key={route.id} id={route.id} />}
        {route.name === 'parts' && <PartsHome />}
        {route.name === 'category' && <CategoryPage key={route.slug} slug={route.slug} />}
        {route.name === 'part' && <PartPage key={`${route.slug}/${route.id}`} slug={route.slug} id={route.id} />}
        {route.name === 'compare' && <ComparePage slug={route.slug} ids={route.ids} />}
        {route.name === 'maintenance' && <MaintenancePage />}
        {route.name === 'task' && <LessonPage key={`task:${route.id}`} id={route.id} />}
      </main>
      <HoverTooltip />
    </HoverProvider>
  );
}
