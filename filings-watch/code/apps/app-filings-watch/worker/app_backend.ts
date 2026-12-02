import type { AppContext } from './app-context';
import { readCatalog } from './catalog';
import { type Criteria, type FilingUpdate, matchesWatch, parseWatch, type UpdatesFeed, type Watch } from './filings';
import { parseDeliveredUpdate } from './serff';
import { deliverWatchEmail, getEmailMatches, ownsEmail } from './watch-email';

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

async function parseBody<T>(request: Request, parse: (body: unknown) => T, limit = 32_000) {
  const text = await request.text();
  if (text.length > limit) throw new Error('Request is too large.');
  return parse(JSON.parse(text) as unknown);
}

async function listWatches(app: AppContext, orgId: string, userId: string, { emailOnly = false } = {}): Promise<Watch[]> {
  const rows = await app.DB.prepare(`
    SELECT id, criteria FROM watches WHERE org_id = ? AND user_id = ?
    ${emailOnly ? "AND json_extract(criteria, '$.emailAddress') IS NOT NULL" : ''}
    ORDER BY created_at DESC, id
  `).bind(orgId, userId).all() as { results: { id: string; criteria: string }[] };
  return rows.results.map((row) => ({ ...JSON.parse(row.criteria), id: row.id }));
}

export async function fetch(request: Request, app: AppContext) {
  const { pathname, searchParams } = new URL(request.url);
  const { method } = request;
  if (pathname === '/api/health' && method === 'GET') return Response.json({ ok: true });

  const { orgId, userId } = app.identity;
  if (!userId) return error('Sign in to open your watches.', 401);

  if (pathname === '/api/catalog' && method === 'GET') {
    return readCatalog(searchParams, app.effective.api);
  }

  if (pathname === '/api/watches' && method === 'GET') {
    return Response.json({ watches: await listWatches(app, orgId, userId) });
  }

  const watchId = /^\/api\/watches\/([a-f0-9-]{36})$/.exec(pathname)?.[1];
  if ((pathname === '/api/watches' && method === 'POST') || (watchId && method === 'PUT')) {
    let criteria: Criteria;
    try {
      criteria = await parseBody(request, parseWatch);
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : 'Invalid watch.', 400);
    }
    if (criteria.emailAddress) {
      try {
        if (!(await ownsEmail(app, criteria.emailAddress))) {
          return error('Use the email address on your Effective account.', 400);
        }
      } catch {
        return error('Could not verify your Effective account email. Check that email alerts are configured and try again.', 503);
      }
    }
    const id = watchId ?? crypto.randomUUID();
    const result = watchId
      ? await app.DB.prepare('UPDATE watches SET criteria = ? WHERE org_id = ? AND user_id = ? AND id = ?')
        .bind(JSON.stringify(criteria), orgId, userId, id).run()
      : await app.DB.prepare('INSERT INTO watches (org_id, user_id, id, criteria, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(orgId, userId, id, JSON.stringify(criteria), new Date().toISOString()).run();
    if (watchId && !(result as { meta: { changes: number } }).meta.changes) return error('Watch not found.', 404);
    return Response.json({ ...criteria, id }, { status: watchId ? 200 : 201 });
  }

  if (watchId && method === 'DELETE') {
    const result = await app.DB.prepare('DELETE FROM watches WHERE org_id = ? AND user_id = ? AND id = ?')
      .bind(orgId, userId, watchId).run() as { meta: { changes: number } };
    return result.meta.changes ? new Response(null, { status: 204 }) : error('Watch not found.', 404);
  }

  if (pathname === '/api/updates' && method === 'POST') {
    let update: FilingUpdate;
    try {
      update = await parseBody(request, parseDeliveredUpdate, 1_000_000);
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : 'Invalid update.', 400);
    }
    const watches = await listWatches(app, orgId, userId, { emailOnly: true });
    const matches = getEmailMatches(update, watches);
    // Store the event and its email candidates together so a replay can finish a pending alert.
    const result = await app.DB.prepare(`
      INSERT INTO filing_updates (org_id, user_id, id, recorded_at, payload, email_matches, email_status)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
    `).bind(
      orgId, userId, update.id, update.createdAt, JSON.stringify(update),
      matches.length ? JSON.stringify(matches) : null, matches.length ? 'pending' : null,
    ).run() as { meta: { changes: number } };
    const accepted = result.meta.changes > 0;
    let emailStatus;
    if (matches.length || !accepted) {
      try {
        emailStatus = await deliverWatchEmail(app, update.id, watches);
      } catch {
        return error('Could not finish preparing the watch email. Retry this event.', 503);
      }
    }
    return Response.json({ id: update.id, accepted, emailStatus }, { status: accepted ? 201 : 200 });
  }

  if (pathname === '/api/updates' && method === 'GET') {
    const selected = searchParams.get('watch');
    const watches = await listWatches(app, orgId, userId);
    if (selected && !watches.some((watch) => watch.id === selected)) {
      return error('Watch not found.', 404);
    }
    const rows = await app.DB.prepare(
      'SELECT payload FROM filing_updates WHERE org_id = ? AND user_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 101',
    ).bind(orgId, userId).all() as { results: { payload: string }[] };

    const updates: FilingUpdate[] = [];
    const matches = Object.create(null) as Record<string, string[]>;
    for (const row of rows.results.slice(0, 100)) {
      const update: FilingUpdate = JSON.parse(row.payload);
      const watchIds = watches.filter((watch) => matchesWatch(update, watch)).map(({ id }) => id);
      if (selected && !watchIds.includes(selected)) continue;
      updates.push(update);
      if (watchIds.length) matches[update.id] = watchIds;
    }
    return Response.json({ updates, matches, hasOlder: rows.results.length > 100 } satisfies UpdatesFeed);
  }
  return error('Not found.', 404);
}

export async function callTool(name: string) {
  throw new Error(`Unknown tool: ${name}`);
}
