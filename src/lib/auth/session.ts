import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type SessionSummary = {
  configured: boolean;
  user: { id: string; email: string | null } | null;
  roleCodes: string[];
};

/** Roles that are confined to their own linked records rather than a division. */
export const FAMILY_ROLE_CODES = ["PARENT_GUARDIAN", "STUDENT"] as const;

/**
 * Reads the signed-in identity and role codes on the server so a page can choose
 * the correct shell before any client code runs. School records are not queried
 * here; row-level security still governs everything after this point.
 */
export async function getSessionSummary(): Promise<SessionSummary> {
  if (!isSupabaseConfigured()) {
    return { configured: false, user: null, roleCodes: [] };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { configured: true, user: null, roleCodes: [] };

  const { data: assignments } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", user.id);

  const roleIds = (assignments ?? []).map((row) => row.role_id as string);
  let roleCodes: string[] = [];
  if (roleIds.length > 0) {
    const { data: roles } = await supabase.from("roles").select("code").in("id", roleIds);
    roleCodes = (roles ?? []).map((role) => role.code as string);
  }

  return {
    configured: true,
    user: { id: user.id, email: user.email ?? null },
    roleCodes,
  };
}

export function isFamilyOnlySession(roleCodes: string[]): boolean {
  return (
    roleCodes.length > 0 &&
    roleCodes.every((code) => (FAMILY_ROLE_CODES as readonly string[]).includes(code))
  );
}
