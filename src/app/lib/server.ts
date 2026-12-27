import { createClient } from "@supabase/supabase-js";

/** İstekteki kullanıcı belirteciyle çalışan istemci: RLS aynen geçerlidir, servis anahtarı kullanılmaz. */
export function userClient(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
