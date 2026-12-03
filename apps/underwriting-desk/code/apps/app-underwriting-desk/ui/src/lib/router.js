import { useSyncExternalStore } from 'react';

const subscribe = (l) => {
  addEventListener('hashchange', l);
  return () => removeEventListener('hashchange', l);
};

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => location.hash || '#/submissions');
  const parts = hash.replace(/^#\/?/, '').split('/');
  return { page: parts[0] || 'submissions', id: parts[1] ?? null, tab: parts[2] ?? null, hash };
}

export const go = (hash) => {
  location.hash = hash;
};
