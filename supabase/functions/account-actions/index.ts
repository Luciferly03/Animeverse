import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://animeverse.aclclouds.online",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { action, username, password } = await req.json();

    if (action === "username-login") {
      const clean = String(username || "").trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(clean) || typeof password !== "string" || !password) {
        return json({ error: "Enter a valid username and password." }, 400);
      }
      const { data: profile, error: profileError } = await admin
        .from("profiles").select("id").eq("username", clean).maybeSingle();
      if (profileError || !profile) return json({ error: "Incorrect username or password." }, 401);
      const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.id);
      const email = userData.user?.email;
      if (userError || !email) return json({ error: "Incorrect username or password." }, 401);
      const publicClient = createClient(url, anonKey, { auth: { persistSession: false } });
      const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
      if (error || !data.session) return json({ error: "Incorrect username or password." }, 401);
      return json({ session: data.session });
    }

    if (action === "delete-account") {
      const auth = req.headers.get("Authorization") || "";
      const token = auth.replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "Sign in again before deleting your account." }, 401);
      const { data: userData, error: userError } = await admin.auth.getUser(token);
      if (userError || !userData.user) return json({ error: "Your session expired. Sign in again." }, 401);
      const userId = userData.user.id;

      // Remove the user's avatar objects before deleting the auth user.
      const { data: files } = await admin.storage.from("avatars").list(userId, { limit: 100 });
      if (files?.length) {
        await admin.storage.from("avatars").remove(files.map((file) => userId + "/" + file.name));
      }
      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) return json({ error: "Account deletion failed. Please try again." }, 500);
      return json({ success: true });
    }

    return json({ error: "Unknown account action." }, 400);
  } catch (_error) {
    return json({ error: "Could not complete the account request." }, 500);
  }
});
