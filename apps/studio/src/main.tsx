import './security/zod-sans-compilation';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@azimut/design-tokens/studio-theme.css';
import './theme.css';
import './components/ui/states.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
