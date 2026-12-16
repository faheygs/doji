export const employeeRecoverySql =
  'select portal_identity_private.employee_moderation_recovery_v1($1,$2,$3,$4,$5,$6,$7,$8::uuid,$9::uuid,$10,$11::jsonb) as result';
