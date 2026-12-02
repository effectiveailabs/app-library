import { matchesWatch, parseWatch } from '../../../worker/filings';
import { parseDeliveredUpdate } from '../../../worker/serff';

const envelope = {
  id: '06eaed83-d3ed-4c18-aa5f-932922cc137a',
  type: 'serff_filing_update',
  subjectId: 'DEMO-000001',
  createdAt: '2026-11-27T12:00:00.012345Z',
};
const payload = {
  serff_tracking_number: envelope.subjectId,
  state: 'CA',
  toi_code_normalized: '04.0',
  filing_type: 'Rate',
  naic_group_code: '17',
  naic_company_code: '12345',
};

test('matches an extracted SERFF rate revision against a watch using weighted figures', () => {
  const update = parseDeliveredUpdate({
    ...envelope,
    payload: {
      ...payload,
      event_subtype: 'rate_information_changed',
      changes: {
        'Company Rate Information': {
          before: [{ 'Overall % Rate Impact': '1%' }, { 'Overall % Rate Impact': '3%' }],
          after: [
            { 'Overall % Rate Impact': '6%', 'Written Premium for this Program': '$300' },
            {
              'Overall % Rate Impact': '2%',
              'Overall % Indicated Change': '0%',
              'Written Premium for this Program': '$100',
            },
            { 'Overall % Rate Impact': '12%' },
          ],
        },
      },
    },
  });

  expect(update).toMatchObject({
    id: envelope.id,
    state: 'CA',
    trackingNumber: envelope.subjectId,
    line: '04.0',
    previousRequestedRate: 2,
    requestedRate: 5,
    indicatedRate: 0,
    naicCompanies: ['12345'],
  });
  const watch = parseWatch({
    name: 'California rate watch',
    kinds: ['rate_information_changed'],
    state: 'CA',
    carrier: '12345',
    minRate: 5,
  });
  expect(matchesWatch(update, watch)).toBe(true);
  expect(matchesWatch(update, { ...watch, minRate: 5.1 })).toBe(false);
});

test('recognizes approvals from disposition changes and preserves unavailable rates', () => {
  const update = parseDeliveredUpdate({
    ...envelope,
    payload: {
      ...payload,
      event_subtype: 'status_changed',
      changes: {
        filing_status: { before: 'Open', after: 'Closed' },
        disposition_status: { before: null, after: 'Approved' },
      },
    },
  });
  const watch = parseWatch({
    name: 'New approvals',
    kinds: ['status_changed'],
    state: 'CA',
    approvalsOnly: true,
  });
  expect(update).toMatchObject({ status: 'Approved', previousStatus: '', requestedRate: null });
  expect(matchesWatch(update, watch)).toBe(true);
  expect(matchesWatch(update, { ...watch, minRate: 0 })).toBe(false);
});

test('uses discovery metadata without treating the initial extracted rate as known', () => {
  expect(
    parseDeliveredUpdate({
      ...envelope,
      payload: {
        ...payload,
        event_subtype: 'filing_discovered',
        metadata: {
          company_name: 'Demo Insurance',
          insurance_product_name: 'Demo Homeowners',
          naic_company_codes: [12345, 23456],
        },
      },
    }),
  ).toMatchObject({
    company: 'Demo Insurance',
    product: 'Demo Homeowners',
    naicCompanies: ['12345', '23456'],
    requestedRate: null,
  });
});
