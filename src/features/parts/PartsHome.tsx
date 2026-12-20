import { hrefFor } from '../../app/router';
import { CATEGORIES } from '../../content/parts/categories';
import { Icon } from '../../ui/Icon';
import { ranking } from './score';
import s from './parts.module.css';

export function PartsHome() {
  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1>Parts library</h1>
        <p className={s.lede}>
          What each component does, what its specs mean, and how the models compare. Open a category to browse it, or pick a few parts and compare them side by side.
        </p>
      </header>
      <div className={s.cats}>
        {CATEGORIES.map((c) => {
          const top = ranking(c)[0];
          return (
            <a key={c.slug} className={s.cat} href={hrefFor({ name: 'category', slug: c.slug })}>
              <span className={s.catIcon}>
                <Icon name={c.icon} size={22} />
              </span>
              <h2>{c.title}</h2>
              <p>{c.summary}</p>
              <span className={s.meta}>
                {c.items.length} models · top spec score: {c.displayName(top.part)}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
