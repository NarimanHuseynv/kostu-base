// Etkinlik sonuç bildirimi (Öğrenci Kulüpleri Yönergesi m.7, EK-6). Kimin görebileceğini RLS belirler.
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { REPORT_STATUS, fmtDate, fmtDateTime, fmtRange } from "../../../lib/constants";
import { PdfFacts, PdfFoot, PdfHead, PdfSign, pdfResponse, pdfStyles as s } from "../../../lib/pdf";
import { userClient } from "../../../lib/server";
import type { EventItem, EventReport } from "../../../lib/types";

export async function GET(request: Request) {
  const db = userClient(request);
  if (!db) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Geçersiz istek." }, { status: 400 });

  const [report, event] = await Promise.all([db.from("event_reports").select("*").eq("event_id", id).maybeSingle(), db.from("events").select("*").eq("id", id).maybeSingle()]);
  const r = report.data as EventReport | null;
  const e = event.data as EventItem | null;
  if (!r || !e) return Response.json({ error: "Sonuç bildirimi bulunamadı." }, { status: 404 });
  const [club, who, stat] = await Promise.all([
    db.from("clubs").select("name, advisor_name").eq("id", e.club_id).maybeSingle(),
    db
      .from("public_profiles")
      .select("full_name")
      .eq("id", r.submitted_by ?? "00000000-0000-0000-0000-000000000000")
      .maybeSingle(),
    db.from("event_stats").select("confirmed_count, attended_count").eq("event_id", id).maybeSingle(),
  ]);
  const money = r.cash_income.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const block = (title: string, text: string | null) => (
    <View>
      <Text style={s.h2}>{title}</Text>
      <Text style={{ lineHeight: 1.5 }}>{text || "Yok"}</Text>
    </View>
  );
  return pdfResponse(
    <Document title="Etkinlik Sonuç Bildirimi" language="tr">
      <Page size="A4" style={s.page}>
        <PdfHead title="Etkinlik Sonuç Bildirimi" sub={`Öğrenci Kulüpleri Yönergesi EK-6 · ${fmtDate(r.submitted_at)}`} />
        <PdfFacts
          rows={[
            ["Kulüp", club.data?.name],
            ["Akademik danışman", club.data?.advisor_name],
            ["Etkinlik", e.title],
            ["Tür", `${e.category} · ${e.mode}`],
            ["Tarih ve saat", fmtRange(e.start_time, e.end_time)],
            ["Yer", e.location],
            ["Bildirimi veren", who.data?.full_name],
            ["Durum", `${REPORT_STATUS[r.status].label}${r.reviewed_at ? ` · ${fmtDateTime(r.reviewed_at)}` : ""}`],
          ]}
        />
        <View style={s.cards}>
          {(
            [
              ["Katılımcı", r.participant_count],
              ["Portalda kayıtlı", stat.data?.confirmed_count ?? 0],
              ["QR yoklama", stat.data?.attended_count ?? 0],
              ["Verilen belge", r.certificate_count],
            ] as const
          ).map(([l, n]) => (
            <View key={l} style={s.card}>
              <Text style={s.num}>{n}</Text>
              <Text style={s.muted}>{l}</Text>
            </View>
          ))}
        </View>
        {block("Etkinliğin içeriği ve sonucu", r.summary)}
        {block("Konuşmacılar ve eğitmenler", r.speakers)}
        {block("İş birliği yapılan kurum ve kuruluşlar", r.partners)}
        {block("Gelirler", `Nakit: ${money} TL\nAyni: ${r.in_kind_income || "Yok"}`)}
        {!!e.gallery?.length && <Text style={[s.muted, { marginTop: 12 }]}>Portalda {e.gallery.length} etkinlik fotoğrafı bulunuyor.</Text>}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }} wrap={false}>
          <PdfSign title="Kulüp başkanı" />
          <PdfSign title="Akademik danışman" />
        </View>
        <PdfFoot />
      </Page>
    </Document>,
    `Sonuc-Bildirimi-${id}.pdf`,
  );
}
