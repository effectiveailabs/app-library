import { AppBridgeProvider } from '@effectiveai/app-sdk/client';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { CUSTOMER } from './customer';
import { ErrorBoundary } from './ErrorBoundary';
import { AppAuthGate } from './lib/appAuth';
import './index.css';

document.title = CUSTOMER.name;

if (matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.add('dark');

// biome-ignore lint/style/noNonNullAssertion: root element guaranteed by index.html
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppBridgeProvider>
      <AppAuthGate>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </AppAuthGate>
    </AppBridgeProvider>
  </React.StrictMode>,
);
