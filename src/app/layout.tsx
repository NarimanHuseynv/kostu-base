import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { AppShell } from "./components/AppShell";
import { SITE_URL, getPublicData } from "./lib/public-data";
import { siteOf } from "./lib/site";
import "./globals.css";

// Önden yüklenmez: 3G'de stil dosyasıyla bant genişliği için yarışıp ilk boyamayı geciktirir. Harf kümeleri (Türkçe, Kiril...) gerektikçe iner
const inter = Inter({ variable: "--font-inter", display: "swap", preload: false });
const montserrat = Montserrat({ variable: "--font-montserrat", display: "swap", preload: false }); // başlıklar

export async function generateMetadata(): Promise<Metadata> {
  const site = siteOf((await getPublicData().catch(() => null))?.site);
  return {
    metadataBase: new URL(SITE_URL),
    openGraph: { siteName: "KOSTÜ Base", locale: "tr_TR", type: "website", images: [site.image_home] },
    title: { default: "KOSTÜ Base | Kampüs Kulüp ve Ortak Alan Portalı", template: "%s | KOSTÜ Base" },
    description:
      "Kocaeli Sağlık ve Teknoloji Üniversitesi öğrenci kulüpleri, SKS onay süreçleri, servisli RSVP, dinamik QR yoklama ve ortak alan rezervasyonları için dijital kampüs portalı.",
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121920" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Kayıtlı tema ve dil ilk boyamadan önce uygulanır; aksi hâlde sayfa açılırken yanlış renk görünür (components/prefs.tsx)
const PREFS = `(function(){var d=document.documentElement,t,l;try{t=localStorage.getItem("kb-theme");l=localStorage.getItem("kb-lang")}catch(e){}
d.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
if(/^(az|en|ru)$/.test(l)){d.lang=l;d.dataset.wait=""}})()`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const initial = await getPublicData().catch(() => null); // veritabanına ulaşılamazsa veriyi tarayıcı yükler
  return (
    <html
      lang="tr"
      data-theme="light"
      data-scroll-behavior="smooth"
      suppressHydrationWarning // tema ve dil özniteliklerini aşağıdaki betik değiştirir
      className={`${inter.variable} ${montserrat.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS }} />
      </head>
      <body className="min-h-full">
        <AppShell initial={initial}>{children}</AppShell>
      </body>
    </html>
  );
}
