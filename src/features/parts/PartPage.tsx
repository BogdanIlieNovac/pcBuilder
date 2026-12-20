import { useMemo } from 'react';
import { hrefFor } from '../../app/router';
import { COMPARE_MAX, compareStore, toggleCompare } from '../../app/stores';
import { categoryBySlug } from '../../content/parts/categories';
import { Panel } from '../../ui/Panel';
import { Button, ButtonLink } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { formatSpec, isScored, ranking, specFraction } from './score';
import { PartViewer } from './PartViewer';
import { CompareTray, NotFound } from './CategoryPage';
import s from './parts.module.css';

const TIER_LABEL = { good: 'Good', better: 'Better', great: 'Great', best: 'Best' } as const;

export function PartPage({ slug, id }: { slug: string; id: string }) {
  const cat = categoryBySlug(slug);
  const part = cat?.items.find((p) => p.id === id);
  const picked = compareStore.use()[slug] ?? [];
  const ranked = useMemo(() => (cat ? ranking(cat) : []), [cat]);
  if (!cat || !part) return <NotFound />;

  const me = ranked.find((r) => r.part.id === id)!;
  // The closest scores either side: natural things to weigh this part against.
  const similar = ranked
    .filter((r) => r.part.id !== id)
    .sort((a, b) => Math.abs(a.score - me.score) - Math.abs(b.score - me.score))
    .slice(0, 3);
  const inCompare = picked.includes(id);
  const index = cat.items.indexOf(part);
  const prev = cat.items[index - 1];
  const next = cat.items[index + 1];

  return (
    <div className={s.page}>
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <a href="#/parts">Parts library</a> / <a href={hrefFor({ name: 'category', slug })}>{cat.title}</a> / <span>{cat.displayName(part)}</span>
      </nav>

      <div className={s.partTop}>
        <PartViewer slug={cat.slug} id={part.id} className={s.viewer} />
        <div className={s.summary}>
          <header className={s.head}>
            <span className={s.meta}>{part.brand}</span>
            <h1>{cat.displayName(part)}</h1>
            <div className={s.badges}>
              <span className={s.badge}>{TIER_LABEL[part.tier]} tier</span>
              <span className={s.badge}>Released {part.releaseYear}</span>
            </div>
          </header>
          <Panel>
            <div className={s.bigScore}>
              <strong>{me.score}</strong>
              <span>/ 100 spec score</span>
            </div>
            <p className={s.note}>
              #{me.rank} of {cat.items.length} {cat.title.toLowerCase()}. The score weighs the listed specs against every model in this category; it doesn’t include price or
              benchmarks.
            </p>
          </Panel>
          <div className={s.actions}>
            <Button variant={inCompare ? 'ghost' : 'primary'} onClick={() => toggleCompare(slug, id)}>
              {inCompare ? 'Remove from compare' : picked.length >= COMPARE_MAX ? `Compare is full (${COMPARE_MAX})` : 'Add to compare'}
            </Button>
            {similar[0] && (
              <ButtonLink variant="ghost" href={hrefFor({ name: 'compare', slug, ids: [id, similar[0].part.id] })}>
                Compare with {cat.displayName(similar[0].part)}
              </ButtonLink>
            )}
          </div>
        </div>
      </div>

      <Panel>
        <h2 className={s.sectionTitle}>Specifications</h2>
        <div className={s.specs}>
          {cat.specs.map((spec) => {
            const f = specFraction(cat, spec, part);
            return (
              <div key={spec.key} className={s.specRow}>
                <span className={s.specLabel}>{spec.label}</span>
                <span className={s.specValue}>{formatSpec(spec, part)}</span>
                {f !== null && isScored(spec) ? (
                  <span className={s.bar} title={`Better than ${Math.round(f * 100)}% of the range in this category`} aria-label={`${Math.round(f * 100)}% of the category's best`}>
                    <span style={{ width: `${Math.max(4, f * 100)}%` }} />
                  </span>
                ) : (
                  <span />
                )}
                <span className={s.specExplain}>{spec.explain}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      <section>
        <h2 className={s.sectionTitle}>Similar spec scores</h2>
        <div className={s.similar}>
          {similar.map((r) => (
            <a key={r.part.id} href={hrefFor({ name: 'part', slug, id: r.part.id })}>
              <strong>{cat.displayName(r.part)}</strong>
              <span className={s.meta}>
                {r.score}/100 · {TIER_LABEL[r.part.tier]}
              </span>
            </a>
          ))}
        </div>
      </section>

      <nav className={s.actions} aria-label="More in this category">
        {prev && (
          <ButtonLink variant="ghost" href={hrefFor({ name: 'part', slug, id: prev.id })}>
            <Icon name="arrowLeft" size={16} /> {cat.displayName(prev)}
          </ButtonLink>
        )}
        {next && (
          <ButtonLink variant="ghost" href={hrefFor({ name: 'part', slug, id: next.id })}>
            {cat.displayName(next)} <Icon name="arrowRight" size={16} />
          </ButtonLink>
        )}
      </nav>

      {picked.length > 0 && <CompareTray cat={cat} ids={picked} byId={(x) => cat.items.find((p) => p.id === x)} />}
    </div>
  );
}
