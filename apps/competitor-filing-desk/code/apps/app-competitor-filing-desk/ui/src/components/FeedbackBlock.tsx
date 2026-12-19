export function FeedbackBlock() {
  return (
    <div className="mt-12 border-t border-border pt-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-sm font-medium">Share an evidence correction</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Flag a source, lane, regime, writer, or program identity that needs review.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-sm font-medium">Ask in chat</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Dig into a filing or observed market event, or request a topic for a future draft.
          </p>
        </div>
      </div>
    </div>
  );
}
