import { Badge, Card, CardContent, Skeleton } from '@effectiveai/ui';
import { Mail, MessageCircle, MessageSquare } from 'lucide-react';
import { useEditions, useFeedback } from '../lib/queries';
import type { Feedback } from '../lib/types';
import { FeedbackBlock } from './FeedbackBlock';

const statusVariant: Record<Feedback['status'], 'default' | 'secondary' | 'outline'> = {
  incorporated: 'default',
  triaged: 'secondary',
  new: 'outline',
};

const sourceIcon: Record<Feedback['source'], typeof Mail> = {
  email: Mail,
  app: MessageSquare,
  chat: MessageCircle,
};

export function FeedbackPage() {
  const { data: feedback, isLoading } = useFeedback();
  const { data: editions } = useEditions();
  const latest = editions?.[0];

  const editionNumber = (editionId: number | null) =>
    editions?.find((e) => e.id === editionId)?.issue_number;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="mb-2 text-center font-serif text-3xl font-bold tracking-tight">Feedback</h1>
      <p className="mb-8 text-center text-sm text-muted-foreground">
        Reader requests and evidence corrections across the desk's lanes.
      </p>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !feedback?.length ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No feedback yet.</p>
      ) : (
        <div className="space-y-3">
          {feedback.map((f) => {
            const Icon = sourceIcon[f.source] ?? MessageSquare;
            const edNum = editionNumber(f.edition_id);
            return (
              <Card key={f.id}>
                <CardContent className="pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      {f.sender_name || f.sender_email || 'Anonymous'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      via {f.source}
                      {edNum != null ? ` · on issue #${edNum}` : ''}
                    </span>
                    <Badge variant={statusVariant[f.status]} className="ml-auto">
                      {f.status === 'incorporated' && f.incorporated_in_edition != null
                        ? `incorporated in #${f.incorporated_in_edition}`
                        : f.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm leading-6">{f.body}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(f.received_at).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {latest && <FeedbackBlock />}
    </div>
  );
}
