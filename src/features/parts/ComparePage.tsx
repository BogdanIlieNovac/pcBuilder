import { useEffect, useMemo, useState } from 'react';
import { hrefFor, navigate } from '../../app/router';
import { COMPARE_MAX, setCompare } from '../../app/stores';
import { categoryBySlug, type BasePart } from '../../content/parts/categories';
import { Panel } from '../../ui/Panel';
import { ButtonLink } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { compare, formatSpec, isScored } from './score';
import { NotFound } from './CategoryPage';
import { HeadToHead, useSharedScale } from './HeadToHead';
import { PartViewer } from './PartViewer';
import { useQuality } from '../../scene/quality';
import s from './parts.module.css';

export function ComparePage({ slug, ids }: { slug: string; ids: string[] }) {
  const cat = categoryBySlug(slug);
  const parts = useMemo(() => (cat ? ids.map((id) => cat.items.find((p) => p.id === id)).filter((p): p is BasePart => !!p).slice(0, COMPARE_MAX) : []), [cat, ids]);
  const result = useMemo(() => (cat ? compare(cat, parts) : null), [cat, parts]);

  // The link is the source of truth; keep the category's tray in step with it.
  useEffect(() => {
    if (cat) setCompare(cat.slug, parts.map((p) => p.id));
  }, [cat, parts]);

  const { fitRadius, report } = useSharedScale(parts.map((p) => p.id));
  // On Low quality only one model in the table renders at a time, on request.
  const lowQuality = useQuality().tier === 'low';
  const [shown3d, setShown3d] = useState<string | null>(null);
  if (!cat || !result) return <NotFound />;
  const go = (next: string[]) => navigate({ name: 'compare', slug, ids: next });
  const name = (id: string) => cat.displayName(parts.find((p) => p.id === id)!);
  const others = cat.items.filter((p) => !parts.includes(p));

  return (
    <div className={s.page}>
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <a href="#/parts">Parts library</a> / <a href={hrefFor({ name: 'category', slug })}>{cat.title}</a> / <span>Compare</span>
      </nav>
      <header className={s.head}>
        <h1>Compare {cat.title.toLowerCase()}</h1>
      </header>

      <Panel className={s.verdict}>
        <Icon name="check" size={26} />
        <div>
          <h2>{result.best ? `Best on specs: ${cat.displayName(result.best)}` : parts.length < 2 ? 'Pick parts to compare' : 'No clear winner'}</h2>
          <p>{result.verdict}</p>
          {result.highlights.length > 0 && (
            <p className={s.note}>{result.highlights.map((h) => `${h.label}: ${h.ids.map(name).join(', ')}`).join(' · ')}</p>
          )}
          <p className={s.note}>
            Based on the listed specs only. The catalog has no prices or benchmarks, so the best value for you may differ. Size rows (marked “fits”) show practical differences but
            don’t count toward the verdict.
          </p>
        </div>
      </Panel>

      <div className={s.filters}>
        <select
          className={s.input}
          value=""
          disabled={parts.length >= COMPARE_MAX}
          onChange={(e) => e.target.value && go([...parts.map((p) => p.id), e.target.value])}
          aria-label="Add a part to compare"
        >
          <option value="">{parts.length >= COMPARE_MAX ? `Up to ${COMPARE_MAX} at a time` : `Add a ${cat.singular}…`}</option>
          {others.map((p) => (
            <option key={p.id} value={p.id}>
              {cat.displayName(p)}
            </option>
          ))}
        </select>
      </div>

      {parts.length === 2 && (
        <HeadToHead
          cat={cat}
          parts={[parts[0], parts[1]]}
          result={result}
          onReplace={(i, id) => go(parts.map((p, j) => (j === i ? id : p.id)))}
        />
      )}

      {(parts.length === 1 || parts.length > 2) && (
        <div className={s.tableWrap}>
          <table className={s.cmp} style={{ minWidth: 180 + parts.length * 190 }}>
            <thead>
              <tr>
                <th scope="col">Spec</th>
                {parts.map((p) => (
                  <th key={p.id} scope="col" className={result.best?.id === p.id ? s.best : undefined}>
                    <div className={s.cmpHead}>
                      {result.best?.id === p.id && (
                        <span className={s.crown}>
                          <Icon name="check" size={14} /> Best on specs
                        </span>
                      )}
                      <a href={hrefFor({ name: 'part', slug, id: p.id })}>{cat.displayName(p)}</a>
                      <button type="button" className={s.remove} onClick={() => go(parts.filter((x) => x !== p).map((x) => x.id))}>
                        Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className={s.viewerRow}>
                <th scope="row">Model</th>
                {parts.map((p) => (
                  <td key={p.id} className={result.best?.id === p.id ? s.best : undefined}>
                    {!lowQuality || shown3d === p.id ? (
                      <PartViewer slug={cat.slug} id={p.id} className={s.colViewer} fitRadius={lowQuality ? undefined : fitRadius} onMeasure={report(p.id)} />
                    ) : (
                      <button type="button" className={`${s.colViewer} ${s.show3d}`} onClick={() => setShown3d(p.id)}>
                        <Icon name="gpu" size={18} /> Show 3D
                      </button>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Spec score</th>
                {parts.map((p) => (
                  <td key={p.id} className={result.best?.id === p.id ? s.best : undefined}>
                    <span className={s.scoreCell}>
                      <span className={s.num}>{result.scores[p.id]}</span>
                      <span className={s.bar}>
                        <span style={{ width: `${result.scores[p.id]}%` }} />
                      </span>
                    </span>
                    <span className={s.meta}>wins {result.wins[p.id]} rows</span>
                  </td>
                ))}
              </tr>
              {result.rows.map(({ spec, winners }) => (
                <tr key={spec.key}>
                  <th scope="row" title={spec.explain}>
                    {spec.label}
                  </th>
                  {parts.map((p) => {
                    const won = winners.includes(p.id);
                    const practical = won && !isScored(spec);
                    return (
                      <td key={p.id} className={result.best?.id === p.id ? s.best : undefined}>
                        <span className={s.num}>{formatSpec(spec, p)}</span>
                        {won && (
                          <span className={`${s.win} ${practical ? s.practical : ''}`}>
                            {practical ? `fits: ${spec.practical ?? 'better'}` : (
                              <>
                                <Icon name="check" size={11} /> Best
                              </>
                            )}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={s.actions}>
        <ButtonLink variant="ghost" href={hrefFor({ name: 'category', slug })}>
          <Icon name="arrowLeft" size={16} /> All {cat.title.toLowerCase()}
        </ButtonLink>
      </div>
    </div>
  );
}
