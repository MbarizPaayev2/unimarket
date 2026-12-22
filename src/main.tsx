import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Auto-reload once if a stale open tab tries to fetch an old hashed route chunk after a new deploy.
const CHUNK_RELOAD_KEY = 'unimarket_chunk_reloaded';
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      event.preventDefault();
      window.location.reload();
    }
  } catch {
    // ignore storage restrictions
  }
});

// Clear the one-shot reload guard after the app boots cleanly.
try {
  sessionStorage.removeItem(CHUNK_RELOAD_KEY);
} catch {
  // ignore storage restrictions
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
