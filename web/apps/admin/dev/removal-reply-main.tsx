import { createRoot } from 'react-dom/client';
import { DojiTheme } from '@doji/ui/theme';
import { DevelopmentRemovalReply } from './DevelopmentRemovalReply';
import { localAdminOrigin } from './transport';
import { stagingRemovalSiteKey } from './removal-reply-entry';

declare const __DOJI_STAGING_SAFETY_SITE_KEY__: string;
if (!import.meta.env.DEV || location.origin !== localAdminOrigin)
  throw Error('Local Staging only.');
createRoot(document.getElementById('root')!).render(
  <DojiTheme>
    <DevelopmentRemovalReply
      siteKey={
        typeof __DOJI_STAGING_SAFETY_SITE_KEY__ === 'string'
          ? __DOJI_STAGING_SAFETY_SITE_KEY__
          : stagingRemovalSiteKey
      }
    />
  </DojiTheme>,
);
