import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { DevelopmentDesign } from './DevelopmentDesign';

// Separate document and React tree: preview personas never authorize live requests.
if (
  !import.meta.env.DEV ||
  import.meta.env.MODE !== 'staging-local' ||
  location.origin !== 'http://127.0.0.1:4313'
)
  throw Error('Design preview is only available on the local Dev server.');
const root = document.getElementById('root');
if (!root) throw Error('Missing preview root');
createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <DevelopmentDesign />
    </HashRouter>
  </StrictMode>,
);
