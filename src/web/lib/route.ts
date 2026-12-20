import { useEffect, useState } from 'react';

export interface Route { parts: string[]; query: URLSearchParams }

function parse(): Route {
  const hash = location.hash.replace(/^#/, '') || '/cards';
  const [path, qs = ''] = hash.split('?');
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(qs) };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(to: string) {
  location.hash = to;
}
