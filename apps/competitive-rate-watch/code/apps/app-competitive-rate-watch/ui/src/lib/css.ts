import type { CSSProperties } from 'react';

// The design mockup writes inline styles as CSS strings; React needs objects.
const cache = new Map<string, CSSProperties>();

function prop(name: string): string {
  if (name.startsWith('--')) return name;
  const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  return camel.startsWith('Ms') ? `ms${camel.slice(2)}` : camel;
}

export function css(text: unknown): CSSProperties | undefined {
  if (typeof text !== 'string' || !text.trim()) return undefined;
  const hit = cache.get(text);
  if (hit) return hit;
  const out: Record<string, string> = {};
  for (const part of text.split(';')) {
    const at = part.indexOf(':');
    if (at < 0) continue;
    const key = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (key && value) out[prop(key)] = value;
  }
  if (cache.size > 5000) cache.clear();
  cache.set(text, out as CSSProperties);
  return out as CSSProperties;
}

export function truthy(value: unknown): boolean {
  return Boolean(value) && value !== 'false';
}
