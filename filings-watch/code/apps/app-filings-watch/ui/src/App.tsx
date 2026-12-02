import {
  Badge,
  Button,
  Cell,
  Checkbox,
  Column,
  Content,
  Dialog,
  EmptyState,
  Footer,
  Header,
  Heading,
  HStack,
  IconButton,
  type IconName,
  InlineAlert,
  Modal,
  Option,
  Page,
  PageLabel,
  Row,
  SearchField,
  Select,
  Separator,
  Sheet,
  Spacer,
  Surface,
  Table,
  Text,
  TextField,
  Tooltip,
  VStack,
} from '@effectiveailabs/design-system';
import * as stylex from '@stylexjs/stylex';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import {
  type Criteria,
  type FilingUpdate,
  type Kind,
  kinds,
  matchesSearch,
  type UpdatesFeed,
  type Watch,
} from '../../worker/filings';
import { apiFetch } from './lib/api';
import { APP_TITLE } from './lib/appTitle';
import { RecentFilings } from './RecentFilings';

const styles = stylex.create({
  shell: { width: '100%', maxWidth: 1260, marginInline: 'auto' },
  banner: {
    borderRadius: 'inherit',
    backgroundColor: '#eef0e8',
    backgroundImage: 'linear-gradient(110deg, #f1f2e9, #e9eee4)',
    paddingBlock: { default: 30, '@media (max-width: 620px)': 20 },
    paddingInline: { default: 32, '@media (max-width: 620px)': 18 },
  },
  workspace: {
    display: 'grid',
    gridTemplateColumns: '0px minmax(0, 1fr)',
    alignItems: 'start',
    columnGap: 0,
    transitionProperty: 'grid-template-columns, column-gap',
    transitionDuration: { default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms' },
  },
  workspaceWithRail: { gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 16 },
  workspaceWithSidebar: { gridTemplateColumns: '224px minmax(0, 1fr)' },
  sidebarRail: { minWidth: 0 },
  sidebarViewport: { overflow: 'clip', minWidth: 0 },
  sidebar: {
    width: 224,
    borderInlineEnd: '1px solid #e0e4d9',
    paddingInlineEnd: 12,
    minHeight: 220,
    boxSizing: 'border-box',
    opacity: 0,
    transform: 'translateX(-16px)',
    transitionProperty: 'opacity, transform',
    transitionDuration: { default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms' },
  },
  sidebarVisible: { opacity: 1, transform: 'translateX(0)' },
  viewList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    rowGap: 3,
  },
  savedList: {
    maxHeight: 'min(45dvh, 420px)',
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehaviorY: 'contain',
  },
  sectionLabel: { paddingInline: 10 },
  currentView: { borderRadius: 6, backgroundColor: '#e5ece3' },
  navLabel: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  navName: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  navCount: { flexShrink: 0, fontVariantNumeric: 'tabular-nums' },

  figures: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  filterGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(230px, 1fr) auto',
      '@media (max-width: 1030px)': 'minmax(0, 1fr)',
    },
    gap: 8,
    alignItems: 'center',
  },
  filterOptions: { minWidth: 0 },
  editorGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      '@media (max-width: 520px)': 'minmax(0, 1fr)',
    },
    gap: 14,
  },
  wrap: { overflowWrap: 'anywhere', minWidth: 0 },
});

const labels: Record<Kind, string> = {
  filing_discovered: 'New filing',
  rate_information_changed: 'Rate update',
  status_changed: 'Status change',
};
const tones = {
  filing_discovered: 'selection',
  rate_information_changed: 'warning',
  status_changed: 'success',
} as const;
const blank = {
  name: '',
  query: '',
  kinds: [...kinds],
  state: '',
  carrier: '',
  line: '',
  lineExact: false,
  filingType: '',
  trackingNumber: '',
  minRate: '',
  approvalsOnly: false,
  emailAlerts: false,
  emailAddress: '',
};
const emailAlertsAvailable = import.meta.env.VITE_WATCH_EMAIL_AVAILABLE === 'true';
const fields = [
  ['query', 'Keywords', 'Carrier, product, or tracking number'],
  ['state', 'State code', 'CA'],
  ['carrier', 'Carrier or NAIC code', 'Company name or code'],
  ['line', 'Insurance line or code', 'Homeowners'],
  ['filingType', 'Filing type', 'Rate'],
  ['trackingNumber', 'Tracking number', 'Optional'],
  ['minRate', 'Minimum requested rate (%)', 'Optional'],
] as const;
const date = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const percent = (rate: number | null) =>
  rate === null ? 'Unavailable' : `${rate > 0 ? '+' : ''}${rate}%`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await apiFetch(path, options);
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Request failed.');
  return result as T;
}

const all = 'all';
const allActivity = 'all-activity';
const catalog = 'recent-filings';
const integer = new Intl.NumberFormat('en-US');
function optionsFrom(updates: FilingUpdate[], column: 'state' | 'line', active: string) {
  const values = new Set(updates.map((item) => item[column]).filter(Boolean));
  if (active !== all) values.add(active);
  return [...values].sort((a, b) => a.localeCompare(b));
}

export function App() {
  const client = useQueryClient();
  const [destination, setDestination] = useState(all);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const compact = useSyncExternalStore(
    compactLayout.subscribe,
    compactLayout.getSnapshot,
    () => false,
  );
  const showSidebar = !compact && sidebarOpen;
  const [detail, setDetail] = useState<FilingUpdate | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Kind | 'all'>(all);
  const [state, setState] = useState(all);
  const [line, setLine] = useState(all);
  const [sort, setSort] = useState('latest');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(blank);
  const [localError, setLocalError] = useState('');
  const watches = useQuery({
    queryKey: ['watches'],
    queryFn: () => request<{ watches: Watch[] }>('watches'),
  });
  const received = useQuery({
    queryKey: ['updates'],
    queryFn: () => request<UpdatesFeed>('updates'),
    refetchInterval: 30_000,
  });
  const saved = watches.data?.watches ?? [];
  const watch = saved.find((item) => item.id === destination);
  const isMyWatch = destination !== allActivity;

  function resetFilters() {
    setSearch('');
    setFilter(all);
    setState(all);
    setLine(all);
    setSort('latest');
  }

  function selectDestination(id: string) {
    setDestination(id);
    resetFilters();
  }

  const save = useMutation({
    mutationFn: ({ id, criteria }: { id: string; criteria: Criteria }) =>
      request<Watch>(id ? `watches/${id}` : 'watches', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(criteria),
      }),
    onSuccess: (item) => {
      client.setQueryData<{ watches: Watch[] }>(['watches'], (previous) => ({
        watches: previous?.watches.some((entry) => entry.id === item.id)
          ? previous.watches.map((entry) => (entry.id === item.id ? item : entry))
          : [item, ...(previous?.watches ?? [])],
      }));
      void client.invalidateQueries({ queryKey: ['watches'] });
      void client.invalidateQueries({ queryKey: ['updates'] });
      selectDestination(item.id);
      setEditing(null);
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => request(`watches/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      client.setQueryData<{ watches: Watch[] }>(['watches'], (previous) => ({
        watches: previous?.watches.filter((entry) => entry.id !== id) ?? [],
      }));
      selectDestination(all);
      setEditing(null);
      void client.invalidateQueries({ queryKey: ['watches'] });
      void client.invalidateQueries({ queryKey: ['updates'] });
    },
  });

  const incoming = received.data?.updates ?? [];
  const watchesById = new Map(saved.map((entry) => [entry.id, entry]));
  const matchIds = new Map(Object.entries(received.data?.matches ?? {}));
  const matches = new Map<string, Watch[]>();
  const watchCounts = new Map<string, number>();
  for (const update of incoming) {
    const matched = (matchIds.get(update.id) ?? []).flatMap((id) => {
      const entry = watchesById.get(id);
      return entry ? [entry] : [];
    });
    if (matched.length) matches.set(update.id, matched);
    for (const entry of matched) {
      watchCounts.set(entry.id, (watchCounts.get(entry.id) ?? 0) + 1);
    }
  }
  const feed = isMyWatch
    ? incoming.filter((item) =>
        matches.get(item.id)?.some((entry) => !watch || entry.id === watch.id),
      )
    : incoming;
  const filtered = feed.filter(
    (item) =>
      (filter === all || item.kind === filter) &&
      (state === all || item.state === state) &&
      (line === all || item.line === line) &&
      matchesSearch(item, search),
  );
  if (sort === 'rate') {
    filtered.sort(
      (a, b) =>
        (b.requestedRate ?? -Infinity) - (a.requestedRate ?? -Infinity) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  }
  const hasCriteria = Boolean(search.trim() || filter !== all || state !== all || line !== all);
  const hasFilters = hasCriteria || sort !== 'latest';
  const loading = received.isLoading;
  const feedError = received.error;

  function openEditor(item?: Watch, fromFilters = false) {
    setLocalError('');
    save.reset();
    remove.reset();
    setEditing(item?.id ?? '');
    setDraft(
      item
        ? {
            ...item,
            query: item.query ?? '',
            lineExact: item.lineExact ?? false,
            minRate: item.minRate?.toString() ?? '',
            emailAlerts: Boolean(item.emailAddress),
            emailAddress: item.emailAddress ?? '',
          }
        : fromFilters
          ? {
              ...blank,
              query: search.trim(),
              state: state === all ? '' : state,
              line: line === all ? '' : line,
              lineExact: line !== all,
              kinds: filter === all ? [...kinds] : [filter],
            }
          : blank,
    );
  }

  function submit() {
    setLocalError('');
    const minRate = draft.minRate.trim() ? Number(draft.minRate) : null;
    if (minRate !== null && !Number.isFinite(minRate)) {
      setLocalError('Enter a numeric rate percentage.');
      return;
    }
    const { emailAlerts, emailAddress, ...criteria } = draft;
    if (emailAlerts && !emailAddress.trim()) {
      setLocalError('Enter your Effective account email address.');
      return;
    }
    save.mutate({
      id: editing ?? '',
      criteria: { ...criteria, minRate, emailAddress: emailAlerts ? emailAddress.trim() : null },
    });
  }

  const activity = (
    <VStack gap="medium">
      {isMyWatch && watches.isError && (
        <InlineAlert tone="danger">
          <Content>
            <HStack gap="small" wrap>
              <Text>Saved watches could not be loaded.</Text>
              <Button onPress={() => void watches.refetch()}>Retry</Button>
            </HStack>
          </Content>
        </InlineAlert>
      )}

      {isMyWatch && watches.isLoading ? (
        <Text tone="secondary">Loading watches…</Text>
      ) : isMyWatch && watches.isError ? null : isMyWatch && !saved.length ? (
        <Surface border="solid" shape="rounded">
          <VStack padding="large" gap="medium" align="center">
            <EmptyState title="Create your first watch" />
            <Text tone="secondary">Choose which filings and rate updates to follow.</Text>
            <HStack gap="small" wrap>
              <Button tone="accent" variant="filled" onPress={() => openEditor()}>
                Create watch
              </Button>
              <Button onPress={() => selectDestination(allActivity)}>Browse all activity</Button>
            </HStack>
          </VStack>
        </Surface>
      ) : (
        <Surface variant="elevated" border="solid" shape="rounded">
          <VStack padding="medium" gap="medium">
            <HStack gap="small" align="center" wrap>
              <Heading variant="title3">
                {isMyWatch ? (watch?.name ?? 'All Matches') : 'Filing activity'}
              </Heading>
              <Spacer />
              {isMyWatch && watch && (
                <Button variant="plain" size="small" onPress={() => openEditor(watch)}>
                  Edit watch
                </Button>
              )}
              {!isMyWatch && hasCriteria && (
                <Button variant="subtle" size="small" onPress={() => openEditor(undefined, true)}>
                  Save as watch
                </Button>
              )}
              {hasFilters && (
                <Button variant="plain" size="small" onPress={resetFilters}>
                  Clear filters
                </Button>
              )}
            </HStack>
            {isMyWatch && watch && (
              <Text variant="footnote" tone="secondary">
                {watchSummary(watch)}
              </Text>
            )}
            <div {...stylex.props(styles.filterGrid)}>
              <SearchField
                aria-label="Search updates"
                placeholder="Search carrier, product, or tracking number"
                size="small"
                value={search}
                onChange={setSearch}
              />
              <div {...stylex.props(styles.filterOptions)}>
                <HStack gap="small" align="center" wrap>
                  <Select
                    aria-label="Update type"
                    variant="plain"
                    size="small"
                    value={filter}
                    onChange={(key) => setFilter(kinds.find((kind) => kind === key) ?? all)}
                  >
                    <Option id={all}>All update types</Option>
                    {kinds.map((kind) => (
                      <Option key={kind} id={kind}>
                        {labels[kind]}
                      </Option>
                    ))}
                  </Select>
                  <Select
                    aria-label="State"
                    variant="plain"
                    size="small"
                    value={state}
                    onChange={(key) => setState(String(key ?? all))}
                    isSearchable
                  >
                    <Option id={all}>All states</Option>
                    {optionsFrom(feed, 'state', state).map((value) => (
                      <Option key={value} id={value}>
                        {value}
                      </Option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Insurance line"
                    variant="plain"
                    size="small"
                    value={line}
                    onChange={(key) => setLine(String(key ?? all))}
                    isSearchable
                  >
                    <Option id={all}>All lines</Option>
                    {optionsFrom(feed, 'line', line).map((value) => (
                      <Option key={value} id={value}>
                        {value}
                      </Option>
                    ))}
                  </Select>
                </HStack>
              </div>
            </div>
          </VStack>
          <Separator />
          {loading && (
            <VStack padding="large">
              <Text tone="secondary">Loading received updates…</Text>
            </VStack>
          )}
          {feedError && (
            <VStack padding="medium">
              <InlineAlert tone="danger">
                <Content>
                  <HStack gap="small" wrap>
                    <Text>{feedError.message}</Text>
                    <Button onPress={() => void received.refetch()}>Retry</Button>
                  </HStack>
                </Content>
              </InlineAlert>
            </VStack>
          )}
          {!loading && !feedError && (
            <>
              <VStack padding="medium">
                <HStack gap="small" align="center" wrap>
                  <div role="status">
                    <Text variant="footnote" tone="secondary">
                      {integer.format(filtered.length)}{' '}
                      {filtered.length === 1 ? 'update' : 'updates'}
                      {received.data?.hasOlder ? ' in the latest 100 received' : ''}
                    </Text>
                  </div>
                  <Spacer />
                  <Select
                    aria-label="Sort updates"
                    size="small"
                    variant="plain"
                    value={sort}
                    onChange={(key) => setSort(String(key ?? 'latest'))}
                  >
                    <Option id="latest">Newest first</Option>
                    <Option id="rate">Highest requested rate</Option>
                  </Select>
                </HStack>
              </VStack>
              {filtered.length ? (
                <FilingResults
                  items={filtered}
                  hasSidebar={showSidebar}
                  matches={isMyWatch ? matches : undefined}
                  onOpen={setDetail}
                />
              ) : (
                <VStack padding="large" gap="medium" align="center">
                  <EmptyState
                    title={
                      hasFilters || isMyWatch ? 'No matching updates' : 'No updates received yet'
                    }
                  />
                  {hasFilters && <Button onPress={resetFilters}>Clear filters</Button>}
                  {isMyWatch && !hasFilters && (
                    <Button onPress={() => selectDestination(allActivity)}>
                      Browse all activity
                    </Button>
                  )}
                </VStack>
              )}
            </>
          )}
        </Surface>
      )}
    </VStack>
  );

  const navigation = {
    watches: saved,
    selected: destination === catalog ? catalog : isMyWatch ? (watch?.id ?? all) : allActivity,
    counts: loading || feedError || watches.isLoading || watches.isError ? undefined : watchCounts,
    total: matches.size,
    onSelect: (id: string) => {
      if (id !== destination) selectDestination(id);
    },
  };

  return (
    <Page label={APP_TITLE} chrome="none">
      <Content>
        <main {...stylex.props(styles.shell)}>
          <VStack padding="large" paddingBlockStart="medium" gap="large">
            <Surface border="solid" shape="rounded">
              <div {...stylex.props(styles.banner)}>
                <HStack gap="medium" align="center" wrap>
                  <VStack gap="small">
                    <PageLabel variant="largeTitle">{APP_TITLE}</PageLabel>
                    <Text tone="secondary">
                      Monitor insurance filings, rate revisions, and decisions.
                    </Text>
                  </VStack>
                  <Spacer />
                  <Button variant="filled" tone="accent" onPress={() => openEditor()}>
                    New watch
                  </Button>
                </HStack>
              </div>
            </Surface>

            <div
              {...stylex.props(
                styles.workspace,
                !compact && styles.workspaceWithRail,
                showSidebar && styles.workspaceWithSidebar,
              )}
            >
              <div {...stylex.props(styles.sidebarRail)}>
                {!compact && (
                  <VStack gap="medium">
                    <HStack align="center">
                      <Tooltip.Trigger>
                        <IconButton
                          icon={showSidebar ? 'PanelLeft' : 'PanelLeftExpand'}
                          label={showSidebar ? 'Hide sidebar' : 'Show sidebar'}
                          size="small"
                          aria-controls="filing-navigation"
                          aria-expanded={showSidebar}
                          onPress={() => setSidebarOpen((open) => !open)}
                        />
                        <Tooltip placement="end">
                          {showSidebar ? 'Hide sidebar' : 'Show sidebar'}
                        </Tooltip>
                      </Tooltip.Trigger>
                    </HStack>
                    <div
                      id="filing-navigation"
                      inert={!showSidebar}
                      {...stylex.props(styles.sidebarViewport)}
                    >
                      <div {...stylex.props(styles.sidebar, showSidebar && styles.sidebarVisible)}>
                        <WatchNavigation {...navigation} />
                      </div>
                    </div>
                  </VStack>
                )}
              </div>
              <VStack gap="medium">
                {compact && (
                  <HStack gap="small" align="center" wrap>
                    <Sheet.Trigger isOpen={drawerOpen} onOpenChange={setDrawerOpen}>
                      <Button variant="plain" size="small" leadingIcon="PanelLeft">
                        Browse watches
                      </Button>
                      <Sheet placement="start" width="small" height="content" isDismissable>
                        <Dialog title="Browse watches">
                          <Content>
                            <VStack padding="medium">
                              <WatchNavigation
                                {...navigation}
                                onSelect={(id) => {
                                  navigation.onSelect(id);
                                  setDrawerOpen(false);
                                }}
                              />
                            </VStack>
                          </Content>
                        </Dialog>
                      </Sheet>
                    </Sheet.Trigger>
                  </HStack>
                )}
                {destination === catalog ? <RecentFilings /> : activity}
              </VStack>
            </div>
          </VStack>
        </main>
        {editing !== null && (
          <Modal
            isOpen
            size="large"
            onOpenChange={(open) => {
              if (!open) setEditing(null);
            }}
          >
            <Dialog title={editing ? 'Edit watch' : 'New watch'}>
              <Content>
                <VStack gap="medium" padding="medium">
                  <TextField
                    label="Watch name"
                    value={draft.name}
                    onChange={(name) => setDraft({ ...draft, name })}
                  />
                  <VStack gap="small">
                    <Text variant="headline">Update types</Text>
                    <HStack gap="medium" wrap>
                      {kinds.map((kind) => (
                        <Checkbox
                          key={kind}
                          isSelected={draft.kinds.includes(kind)}
                          onChange={(checked) =>
                            setDraft({
                              ...draft,
                              kinds: checked
                                ? [...draft.kinds, kind]
                                : draft.kinds.filter((item) => item !== kind),
                            })
                          }
                        >
                          {labels[kind]}
                        </Checkbox>
                      ))}
                    </HStack>
                    {draft.kinds.includes('status_changed') && (
                      <Checkbox
                        isSelected={draft.approvalsOnly}
                        onChange={(approvalsOnly) => setDraft({ ...draft, approvalsOnly })}
                      >
                        Only approvals among status changes
                      </Checkbox>
                    )}
                  </VStack>
                  <Separator />
                  <div {...stylex.props(styles.editorGrid)}>
                    {fields.map(([key, label, placeholder]) => (
                      <TextField
                        key={key}
                        label={label}
                        placeholder={placeholder}
                        value={draft[key]}
                        onChange={(value) =>
                          setDraft({
                            ...draft,
                            [key]: value,
                            lineExact: key === 'line' ? false : draft.lineExact,
                          })
                        }
                      />
                    ))}
                  </div>
                  <Separator />
                  <VStack gap="small">
                    <Checkbox
                      isSelected={draft.emailAlerts}
                      isDisabled={!emailAlertsAvailable && !draft.emailAlerts}
                      onChange={(emailAlerts) => setDraft({ ...draft, emailAlerts })}
                    >
                      Email me on new matches
                    </Checkbox>
                    {draft.emailAlerts && (
                      <TextField
                        label="Effective account email"
                        type="email"
                        value={draft.emailAddress}
                        onChange={(emailAddress) => setDraft({ ...draft, emailAddress })}
                      />
                    )}
                    {!emailAlertsAvailable && (
                      <Text variant="footnote" tone="secondary">
                        Email delivery needs an approved recipient for this release.
                      </Text>
                    )}
                  </VStack>
                  {(localError || save.error || remove.error) && (
                    <InlineAlert tone="danger">
                      <Content>
                        {localError || save.error?.message || remove.error?.message}
                      </Content>
                    </InlineAlert>
                  )}
                </VStack>
              </Content>
              <Footer>
                <HStack gap="small" wrap>
                  {editing && (
                    <Button
                      variant="plain"
                      tone="danger"
                      isDisabled={remove.isPending}
                      onPress={() => remove.mutate(editing)}
                    >
                      Delete watch
                    </Button>
                  )}
                  <Spacer />
                  <Button onPress={() => setEditing(null)}>Cancel</Button>
                  <Button
                    variant="filled"
                    tone="accent"
                    isDisabled={save.isPending || !draft.name.trim() || !draft.kinds.length}
                    onPress={submit}
                  >
                    Save watch
                  </Button>
                </HStack>
              </Footer>
            </Dialog>
          </Modal>
        )}
        {detail && (
          <FilingDetail
            item={detail}
            matched={isMyWatch ? matches.get(detail.id) : undefined}
            onClose={() => setDetail(null)}
          />
        )}
      </Content>
    </Page>
  );
}

function WatchNavigation({
  watches,
  selected,
  counts,
  total,
  onSelect,
}: {
  watches: Watch[];
  selected: string;
  counts?: ReadonlyMap<string, number>;
  total: number;
  onSelect: (id: string) => void;
}) {
  function item(id: string, name: string, icon: IconName, count?: number) {
    const current = selected === id;
    return (
      <li
        key={id}
        aria-current={current ? 'true' : undefined}
        {...stylex.props(current && styles.currentView)}
      >
        <Button
          variant="plain"
          tone={current ? 'accent' : 'neutral'}
          isFullWidth
          leadingIcon={icon}
          onPress={() => onSelect(id)}
        >
          <span {...stylex.props(styles.navLabel)}>
            <span {...stylex.props(styles.navName)}>{name}</span>
            {count !== undefined && (
              <span {...stylex.props(styles.navCount)}>
                <Text variant="footnote" tone="secondary">
                  {integer.format(count)}
                </Text>
              </span>
            )}
          </span>
        </Button>
      </li>
    );
  }

  return (
    <nav aria-label="Filing navigation">
      <VStack gap="medium">
        <ul {...stylex.props(styles.viewList)}>
          {item(all, 'All Matches', 'Layers', counts && total)}
          {item(allActivity, 'All Activity', 'Activity')}
          {item(catalog, 'Recent filings', 'FileText')}
        </ul>
        {watches.length > 0 && (
          <VStack gap="small">
            <div {...stylex.props(styles.sectionLabel)}>
              <Text variant="footnote" tone="secondary">
                My watches
              </Text>
            </div>
            <ul aria-label="My watches" {...stylex.props(styles.viewList, styles.savedList)}>
              {watches.map(({ id, name }) =>
                item(id, name, 'Bookmark', counts && (counts.get(id) ?? 0)),
              )}
            </ul>
          </VStack>
        )}
      </VStack>
    </nav>
  );
}

function watchSummary(watch: Watch) {
  return [
    watch.kinds
      .map((kind) =>
        kind === 'status_changed' && watch.approvalsOnly ? 'Approvals' : labels[kind],
      )
      .join(', '),
    watch.state,
    watch.query ? `Keywords: ${watch.query}` : '',
    watch.carrier,
    watch.line,
    watch.filingType,
    watch.trackingNumber,
    watch.minRate !== null ? `Requested rate ≥ ${percent(watch.minRate)}` : '',
    watch.emailAddress ? 'Email alerts on' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function resultsBreakpoint(query: string) {
  return {
    getSnapshot: () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    subscribe: (callback: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const media = window.matchMedia(query);
      media.addEventListener('change', callback);
      return () => media.removeEventListener('change', callback);
    },
  };
}

const compactLayout = resultsBreakpoint('(max-width: 759px)');
const narrowResults = resultsBreakpoint('(max-width: 1010px)');

function FilingResults({
  items,
  hasSidebar,
  matches,
  onOpen,
}: {
  items: FilingUpdate[];
  hasSidebar: boolean;
  matches?: ReadonlyMap<string, Watch[]>;
  onOpen: (update: FilingUpdate) => void;
}) {
  const breakpoint = hasSidebar ? narrowResults : compactLayout;
  const narrow = useSyncExternalStore(breakpoint.subscribe, breakpoint.getSnapshot, () => false);
  if (narrow) {
    return (
      <VStack gap="small" padding="medium">
        {items.map((item) => (
          <Surface key={item.id} border="solid" shape="rounded" padding="medium">
            <VStack gap="small">
              <HStack gap="small" align="center" wrap>
                <Badge tone={tones[item.kind]} variant="subtle">
                  {labels[item.kind]}
                </Badge>
                <Text variant="footnote" tone="secondary">
                  {item.state} · {date.format(new Date(item.createdAt))}
                </Text>
              </HStack>
              <div {...stylex.props(styles.wrap)}>
                <Text>{item.product || item.trackingNumber}</Text>
              </div>
              <Text variant="footnote" tone="secondary">
                {[item.company, item.trackingNumber].filter(Boolean).join(' · ')}
              </Text>
              <WatchMatches matched={matches?.get(item.id)} />
              <HStack align="center" gap="small">
                {item.requestedRate !== null && (
                  <Text>{percent(item.requestedRate)} requested</Text>
                )}
                <Spacer />
                <Button
                  variant="plain"
                  size="small"
                  aria-label={`View ${item.product || item.trackingNumber}`}
                  onPress={() => onOpen(item)}
                >
                  View
                </Button>
              </HStack>
            </VStack>
          </Surface>
        ))}
      </VStack>
    );
  }
  return (
    <Table
      aria-label="Filing updates"
      density="comfortable"
      edgePadding="cell"
      pinnedSurface="grouped"
      items={items}
    >
      <Header>
        <Column id="filing" isRowHeader minWidth={190}>
          Filing
        </Column>
        <Column id="state" width={70}>
          State
        </Column>
        <Column id="type" minWidth={120}>
          Update
        </Column>
        <Column id="rate" minWidth={108} align="end">
          Requested rate
        </Column>
        <Column id="date" minWidth={104}>
          Recorded
        </Column>
        <Column id="open" aria-label="Open filing" width={86} minWidth={86} align="end" />
      </Header>
      {(item) => (
        <Row
          id={item.id}
          textValue={item.product || item.trackingNumber}
          onAction={() => onOpen(item)}
        >
          <Cell>
            <VStack gap="none">
              <Text>{item.product || item.trackingNumber}</Text>
              <Text variant="footnote" tone="secondary">
                {[item.company, item.trackingNumber].filter(Boolean).join(' · ')}
              </Text>
              <WatchMatches matched={matches?.get(item.id)} />
            </VStack>
          </Cell>
          <Cell>{item.state}</Cell>
          <Cell>
            <Badge tone={tones[item.kind]} variant="subtle">
              {labels[item.kind]}
            </Badge>
          </Cell>
          <Cell>
            <span {...stylex.props(styles.figures)}>
              {item.requestedRate === null ? '—' : percent(item.requestedRate)}
            </span>
          </Cell>
          <Cell>{date.format(new Date(item.createdAt))}</Cell>
          <Cell>
            <Button
              variant="plain"
              size="small"
              aria-label={`View ${item.product || item.trackingNumber}`}
              onPress={() => onOpen(item)}
            >
              View
            </Button>
          </Cell>
        </Row>
      )}
    </Table>
  );
}

function WatchMatches({ matched }: { matched?: Watch[] }) {
  if (!matched?.length) return null;
  return (
    <Text variant="caption" tone="secondary">
      Matches {matched.map((entry) => entry.name).join(', ')}
    </Text>
  );
}

function FilingDetail({
  item,
  matched,
  onClose,
}: {
  item: FilingUpdate;
  matched?: Watch[];
  onClose: () => void;
}) {
  const fields = [
    ['Tracking number', item.trackingNumber],
    ['State', item.state],
    ['Insurance line', item.line],
    ['Filing type', item.filingType],
    ['NAIC group', item.naicGroup],
    ['NAIC companies', item.naicCompanies.join(', ')],
    ['Submitted', item.submittedOn],
    ['Recorded', date.format(new Date(item.createdAt))],
  ];
  return (
    <Sheet
      isOpen
      placement="end"
      width="medium"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog title={item.product || item.trackingNumber} description={item.company || undefined}>
        <Content>
          <VStack gap="large" padding="medium">
            <HStack wrap gap="small">
              <Badge tone={tones[item.kind]} variant="subtle">
                {labels[item.kind]}
              </Badge>
              {item.status && (
                <Badge variant="outline">
                  {item.previousStatus ? `${item.previousStatus} → ${item.status}` : item.status}
                </Badge>
              )}
            </HStack>
            <WatchMatches matched={matched} />
            <Surface variant="secondary" border="solid" shape="rounded" padding="medium">
              <div {...stylex.props(styles.editorGrid)}>
                <VStack gap="small">
                  <Text variant="footnote" tone="secondary">
                    Requested rate
                  </Text>
                  <Text variant="title3">{percent(item.requestedRate)}</Text>
                  {item.previousRequestedRate !== null && (
                    <Text variant="footnote" tone="secondary">
                      Previously {percent(item.previousRequestedRate)}
                    </Text>
                  )}
                </VStack>
                <VStack gap="small">
                  <Text variant="footnote" tone="secondary">
                    Indicated rate
                  </Text>
                  <Text variant="title3">{percent(item.indicatedRate)}</Text>
                </VStack>
              </div>
            </Surface>
            <VStack gap="medium">
              <Heading variant="title3">Filing details</Heading>
              <div {...stylex.props(styles.editorGrid)}>
                {fields.map(([label, value]) => (
                  <VStack key={label} gap="none">
                    <Text variant="footnote" tone="secondary">
                      {label}
                    </Text>
                    <div {...stylex.props(styles.wrap)}>
                      <Text>{value || 'Unavailable'}</Text>
                    </div>
                  </VStack>
                ))}
              </div>
            </VStack>
          </VStack>
        </Content>
      </Dialog>
    </Sheet>
  );
}
