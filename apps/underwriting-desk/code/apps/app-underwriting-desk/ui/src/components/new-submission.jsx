import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CUSTOMER } from '@/customer';
import {
  createSubmission,
  extract,
  loadSubmission,
  problemText,
  S,
  upload,
  useDesk,
} from '@/lib/desk';
import { go } from '@/lib/router';

const BUSINESS = [
  ['new', 'New business'],
  ['renewal', 'Renewal'],
  ['revised_ask', 'Revised ask'],
  ['endorsement', 'Endorsement'],
];

export function NewSubmissionDialog({ open, onOpenChange }) {
  const s = useDesk();
  const empty = () => ({
    insuredName: '',
    controlNumber: '',
    programId: S.programId ?? '',
    businessType: 'new',
    requestedEffectiveDate: '',
    neededBy: '',
    senderName: '',
    senderEmail: '',
    coverageAsked: '',
    message: '',
  });
  const [form, setForm] = useState(empty);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(null);
  useEffect(() => {
    if (open) {
      setForm(empty());
      setFiles([]);
    }
  }, [open]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const opt = (k) => (form[k].trim() ? { [k]: form[k].trim() } : {});

  const submit = async (e) => {
    e.preventDefault();
    setBusy('Creating');
    let sub;
    try {
      sub = await createSubmission({
        programId: form.programId,
        insuredName: form.insuredName.trim(),
        businessType: form.businessType,
        receivedAt: new Date().toISOString(),
        ...opt('controlNumber'),
        ...opt('requestedEffectiveDate'),
        ...opt('neededBy'),
        ...opt('coverageAsked'),
        ...opt('message'),
        ...(form.senderName.trim() || form.senderEmail.trim()
          ? {
              sender: {
                ...(form.senderName.trim() ? { name: form.senderName.trim() } : {}),
                ...(form.senderEmail.trim() ? { email: form.senderEmail.trim() } : {}),
              },
            }
          : {}),
      });
    } catch (error) {
      setBusy(null);
      return toast.error('Not created', { description: problemText(error) });
    }
    try {
      for (const [i, file] of files.entries()) {
        setBusy(`Uploading ${i + 1} of ${files.length}`);
        await upload(sub, file);
      }
      if (files.length) {
        // Where the workspace reads documents as they arrive, an extraction has started already.
        const fresh = await loadSubmission(sub.id);
        if (!fresh.latestExtraction) await extract(fresh);
      }
      toast.success('Submission created', { description: sub.title });
    } catch (error) {
      toast.error('Created, but the documents did not all go in', {
        description: problemText(error),
      });
    } finally {
      setBusy(null);
      onOpenChange(false);
      go(`#/submissions/${sub.id}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <form className="grid gap-5" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New submission</DialogTitle>
            <DialogDescription>
              Log a broker's request to quote. Add their documents and the program reads them for
              its answers.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ns-insured">Insured</Label>
              <Input
                id="ns-insured"
                required
                value={form.insuredName}
                onChange={set('insuredName')}
                placeholder={CUSTOMER.insuredPlaceholder}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ns-control">Reference</Label>
              <Input
                id="ns-control"
                value={form.controlNumber}
                onChange={set('controlNumber')}
                placeholder={CUSTOMER.controlNumberPlaceholder}
              />
            </div>
          </div>
          {(s.programs ?? []).length > 1 && (
            <div className="grid gap-2">
              <Label>Program</Label>
              <Select value={form.programId || undefined} onValueChange={set('programId')}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose a program" />
                </SelectTrigger>
                <SelectContent>
                  {s.programs.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label>Business</Label>
              <Select value={form.businessType} onValueChange={set('businessType')}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS.map(([v, label]) => (
                    <SelectItem key={v} value={v}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ns-date">Effective date</Label>
              <Input
                id="ns-date"
                type="date"
                value={form.requestedEffectiveDate}
                onChange={set('requestedEffectiveDate')}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ns-needed">Needed by</Label>
              <Input id="ns-needed" type="date" value={form.neededBy} onChange={set('neededBy')} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ns-sender">Broker</Label>
              <Input
                id="ns-sender"
                value={form.senderName}
                onChange={set('senderName')}
                placeholder="Name"
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ns-email">Broker's email</Label>
              <Input
                id="ns-email"
                type="email"
                value={form.senderEmail}
                onChange={set('senderEmail')}
                placeholder="broker@example.com"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ns-coverage">Coverage asked</Label>
            <Input
              id="ns-coverage"
              value={form.coverageAsked}
              onChange={set('coverageAsked')}
              placeholder="Limits, layers or terms the broker asks for"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ns-msg">Broker's message</Label>
            <Textarea
              id="ns-msg"
              rows={3}
              value={form.message}
              onChange={set('message')}
              placeholder="What the broker sent with the submission"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ns-files">Documents</Label>
            <Input
              id="ns-files"
              type="file"
              multiple
              onChange={(e) => setFiles([...(e.target.files ?? [])])}
            />
            <span className="text-xs text-muted-foreground">
              Applications, schedules, loss runs: the program reads them for its answers.
            </span>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={Boolean(busy) || !form.insuredName.trim() || !form.programId}>
              {busy ?? 'Create submission'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
