import { useSyncExternalStore } from 'react';

// Hash routes, so the app works from any static host and inside sandboxed iframes.
export type Route =
  | { name: 'home' }
  | { name: 'build' }
  | { name: 'lesson'; id: string }
  | { name: 'parts' }
  | { name: 'category'; slug: string }
  | { name: 'part'; slug: string; id: string }
  | { name: 'compare'; slug: string; ids: string[] }
  | { name: 'maintenance' }
  | { name: 'task'; id: string };

function currentHash(): string {
  try {
    return window.location.hash;
  } catch {
    return '';
  }
}

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  let m: RegExpExecArray | null;
  if ((m = /^\/lessons\/([\w-]+)\/?$/.exec(path))) return { name: 'lesson', id: m[1] };
  if (path === '/build') return { name: 'build' };
  if (path === '/maintenance' || path === '/maintenance/') return { name: 'maintenance' };
  if ((m = /^\/maintenance\/([\w-]+)\/?$/.exec(path))) return { name: 'task', id: m[1] };
  if (path === '/parts' || path === '/parts/') return { name: 'parts' };
  if ((m = /^\/parts\/([\w-]+)\/([\w.-]+)\/?$/.exec(path))) return { name: 'part', slug: m[1], id: m[2] };
  if ((m = /^\/parts\/([\w-]+)\/?$/.exec(path))) return { name: 'category', slug: m[1] };
  if ((m = /^\/compare\/([\w-]+)\/?$/.exec(path)))
    return { name: 'compare', slug: m[1], ids: (params.get('ids') ?? '').split(',').filter(Boolean) };
  return { name: 'home' };
}

export function hrefFor(route: Route): string {
  switch (route.name) {
    case 'build':
      return '#/build';
    case 'lesson':
      return `#/lessons/${route.id}`;
    case 'parts':
      return '#/parts';
    case 'category':
      return `#/parts/${route.slug}`;
    case 'part':
      return `#/parts/${route.slug}/${route.id}`;
    case 'maintenance':
      return '#/maintenance';
    case 'task':
      return `#/maintenance/${route.id}`;
    case 'compare':
      return `#/compare/${route.slug}${route.ids.length ? `?ids=${route.ids.join(',')}` : ''}`;
    default:
      return '#/';
  }
}

export function navigate(route: Route) {
  try {
    window.location.hash = hrefFor(route);
  } catch {
    // ignore
  }
}

const subscribe = (cb: () => void) => {
  try {
    window.addEventListener('hashchange', cb);
    return () => window.removeEventListener('hashchange', cb);
  } catch {
    return () => {};
  }
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, currentHash, currentHash);
  return parseRoute(hash);
}
