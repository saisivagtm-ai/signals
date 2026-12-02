// DEMO BUILD: there is no login and no backend. Auth is permanently disabled and the app reads
// only the static, fictional JSON files in /data.
import type { SupabaseClient } from "@supabase/supabase-js";

export const AUTH_ENABLED = false;
export const supabase: SupabaseClient | null = null;

export async function authHeaders(base: Record<string, string> = {}): Promise<Record<string, string>> {
  return base;
}
