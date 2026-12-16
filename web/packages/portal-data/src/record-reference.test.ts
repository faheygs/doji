import { expect, it } from 'vitest';
import { recordReference } from '../../../../website/admin-portal/record-reference.mts';

it('accepts server references without converting them into command identities', () => {
  for (const [kind, prefix] of Object.entries({
    report: 'RPT',
    appeal: 'APL',
    suggestion: 'DJ',
    business_application: 'BIZ',
    external_intake: 'SAFE',
    business_privacy: 'PRV',
  })) {
    expect(recordReference(prefix + '-0042', kind as Parameters<typeof recordReference>[1])).toBe(
      prefix + '-0042',
    );
  }
  expect(recordReference('RPT-10000', 'report')).toBe('RPT-10000');
  expect(recordReference(undefined, 'report')).toBeUndefined();
  expect(recordReference(null, 'report')).toBeUndefined();
});
it('rejects wrong kinds and malformed server references rather than inventing a label', () => {
  for (const value of ['DJ-0042', 'RPT-0000', 'RPT-4', 'RPT--0042', 'RPT-0042 extra', 42, {}]) {
    expect(() => recordReference(value, 'report')).toThrow(
      'Record reference could not be verified',
    );
  }
});
