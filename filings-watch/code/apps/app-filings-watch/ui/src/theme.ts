import { createTheme } from '@effectiveailabs/design-system';

export const filingsTheme = createTheme({
  name: 'filings-and-rate-watch',
  canvas: '#f7f6f1',
  canvasText: '#24312b',
  accentColor: '#315b47',
  accentColorText: '#ffffff',
  highlight: '#365f4a',
  tones: {
    danger: '#a5473c',
    success: '#376950',
    warning: '#865a28',
  },
  overrides: {
    raised: '#fffefa',
    grouped: '#f2f1eb',
    popover: '#fffefa',
    textSecondary: '#4f5d53',
  },
  fontFamily: {
    body: '"Geist Variable", system-ui, sans-serif',
    heading: 'Georgia, "Times New Roman", serif',
  },
  fontSize: 15,
  fontWeight: { heading: 400, strong: 560 },
  borderRadius: 8,
  motion: 'calm',
  recipes: { selection: 'highlight' },
});
