import { Component } from 'react';
import { mockupMethods } from './generated/logic';
import { View } from './generated/View';
import { exportFilingsXlsx } from './lib/exportXlsx';
import type { TeamApi, TeamState } from './useTeam';

export type Prefs = Record<string, unknown>;

// Settings that belong to the person, saved to the app's database.
export const PREF_KEYS = ['seen', 'hint'] as const;

// Links in alert emails open a filing directly: ?filing=<SERFF tracking number>.
function linkedFiling(): Record<string, unknown> {
  const filing = new URLSearchParams(window.location.search).get('filing');
  return filing && /^[A-Z0-9-]{6,40}$/.test(filing) ? { filing, tab: 'changes' } : {};
}

// The watchlist was removed: nothing is filtered or starred, and change emails default to on.
const NO_WATCHLIST: Prefs = { watchC: {}, watchS: {}, watchOnly: false, rules: { instant: true } };

interface Props {
  data: unknown;
  prefs: Prefs;
  savePrefs: (changed: Prefs) => void;
  team: TeamState;
  teamApi: TeamApi;
}

// The design logic is untyped generated code; describe only what this class uses.
type DesignState = Record<string, unknown>;
interface DesignLogic extends Component<Props, DesignState> {
  renderVals(): unknown;
  model(): { F: Parameters<typeof exportFilingsXlsx>[0]['F'] };
}
const Base = mockupMethods(Component) as unknown as new (props: Props) => DesignLogic;

export class RateWatch extends Base {
  constructor(props: Props) {
    super(props);
    const saved = props.prefs ?? {};
    const rules =
      saved.rules && typeof saved.rules === 'object' && 'instant' in saved.rules ? saved.rules : {};
    this.state = {
      ...this.state,
      ...saved,
      ...NO_WATCHLIST,
      rules: { instant: true, ...rules },
      ...linkedFiling(),
    };
  }

  componentDidUpdate(prevProps: Props, prevState: Record<string, unknown>) {
    if (prevProps.data !== this.props.data) {
      // New data (refresh published, competitor hidden): drop the design logic's cached model.
      (this as unknown as { _m: unknown })._m = null;
      this.forceUpdate();
    }
    // A panel is open: the page behind it must not scroll.
    const panelOpen = Boolean(this.state.filing || this.state.alertsOpen || this.state.rosterOpen);
    document.body.style.overflow = panelOpen ? 'hidden' : '';
    const changed: Prefs = {};
    for (const key of PREF_KEYS) {
      if (this.state[key] !== prevState[key]) changed[key] = this.state[key];
    }
    if (Object.keys(changed).length) this.props.savePrefs(changed);
  }

  componentWillUnmount() {
    document.body.style.overflow = '';
  }

  // Called by the design logic (generated/logic.ts) for the team-shared lists.
  teamSaveRecipient(email: string, daily: boolean, monthly: boolean, isNew?: boolean) {
    void this.props.teamApi.saveRecipient(email, daily, monthly, isNew).then((ok) => {
      if (ok && isNew) this.setState({ newRecip: '' });
    });
  }

  teamRemoveRecipient(email: string) {
    void this.props.teamApi.removeRecipient(email);
  }

  teamLoadRoster() {
    void this.props.teamApi.loadRoster();
  }

  teamRoster(body: Record<string, unknown>) {
    void this.props.teamApi.changeRoster(body).then(() => {
      if (body.action === 'add')
        this.setState({ pickedComp: null, newCompName: '', compQuery: '' });
    });
  }

  teamSearch(query: string) {
    void this.props.teamApi.search(query);
  }

  exportFilings() {
    const config = (this.props.data as { config?: { filingUrl?: string } }).config;
    void exportFilingsXlsx(this.model(), config?.filingUrl ?? '');
  }

  render() {
    return <View v={this.renderVals()} />;
  }
}
