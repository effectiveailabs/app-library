import { describe, expect, it } from 'vitest';
import { parseEditionLanes } from './lanes';

describe('parseEditionLanes', () => {
  it('reads both explicit lanes from one edition', () => {
    expect(
      parseEditionLanes(`---
lanes: ["liquor-bars", "security-gl"]
---
# Issue`),
    ).toEqual(['liquor-bars', 'security-gl']);
  });

  it.each([
    ['an undeclared lane', 'lanes: ["renters"]'],
    ['a non-JSON list', 'lanes: [liquor-bars]'],
    ['duplicates', 'lanes: ["security-gl", "security-gl"]'],
  ])('rejects %s', (_label, lanes) => {
    expect(() => parseEditionLanes(`---\n${lanes}\n---\n# Issue`)).toThrow();
  });
});
