import type { MetadataRoute } from "next";

/** Telefona uygulama gibi kurulabilmesi için; iPhone'da tarayıcı bildirimleri yalnızca kurulu uygulamada çalışır */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KOSTÜ Base · Öğrenci Kulüpleri Portalı",
    short_name: "KOSTÜ Base",
    description: "Kocaeli Sağlık ve Teknoloji Üniversitesi öğrenci kulüpleri, etkinlikleri ve ortak alanları",
    lang: "tr",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#023b58",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/images/kostu-logo.png", sizes: "512x512", type: "image/png" },
    ],
    shortcuts: [
      { name: "Etkinlikler", url: "/events" },
      { name: "Kulüpler", url: "/clubs" },
      { name: "Profilim", url: "/me" },
    ],
  };
}
