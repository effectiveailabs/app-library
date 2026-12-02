import {
  Button,
  Content,
  Heading,
  InlineAlert,
  Page,
  VStack,
} from '@effectiveailabs/design-system';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Shown when a page fails to render. The router shows it for an error in a
 * route (`defaultErrorComponent` in `router.tsx`), and `ErrorBoundary` for one
 * outside the router. The error itself goes to the console; people see what
 * to do next.
 */
export function ErrorScreen() {
  return (
    <Page label="Something went wrong" scroll="region">
      <Content>
        <VStack fill align="center" justify="center" padding="xLarge">
          <VStack width={448} gap="medium" align="center">
            <InlineAlert tone="danger">
              <Heading>Something went wrong</Heading>
              <Content>Reload the app to try again.</Content>
            </InlineAlert>
            <Button variant="filled" onPress={() => window.location.reload()}>
              Reload
            </Button>
          </VStack>
        </VStack>
      </Content>
    </Page>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    return this.state.error ? <ErrorScreen /> : this.props.children;
  }
}
