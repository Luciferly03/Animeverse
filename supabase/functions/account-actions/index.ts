import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://animeverse.aclclouds.online",
  "https://www.animeverse.aclclouds.online",
  "https://pr-86-otp-hotfix.animeverse-7jz.pages.dev",
  "https://feat-auth-onboarding-experience-animeverse.animeeverse.workers.dev",
  "https://animeverse-git-feat-auth-onboarding-experience-luciferly03.vercel.app",
]);
const corsHeaders = (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  return {
    ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });

  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !serviceKey || !anonKey) {
      return json({ error: "Account services are temporarily unavailable." }, 500);
    }

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json();
    const { action, username, password } = body ?? {};

    if (action === "username-login") {
      const clean = String(username || "").trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(clean) || typeof password !== "string" || !password) {
        return json({ error: "Incorrect username or password." }, 401);
      }

      const { data: profile, error: profileError } = await admin
        .from("profiles").select("id").eq("username", clean).maybeSingle();
      if (profileError || !profile) return json({ error: "Incorrect username or password." }, 401);

      const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.id);
      const email = userData?.user?.email;
      if (userError || !email) return json({ error: "Incorrect username or password." }, 401);

      const publicClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
      if (error || !data.session) return json({ error: "Incorrect username or password." }, 401);
      return json({ session: data.session });
    }

    if (action === "delete-account") {
      const authorization = req.headers.get("Authorization") || "";
      const match = authorization.match(/^Bearer\s+(.+)$/i);
      const token = match?.[1]?.trim();
      if (!token) return json({ error: "Sign in again before deleting your account." }, 401);

      // Validate the caller's access token with Supabase Auth before using admin privileges.
      const { data: userData, error: userError } = await admin.auth.getUser(token);
      if (userError || !userData?.user?.id) {
        return json({ error: "Your session expired. Sign in again." }, 401);
      }
      const userId = userData.user.id;
      const bucket = admin.storage.from("avatars");
      const paths: string[] = [];

      // Recursively collect this user's files, including nested folders and pages.
      const collectFiles = async (prefix: string, depth = 0): Promise<void> => {
        if (depth > 10) throw new Error("Avatar folder nesting limit exceeded.");
        let offset = 0;
        const folders: string[] = [];
        while (true) {
          const { data: entries, error: listError } = await bucket.list(prefix, {
            limit: 100,
            offset,
            sortBy: { column: "name", order: "asc" },
          });
          if (listError) throw new Error("Could not inspect avatar storage.");
          const page = entries || [];
          for (const entry of page) {
            if (entry.id) {
              paths.push(prefix + "/" + entry.name);
            } else if (entry.name && entry.name !== "." && entry.name !== "..") {
              folders.push(prefix + "/" + entry.name);
            }
          }
          if (page.length < 100) break;
          offset += page.length;
        }
        for (const folder of folders) await collectFiles(folder, depth + 1);
      };

      try {
        await collectFiles(userId);
      } catch (_storageListError) {
        return json({ error: "Could not safely prepare your account files for deletion. Your account was not deleted; please try again." }, 500);
      }

      // Remove in batches. Do not delete the Auth user if storage cleanup fails.
      for (let i = 0; i < paths.length; i += 100) {
        const { error: removeError } = await bucket.remove(paths.slice(i, i + 100));
        if (removeError) {
          return json({ error: "Could not remove your profile images. Your account was not deleted; please try again." }, 500);
        }
      }

      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) return json({ error: "Account deletion failed. Your account may still be active; please sign in and try again." }, 500);
      return json({ success: true });
    }

    return json({ error: "Unknown account action." }, 400);
  } catch (_error) {
    return json({ error: "Could not complete the account request." }, 500);
  }
});
