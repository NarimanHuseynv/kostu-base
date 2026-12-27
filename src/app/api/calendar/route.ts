// Takvim aboneliği: Google, Apple ve Outlook bu adresi düzenli aralıklarla okur; yeni ve iptal edilen etkinlikler kendiliğinden yansır.
// Yalnızca herkese açık etkinlikler verilir, kişisel veri yoktur. ?club= kulübün kısa adı veya numarasıdır.
import { toIcs } from "../../lib/calendar";
import { isCalledOff } from "../../lib/constants";
import { SITE_URL, getPublicData } from "../../lib/public-data";

export async function GET(request: Request) {
  const want = new URL(request.url).searchParams.get("club");
  const { clubs = [], events = [] } = await getPublicData();
  const club = clubs.find((c) => want && (c.slug === want || String(c.id) === want));
  if (want && !club) return Response.json({ error: "Kulüp bulunamadı." }, { status: 404 });
  const since = Date.now() - 60 * 864e5;
  const list = events.filter((e) => (e.status === "APPROVED" || isCalledOff(e)) && (!club || e.club_id === club.id) && new Date(e.end_time).getTime() > since);
  const body = toIcs(list, (id) => clubs.find((c) => c.id === id)?.name ?? "", SITE_URL, club ? `${club.name} · KOSTÜ` : "KOSTÜ Etkinlikleri");
  return new Response(body, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="kostu-etkinlikler.ics"', "Cache-Control": "public, max-age=900" },
  });
}
