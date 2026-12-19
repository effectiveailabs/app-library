import { render } from '@testing-library/react';
import { ARTIFACT_BASE, FILING_BASE, Markdown } from './Markdown';

// Regression: lead stories must render as ONE ordered list (1-2-3-4-5),
// not five separate <ol> elements each restarting the CSS story counter
// at 1. Continuation paragraphs inside an item are indented 4 spaces in
// the edition markdown — this mirrors the exact structure of issue-1.
const LEAD_STORIES = `### Lead stories

1. **First headline.**

    Continuation paragraph one.

    Continuation paragraph two with evidence.
    (TEST-135001325 · citation line)

    *Act:* do the thing. *Don't overread:* the caveat.

2. **Second headline.**

    Its continuation paragraph.

3. **Third headline.**

    Body paragraph.

4. **Fourth headline.**

    Body paragraph.

5. **Fifth headline.**

    Body paragraph.
`;

test('multi-paragraph numbered stories render as one continuous <ol>', () => {
  const { container } = render(<Markdown content={LEAD_STORIES} />);
  const lists = container.querySelectorAll('ol');
  expect(lists.length).toBe(1);
  expect(lists[0].querySelectorAll(':scope > li').length).toBe(5);
});

test('slash shorthand links every filing in the run', () => {
  const { container } = render(
    <Markdown content={"Northgate's 4-filing form refresh (NGTX-135001097/1876/1976/1970)."} />,
  );
  const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual([
    `${FILING_BASE}NGTX-135001097`,
    `${FILING_BASE}NGTX-135001876`,
    `${FILING_BASE}NGTX-135001976`,
    `${FILING_BASE}NGTX-135001970`,
  ]);
  // Suffix links keep their compact labels
  expect([...container.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
    'NGTX-135001097',
    '1876',
    '1976',
    '1970',
  ]);
});

test('unlinkedFilings stay plain text (reference-only citations)', () => {
  const { container } = render(
    <Markdown
      content={'Referencing credit model GMMX-134456442 and filing GMMX-135002556.'}
      unlinkedFilings={new Set(['GMMX-134456442'])}
    />,
  );
  const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual([`${FILING_BASE}GMMX-135002556`]);
  expect(container.textContent).toContain('GMMX-134456442');
});

test('Florida IRFS numbers link like SERFF tracking numbers', () => {
  const { container } = render(
    <Markdown
      content={"Northgate's form filing (FL-26-032368) and Ashford's update (FL-26-031219)."}
    />,
  );
  const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual([`${FILING_BASE}FL-26-032368`, `${FILING_BASE}FL-26-031219`]);
});

test('explicit artifact links retain UUID and positive page routing', () => {
  const { container } = render(
    <Markdown
      content={'[Program guide](artifact://11111111-1111-4111-8111-111111111111#page=7)'}
    />,
  );
  expect(container.querySelector('a')).toHaveAttribute(
    'href',
    `${ARTIFACT_BASE}11111111-1111-4111-8111-111111111111?page=7`,
  );
});
