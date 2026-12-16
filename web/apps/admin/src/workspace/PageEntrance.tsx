import { useEffect, useRef, type PropsWithChildren } from 'react';
import { useLocation } from 'react-router-dom';
import { Box } from '@mui/material';

/** Animate the existing surface, not its identity: route motion must not reset form state. */
export function PageEntrance({ children }: PropsWithChildren) {
  const surface = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;
    // Keep text fully opaque throughout so it is readable even during the entrance.
    const animation = surface.current?.animate(
      [{ transform: 'translateY(10px)' }, { transform: 'translateY(0)' }],
      { duration: 320, easing: 'cubic-bezier(.2, 0, 0, 1)' },
    );
    const cancel = () => animation?.cancel();
    preference.addEventListener('change', cancel);
    return () => {
      cancel();
      preference.removeEventListener('change', cancel);
    };
  }, [pathname]);
  return (
    <Box ref={surface} className="doji-page-enter">
      {children}
    </Box>
  );
}
