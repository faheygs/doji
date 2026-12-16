import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { MockProvider } from './state';
import { MockWorkspace } from './Workspace';

const root = document.getElementById('root');
if (!root) throw new Error('Missing preview root');
createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <MockProvider>
        <MockWorkspace />
      </MockProvider>
    </HashRouter>
  </StrictMode>,
);
