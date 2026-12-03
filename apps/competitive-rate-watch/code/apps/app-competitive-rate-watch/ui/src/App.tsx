import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import './generated/global.css';
import { type AdminStatus, AdminUpload } from './AdminUpload';
import { apiFetch } from './lib/api';
import { type Prefs, RateWatch } from './RateWatch';
import { useTeam } from './useTeam';

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function getJson(path: string) {
  const response = await apiFetch(path);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.error || `Request failed (${response.status})`, response.status);
  }
  return response.json();
}

function useSavePrefs() {
  const pending = useRef<Prefs>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const body = pending.current;
    pending.current = {};
    if (!Object.keys(body).length) return;
    apiFetch('prefs', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {
      pending.current = { ...body, ...pending.current };
    });
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  return useCallback(
    (changed: Prefs) => {
      pending.current = { ...pending.current, ...changed };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 800);
    },
    [flush],
  );
}

function Message({ title, detail }: { title: string; detail?: string }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: '#F6F7F2',
        color: '#171717',
        fontFamily: 'Inter, system-ui, sans-serif',
        textAlign: 'center',
      }}
    >
      <div>
        <h1 style={{ margin: '0 0 6px', fontSize: 20 }}>{title}</h1>
        {detail ? <p style={{ margin: 0, color: '#5B5E57' }}>{detail}</p> : null}
      </div>
    </div>
  );
}

export function App() {
  const dataset = useQuery({
    queryKey: ['dataset'],
    queryFn: () => getJson('dataset'),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const prefs = useQuery({ queryKey: ['prefs'], queryFn: () => getJson('prefs') });
  const admin = useQuery<AdminStatus>({
    queryKey: ['admin'],
    queryFn: () => getJson('admin/status'),
    retry: 0,
    refetchInterval: (query) => (query.state.data?.refresh?.status === 'running' ? 15_000 : false),
  });
  const savePrefs = useSavePrefs();
  // The page title is the app's title from manifest.json, which arrives with the data.
  const title = (dataset.data as { config?: { title?: string } } | undefined)?.config?.title;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
  const { team, api: teamApi } = useTeam(() => dataset.refetch());
  const upload = admin.data?.admin ? (
    <AdminUpload
      status={admin.data}
      onDone={() => {
        admin.refetch();
        prefs.refetch();
        dataset.refetch();
      }}
    />
  ) : null;

  if (dataset.isPending || prefs.isPending) return <Message title="Loading rate filings…" />;
  if (dataset.error instanceof ApiError && dataset.error.status === 404) {
    return (
      <>
        <Message title="No filings loaded yet" detail="Check back after the next update." />
        {upload}
      </>
    );
  }
  if (dataset.error || !dataset.data) {
    return <Message title="Couldn't load the filings" detail={dataset.error?.message} />;
  }
  if (prefs.error) {
    return <Message title="Couldn't load your settings" detail={prefs.error.message} />;
  }

  return (
    <>
      <RateWatch
        data={dataset.data}
        prefs={prefs.data?.prefs ?? {}}
        savePrefs={savePrefs}
        team={team}
        teamApi={teamApi}
      />
      {upload}
    </>
  );
}
