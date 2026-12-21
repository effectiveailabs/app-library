import { Skeleton } from '@effectiveai/ui';
import { useState } from 'react';
import { AboutPanel } from './components/AboutPanel';
import { ArchiveList } from './components/ArchiveList';
import { EditionReader } from './components/EditionReader';
import { FeedbackPage } from './components/FeedbackPage';
import { useEditions } from './lib/queries';
import { DESK_NAME, DESK_SCOPE } from './lib/tenantConfig';

type View = 'latest' | 'archive' | 'feedback' | 'about';

export function App() {
  const { data: editions, isLoading } = useEditions();
  const [view, setView] = useState<View>('latest');
  const [openEditionId, setOpenEditionId] = useState<number | null>(null);

  const latest = editions?.[0];
  const openEdition =
    openEditionId != null ? editions?.find((e) => e.id === openEditionId) : undefined;

  const navItems: { key: View; label: string }[] = [
    { key: 'latest', label: 'Latest' },
    { key: 'archive', label: 'Archive' },
    { key: 'feedback', label: 'Feedback' },
    { key: 'about', label: 'About' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto max-w-3xl px-6 pt-10 pb-6 text-center">
          <button
            type="button"
            onClick={() => {
              setView('latest');
              setOpenEditionId(null);
            }}
            className="font-serif text-2xl font-bold tracking-tight"
          >
            {DESK_NAME}
          </button>
          <p className="mt-1 text-sm text-muted-foreground">{DESK_SCOPE}</p>
          <nav className="mt-5 flex items-center justify-center gap-6 text-sm">
            {navItems.map((n) => (
              <button
                key={n.key}
                type="button"
                onClick={() => {
                  setView(n.key);
                  setOpenEditionId(null);
                }}
                className={`border-b-2 pb-1 transition-colors ${
                  view === n.key && openEditionId == null
                    ? 'border-primary font-medium text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        {isLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : openEdition ? (
          <EditionReader edition={openEdition} />
        ) : view === 'archive' ? (
          <ArchiveList onOpen={(id) => setOpenEditionId(id)} />
        ) : view === 'feedback' ? (
          <FeedbackPage />
        ) : view === 'about' ? (
          <AboutPanel />
        ) : latest ? (
          <EditionReader edition={latest} />
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">No editions yet.</p>
        )}
      </main>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        {DESK_NAME} · filing and market evidence kept distinct
      </footer>
    </div>
  );
}
