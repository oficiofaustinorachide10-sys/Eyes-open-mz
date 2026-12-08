import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AudioProvider } from './audio/AudioContext';
import { GamePreferencesProvider } from './components/GamePreferencesContext';
import './index.css';

(window as unknown as { __SALA_BOOTED__?: boolean }).__SALA_BOOTED__ = true;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <AudioProvider>
        <GamePreferencesProvider>
          <App />
        </GamePreferencesProvider>
      </AudioProvider>
    </ErrorBoundary>
  </StrictMode>
);
