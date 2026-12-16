import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('keeps mock state, fixture records and simulated actions outside the connected design graph', () => {
  const entry = resolve('apps/admin/src/review/DevelopmentWorkspace.tsx');
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    expect(file.replaceAll('\\', '/')).not.toContain('/mock-workspace/');
    expect(file.replaceAll('\\', '/')).not.toContain('/admin/dev/');
    const source = readFileSync(file, 'utf8');
    expect(source).not.toMatch(/\b(MockProvider|useMock|createPreviewController)\b/);
    for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g)) {
      const base = resolve(dirname(file), match[1]!);
      const target = [base, base + '.ts', base + '.tsx', base + '.mts'].find((path) =>
        existsSync(path),
      );
      if (target && /\.(ts|tsx|mts)$/.test(target)) visit(target);
    }
  };
  visit(entry);
  expect(seen.size).toBeGreaterThan(20);
});
