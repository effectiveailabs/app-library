import { describe, expect, it } from 'vitest';
import { leadHeadlines, readMinutes, slugify, splitSections } from './sections';

const SAMPLE = `Intro paragraph before any section.

### Lead stories

1. **Northgate CA +6.9% rides PENDING** — body text (NGTX-134953695).
2. **Ridgeview WI [0% refile](https://x/y) RESOLVED** — more body.

### Big-state pulse

**TX:** stuff happened.

### Watchlist

- **Item — STILL PENDING.** Body. *What we want:* disposition. **Thread: Arc name.**

### Data gaps (standing disclosure)

- SERFF objection counts are floors.
`;

describe('splitSections', () => {
  const sections = splitSections(SAMPLE);

  it('hides watchlist and data-gaps sections from reader', () => {
    expect(sections[0].heading).toBeNull();
    expect(sections[0].content).toContain('Intro paragraph');
    // Both sections live in the CB for agent context, not rendered.
    expect(sections.map((s) => s.heading)).toEqual([null, 'Lead stories', 'Big-state pulse']);
  });
});

describe('leadHeadlines', () => {
  it('extracts bold headlines, stripping links', () => {
    const leads = leadHeadlines(SAMPLE);
    expect(leads).toEqual(['Northgate CA +6.9% rides PENDING', 'Ridgeview WI 0% refile RESOLVED']);
  });
});

describe('utilities', () => {
  it('readMinutes is at least 1', () => {
    expect(readMinutes('a b c')).toBe(1);
  });
  it('slugify makes anchor-safe ids', () => {
    expect(slugify('Big-state pulse')).toBe('big-state-pulse');
    expect(slugify('Data gaps (standing disclosure)')).toBe('data-gaps-standing-disclosure');
  });
});
