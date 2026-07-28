import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN || '',
  integrations: [
    Sentry.browserTracingIntegration(),
    Sentry.replayIntegration(),
  ],
  tracesSampleRate: 1.0,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});

createRoot(document.getElementById('root')).render(
  <Sentry.ErrorBoundary fallback={<p>An error has occurred.</p>}>
    <App />
  </Sentry.ErrorBoundary>
)
