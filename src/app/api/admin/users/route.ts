// FG-28: süper admin hesap açar (POST) ve başkasına yeni şifre verir (PATCH). Yetkiyi ve hedef hesabı önce veritabanı,
// çağıranın kendi oturumuyla denetler; servis anahtarı yalnızca bu denetimden geçen istekte kullanılır.
import { z } from "zod";
import { OUTDATED } from "../../../lib/constants";
import { accountSchema, passwordSchema } from "../../../lib/schemas";
import { userClient } from "../../../lib/server";
import { authAdmin } from "../../../lib/service";

const newPassword = z.object({ id: z.guid(), password: passwordSchema }); // uuid() demo hesaplarının 3333… kimliğini geçersiz sayar
const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Süper admin için iki istemci, ötekilere hata yanıtı döner */
async function open(request: Request) {
  const db = userClient(request);
  if (!db) return fail("Oturum gerekli.", 401);
  const { data: allowed, error } = await db.rpc("is_super");
  if (error) return error.code === "PGRST202" ? fail(OUTDATED, 503) : fail("Oturum gerekli.", 401);
  if (!allowed) return fail("Yalnızca süper admin.", 403);
  const auth = authAdmin();
  if (!auth) return fail("Hesap açmak ve şifre vermek için sunucuda Supabase servis anahtarı tanımlı olmalıdır (README, Kurulum).", 503);
  return { db, auth };
}

/** Supabase Auth hatasının okunur karşılığı; yanıta ve günlüğe kişisel bilgi yazılmaz */
function reason({ code, status }: { code?: string; status?: number }): string {
  if (status === 401 || status === 403) return "Sunucudaki Supabase servis anahtarı geçersiz. Supabase panelinden yeniden kopyalayın.";
  if (code === "weak_password") return "Bu şifre kolay tahmin edilir. Daha uzun veya karışık bir şifre seçin.";
  if (code === "email_exists") return "Bu e-posta veya öğrenci numarasıyla açılmış bir hesap var.";
  console.error("Hesap işlemi başarısız:", code ?? status);
  return "İşlem tamamlanamadı. Biraz sonra yeniden deneyin.";
}

export async function POST(request: Request) {
  const c = await open(request);
  if (c instanceof Response) return c;
  const p = accountSchema.safeParse(await request.json().catch(() => null)).data;
  if (!p) return fail("Geçersiz istek.");
  // Ad ve rol veritabanında bekler; hesap oluşurken tetikleyici tek kullanımlık anahtarla onları bulup profile yazar
  const { data: ticket, error } = await c.db.rpc("super_prepare_account", { p_email: p.email, p_full_name: p.full_name, p_role: p.role });
  if (error) return fail(error.message);
  const made = await c.auth.createUser({
    email: p.email,
    password: p.password,
    email_confirm: true,
    user_metadata: { full_name: p.full_name, ticket },
    app_metadata: { global_role: p.role },
  });
  return made.error ? fail(reason(made.error)) : Response.json({ id: made.data.user.id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const c = await open(request);
  if (c instanceof Response) return c;
  const p = newPassword.safeParse(await request.json().catch(() => null)).data;
  if (!p) return fail("Geçersiz istek.");
  const check = await c.db.rpc("super_password_reset", { p_user: p.id, p_done: false });
  if (check.error) return fail(check.error.message);
  const { error } = await c.auth.updateUserById(p.id, { password: p.password });
  if (error) return fail(reason(error));
  const done = await c.db.rpc("super_password_reset", { p_user: p.id, p_done: true }); // açık oturumlar kapanır, denetim kaydı yazılır
  return done.error ? fail(done.error.message, 500) : Response.json({ ok: true });
}
