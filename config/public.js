export function publicConfig(env, mode) {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL || "";
  const publishableKey =
    env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || "";
  if (publishableKey.startsWith("sb_secret_"))
    throw new Error(
      "Use a Supabase publishable key, never a secret key, in browser configuration.",
    );
  if (publishableKey.split(".").length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(publishableKey.split(".")[1], "base64url").toString(),
      );
      if (payload.role !== "anon") throw Error();
    } catch {
      throw new Error("A legacy Supabase browser key must have the anon role.");
    }
  }
  if (supabaseUrl && new URL(supabaseUrl).protocol !== "https:")
    throw new Error("Supabase URL must use HTTPS.");
  return { supabaseUrl, publishableKey, demoEnabled: mode !== "production" };
}
