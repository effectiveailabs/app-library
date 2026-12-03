import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './lib/api';

export interface Recipient {
  email: string;
  daily: boolean;
  monthly: boolean;
}

export interface RosterEntry {
  name: string;
  hidden: boolean;
  custom: boolean;
  companies: string[];
}

export interface CompanyHit {
  company: string;
  group: number;
  filings: number;
  products?: string[];
}

interface Message {
  text: string;
  ok: boolean;
}

export interface TeamState {
  recipients: Recipient[];
  roster: RosterEntry[];
  results: CompanyHit[];
  recipMsg: Message | null;
  rosterMsg: Message | null;
}

export interface TeamApi {
  saveRecipient(email: string, daily: boolean, monthly: boolean, isNew?: boolean): Promise<boolean>;
  removeRecipient(email: string): Promise<void>;
  loadRoster(): Promise<void>;
  changeRoster(body: Record<string, unknown>): Promise<void>;
  search(query: string): Promise<void>;
}

async function call(path: string, body?: unknown) {
  const response = await apiFetch(
    path,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error || `Request failed (${response.status})`);
  return json;
}

/** The team-shared email list and competitor roster, kept in sync with the app's API. */
export function useTeam(onRosterChanged: () => void): { team: TeamState; api: TeamApi } {
  const [team, setTeam] = useState<TeamState>({
    recipients: [],
    roster: [],
    results: [],
    recipMsg: null,
    rosterMsg: null,
  });
  const patch = useCallback((next: Partial<TeamState>) => setTeam((t) => ({ ...t, ...next })), []);

  useEffect(() => {
    call('recipients')
      .then((r) => patch({ recipients: r.recipients }))
      .catch(() => undefined);
  }, [patch]);

  const api: TeamApi = {
    async saveRecipient(email, daily, monthly, isNew) {
      try {
        const r = await call('recipients', { email, daily, monthly });
        patch({
          recipients: r.recipients,
          recipMsg: isNew ? { text: `Added ${email.trim().toLowerCase()}.`, ok: true } : null,
        });
        return true;
      } catch (error) {
        patch({ recipMsg: { text: (error as Error).message, ok: false } });
        return false;
      }
    },
    async removeRecipient(email) {
      try {
        const r = await call('recipients/remove', { email });
        patch({ recipients: r.recipients, recipMsg: { text: `Removed ${email}.`, ok: true } });
      } catch (error) {
        patch({ recipMsg: { text: (error as Error).message, ok: false } });
      }
    },
    async loadRoster() {
      try {
        const r = await call('roster');
        patch({ roster: r.roster, rosterMsg: null });
      } catch (error) {
        patch({ rosterMsg: { text: (error as Error).message, ok: false } });
      }
    },
    async changeRoster(body) {
      try {
        const r = await call('roster', body);
        const added = body.action === 'add';
        patch({
          roster: r.roster,
          results: added ? [] : team.results,
          rosterMsg: {
            text: r.refreshStarted
              ? 'Saved. The filings update in about 10 minutes, after the next refresh.'
              : 'Saved.',
            ok: true,
          },
        });
        if (!r.refreshStarted) onRosterChanged();
      } catch (error) {
        patch({ rosterMsg: { text: (error as Error).message, ok: false } });
      }
    },
    async search(query) {
      try {
        const r = await call(`companies?q=${encodeURIComponent(query.trim())}`);
        patch({
          results: r.companies,
          rosterMsg: r.companies.length
            ? null
            : {
                text: 'No filings in this market under that company name. Try a shorter name.',
                ok: false,
              },
        });
      } catch (error) {
        patch({ results: [], rosterMsg: { text: (error as Error).message, ok: false } });
      }
    },
  };
  return { team, api };
}
