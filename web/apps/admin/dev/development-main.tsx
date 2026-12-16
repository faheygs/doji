import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DojiTheme } from '@doji/ui/theme';
import { DevelopmentApp } from './DevelopmentApp';
import { developmentRequest, developmentTransport } from './development-transport';
import { localAdminOrigin } from './transport';

if (
  !import.meta.env.DEV ||
  import.meta.env.MODE !== 'staging-local' ||
  location.origin !== localAdminOrigin
)
  throw Error('Development personas are only available on the fixed loopback server.');
const root = document.getElementById('root');
if (!root) throw Error('Missing application root');
// Startup is not a refresh boundary: transport changes must replace the document,
// not re-create a React root or retain a controller with the previous transport.
createRoot(root).render(
  <StrictMode>
    <DojiTheme mode="dark" desktopWorkspace>
      <DevelopmentApp request={developmentRequest} transport={developmentTransport} />
    </DojiTheme>
  </StrictMode>,
);
