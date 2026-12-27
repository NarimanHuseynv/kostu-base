// FG-12: imzaya hazır ekipman teslim / iade tutanağı. Kimin görebileceğini RLS belirler.
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { CUSTODY_STATUS, fmtDate, fmtDateTime, fmtRange } from "../../../lib/constants";
import { PdfFacts, PdfFoot, PdfHead, PdfSign, pdfResponse, pdfStyles as s } from "../../../lib/pdf";
import { userClient } from "../../../lib/server";
import type { CustodyStatus } from "../../../lib/types";

export async function GET(request: Request) {
  const db = userClient(request);
  if (!db) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Geçersiz istek." }, { status: 400 });

  const { data: r } = await db.from("reservations").select("*").eq("id", id).maybeSingle();
  if (!r || r.status !== "APPROVED") return Response.json({ error: "Onaylı talep bulunamadı." }, { status: 404 });
  const [club, venue, who, items] = await Promise.all([
    db.from("clubs").select("name").eq("id", r.club_id).maybeSingle(),
    db
      .from("venues")
      .select("name")
      .eq("id", r.venue_id ?? 0)
      .maybeSingle(),
    db.from("public_profiles").select("full_name").eq("id", r.requested_by).maybeSingle(),
    db.from("reservation_equipment").select("*, equipment(name)").eq("reservation_id", id).order("id"),
  ]);
  if (items.error) return Response.json({ error: "Ekipman okunamadı: " + items.error.message }, { status: 500 });
  if (items.data.length === 0) return Response.json({ error: "Bu talepte ekipman yok." }, { status: 404 });

  const col = { no: { width: 22 }, name: { flex: 3 }, qty: { width: 40, textAlign: "right" as const }, at: { flex: 2 } };
  return pdfResponse(
    <Document title="Ekipman Teslim Tutanağı" language="tr">
      <Page size="A4" style={s.page}>
        <PdfHead title="Ekipman Teslim ve İade Tutanağı" sub={`Düzenleme tarihi ${fmtDate(new Date().toISOString())}`} />
        <PdfFacts
          rows={[
            ["Tutanak no", `ZMT-${id}`],
            ["Kulüp", club.data?.name ?? "—"],
            ["Talep eden", who.data?.full_name ?? "—"],
            ["Kullanım yeri", venue.data?.name ?? "Salonsuz ekipman talebi"],
            ["Kullanım zamanı", fmtRange(r.start_time, r.end_time)],
          ]}
        />
        <Text style={s.h2}>Teslim edilen ekipman</Text>
        <View style={[s.row, s.th]}>
          <Text style={col.no}>#</Text>
          <Text style={col.name}>Ekipman</Text>
          <Text style={col.qty}>Adet</Text>
          <Text style={col.at}>Durum</Text>
          <Text style={col.at}>Teslim</Text>
          <Text style={col.at}>İade</Text>
        </View>
        {items.data.map((q, i) => (
          <View key={q.id} style={s.row} wrap={false}>
            <Text style={col.no}>{i + 1}</Text>
            <Text style={col.name}>{(q.equipment as { name: string } | null)?.name}</Text>
            <Text style={col.qty}>{q.qty}</Text>
            <Text style={col.at}>{CUSTODY_STATUS[q.custody_status as CustodyStatus].label}</Text>
            <Text style={col.at}>{fmtDateTime(q.delivered_at)}</Text>
            <Text style={col.at}>{fmtDateTime(q.returned_at)}</Text>
          </View>
        ))}
        <Text style={[s.muted, { marginTop: 14 }]}>
          Yukarıdaki ekipman çalışır durumda teslim alınmıştır. Kayıp veya hasar hâlinde kulüp yönetimi SKS Daire Başkanlığına bilgi verir.
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
          <PdfSign title="Teslim eden (SKS)" />
          <PdfSign title="Teslim alan (kulüp)" />
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <PdfSign title="İade eden (kulüp)" />
          <PdfSign title="İade alan (SKS)" />
        </View>
        <PdfFoot />
      </Page>
    </Document>,
    `Teslim-Tutanagi-${id}.pdf`,
  );
}
