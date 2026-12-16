const prefixes = {
  report: 'RPT',
  appeal: 'APL',
  suggestion: 'DJ',
  business_application: 'BIZ',
  external_intake: 'SAFE',
  business_privacy: 'PRV',
} as const;
/** Validate a server-owned label; never derive a reference from row position or UUID. */
export function recordReference(value: unknown, kind: keyof typeof prefixes): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !new RegExp(`^${prefixes[kind]}-[0-9]{4,19}$`).test(value) ||
    BigInt(value.slice(value.indexOf('-') + 1)) === 0n
  )
    throw Error('Record reference could not be verified.');
  return value;
}
