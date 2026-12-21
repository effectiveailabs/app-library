import { DESK } from './desk.generated';
import type { Lane, ProductForm } from './types';

export const LANES: readonly Lane[] = DESK.lanes.map((l) => l.id);

export const LANE_LABELS: Record<Lane, string> = Object.fromEntries(
  DESK.lanes.map((l) => [l.id, l.label]),
);

export const HOMEOWNERS_FORMS: readonly ProductForm[] = ['HO3', 'HO5', 'HO6'];

export function isLane(value: unknown): value is Lane {
  return typeof value === 'string' && LANES.includes(value as Lane);
}

export function isProductForm(value: unknown): value is ProductForm {
  return typeof value === 'string' && HOMEOWNERS_FORMS.includes(value as ProductForm);
}

export function parseEditionLanes(markdown: string): Lane[] {
  const frontmatter = markdown.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1];
  if (!frontmatter) throw new Error('Edition frontmatter is required.');
  const raw = frontmatter.match(/^lanes:\s*(\[[^\n]*\])\s*$/m)?.[1];
  if (!raw) throw new Error('Frontmatter must declare lanes as an inline JSON list.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Frontmatter lanes must be valid inline JSON.');
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every(isLane)) {
    throw new Error(`Frontmatter lanes must use only: ${LANES.join(', ')}.`);
  }
  if (new Set(parsed).size !== parsed.length) {
    throw new Error('Frontmatter lanes must not contain duplicates.');
  }
  return parsed;
}
