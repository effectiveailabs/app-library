import { readFileSync } from 'node:fs';

// Run in the integration that owns the source cursor and the subscriber's app key.
async function main() {
  const appUrl = new URL(process.env.FILINGS_WATCH_APP_URL ?? '');
  const appKey = process.env.FILINGS_WATCH_APP_KEY;
  const local = appUrl.hostname === 'localhost' || appUrl.hostname === '127.0.0.1';
  if (appUrl.username || appUrl.password || (!local && appUrl.protocol !== 'https:')) {
    throw new Error('Use the HTTPS app URL without embedded credentials.');
  }
  if (!appKey && !local) throw new Error('Set FILINGS_WATCH_APP_KEY to the subscriber invocation key.');

  const page = JSON.parse(readFileSync(0, 'utf8'));
  if (!page || !Array.isArray(page.events) || typeof page.hasMore !== 'boolean' ||
      (typeof page.cursor !== 'string' && page.cursor !== null) ||
      ((page.events.length || page.hasMore) && !page.cursor)) {
    throw new Error('Expected a SERFF stream page with events, cursor, and hasMore.');
  }

  const endpoint = new URL('/api/updates', appUrl);
  let accepted = 0;
  for (const event of page.events) {
    if (event?.type !== 'serff_filing_update' || typeof event.id !== 'string') {
      throw new Error('Expected a SERFF filing event with a source ID.');
    }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(appKey ? { Authorization: `Bearer ${appKey}` } : {}),
      },
      body: JSON.stringify(event),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`App rejected event ${event.id} (HTTP ${response.status}). Keep the previous cursor.`);
    }
    const result = await response.json();
    if (result?.id !== event.id || typeof result.accepted !== 'boolean') {
      throw new Error('Unexpected app receipt. Keep the previous cursor.');
    }
    if (result.emailStatus === 'failed' || result.emailStatus === 'unknown') {
      console.warn(`Watch email for event ${event.id}: ${result.emailStatus}. Inspect the app before resending.`);
    }
    accepted += Number(result.accepted);
  }

  console.log(JSON.stringify({
    cursor: page.cursor,
    hasMore: page.hasMore,
    accepted,
    duplicates: page.events.length - accepted,
  }));
}

main().catch((cause) => {
  console.error(cause.message);
  process.exitCode = 1;
});
