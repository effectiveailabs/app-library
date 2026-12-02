import type { AppContext } from './app-context';
import { type FilingUpdate, matchesWatch, type Watch } from './filings';

interface EmailMatch {
  id: string;
  address: string;
}

type EmailStatus = 'pending' | 'sending' | 'sent' | 'skipped' | 'failed' | 'unknown';

const eventLabels: Record<FilingUpdate['kind'], string> = {
  filing_discovered: 'New filing',
  rate_information_changed: 'Rate update',
  status_changed: 'Status change',
};

export async function ownsEmail(app: AppContext, address: string) {
  // AppContext provides the verified user ID. The directory binds the typed address to that
  // account. Effective applies the release's recipient allowlist again when the email is sent.
  const page = await app.effective.api.listUsers({ search: address, limit: 100 });
  return page.data.some(({ id, email }) =>
    id === app.identity.userId && email?.toLowerCase() === address,
  );
}

export function getEmailMatches(update: FilingUpdate, watches: Watch[]): EmailMatch[] {
  return watches.flatMap((watch) => watch.emailAddress && matchesWatch(update, watch)
    ? [{ id: watch.id, address: watch.emailAddress }]
    : []);
}

function apiStatus(cause: unknown) {
  const message = cause instanceof Error ? cause.message : '';
  return Number(/^Effective API operation failed \((\d{3})\)/.exec(message)?.[1]);
}

function markdownText(value: string) {
  return value.replace(/\s+/g, ' ').replace(/[\\`*_\[\]<>~:]/g, '\\$&');
}

function emailText(update: FilingUpdate, names: string[]) {
  const detail = [update.state, update.company, update.product, update.status].filter(Boolean);
  if (update.requestedRate !== null) detail.push(`Requested rate change ${update.requestedRate}%`);
  const filingUrl = new URL(`/filing/${encodeURIComponent(update.trackingNumber)}`, 'https://effectiveai.app');
  return {
    subject: `SERFF ${eventLabels[update.kind].toLowerCase()} · ${update.trackingNumber}`.replace(/[\r\n]/g, ' '),
    body: [
      `Matched watches: ${names.map(markdownText).join(', ')}`,
      `${eventLabels[update.kind]}: ${markdownText(update.trackingNumber)}`,
      detail.map((value) => `- ${markdownText(value)}`).join('\n'),
      `View filing: <${filingUrl.href}>`,
    ].filter(Boolean).join('\n\n'),
  };
}

/** A replay can finish a pending alert, but it cannot claim an email already attempted. */
export async function deliverWatchEmail(app: AppContext, eventId: string, watches: Watch[]) {
  const { orgId, userId } = app.identity;
  const event = await app.DB.prepare(`
    SELECT payload, email_matches, email_status
    FROM filing_updates WHERE org_id = ? AND user_id = ? AND id = ?
  `).bind(orgId, userId, eventId).first() as {
    payload: string;
    email_matches: string | null;
    email_status: EmailStatus | null;
  } | null;
  if (!event || event.email_status !== 'pending' || !event.email_matches) return event?.email_status;

  // Use the accepted event and watch IDs. A duplicate delivery may carry a different payload.
  const update: FilingUpdate = JSON.parse(event.payload);
  const matches: EmailMatch[] = JSON.parse(event.email_matches);
  const enabled = new Map(watches.map((watch) => [watch.id, watch]));
  const candidates = new Map<string, string[]>();
  for (const match of matches) {
    const watch = enabled.get(match.id);
    if (!watch || watch.emailAddress !== match.address || !matchesWatch(update, watch)) continue;
    const names = candidates.get(match.address) ?? [];
    names.push(watch.name);
    candidates.set(match.address, names);
  }

  let recipient: string | undefined;
  let names: string[] = [];
  try {
    for (const [address, watchNames] of candidates) {
      if (await ownsEmail(app, address)) {
        recipient = address;
        names = watchNames;
        break;
      }
    }
  } catch (cause) {
    if (apiStatus(cause) !== 403) throw cause;
  }

  // Claim before calling the SDK. It generates a new idempotency key for each call, so a
  // crash or timeout after the claim may leave the outcome unknown. Replays never send again.
  const claimed = await app.DB.prepare(`
    UPDATE filing_updates SET email_status = ?, email_matches = NULL
    WHERE org_id = ? AND user_id = ? AND id = ? AND email_status = 'pending'
  `).bind(recipient ? 'sending' : 'skipped', orgId, userId, eventId).run() as { meta: { changes: number } };
  if (!claimed.meta.changes) return;
  if (!recipient) return 'skipped';

  const { subject, body } = emailText(update, names);
  let status: EmailStatus;
  let messageId: string | null = null;
  try {
    const result = await app.effective.api.email.send({ template: 'custom', to: recipient, subject, data: { body } });
    messageId = result.messageId;
    status = 'sent';
  } catch (cause) {
    const code = apiStatus(cause);
    status = code >= 400 && code < 500 && code !== 422 ? 'failed' : 'unknown';
  }

  await app.DB.prepare(`
    UPDATE filing_updates SET email_status = ?, email_message_id = ?
    WHERE org_id = ? AND user_id = ? AND id = ? AND email_status = 'sending'
  `).bind(status, messageId, orgId, userId, eventId).run();
  return status;
}
