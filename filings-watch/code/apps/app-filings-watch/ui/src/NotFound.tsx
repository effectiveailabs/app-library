import { Content, EmptyState, Link, Page, VStack } from '@effectiveailabs/design-system';

/** The page for an address no route matches; `router.tsx` makes it the router's not-found page. */
export function NotFound() {
  return (
    <Page label="Page not found">
      <Content>
        <VStack padding="large">
          <EmptyState title="Page not found" description="Nothing in this app is at this address.">
            <Link href="/">Go to the home page</Link>
          </EmptyState>
        </VStack>
      </Content>
    </Page>
  );
}
