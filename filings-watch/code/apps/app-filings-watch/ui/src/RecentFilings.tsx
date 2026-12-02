import {
  Button,
  Content,
  EmptyState,
  Heading,
  HStack,
  InlineAlert,
  Link,
  Separator,
  Spacer,
  Surface,
  Text,
  TextField,
  VStack,
} from '@effectiveailabs/design-system';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { CatalogPage } from '../../worker/catalog';
import { apiFetch } from './lib/api';

const blank = { state: '', company: '' };

export function RecentFilings() {
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState(blank);
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const catalog = useQuery({
    queryKey: ['serff-catalog', filters, cursor],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams();
      if (filters.state) params.set('state', filters.state);
      if (filters.company) params.set('company', filters.company);
      if (cursor) params.set('cursor', cursor);
      const response = await apiFetch(`catalog?${params}`, { signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'The SERFF catalog request failed.');
      return result as CatalogPage;
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return (
    <Surface variant="elevated" border="solid" shape="rounded">
      <VStack padding="medium" gap="medium">
        <Heading variant="title3">Recent filings</Heading>
        <Text tone="secondary">SERFF catalog, newest submissions first.</Text>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setFilters({ state: draft.state.trim().toUpperCase(), company: draft.company.trim() });
            setCursors([]);
          }}
        >
          <HStack gap="small" align="end" wrap>
            <TextField
              label="State code"
              placeholder="CA"
              value={draft.state}
              onChange={(state) => setDraft({ ...draft, state })}
            />
            <TextField
              label="Company name"
              value={draft.company}
              onChange={(company) => setDraft({ ...draft, company })}
            />
            <Button type="submit" isDisabled={catalog.isFetching}>
              Apply filters
            </Button>
          </HStack>
        </form>
      </VStack>
      <Separator />
      <VStack padding="medium" gap="medium">
        {catalog.isPending && (
          <Text tone="secondary" isPending>
            Loading filings…
          </Text>
        )}
        {catalog.error && (
          <InlineAlert tone="danger">
            <Content>
              <HStack gap="medium" align="center" wrap>
                <Text>{catalog.error.message}</Text>
                <Button onPress={() => void catalog.refetch()}>Retry</Button>
              </HStack>
            </Content>
          </InlineAlert>
        )}
        {catalog.data && (
          <>
            {catalog.data.filings.length === 0 && <EmptyState title="No filings found" />}
            {catalog.data.filings.map((filing) => {
              const rate = filing.rateImpact?.overallRateImpactPercent;
              const title = filing.productName || filing.sourceReference;
              return (
                <Surface key={filing.id} border="solid" shape="rounded" padding="medium">
                  <HStack gap="medium" align="center" wrap>
                    <VStack gap="small">
                      <Text>{title}</Text>
                      <Text variant="footnote" tone="secondary">
                        {[
                          filing.companyName,
                          filing.sourceReference,
                          filing.state,
                          filing.submissionDate,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      <Text variant="footnote" tone="secondary">
                        {[filing.typeOfInsurance, filing.filingType, filing.sourceStatus]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </VStack>
                    <Spacer />
                    {typeof rate === 'number' && (
                      <Text>
                        {rate > 0 ? '+' : ''}
                        {rate}% requested
                      </Text>
                    )}
                    {filing.webUrl?.startsWith('https://') && (
                      <Link href={filing.webUrl} target="_blank" variant="plain">
                        View filing
                      </Link>
                    )}
                  </HStack>
                </Surface>
              );
            })}
            {(cursors.length > 0 || catalog.data.nextCursor) && (
              <HStack gap="small" align="center">
                <Button
                  isDisabled={cursors.length === 0}
                  onPress={() => setCursors(cursors.slice(0, -1))}
                >
                  Previous
                </Button>
                <Text tone="secondary">Page {cursors.length + 1}</Text>
                <Button
                  isDisabled={!catalog.data.nextCursor}
                  onPress={() => {
                    const next = catalog.data.nextCursor;
                    if (next) setCursors([...cursors, next]);
                  }}
                >
                  Next
                </Button>
              </HStack>
            )}
          </>
        )}
      </VStack>
    </Surface>
  );
}
