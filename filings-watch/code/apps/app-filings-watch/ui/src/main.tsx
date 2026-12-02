import { AppBridgeProvider } from '@effectiveai/app-sdk/client';
import { ThemeScope } from '@effectiveailabs/design-system';
import * as stylex from '@stylexjs/stylex';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/geist';
import './index.css';
import { ErrorBoundary } from './ErrorBoundary';
import { AppAuthGate } from './lib/appAuth';
import { router } from './router';
import { filingsTheme } from './theme';

// AppBridgeProvider connects the iframe ↔ host bridge on mount.
// This enables navigation sync (prod + dev), and in dev mode:
// source-location annotations, mount observer, and HMR notifier.
//
// ThemeScope applies the app theme to the design system controls.
// This workspace uses a light editorial palette. ThemeScope still adapts
// controls to the system's forced colors and contrast preferences.
//
// Routes live in `./router.tsx`; to add a page, edit that file. Its root
// route wraps every page in the design system's app shell and connects the
// design system's links to the router, so `<Link href="/page">` changes page
// without reloading the app.

const queryClient = new QueryClient();

const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', height: '100dvh' },
});

function Root() {
  return (
    <ThemeScope theme={filingsTheme} colorScheme="light">
      <div {...stylex.props(styles.root)}>
        <AppAuthGate>
          <QueryClientProvider client={queryClient}>
            <ErrorBoundary>
              <RouterProvider router={router} />
            </ErrorBoundary>
          </QueryClientProvider>
        </AppAuthGate>
      </div>
    </ThemeScope>
  );
}

// biome-ignore lint/style/noNonNullAssertion: root element guaranteed by index.html
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppBridgeProvider>
      <Root />
    </AppBridgeProvider>
  </React.StrictMode>,
);
