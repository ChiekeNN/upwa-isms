import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client for a small number of privileged server actions (family
 * invitations). It is never imported into a client component and never returned
 * to the browser.
 *
 * Returns null when the key is absent so callers can fail closed with a clear
 * message instead of silently weakening the rules.
 */
export function createAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isAdminConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
