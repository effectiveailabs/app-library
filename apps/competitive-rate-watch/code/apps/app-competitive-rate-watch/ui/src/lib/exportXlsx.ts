interface Filing {
  t: string;
  s: string;
  brand: string;
  product: string;
  type: string;
  statusRaw: string;
  sd: string | null;
  dd: string | null;
  v: number | null;
  iv: number | null;
  mn: number | null;
  mx: number | null;
  ph: number | null;
  wp: number | null;
  en: string | null;
  kind: string;
  z: { label: string; h: string } | null;
}

const KIND: Record<string, string> = {
  a: 'Actual',
  r: 'Requested',
  o: 'On approval',
  n: 'Not listed',
};

const COLUMNS: { header: string; width: number; value: (f: Filing) => unknown }[] = [
  { header: 'SERFF tracking number', width: 20, value: (f) => f.t },
  { header: 'State', width: 7, value: (f) => f.s },
  { header: 'Company', width: 22, value: (f) => f.brand },
  { header: 'Program', width: 30, value: (f) => f.product },
  { header: 'Filing type', width: 14, value: (f) => f.type },
  { header: 'Status', width: 18, value: (f) => f.statusRaw },
  { header: 'Submitted', width: 12, value: (f) => toDate(f.sd) },
  { header: 'Decision date', width: 12, value: (f) => toDate(f.dd) },
  { header: 'Overall change %', width: 10, value: (f) => f.v },
  { header: 'Their data supported %', width: 10, value: (f) => f.iv },
  { header: 'Smallest policy change %', width: 10, value: (f) => f.mn },
  { header: 'Largest policy change %', width: 10, value: (f) => f.mx },
  { header: 'Policyholders', width: 12, value: (f) => f.ph },
  { header: 'Written premium', width: 14, value: (f) => f.wp },
  { header: 'Effective date', width: 12, value: (f) => toDate(f.en) },
  { header: 'Effective date is', width: 12, value: (f) => KIND[f.kind] ?? f.kind },
  {
    header: 'What changed inside (0% filings)',
    width: 60,
    value: (f) => (f.z ? `${f.z.label}: ${f.z.h}` : ''),
  },
];

function toDate(iso: string | null): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function localDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Download every filing in the dataset as an Excel workbook. */
export async function exportFilingsXlsx(model: { F: Filing[] }, filingUrl: string) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Rate filings', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = COLUMNS.map((c) => ({ header: c.header, width: c.width }));
  sheet.getRow(1).font = { bold: true };
  for (const f of model.F) {
    const row = sheet.addRow(COLUMNS.map((c) => c.value(f)));
    const link = row.getCell(1);
    link.value = filingUrl ? { text: f.t, hyperlink: filingUrl.replace('{t}', f.t) } : f.t;
    link.font = { color: { argb: 'FF1C5CAB' }, underline: true };
  }
  for (const key of [7, 8, 15]) sheet.getColumn(key).numFmt = 'yyyy-mm-dd';
  for (const key of [13, 14]) sheet.getColumn(key).numFmt = '#,##0';
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };

  const buffer = await book.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `rate-filings-${localDate()}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
