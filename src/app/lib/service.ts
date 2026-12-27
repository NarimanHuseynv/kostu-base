import "server-only"; // tarayıcı koduna karışırsa derleme durur
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase Auth'un yönetici ucu (hesap açma, şifre atama). Servis anahtarı bütün RLS kurallarını aşar:
 * yalnızca /api/admin/users, veritabanı süper admin yetkisini onayladıktan sonra kullanır. Anahtar yoksa null döner.
 */
export function authAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin : null;
}
