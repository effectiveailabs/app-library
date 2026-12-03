import { useState } from 'react';
import { apiFetch } from './lib/api';

const PART = 200_000;

export interface AdminStatus {
  admin: boolean;
  review?: boolean;
  pendingZero?: number;
  refresh?: {
    id: string;
    status: string;
    started_at: string;
    detail?: {
      filings?: number;
      added?: string[];
      changed?: unknown[];
      removed?: string[];
      newZeroFilings?: number;
      error?: string;
    } | null;
  } | null;
}

async function post(path: string, body: unknown) {
  const response = await apiFetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error || `Request failed (${response.status})`);
  return json;
}

async function uploadDataset(text: string): Promise<string> {
  const data = JSON.parse(text);
  if (!Array.isArray(data?.f) || !Array.isArray(data?.brands)) {
    throw new Error('This file is not a Rate Watch dataset.');
  }
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += PART) parts.push(text.slice(i, i + PART));
  const uploadId = `upload-${Date.now()}`;
  let last: { filings?: number } = {};
  for (let index = 0; index < parts.length; index++) {
    last = await post('admin/dataset', {
      uploadId,
      index,
      total: parts.length,
      text: parts[index],
    });
  }
  return `Loaded ${last.filings ?? data.f.length} filings.`;
}

function refreshLine(status: AdminStatus): string {
  const run = status.refresh;
  if (!run) return 'No refresh has run yet.';
  const d = run.detail ?? {};
  if (run.status === 'failed') return `Refresh failed: ${d.error ?? 'unknown error'}`;
  if (run.status === 'running') return 'Refresh running…';
  const counts = `${d.filings ?? '?'} filings, ${d.added?.length ?? 0} new, ${d.changed?.length ?? 0} changed`;
  const zero = status.pendingZero ? `, ${status.pendingZero} 0% filings still to read` : '';
  return `Refresh ${run.status.replace('awaiting review', 'waiting for your review')}: ${counts}${zero}.`;
}

const button = {
  border: '1px solid #C9CBC2',
  borderRadius: 6,
  background: '#FFFFFF',
  padding: '4px 8px',
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
} as const;

/** Dataset admins run refreshes, approve them, and replace the data by hand. */
export function AdminUpload({ status, onDone }: { status: AdminStatus; onDone: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await work());
      onDone();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const canPublish =
    status.refresh?.status === 'staged' || status.refresh?.status === 'awaiting review';
  const needsYou = canPublish || status.refresh?.status === 'failed';

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={needsYou ? 'Admin: needs your attention' : 'Admin'}
        style={{
          position: 'fixed',
          left: 16,
          bottom: 16,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: '#FFFFFF',
          border: '1px solid #E4E5DE',
          borderRadius: 999,
          padding: '6px 12px',
          boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 12,
          fontWeight: 600,
          color: '#3F423C',
          cursor: 'pointer',
        }}
      >
        {needsYou ? (
          <span style={{ width: 8, height: 8, borderRadius: 999, background: '#B9471B' }} />
        ) : null}
        Admin
      </button>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        left: 16,
        bottom: 16,
        zIndex: 40,
        maxWidth: 'min(560px, calc(100vw - 32px))',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        background: '#FFFFFF',
        border: '1px solid #E4E5DE',
        borderRadius: 10,
        padding: '8px 10px',
        boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 12,
        color: '#3F423C',
      }}
    >
      <strong style={{ color: '#171717' }}>Admin</strong>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Close admin"
        style={{ ...button, marginLeft: 'auto', order: 1 }}
      >
        Close
      </button>
      <span>{status.review ? 'Each refresh waits for you' : 'Refreshes publish on their own'}</span>
      <button
        type="button"
        style={button}
        disabled={busy}
        onClick={() =>
          run(async () => {
            await post('admin/settings', { review: !status.review });
            return status.review
              ? 'Refreshes now publish on their own.'
              : 'Refreshes now wait for you.';
          })
        }
      >
        {status.review ? 'Publish automatically' : 'Review each refresh'}
      </button>
      <span style={{ flexBasis: '100%' }}>{refreshLine(status)}</span>
      <button
        type="button"
        style={button}
        disabled={busy}
        onClick={() => run(async () => (await post('admin/refresh', {}), 'Refresh started.'))}
      >
        Run refresh
      </button>
      {canPublish ? (
        <button
          type="button"
          style={button}
          disabled={busy}
          onClick={() =>
            run(async () => {
              const result = await post('admin/refresh/publish', { send: 'instant' });
              return `Published ${result.published?.filings ?? ''} filings.`;
            })
          }
        >
          Publish and send alerts
        </button>
      ) : null}
      <label style={{ ...button, cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? 'Working…' : 'Replace data'}
        <input
          type="file"
          accept="application/json,.json"
          aria-label="Replace data with a dataset file"
          disabled={busy}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) await run(async () => uploadDataset(await file.text()));
          }}
        />
      </label>
      {message ? <span role="status">{message}</span> : null}
    </div>
  );
}
