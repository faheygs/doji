import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isRemovalReplyDocument, stagingRemovalSiteKey } from './removal-reply-entry';

it('admits only the explicit local requester document, without changing employee routes', () => {
  expect(isRemovalReplyDocument('/removal-reply.html')).toBe(true);
  for (const path of ['/', '/auth/start', '/workspace-preview.html', '/removal-reply.html/'])
    expect(isRemovalReplyDocument(path)).toBe(false);
  expect(stagingRemovalSiteKey).toBe('0x4AAAAAAGicZEVEKlhs0n6i');
});

it('keeps requester startup separate from employee session creation and hosted entries', () => {
  const entry = readFileSync('apps/admin/dev/main.tsx', 'utf8');
  expect(entry).toContain("import.meta.env.MODE !== 'staging-local'");
  expect(entry).toMatch(
    /if \(isRemovalReplyDocument\(location.pathname\)\)[\s\S]*import\('\.\/removal-reply-main'\)[\s\S]*else\s*\{\s*const controller = createEmployeeSession/,
  );
  for (const path of ['apps/admin/src/main.tsx', 'apps/admin/src/connected/main.tsx'])
    expect(readFileSync(path, 'utf8')).not.toContain('removal-reply');
});
