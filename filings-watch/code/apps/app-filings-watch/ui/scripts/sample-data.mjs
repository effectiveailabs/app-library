// Fictional filings and companies. The event envelopes use the same shape as the SERFF forwarder.
export const watches = [
  { name: 'California New Filings', kinds: ['filing_discovered'], state: 'CA' },
  { name: 'Requested Rate Increases 5%+', kinds: ['rate_information_changed'], minRate: 5 },
  { name: 'Filing Approvals', kinds: ['status_changed'], approvalsOnly: true },
];

const filings = [
  {
    reference: 'DEMO-000101',
    state: 'CA',
    company: 'Demo Juniper Mutual',
    product: 'Homeowners form update',
    line: '04.0 Homeowners',
    filingType: 'Form',
    date: '2026-11-27',
    subtype: 'filing_discovered',
  },
  {
    reference: 'DEMO-000102',
    state: 'TX',
    company: 'Demo Harbor Casualty',
    product: 'Personal auto rate revision',
    line: '19.0 Personal Auto',
    filingType: 'Rate',
    date: '2026-11-26',
    subtype: 'rate_information_changed',
    changes: {
      'Company Rate Information': {
        before: [{ 'Overall % Rate Impact': '4%' }],
        after: [{ 'Overall % Rate Impact': '7.5%', 'Overall % Indicated Change': '9%' }],
      },
    },
  },
  {
    reference: 'DEMO-000103',
    state: 'NY',
    company: 'Demo Meadow Indemnity',
    product: 'Commercial umbrella rules',
    line: '17.1 Other Liability',
    filingType: 'Rule',
    date: '2026-11-25',
    subtype: 'status_changed',
    changes: { disposition_status: { before: 'Pending', after: 'Approved' } },
  },
  {
    reference: 'DEMO-000104',
    state: 'WA',
    company: 'Demo Summit Assurance',
    product: 'Commercial property rate revision',
    line: '01.0 Property',
    filingType: 'Rate',
    date: '2026-11-24',
    subtype: 'rate_information_changed',
    changes: { 'Company Rate Information': { after: [{ 'Overall % Rate Impact': '2%' }] } },
  },
];

export const events = filings.map((filing) => ({
  id: 'sample-event-' + filing.reference,
  type: 'serff_filing_update',
  subjectId: filing.reference,
  createdAt: filing.date + 'T12:00:00.000Z',
  payload: {
    serff_tracking_number: filing.reference,
    state: filing.state,
    filing_type: filing.filingType,
    event_subtype: filing.subtype,
    changes: filing.changes,
    metadata: {
      company_name: filing.company,
      insurance_product_name: filing.product,
      type_of_insurance: filing.line,
      submission_date: filing.date,
      filing_status: 'Submitted',
    },
  },
}));
