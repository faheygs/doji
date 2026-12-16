import { forwardRef, useCallback } from 'react';
import {
  Link as RouterLink,
  useNavigate as useRouterNavigate,
  type LinkProps,
  type NavigateOptions,
  type To,
} from 'react-router-dom';
import { useMock } from './state';
import { workspacePath } from './workspaces';

// Scope mock destinations without replacing native links or MUI interaction behavior.
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function WorkspaceLink(props, ref) {
  const { workspace } = useMock();
  const to = typeof props.to === 'string' ? workspacePath(props.to, workspace) : props.to;
  return <RouterLink {...props} to={to} ref={ref} />;
});
export function useNavigate() {
  const navigate = useRouterNavigate();
  const { workspace } = useMock();
  return useCallback(
    (to: To, options?: NavigateOptions) =>
      navigate(typeof to === 'string' ? workspacePath(to, workspace) : to, options),
    [navigate, workspace],
  );
}
