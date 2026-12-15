import { createClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from '@/lib/utils';

/**
 * Stateless, cookie-less Supabase Auth client for customer OTP verification.
 * Uses persistSession: false and implicit flow so customer email verification:
 *  - Never touches or logs out an administrator's /admin session cookies.
 *  - Works across devices/browsers when a customer clicks a Supabase verification link.
 */
export function createStatelessSupabaseClient() {
  const { url, key } = getSupabasePublicConfig();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: 'implicit',
    },
  });
}

/**
 * Per-request Supabase client bound to a verified Supabase Auth access token.
 * PostgREST cryptographically validates the JWT signature and sets auth.uid()
 * inside PostgreSQL SECURITY DEFINER RPCs.
 */
export function createVerifiedUserSupabaseClient(accessToken: string) {
  const { url, key } = getSupabasePublicConfig();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}
