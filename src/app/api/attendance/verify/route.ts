// UC-3: QR yoklama doğrulama ucu. İmza, süre ve kayıt denetimi veritabanındaki
// verify_attendance fonksiyonunda, kullanıcının kendi oturumuyla yapılır.
import { userClient } from "../../../lib/server";

export async function POST(request: Request) {
  const client = userClient(request);
  if (!client) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  if (typeof body?.token !== "string" || body.token.length > 200) {
    return Response.json({ error: "Geçersiz istek." }, { status: 400 });
  }
  const { data, error } = await client.rpc("verify_attendance", { p_token: body.token });
  if (error) {
    return Response.json({ error: error.message, code: error.code === "P0410" ? "TOKEN_EXPIRED" : error.code }, { status: 400 });
  }
  return Response.json(data);
}
