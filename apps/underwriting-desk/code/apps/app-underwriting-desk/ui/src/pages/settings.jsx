import { CheckCircle2, CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CUSTOMER } from '@/customer';
import { bump, chooseProgram, loadProgram, problemText, useDesk } from '@/lib/desk';

export function SettingsPage() {
  const s = useDesk();
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);
    if (s.programId && !s.readiness) loadProgram().then(bump).catch(setError);
  }, [s.programId]);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">The program this desk works.</p>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>The Effective workspace this desk reads and writes.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <CheckCircle2 className="size-5 text-emerald-500" />
              <div className="grid flex-1 text-sm">
                <span className="font-medium">Signed in through Effective</span>
                <span className="text-muted-foreground">
                  This desk runs as an app in your workspace and acts as you.
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Program</CardTitle>
            <CardDescription>
              The RSL program new submissions are made on, and the one the desk lists.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {s.programsError && (
              <div className="text-sm text-destructive">
                The programs could not be listed: {problemText(s.programsError)}
              </div>
            )}
            <div className="grid gap-2">
              <Label>Program</Label>
              <Select
                value={s.programId ?? undefined}
                onValueChange={(v) => {
                  chooseProgram(v);
                  loadProgram().then(bump).catch(setError);
                }}
                disabled={!s.programs?.length}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      CUSTOMER.programs.length
                        ? 'Choose a program'
                        : 'No guideline programs you can read'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {(s.programs ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error && <div className="text-sm text-destructive">{problemText(error)}</div>}
            {s.readiness && (
              <div className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                {s.readiness.ready ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                )}
                <span>
                  {s.readiness.ready
                    ? 'Ready: you can take a submission from intake to bind.'
                    : 'Not ready yet. '}
                  {!s.readiness.ready && (
                    <a className="underline" href="#/program">
                      See what is missing
                    </a>
                  )}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
