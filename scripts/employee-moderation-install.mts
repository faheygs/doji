import assert from 'node:assert/strict';

/** Preserve PostgreSQL dollar quoting when inserting transaction guards. */
export function guardModerationInstall(source: string, guard: string, rollback = false) {
  assert.equal(source.split('begin;').length, 2, 'Expected one transaction start');
  assert.equal(source.split('commit;').length, 2, 'Expected one transaction end');
  return source.replace('begin;', () => 'begin;\n' + guard)
    .replace('commit;', () => guard + (rollback ? '\nrollback;' : '\ncommit;'));
}
