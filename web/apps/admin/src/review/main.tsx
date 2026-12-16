import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DojiWorkspaceTheme } from '@doji/ui/workspace-theme';
import { AuthenticatedReview } from './AuthenticatedReview';

const root = document.getElementById('root');
if (!root) throw Error('Missing application root');
createRoot(root).render(<StrictMode><DojiWorkspaceTheme mode="dark">
  <AuthenticatedReview config={window.DOJI_REACT_ADMIN_CONFIG} />
</DojiWorkspaceTheme></StrictMode>);
