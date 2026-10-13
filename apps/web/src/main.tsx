import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/bricolage-grotesque/400.css';
import '@fontsource/bricolage-grotesque/500.css';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/tokens.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { getSession } from './session';

const host = document.getElementById('root');
if (host === null) throw new Error('Missing #root');

createRoot(host).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The app-switcher card: blurred while hidden, so a glance at the phone shows nothing of hers.
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('away', document.hidden);
});

// Offline is the normal case. Both registered after load so neither delays first paint;
// the anonymous session is identity for the gateway and nothing waits on it.
addEventListener('load', () => {
  if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('/sw.js');
  void getSession();
});
