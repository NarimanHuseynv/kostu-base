// SRS 4.2 sekans diyagramı, 2. ve 3. adım: 20 saniyelik imzalı yoklama kodu.
// Yetki, onay ve saat denetimi veritabanındaki start_attendance fonksiyonundadır.
import { userClient } from "../../../lib/server";

export async function POST(request: Request) {
  const client = userClient(request);
  if (!client) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { event_id?: unknown } | null;
  if (!Number.isInteger(body?.event_id)) return Response.json({ error: "Geçersiz istek." }, { status: 400 });
  const { data, error } = await client.rpc("start_attendance", { p_event_id: body!.event_id });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json(data);
}
