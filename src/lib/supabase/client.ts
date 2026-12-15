import { createBrowserClient } from '@supabase/ssr';
import { getSupabasePublicConfig } from '@/lib/utils';

export function createClient() {
  const { url, key } = getSupabasePublicConfig();
  return createBrowserClient(url, key);
}
