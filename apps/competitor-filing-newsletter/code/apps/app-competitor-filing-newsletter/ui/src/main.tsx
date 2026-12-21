import { AppBridgeProvider } from '@effectiveai/app-sdk/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@effectiveai/ui/fonts.css';
import './index.css';
import { ErrorBoundary } from './ErrorBoundary';
import { AppAuthGate } from './lib/appAuth';
import { router } from './router';

// AppBridgeProvider connects the iframe ↔ host bridge on mount.
// This enables navigation sync (prod + dev), and in dev mode:
// source-location annotations, mount observer, and HMR notifier.
//
// Routes live in `./router.tsx`. To add a page, edit that file — see
// README → "Adding more routes".

const queryClient = new QueryClient();

// biome-ignore lint/style/noNonNullAssertion: root element guaranteed by index.html
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppBridgeProvider>
      <AppAuthGate>
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>
            <RouterProvider router={router} />
          </ErrorBoundary>
        </QueryClientProvider>
      </AppAuthGate>
    </AppBridgeProvider>
  </React.StrictMode>,
);
