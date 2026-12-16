import { useEffect, useRef, useState } from 'react';
import { Alert, Box } from '@mui/material';

type Turnstile = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};
const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
let loading: Promise<void> | undefined;
function load() {
  return (loading ??= new Promise<void>((resolve, reject) => {
    if (api()) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(Error('Security check unavailable.'));
    };
    document.head.append(script);
  }));
}
export function RemovalSecurityCheck({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken(token: string): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true,
      widget: string | undefined;
    void load()
      .then(() => {
        if (!active || !host.current) return;
        if (!api()) throw Error('Security check unavailable.');
        widget = api()!.render(host.current, {
          sitekey: siteKey,
          action: 'safety_removal',
          theme: 'dark',
          callback: (token: string) => {
            if (active) {
              setError('');
              onToken(token);
            }
          },
          'expired-callback': () => {
            if (active) onToken('');
          },
          'error-callback': () => {
            if (active) {
              onToken('');
              setError(
                'Security check unavailable. Reload this page before entering your receipt.',
              );
            }
          },
        });
      })
      .catch(() => {
        if (active)
          setError('Security check unavailable. Reload this page before entering your receipt.');
      });
    return () => {
      active = false;
      if (widget !== undefined) api()?.remove(widget);
    };
  }, [siteKey, onToken]);
  return (
    <>
      <Box ref={host} />
      {error && <Alert severity="error">{error}</Alert>}
    </>
  );
}
