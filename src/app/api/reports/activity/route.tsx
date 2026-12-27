// FG-16: SKS dönem sonu infografik faaliyet karnesi (sunucu tarafında PDF)
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { academicTerm, fmtDate } from "../../../lib/constants";
import { PdfFoot, PdfHead, pdfResponse, pdfStyles as s } from "../../../lib/pdf";
import { userClient } from "../../../lib/server";
import type { Club, EventItem, EventStat, Reservation, Venue } from "../../../lib/types";

/** PostgREST'in 1000 satır sınırına takılmadan bütün satırları okur */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < 1000) return out;
  }
}
const hours = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 36e5;

const saat = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export async function GET(request: Request) {
  const db = userClient(request);
  if (!db) return Response.json({ error: "Oturum gerekli." }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const term = q.get("term") ?? academicTerm();
  if (term !== "all" && !/^\d{4}-\d{4} (Güz|Bahar)$/.test(term)) return Response.json({ error: "Geçersiz dönem." }, { status: 400 });
  const clubId = q.get("club") ? Number(q.get("club")) : null;
  if (clubId !== null && !Number.isInteger(clubId)) return Response.json({ error: "Geçersiz kulüp." }, { status: 400 });
  // Tüm kulüplerin raporu SKS'ye; tek kulüp raporu o kulübün yönetimine ve danışmanına da açıktır
  const can = async (fn: string, args = {}) => (await db.rpc(fn, args)).data === true;
  if (!(await can("is_sks")) && !(clubId !== null && ((await can("is_club_lead", { p_club_id: clubId })) || (await can("is_advisor_of", { p_club_id: clubId }))))) {
    return Response.json({ error: "Bu raporu görme yetkiniz yok." }, { status: 403 });
  }
  const inTerm = (iso: string) => term === "all" || academicTerm(new Date(iso)) === term;

  let clubs: Club[], events: EventItem[], allStats: EventStat[], res: Reservation[], venues: Venue[];
  try {
    [clubs, events, allStats, res, venues] = await Promise.all([
      all<Club>((x, y) => db.from("clubs").select("*").in("status", ["ACTIVE", "CLOSED"]).order("name").range(x, y)),
      all<EventItem>((x, y) => db.from("events").select("*").eq("status", "APPROVED").order("start_time").order("id").range(x, y)),
      all<EventStat>((x, y) => db.from("event_stats").select("*").order("event_id").range(x, y)),
      all<Reservation>((x, y) => db.from("reservations").select("*").eq("status", "APPROVED").order("id").range(x, y)),
      all<Venue>((x, y) => db.from("venues").select("*").order("name").range(x, y)),
    ]);
  } catch (e) {
    return Response.json({ error: "Rapor verisi okunamadı: " + (e as Error).message }, { status: 500 });
  }
  const mine = (id: number) => clubId === null || id === clubId;
  events = events.filter((e) => mine(e.club_id) && inTerm(e.start_time));
  res = res.filter((r) => mine(r.club_id) && inTerm(r.start_time));
  // Pasif kulüp, seçilen dönemde faaliyeti varsa raporda kalır
  clubs = clubs.filter((x) => mine(x.id) && (x.status === "ACTIVE" || events.some((e) => e.club_id === x.id)));
  if (clubId !== null && clubs.length === 0) return Response.json({ error: "Kulüp bulunamadı." }, { status: 404 });
  const stats = new Map(allStats.map((x) => [x.event_id, x]));

  const perClub = clubs.map((c) => {
    const evs = events.filter((e) => e.club_id === c.id);
    return {
      name: c.name,
      events: evs.length,
      joined: evs.reduce((a, e) => a + (stats.get(e.id)?.confirmed_count ?? 0), 0),
      attended: evs.reduce((a, e) => a + (stats.get(e.id)?.attended_count ?? 0), 0),
      hours: res.filter((r) => r.club_id === c.id).reduce((a, r) => a + hours(r.start_time, r.end_time), 0),
    };
  });
  const sum = (k: "events" | "joined" | "attended") => perClub.reduce((a, c) => a + c[k], 0);
  const venueUse = venues.map((v) => ({
    name: v.name,
    h: res.filter((r) => r.venue_id === v.id).reduce((a, r) => a + hours(r.start_time, r.end_time), 0),
  }));
  const totalHours = venueUse.reduce((a, v) => a + v.h, 0);
  const w = { club: { flex: 3 }, n: { flex: 1, textAlign: "right" as const } };

  return pdfResponse(
    <Document title="KOSTÜ Base Faaliyet Karnesi" language="tr">
      <Page size="A4" style={s.page}>
        <PdfHead
          title={clubId === null ? "Dönem Faaliyet Karnesi" : `${clubs[0].name} Faaliyet Karnesi`}
          sub={`${term === "all" ? "Tüm dönemler" : term} · Rapor tarihi ${fmtDate(new Date().toISOString())}`}
        />
        <View style={s.cards}>
          {(
            [
              ["Kulüp", clubs.length],
              ["Onaylı etkinlik", sum("events")],
              ["Asil katılımcı", sum("joined")],
              ["Yoklama verilen", sum("attended")],
            ] as const
          ).map(([l, n]) => (
            <View key={l} style={s.card}>
              <Text style={s.num}>{n}</Text>
              <Text style={s.muted}>{l}</Text>
            </View>
          ))}
        </View>

        <Text style={s.h2}>Kulüplere göre faaliyet</Text>
        <View style={[s.row, s.th]}>
          <Text style={w.club}>Kulüp</Text>
          <Text style={w.n}>Etkinlik</Text>
          <Text style={w.n}>Katılımcı</Text>
          <Text style={w.n}>Yoklama</Text>
          <Text style={w.n}>Salon (saat)</Text>
        </View>
        {perClub.map((c) => (
          <View key={c.name} style={s.row} wrap={false}>
            <Text style={w.club}>{c.name}</Text>
            <Text style={w.n}>{c.events}</Text>
            <Text style={w.n}>{c.joined}</Text>
            <Text style={w.n}>{c.attended}</Text>
            <Text style={w.n}>{saat(c.hours)}</Text>
          </View>
        ))}

        <Text style={s.h2}>Salon kullanım oranları (toplam tahsis saatine göre)</Text>
        {venueUse.map((v) => {
          const pct = totalHours ? Math.round((v.h / totalHours) * 100) : 0;
          return (
            <View key={v.name} style={[s.row, { alignItems: "center" }]} wrap={false}>
              <Text style={{ width: 170 }}>{v.name}</Text>
              <View style={s.track}>
                <View style={[s.fill, { width: `${pct}%` }]} />
              </View>
              <Text style={{ width: 80, textAlign: "right" }}>
                {saat(v.h)} saat · %{pct}
              </Text>
            </View>
          );
        })}

        <Text style={s.h2}>Onaylı faaliyetler</Text>
        <View style={[s.row, s.th]}>
          <Text style={{ width: 85 }}>Tarih</Text>
          <Text style={w.club}>Etkinlik</Text>
          <Text style={{ flex: 2 }}>Kulüp</Text>
          <Text style={w.n}>Yoklama</Text>
        </View>
        {events.map((e) => (
          <View key={e.id} style={s.row} wrap={false}>
            <Text style={{ width: 85 }}>{fmtDate(e.start_time)}</Text>
            <Text style={w.club}>{e.title}</Text>
            <Text style={{ flex: 2 }}>{clubs.find((c) => c.id === e.club_id)?.name ?? "Pasif kulüp"}</Text>
            <Text style={w.n}>
              {stats.get(e.id)?.attended_count ?? 0}/{stats.get(e.id)?.confirmed_count ?? 0}
            </Text>
          </View>
        ))}
        {events.length === 0 && <Text style={s.muted}>Bu dönemde onaylı faaliyet yok.</Text>}
        <PdfFoot />
      </Page>
    </Document>,
    "KOSTU-Faaliyet-Karnesi.pdf",
  );
}
