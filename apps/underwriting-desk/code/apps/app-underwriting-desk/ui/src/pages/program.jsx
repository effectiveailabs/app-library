import { CheckCircle2, CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  bump,
  heldRoles,
  loadProgram,
  outcomeLabel,
  pathLabel,
  problemText,
  program,
  roleLabel,
  useDesk,
} from '@/lib/desk';

const CONDITION = {
  underwriting_enabled: 'Underwriting is on',
  program_quoted: 'The workspace quotes this program',
  release_ready: 'A release is ready',
  extraction_configured: 'Documents can be read',
  extraction_on_arrival: 'Documents are read as they arrive',
  program_role: 'You hold a role on it',
  roles_held: 'Every role has someone in it',
  rulings_by_key: 'Rulings may come from this desk',
  quote_acts: 'It declares how to quote, bind and decline',
};

/** The program the desk works: whether it is ready, its roles and who holds them, and what it decides. */
export function ProgramPage() {
  const s = useDesk();
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!s.readiness) loadProgram().then(bump).catch(setError);
  }, [s.programId]);
  if (error) return <div className="text-sm text-destructive">{problemText(error)}</div>;
  if (!s.readiness) return <Skeleton className="h-96 rounded-xl" />;
  const r = s.readiness;
  const held = heldRoles();
  const contract = s.contract;
  const acts = r.acts ?? [];
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{program()?.name ?? r.programId}</h1>
        <p className="text-sm text-muted-foreground">
          {r.releaseVersion
            ? `New submissions are made on release ${r.releaseVersion}.`
            : 'No release is ready for new submissions.'}{' '}
          Its rules decide what a submission needs, who signs off and what it costs.
        </p>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ready to work</CardTitle>
            <CardDescription>
              {r.ready
                ? 'Everything the desk needs is in place.'
                : 'Something the desk needs is missing. Each line says who can fix it.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {r.conditions.map((c) => (
              <div key={c.name} className="flex items-start gap-3">
                {c.met ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                )}
                <div className="grid gap-0.5">
                  <span className="text-sm font-medium">
                    {CONDITION[c.name] ?? pathLabel(c.name)}
                  </span>
                  <span className="text-xs text-muted-foreground">{c.detail}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Roles</CardTitle>
            <CardDescription>
              {held.length
                ? `You act as ${held.map(roleLabel).join(', ')}.`
                : 'You hold no role on this program, so you can read but not decide.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {(s.roles ?? contract?.roles ?? []).map((role) => (
              <div key={role.name} className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{roleLabel(role.name)}</span>
                {held.includes(role.name) && <Badge variant="success">You</Badge>}
                {role.actsFor?.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    acts for {role.actsFor.map(roleLabel).join(', ')}
                  </span>
                )}
                {role.holders && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {role.holders.length + (role.everyProgramHolders?.length ?? 0)} held
                  </span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Decisions</CardTitle>
            <CardDescription>The acts the desk takes, and the role each needs.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {acts.length ? (
              acts.map((a) => (
                <div key={a.name} className="flex items-center gap-2 text-sm">
                  <span className="font-medium">{pathLabel(a.name)}</span>
                  <Badge variant="outline">{a.kind}</Badge>
                  <span className="ml-auto text-muted-foreground">{roleLabel(a.role)}</span>
                </div>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">The program declares no acts.</span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>What it computes</CardTitle>
            <CardDescription>Outcomes, and the referrals its rules can raise.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {contract ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {(contract.outcomes ?? []).map((o) => (
                    <Badge key={o} variant="info">
                      {outcomeLabel(o)}
                    </Badge>
                  ))}
                </div>
                {(contract.referrals ?? []).map((ref) => (
                  <div key={ref.name} className="text-sm">
                    {pathLabel(ref.name)}
                    <span className="text-xs text-muted-foreground"> · referral</span>
                  </div>
                ))}
              </>
            ) : (
              <span className="text-sm text-muted-foreground">
                The contract could not be read. The desk needs the raters:view capability.
              </span>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
