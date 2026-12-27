// Sunucuda üretilen PDF belgelerinin ortak yazı tipi, başlık ve alt bilgisi
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactElement } from "react";
import { Font, Image, StyleSheet, Text, View, renderToBuffer, type DocumentProps } from "@react-pdf/renderer";

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");
const LOGO = path.join(process.cwd(), "public", "images", "kostu-logo.png");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(FONT_DIR, "Inter-400.ttf"), fontWeight: 400 },
    { src: path.join(FONT_DIR, "Inter-700.ttf"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((w) => [w]);

export const NAVY = "#003a56";
export const GREEN = "#08a84a";
export const pdfStyles = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9, color: "#1b2b36", padding: 36, paddingBottom: 48 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, borderBottom: `2pt solid ${GREEN}`, paddingBottom: 12 },
  h1: { fontSize: 16, fontWeight: 700, color: NAVY },
  h2: { fontSize: 11, fontWeight: 700, color: NAVY, marginTop: 18, marginBottom: 6 },
  muted: { color: "#5b6b76", marginTop: 3 },
  cards: { flexDirection: "row", gap: 8, marginTop: 14 },
  card: { flex: 1, border: "1pt solid #d7e0e5", borderRadius: 6, padding: 8 },
  num: { fontSize: 18, fontWeight: 700, color: NAVY },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #d7e0e5", paddingVertical: 4, gap: 6 },
  th: { fontWeight: 700, color: NAVY },
  track: { flex: 1, height: 7, backgroundColor: "#e8eef1", borderRadius: 3 },
  fill: { height: 7, backgroundColor: GREEN, borderRadius: 3 },
  foot: { position: "absolute", bottom: 22, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", color: "#5b6b76", fontSize: 8 },
});
const s = pdfStyles;

export function PdfLogo({ size }: { size: number }) {
  // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image alt desteklemez
  return <Image src={async () => ({ data: await readFile(LOGO), format: "png" as const })} style={{ width: size, height: size }} />;
}

export function PdfHead({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={s.head}>
      <PdfLogo size={54} />
      <View>
        <Text style={s.h1}>{title}</Text>
        <Text style={s.muted}>Kocaeli Sağlık ve Teknoloji Üniversitesi · SKS Daire Başkanlığı</Text>
        <Text style={s.muted}>{sub}</Text>
      </View>
    </View>
  );
}

/** Etiketli bilgi satırları; boş değer yazılmaz */
export function PdfFacts({ rows }: { rows: [label: string, value: string | null | undefined][] }) {
  return (
    <View style={{ marginTop: 14 }}>
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <View key={k} style={s.row}>
            <Text style={[s.th, { width: 110 }]}>{k}</Text>
            <Text style={{ flex: 1 }}>{v}</Text>
          </View>
        ))}
    </View>
  );
}

export function PdfSign({ title }: { title: string }) {
  return (
    <View style={{ flex: 1, border: "1pt solid #d7e0e5", borderRadius: 6, padding: 10, height: 92 }}>
      <Text style={s.th}>{title}</Text>
      <Text style={s.muted}>Ad soyad:</Text>
      <Text style={s.muted}>Tarih ve saat:</Text>
      <Text style={s.muted}>İmza:</Text>
    </View>
  );
}

export function PdfFoot() {
  return (
    <View style={s.foot} fixed>
      <Text>KOSTÜ Base</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

export async function pdfResponse(doc: ReactElement<DocumentProps>, name: string) {
  const pdf = await renderToBuffer(doc);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
