// Katılım belgesi: yoklaması alınmış katılımcı yalnızca kendi belgesini indirir. Kodu veritabanı imzalar, /verify sayfası doğrular.
import { Document, Page, Path, Svg, Text, View } from "@react-pdf/renderer";
import { OUTDATED, fmtDate, fmtTime, istDay } from "../../../lib/constants";
import { GREEN, NAVY, PdfLogo, pdfResponse, pdfStyles as s } from "../../../lib/pdf";
import { SITE_URL } from "../../../lib/public-data";
import { qrPath } from "../../../lib/qr";
import { userClient } from "../../../lib/server";
import type { Certificate } from "../../../lib/types";

export async function GET(request: Request) {
  const db = userClient(request);
  if (!db) return Response.json({ error: "Oturum gerekli." }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("event"));
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Geçersiz istek." }, { status: 400 });
  const { data, error } = await db.rpc("event_certificate", { p_event_id: id });
  if (error) return Response.json({ error: error.code === "PGRST202" ? OUTDATED : error.message }, { status: 404 });

  const c = data as Certificate;
  const url = `${SITE_URL}/verify?code=${c.code}`;
  const qr = qrPath(url);
  const days = istDay(c.start_time) === istDay(c.end_time) ? fmtDate(c.start_time) : `${fmtDate(c.start_time)} – ${fmtDate(c.end_time)}`;
  const center = { textAlign: "center" as const, maxWidth: 620 };
  return pdfResponse(
    <Document title="Katılım Belgesi" language="tr">
      <Page size="A4" orientation="landscape" style={{ fontFamily: "Inter", color: "#1b2b36", padding: 24 }}>
        <View style={{ flex: 1, border: `2pt solid ${NAVY}`, borderRadius: 10, padding: 6 }}>
          <View style={{ flex: 1, border: `1pt solid ${GREEN}`, borderRadius: 6, padding: 22, alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ alignItems: "center" }}>
              <PdfLogo size={72} />
              <Text style={{ fontSize: 12, fontWeight: 700, color: NAVY, marginTop: 6 }}>Kocaeli Sağlık ve Teknoloji Üniversitesi</Text>
              <Text style={[s.muted, { fontSize: 10 }]}>Sağlık, Kültür ve Spor Daire Başkanlığı · Öğrenci Kulüpleri</Text>
              <Text style={{ fontSize: 30, fontWeight: 700, color: NAVY, marginTop: 16, letterSpacing: 1 }}>Katılım Belgesi</Text>
            </View>
            <View style={{ alignItems: "center", fontSize: 13 }}>
              <Text style={[center, { fontSize: 26, fontWeight: 700 }]}>{c.full_name}</Text>
              <Text style={[center, { marginTop: 12 }]}>
                {c.club} tarafından {days} tarihinde düzenlenen
              </Text>
              <Text style={[center, { fontSize: 17, fontWeight: 700, color: NAVY, marginTop: 8 }]}>{c.title}</Text>
              <Text style={[center, { marginTop: 8 }]}>etkinliğine katılmıştır.</Text>
            </View>
            <View style={{ flexDirection: "row", alignSelf: "stretch", alignItems: "flex-end", justifyContent: "space-between" }}>
              <View style={{ maxWidth: 430 }}>
                <Text style={s.muted}>Yer: {c.location ?? c.mode}</Text>
                <Text style={s.muted}>
                  Saat: {fmtTime(c.start_time)} – {fmtTime(c.end_time)}
                </Text>
                <Text style={s.muted}>Belge, QR yoklama kaydına göre KOSTÜ Base tarafından üretilmiştir; ıslak imza gerektirmez.</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={s.muted}>Doğrulama kodu</Text>
                  <Text style={{ fontSize: 11, fontWeight: 700 }}>{c.code}</Text>
                  <Text style={s.muted}>{SITE_URL.replace(/^https?:\/\//, "")}/verify</Text>
                </View>
                {qr && (
                  <Svg viewBox={`0 0 ${qr.size} ${qr.size}`} style={{ width: 74, height: 74 }}>
                    <Path d={qr.d} fill="#000000" />
                  </Svg>
                )}
              </View>
            </View>
          </View>
        </View>
      </Page>
    </Document>,
    "Katilim-Belgesi.pdf",
  );
}
