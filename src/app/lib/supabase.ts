import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/**
 * E-postadaki şifre yenileme bağlantısıyla mı gelindi? İstemci adresteki bilgiyi silmeden önce okunur.
 * "expired": bağlantının süresi dolmuş veya daha önce kullanılmış.
 */
const hash = typeof window === "undefined" ? "" : window.location.hash;
export const recovery: "open" | "expired" | null = /[#&]type=recovery/.test(hash) ? "open" : /error_code=otp_expired/.test(hash) ? "expired" : null;

export const supabase = createClient(supabaseUrl, supabaseKey);
