/** Maps Supabase Auth errors to short, user-facing copy. */
export function formatAuthError(error: unknown, action: 'signIn' | 'signUp' | 'passwordReset' = 'signIn'): string {
  const fallback = () => action === 'passwordReset'
    ? 'We couldn’t confirm your reset email was sent. Check your inbox before requesting another.'
    : action === 'signUp' ? 'We couldn’t confirm your account was created. Try signing in before creating it again.'
      : 'Couldn’t sign in. Please try again. If this continues, contact support.';
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = String((error as { message?: string }).message ?? '').trim();
    if (!msg) return fallback();

    const lower = msg.toLowerCase();
    if (/timed?\s*out|took too long/.test(lower)) return action === 'signIn'
      ? 'Sign-in took too long. Please try again. You don’t need to reset your password.' : fallback();
    if (lower.includes('email') && lower.includes('confirm')) {
      return 'Check your email and confirm your account, then try again.';
    }
    if (
      lower.includes('email') &&
      (lower.includes('disabled') ||
        lower.includes('provider') ||
        lower.includes('not enabled') ||
        lower.includes('signups'))
    ) {
      return 'Email sign-in is temporarily unavailable. Please try again later.';
    }
    if (lower.includes('invalid') && lower.includes('email')) {
      return 'Invalid email address.';
    }
    if (
      lower.includes('invalid login') ||
      lower.includes('invalid credentials') ||
      (lower.includes('email') && lower.includes('password'))
    ) {
      return 'Wrong email or password.';
    }
    if (lower.includes('user already registered') || lower.includes('already been registered')) {
      return 'An account with this email already exists. Try signing in.';
    }
    if (lower.includes('rate limit') || lower.includes('too many')) {
      return 'Too many attempts. Wait a moment and try again.';
    }
    if (lower.includes('network') || lower.includes('fetch')) {
      return action === 'signIn' ? 'Could not connect to Doji. Check your connection and try again.' : fallback();
    }
    return fallback();
  }
  return fallback();
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
