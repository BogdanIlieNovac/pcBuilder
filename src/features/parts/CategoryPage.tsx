import { useMemo, useState } from 'react';
import { hrefFor } from '../../app/router';
import { COMPARE_MAX, compareStore, toggleCompare } from '../../app/stores';
import { categoryBySlug, type BasePart, type CategoryDef } from '../../content/parts/categories';
import { Panel } from '../../ui/Panel';
import { ButtonLink } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { formatSpec, ranking, rankValue } from './score';
import s from './parts.module.css';

type SortKey = 'score' | 'name' | string;

export function CategoryPage({ slug }: { slug: string }) {
  const cat = categoryBySlug(slug);
  if (!cat) return <NotFound />;
  return <Category cat={cat} />;
}

function Category({ cat }: { cat: CategoryDef }) {
  const picked = compareStore.use()[cat.slug] ?? [];
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'score', dir: -1 });

  const ranked = useMemo(() => ranking(cat), [cat]);
  const brands = useMemo(() => [...new Set(cat.items.map((p) => p.brand))].sort(), [cat]);
  const columns = cat.specs.filter((sp) => sp.column);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ranked.filter((r) => (brand === 'all' || r.part.brand === brand) && (!q || cat.displayName(r.part).toLowerCase().includes(q)));
    const value = (r: (typeof ranked)[number]): number | string => {
      if (sort.key === 'score') return r.score;
      if (sort.key === 'name') return cat.displayName(r.part).toLowerCase();
      const spec = cat.specs.find((sp) => sp.key === sort.key)!;
      const v = rankValue(spec, r.part);
      return v ?? String(spec.get(r.part) ?? '');
    };
    return [...list].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [ranked, query, brand, sort, cat]);

  const sortBy = (key: SortKey) => setSort((cur) => (cur.key === key ? { key, dir: cur.dir === 1 ? -1 : 1 } : { key, dir: key === 'name' ? 1 : -1 }));
  const arrow = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : '');
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined);
  const byId = (id: string) => cat.items.find((p) => p.id === id);

  return (
    <div className={s.page}>
      <nav className={s.crumbs} aria-label="Breadcrumb">
        <a href="#/parts">Parts library</a> / <span>{cat.title}</span>
      </nav>
      <header className={s.head}>
        <h1>{cat.title}</h1>
        <p className={s.lede}>{cat.summary}</p>
      </header>

      <div className={s.explain}>
        <Panel>
          <h2 className={s.sectionTitle}>What it does</h2>
          {cat.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </Panel>
        <Panel>
          <h2 className={s.sectionTitle}>Choosing one</h2>
          <ul className={s.tips}>
            {cat.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel>
        <details>
          <summary>What the specs mean</summary>
          <dl className={s.glossary}>
            {cat.specs.map((sp) => (
              <div key={sp.key}>
                <dt>{sp.label}</dt>
                <dd>{sp.explain}</dd>
              </div>
            ))}
          </dl>
        </details>
      </Panel>

      <section>
        <h2 className={s.sectionTitle}>
          All {cat.items.length} models · tick up to {COMPARE_MAX} to compare
        </h2>
        <div className={s.filters} style={{ marginBottom: 10 }}>
          <input className={s.input} type="search" placeholder={`Search ${cat.title.toLowerCase()}…`} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
          <select className={s.input} value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand">
            <option value="all">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <span className={s.meta}>
            {rows.length} shown · spec score compares listed specs only (no prices or benchmarks)
          </span>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">Compare</th>
                <th scope="col" aria-sort={ariaSort('name')}>
                  <button type="button" onClick={() => sortBy('name')}>
                    Model{arrow('name')}
                  </button>
                </th>
                {columns.map((c) => (
                  <th key={c.key} scope="col" aria-sort={ariaSort(c.key)}>
                    <button type="button" onClick={() => sortBy(c.key)} title={c.explain}>
                      {c.label}
                      {arrow(c.key)}
                    </button>
                  </th>
                ))}
                <th scope="col" aria-sort={ariaSort('score')}>
                  <button type="button" onClick={() => sortBy('score')} title="Weighted spec score out of 100, relative to every model in this category">
                    Spec score{arrow('score')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ part, score, rank }) => {
                const checked = picked.includes(part.id);
                return (
                  <tr key={part.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && picked.length >= COMPARE_MAX}
                        onChange={() => toggleCompare(cat.slug, part.id)}
                        aria-label={`Compare ${cat.displayName(part)}`}
                      />
                    </td>
                    <td className={s.nameCell}>
                      <a href={hrefFor({ name: 'part', slug: cat.slug, id: part.id })}>{cat.displayName(part)}</a>
                    </td>
                    {columns.map((c) => (
                      <td key={c.key} className={typeof c.get(part) === 'number' ? s.num : undefined}>
                        {formatSpec(c, part)}
                      </td>
                    ))}
                    <td>
                      <span className={s.scoreCell} title={`#${rank} of ${cat.items.length}`}>
                        <span className={s.num}>{score}</span>
                        <span className={s.bar}>
                          <span style={{ width: `${score}%` }} />
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {picked.length > 0 && <CompareTray cat={cat} ids={picked} byId={byId} />}
    </div>
  );
}

/** Floating bar with the parts picked for comparison. */
export function CompareTray({ cat, ids, byId }: { cat: CategoryDef; ids: string[]; byId: (id: string) => BasePart | undefined }) {
  return (
    <div className={s.tray} role="region" aria-label="Compare selection">
      {ids.map((id) => {
        const p = byId(id);
        return p ? (
          <span key={id} className={s.chip}>
            {cat.displayName(p)}
            <button type="button" onClick={() => toggleCompare(cat.slug, id)} aria-label={`Remove ${cat.displayName(p)}`}>
              ×
            </button>
          </span>
        ) : null;
      })}
      {ids.length < 2 ? (
        <span className={s.meta}>Pick at least one more</span>
      ) : (
        <ButtonLink href={hrefFor({ name: 'compare', slug: cat.slug, ids })} size="small">
          Compare {ids.length} <Icon name="arrowRight" size={16} />
        </ButtonLink>
      )}
    </div>
  );
}

export function NotFound() {
  return (
    <div className={s.page}>
      <h1>Not found</h1>
      <ButtonLink href="#/parts">Back to the parts library</ButtonLink>
    </div>
  );
}
