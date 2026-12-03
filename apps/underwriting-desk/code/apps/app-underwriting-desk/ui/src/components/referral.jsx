import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  mayAct,
  pathLabel,
  problemText,
  referralReasons,
  roleLabel,
  signOff,
  useDesk,
} from '@/lib/desk';

/** One referral the program raised, signed off by someone in the role it names. */
export function ReferralRow({ sub, q }) {
  useDesk();
  const [mode, setMode] = useState(null);
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const allowed = mayAct(q.role);
  const reasons = referralReasons(q.path);
  const decide = async () => {
    if (!text.trim()) return toast.error('Say why: the log keeps it with the sign-off');
    if (mode === 'Approved' && reasons.length && !reason)
      return toast.error('Choose the reason this releases the rule');
    setBusy(true);
    try {
      await signOff(sub, q.path, mode, text.trim(), mode === 'Approved' ? reason : undefined);
      toast.success(mode === 'Approved' ? 'Signed off' : 'Referral declined', {
        description: q.because ?? pathLabel(q.path),
      });
      setMode(null);
      setText('');
    } catch (error) {
      toast.error('Not saved', { description: problemText(error) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="grid gap-3 border-t px-5 py-4 first:border-t-0"
      data-testid="referral"
      data-label={q.path}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="grid min-w-0 flex-1 basis-72 gap-1">
          <span className="text-sm font-medium">{q.because ?? pathLabel(q.path)}</span>
          <span className="flex flex-wrap gap-1.5">
            <Badge variant="violet">{roleLabel(q.role)}</Badge>
            <Badge variant="outline">{pathLabel(q.path)}</Badge>
          </span>
        </div>
        {!mode && (
          <div className="flex items-center gap-1.5">
            {!allowed && (
              <span className="mr-1 text-xs text-muted-foreground">
                Needs a {roleLabel(q.role)}
              </span>
            )}
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 hover:text-red-700"
              disabled={busy || !allowed}
              onClick={() => setMode('Declined')}
            >
              Decline
            </Button>
            <Button
              size="sm"
              disabled={busy || !allowed}
              onClick={() => setMode('Approved')}
              data-decision="approved"
            >
              Approve
            </Button>
          </div>
        )}
      </div>
      {mode && (
        <div className="grid gap-2 rounded-lg border bg-muted/30 p-3">
          {mode === 'Approved' && reasons.length > 0 && (
            <Select value={reason || undefined} onValueChange={setReason}>
              <SelectTrigger className="w-full bg-background">
                <SelectValue placeholder="Reason" />
              </SelectTrigger>
              <SelectContent>
                {reasons.map((r) => (
                  <SelectItem key={r} value={r}>
                    {pathLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Textarea
            autoFocus
            rows={3}
            className="bg-background"
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            placeholder={mode === 'Declined' ? 'Why the referral is declined' : 'Why you sign off'}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setMode(null);
                setText('');
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant={mode === 'Declined' ? 'destructive' : 'default'}
              disabled={busy || !text.trim()}
              onClick={decide}
              data-confirm
            >
              {mode === 'Declined' ? 'Decline referral' : 'Sign off'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
