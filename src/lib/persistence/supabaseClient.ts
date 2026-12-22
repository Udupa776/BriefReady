import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = "";

export function getSupabaseServerClient(): SupabaseClient | null {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    return null;
  }

  const signature = `${env.supabaseUrl}::${env.supabaseServiceRoleKey.length}`;
  if (cachedClient && cachedKeySignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedKeySignature = signature;
  return cachedClient;
}
