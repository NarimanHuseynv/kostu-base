// Sitenin değiştirilebilir parçaları. Buradaki değerler varsayılandır; süper adminin değiştirdiği ayar (site_settings tablosu) bunun yerine geçer.
// Kurumsal bilgilerin kaynağı kocaelisaglik.edu.tr'dir (Aralık 2026). Kişi adı ve kişisel e-posta bilinçli olarak alınmamıştır (KVKK).
import type { Key, Lang } from "./i18n";
import type { SiteRow } from "./types";

export type Photo = { src: string; alt: string };

const KOSTU = "https://kocaelisaglik.edu.tr";
const SKS_FILES = `${KOSTU}/media/uploads/saglik-kultur-spor`;

export const SITE = {
  image_home: "/images/kampus-1.jpg",
  image_event: "/images/kampus-senlik.jpg",
  image_poster: "/images/kampus-kulupler.jpg",
  image_login: "/images/kampus-1.jpg",
  image_logo: "/images/kostu-logo.png",
  image_logo_wide: "/images/kostu-logo-yatay.png",
  /** Ana sayfadaki "Kampüsten" bölümü; boş listede bölüm görünmez */
  photos: [
    { src: "/images/kampus-kulupler.jpg", alt: "Öğrenciler kulüp günlerinde" satisfies Key },
    { src: "/images/kampus-senlik.jpg", alt: "Kampüs bahçesinde öğrenci şenliği" satisfies Key },
    { src: "/images/kampus-kutuphane.jpg", alt: "KOSTÜ kütüphanesi" satisfies Key },
  ] as Photo[],

  address: "Yeniköy Mahallesi Ilıca Caddesi No:29, 41275 Başiskele/Kocaeli",
  phone: "0262 999 80 85",
  /** Sağlık, Kültür ve Spor Daire Başkanlığı'nın ortak adresi */
  email: "sks@kocaelisaglik.edu.tr",
  link_map: "https://www.google.com/maps/search/?api=1&query=Kocaeli+Sa%C4%9Fl%C4%B1k+ve+Teknoloji+%C3%9Cniversitesi+Ba%C5%9Fiskele",
  link_instagram: "https://www.instagram.com/kocaelisaglik.t.uni/",
  link_x: "https://x.com/KocaeliSaglK",
  link_linkedin: "https://tr.linkedin.com/school/kostu/",
  link_youtube: "https://www.youtube.com/@kostu",
  link_site: KOSTU,
  link_sks: `${KOSTU}/saglik-kultur-ve-spor-daire-baskanligi`,
  /** Öğrenci Kulüpleri Yönergesi (PDF) */
  link_directive: `${SKS_FILES}/ogrenci_kulupleri_yonergesi_14_12.pdf`,
  /** Etkinlik talep formu (Word) */
  link_form: `${SKS_FILES}/Etkinlik-Talep-Formu.docx`,
  link_calendar: `${KOSTU}/akademik-takvim`,
  link_news: `${KOSTU}/haberler/`,
  link_announcements: `${KOSTU}/duyurular/`,
  link_library: `${KOSTU}/kutuphane`,
  link_units: `${KOSTU}/birimler`,

  // Listeler kayıtlara Türkçe yazılır; ekranda trx() ile çevrilir
  /** Resmî sitedeki akademik birimler */
  list_faculties: [
    "Mühendislik ve Doğa Bilimleri Fakültesi",
    "Eczacılık Fakültesi",
    "Diş Hekimliği Fakültesi",
    "Sağlık Bilimleri Fakültesi",
    "Sosyal ve Beşeri Bilimler Fakültesi",
    "Avrupa Meslek Yüksekokulu",
    "Gebze OSB Meslek Yüksekokulu",
    "Lisansüstü Eğitim Enstitüsü",
  ] satisfies Key[] as string[],
  list_club_categories: ["Teknoloji", "Bilim", "Sağlık", "Kültür & Sanat", "Spor", "Sosyal Sorumluluk", "Girişimcilik", "Genel"] satisfies Key[] as string[],
  list_event_categories: ["Atölye", "Seminer", "Panel", "Konferans", "Gezi", "Turnuva", "Sosyal", "Etkinlik"] satisfies Key[] as string[],
};

export type Site = typeof SITE;
export type SiteKey = keyof Site;
export type ImageKey = Extract<SiteKey, `image_${string}`>;
export type InfoKey = Extract<SiteKey, "address" | "phone" | "email" | `link_${string}`>;
export type ListKey = Extract<SiteKey, `list_${string}`>;

/** Yönetim ekranında ve denetim kaydında görünen adları */
export const SITE_LABELS = {
  image_home: "Ana sayfa görseli",
  image_event: "Vitrindeki afişsiz etkinlik",
  image_poster: "Afişi olmayan etkinlik kartı",
  image_login: "Giriş sayfasının arka planı",
  image_logo: "Amblem",
  image_logo_wide: "Yatay logo",
  photos: "“Kampüsten” fotoğrafları",
  address: "Adres",
  phone: "Telefon",
  email: "SKS e-postası",
  link_map: "Harita",
  link_instagram: "Instagram",
  link_x: "X",
  link_linkedin: "LinkedIn",
  link_youtube: "YouTube",
  link_site: "Üniversite sitesi",
  link_sks: "SKS Daire Başkanlığı sayfası",
  link_directive: "Öğrenci kulüpleri yönergesi",
  link_form: "Etkinlik talep formu",
  link_calendar: "Akademik takvim",
  link_news: "Üniversite haberleri",
  link_announcements: "Üniversite duyuruları",
  link_library: "Kütüphane",
  link_units: "Fakülteler ve birimler",
  list_faculties: "Fakülteler",
  list_club_categories: "Kulüp kategorileri",
  list_event_categories: "Etkinlik türleri",
} satisfies Record<SiteKey, Key | "Instagram" | "X" | "LinkedIn" | "YouTube">;

export const siteOf = (rows: SiteRow[] = []): Site => ({ ...SITE, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) });

const TEXT = "text:";
export type Texts = Record<string, Partial<Record<Lang, string>>>;
/** Değiştirilen arayüz metinleri: Türkçe kaynak metin → dil → yeni metin */
export const textsOf = (rows: SiteRow[] = []): Texts =>
  Object.fromEntries(rows.filter((r) => r.key.startsWith(TEXT)).map((r) => [r.key.slice(TEXT.length), r.value as Texts[string]]));
export const textKey = (source: string) => TEXT + source;

export const telHref = (phone: string) => "tel:" + phone.replace(/[^\d+]/g, "").replace(/^0/, "+90");
export const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
