import { useCallback, useState } from 'react';
import { hrefFor } from '../../app/router';
import type { BasePart, CategoryDef } from '../../content/parts/categories';
import { Icon } from '../../ui/Icon';
import { formatSpec, isScored, specFraction, type Comparison } from './score';
import { PartViewer } from './PartViewer';
import s from './parts.module.css';

const TIER_LABEL = { good: 'Good', better: 'Better', great: 'Great', best: 'Best' } as const;

/**
 * Viewers report their model's size; all of them frame to the largest, so the
 * parts appear at true relative scale (a 304 mm card looks longer than a 242 mm one).
 */
export function useSharedScale(ids: string[]) {
  const [radii, setRadii] = useState<Record<string, number>>({});
  const report = useCallback(
    (id: string) => (r: number) => setRadii((cur) => (Math.abs((cur[id] ?? 0) - r) < 1e-4 ? cur : { ...cur, [id]: r })),
    [],
  );
  // Only the parts on screen: a part swapped out must not keep the scale large.
  const values = ids.map((id) => radii[id]).filter((r): r is number => r !== undefined);
  return { fitRadius: values.length ? Math.max(...values) : undefined, report };
}

/** GPUBoss-style split view for exactly two parts. */
export function HeadToHead<T extends BasePart>({
  cat,
  parts,
  result,
  onReplace,
}: {
  cat: CategoryDef<T>;
  parts: [T, T];
  result: Comparison<T>;
  onReplace: (index: 0 | 1, id: string) => void;
}) {
  const { fitRadius, report } = useSharedScale(parts.map((p) => p.id));
  const best = result.best?.id;

  return (
    <section aria-label="Head to head">
      <div className={s.h2hTop}>
        {parts.map((p, i) => (
          <div key={p.id} className={`${s.side} ${best === p.id ? s.sideBest : ''}`}>
            <PartViewer slug={cat.slug} id={p.id} className={s.sideViewer} fitRadius={fitRadius} onMeasure={report(p.id)} />
            <div className={s.sideName}>
              {best === p.id && (
                <span className={s.crown}>
                  <Icon name="check" size={14} /> Best on specs
                </span>
              )}
              <span className={s.meta}>{p.brand}</span>
              <a href={hrefFor({ name: 'part', slug: cat.slug, id: p.id })}>{cat.displayName(p)}</a>
            </div>
            <div className={s.sideScore}>
              <strong>{result.scores[p.id]}</strong>
              <span>/ 100</span>
              <span className={s.meta}>
                {TIER_LABEL[p.tier]} tier · wins {result.wins[p.id]} rows
              </span>
            </div>
            <select className={s.input} value={p.id} onChange={(e) => onReplace(i as 0 | 1, e.target.value)} aria-label={`Change ${i === 0 ? 'left' : 'right'} ${cat.singular}`}>
              {cat.items
                .filter((o) => o.id === p.id || o.id !== parts[1 - i].id)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {cat.displayName(o)}
                  </option>
                ))}
            </select>
          </div>
        ))}
        <span className={s.vs} aria-hidden="true">
          VS
        </span>
      </div>

      <div className={s.rows} style={{ marginTop: 16 }}>
        <div className={`${s.h2hRow} ${s.h2hScore}`}>
          {parts.map((p, i) => (
            <div key={p.id} className={`${s.h2hCell} ${i === 0 ? s.left : ''} ${best === p.id ? s.won : ''}`} style={{ order: i === 0 ? 0 : 2 }}>
              <span className={s.h2hValue}>{result.scores[p.id]} / 100</span>
              <span className={s.h2hBar}>
                <span style={{ width: `${result.scores[p.id]}%` }} />
              </span>
            </div>
          ))}
          <div className={s.h2hLabel} style={{ order: 1 }}>
            Spec score
            <small>weighted, vs whole category</small>
          </div>
        </div>

        {result.rows.map(({ spec, winners }) => {
          const practical = !isScored(spec);
          return (
            <div key={spec.key} className={s.h2hRow}>
              {parts.map((p, i) => {
                const won = winners.includes(p.id);
                const f = spec.better ? specFraction(cat, spec, p) : null;
                return (
                  <div
                    key={p.id}
                    className={`${s.h2hCell} ${i === 0 ? s.left : ''} ${won ? (practical ? s.wonPractical : s.won) : ''}`}
                    style={{ order: i === 0 ? 0 : 2 }}
                  >
                    <span className={s.h2hValue}>
                      {won && !practical && i === 1 && <Icon name="check" size={14} label="Better" />}
                      {formatSpec(spec, p)}
                      {won && !practical && i === 0 && <Icon name="check" size={14} label="Better" />}
                    </span>
                    {f !== null && (
                      <span className={s.h2hBar}>
                        <span style={{ width: `${Math.max(3, f * 100)}%` }} />
                      </span>
                    )}
                  </div>
                );
              })}
              <div className={s.h2hLabel} style={{ order: 1 }} title={spec.explain}>
                {spec.label}
                {practical && spec.better && winners.length > 0 && <small>{spec.practical ?? 'practical'}, not scored</small>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
