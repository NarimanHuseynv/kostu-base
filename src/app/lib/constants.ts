import { fmtWith, tr, trx, type Key } from "./i18n";
import type {
  ClubRole,
  GlobalRole,
  ClubStatus,
  EventStatus,
  RegStatus,
  ReservationStatus,
  CustodyStatus,
  TaskStatus,
  MessageStatus,
  SocialKey,
  EventItem,
  EventReview,
  Decision,
  ReportStatus,
  MeetingKind,
} from "./types";

export const CAMPUS_DOMAINS = ["@kocaelisaglik.edu.tr", "@ogrenci.kocaelisaglik.edu.tr"];

/** Etiketler okundukları anda seçili dile çevrilir; kullanan yerler dili bilmek zorunda değildir */
function labels<K extends string>(map: Record<K, Key>): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k in map) Object.defineProperty(out, k, { enumerable: true, get: () => trx(map[k]) });
  return out;
}
function states<K extends string>(map: Record<K, [label: Key, tone: Tone]>): Record<K, { label: string; tone: Tone }> {
  const out = {} as Record<K, { label: string; tone: Tone }>;
  for (const k in map) {
    const [label, tone] = map[k];
    out[k] = {
      tone,
      get label() {
        return trx(label);
      },
    };
  }
  return out;
}

export const GLOBAL_ROLE_LABELS = labels<GlobalRole>({
  student: "Öğrenci",
  academic_advisor: "Akademik danışman",
  sks_admin: "SKS yetkilisi",
  super_admin: "Süper admin",
});
/** Süper admin, SKS yetkilisinin bütün yetkilerine sahiptir */
export const isSksRole = (role: string | null | undefined) => role === "sks_admin" || role === "super_admin";

export const CLUB_ROLE_LABELS = labels<ClubRole>({
  president: "Kulüp başkanı",
  vice_president: "Başkan yardımcısı",
  committee_head: "Komite başkanı",
  committee_member: "Komite üyesi",
  member: "Üye",
});

export const CLUB_STATUS = states<ClubStatus>({
  PENDING_ADVISOR: ["Danışman onayında", "amber"],
  PENDING_SKS: ["SKS onayında", "sky"],
  ACTIVE: ["Aktif", "emerald"],
  REVISION: ["Revizyon istendi", "violet"],
  REJECTED: ["Reddedildi", "rose"],
  CLOSED: ["Pasif", "zinc"],
});

/** DRAFT: danışman veya SKS düzeltme istedi, talep kulüpte bekliyor */
export const EVENT_STATUS = states<EventStatus>({
  DRAFT: ["Revizyon istendi", "violet"],
  PENDING_ADVISOR: ["Danışman onayında", "amber"],
  PENDING_SKS: ["SKS onayında", "sky"],
  APPROVED: ["Onaylı", "emerald"],
  REJECTED: ["Reddedildi", "rose"],
  CANCELLED: ["Geri çekildi", "zinc"],
});

/** Etkinlik sonuç bildirimi */
export const REPORT_STATUS = states<ReportStatus>({
  SUBMITTED: ["SKS incelemesinde", "sky"],
  REVISION: ["Revizyon istendi", "violet"],
  APPROVED: ["Kabul edildi", "emerald"],
});

export const MEETING_KINDS = labels<MeetingKind>({ general: "Genel kurul", board: "Yönetim kurulu", audit: "Denetim kurulu" });

export const DECISION_LABELS = labels<Decision>({ approve: "Onaylandı", revise: "Revizyon istendi", reject: "Reddedildi" });

export const SOCIAL_LABELS = labels<SocialKey>({ instagram: "Instagram", x: "X", linkedin: "LinkedIn", youtube: "YouTube", website: "Web sitesi" });

export const ADVISOR_SCOPES: Record<string, string> = labels({ leads: "Başkan ve yardımcısı", board: "Yönetim ve komite başkanları", all: "Tüm üyeler" });

export const REG_STATUS = states<RegStatus>({
  CONFIRMED: ["Asil liste", "emerald"],
  WAITLIST: ["Yedek liste", "amber"],
  CANCELLED: ["İptal edildi", "rose"],
});

export const RES_STATUS = states<ReservationStatus>({
  PENDING_SKS: ["SKS onayında", "amber"],
  APPROVED: ["Onaylandı", "emerald"],
  REJECTED: ["Reddedildi", "rose"],
});

export const CUSTODY_STATUS = states<CustodyStatus>({
  REQUESTED: ["Talep edildi", "zinc"],
  DELIVERED: ["Teslim edildi / zimmetli", "sky"],
  RETURNED: ["İade alındı", "emerald"],
});

export const TASK_STATUS = states<TaskStatus>({
  TODO: ["Bekliyor", "zinc"],
  IN_PROGRESS: ["Yapılıyor", "sky"],
  SUBMITTED: ["Teslim edildi", "amber"],
  DONE: ["Tamamlandı", "emerald"],
});

export const MESSAGE_STATUS = states<MessageStatus>({
  OPEN: ["Yanıt bekliyor", "amber"],
  ANSWERED: ["Yanıtlandı", "emerald"],
  CLOSED: ["Kapatıldı", "zinc"],
});

// Aşağıdaki listeler veritabanında Türkçe saklanır; ekranda trx() ile çevrilir.
/** Resmî sitedeki akademik birimler */
export const FACULTIES: string[] = [
  "Mühendislik ve Doğa Bilimleri Fakültesi",
  "Eczacılık Fakültesi",
  "Diş Hekimliği Fakültesi",
  "Sağlık Bilimleri Fakültesi",
  "Sosyal ve Beşeri Bilimler Fakültesi",
  "Avrupa Meslek Yüksekokulu",
  "Gebze OSB Meslek Yüksekokulu",
  "Lisansüstü Eğitim Enstitüsü",
] satisfies Key[];
/** Kayıttaki değer listede yoksa (eski kayıtlar) o da seçenek olarak kalır */
export const withCurrent = (list: string[], current: string | null | undefined) => (current && !list.includes(current) ? [...list, current] : list);

export const CLASS_LEVELS = ["Hazırlık", "1", "2", "3", "4", "5", "6"];

export const CLUB_CATEGORIES: string[] = ["Teknoloji", "Bilim", "Sağlık", "Kültür & Sanat", "Spor", "Sosyal Sorumluluk", "Girişimcilik", "Genel"] satisfies Key[];

export const EVENT_CATEGORIES: string[] = ["Atölye", "Seminer", "Panel", "Konferans", "Gezi", "Turnuva", "Sosyal", "Etkinlik"] satisfies Key[];

export const EVENT_MODES: string[] = ["Yüz yüze", "Online"] satisfies Key[];

export const VENUE_KINDS: string[] = ["Salon", "Açık Alan"] satisfies Key[];

export const REMOVAL_REASONS: string[] = ["Devamsızlık", "Tüzük İhlali", "Pasif Durum", "Diğer"] satisfies Key[];

/** "4" veya "4. sınıf" → seçili dilde sınıf adı */
export const classLabel = (v: string) => (/^\d/.test(v) ? tr("{n}. sınıf", { n: v.replace(/\D.*/, "") }) : trx(v));

export type Tone = "emerald" | "amber" | "sky" | "violet" | "rose" | "zinc" | "teal" | "indigo";

// Rozet ve avatar renkleri (değerler globals.css'teki tema belirteçleri)
export const TONE_CLASSES: Record<Tone, string> = {
  emerald: "bg-ok-bg text-ok border-ok-line",
  amber: "bg-warn-bg text-warn border-warn-line",
  sky: "bg-pick text-link border-pick-line",
  violet: "bg-vio-bg text-vio border-vio-line",
  rose: "bg-bad-bg text-bad border-bad-line",
  zinc: "bg-wash text-soft border-line",
  teal: "bg-pick text-link border-pick-line",
  indigo: "bg-wash text-soft border-line",
};

export const AVATAR_CLASSES: Record<string, string> = {
  emerald: "bg-ok-bg text-ok ring-ok-line",
  amber: "bg-warn-bg text-warn ring-warn-line",
  sky: "bg-pick text-link ring-pick-line",
  violet: "bg-vio-bg text-vio ring-vio-line",
  rose: "bg-bad-bg text-bad ring-bad-line",
  teal: "bg-wash2 text-ink ring-line",
};

/** Takvimde kulübü ayırt eden renk: altın açı, ardışık kulüplere birbirinden uzak tonlar verir. Kulüp adı her zaman yazılıdır. */
export const clubColor = (id: number) => `oklch(var(--kb-club-l) 0.13 ${Math.round((id * 137.508) % 360)})`;

// ---- doğrulama & biçimlendirme ----

export const isCampusEmail = (v: string) => /@(ogrenci\.)?kocaelisaglik\.edu\.tr$/i.test(v.trim());

export const isStudentNo = (v: string) => /^[0-9]{9}$/.test(v.trim());

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const TZ = { timeZone: "Europe/Istanbul" } as const;
const TIME = { hour: "2-digit", minute: "2-digit" } as const;
const DAY = { day: "2-digit", month: "long" } as const;

export const fmtDateTime = (iso: string | null) => (iso ? fmtWith(new Date(iso), { ...TZ, ...DAY, ...TIME }) : "—");
export const fmtDate = (iso: string | null) => (iso ? fmtWith(new Date(iso), { ...TZ, ...DAY, year: "numeric" }) : "—");
export const fmtTime = (iso: string | null) => (iso ? fmtWith(new Date(iso), { ...TZ, ...TIME }) : "—");

export function fmtRange(startIso: string, endIso: string): string {
  return istDay(startIso) === istDay(endIso) ? `${fmtDateTime(startIso)} – ${fmtTime(endIso)}` : `${fmtDateTime(startIso)} → ${fmtDateTime(endIso)}`;
}

// <input type="datetime-local"> değerini ISO'ya çevirir (yerel saat)
export const localToIso = (v: string) => (v ? new Date(v).toISOString() : null);

// now + gün sonrası datetime-local varsayılanı (form için)
export function defaultLocal(daysAhead = 3, hour = 14): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Verilen tarihe kalan gün */
export const daysUntil = (v: string) => (new Date(v).getTime() - Date.now()) / 864e5;

export const eventIsOver = (ev: { end_time: string }) => new Date(ev.end_time).getTime() < Date.now();
export const eventIsLive = (ev: { start_time: string; end_time: string }) => {
  const now = Date.now();
  return new Date(ev.start_time).getTime() <= now && now <= new Date(ev.end_time).getTime();
};

/** start_attendance ile aynı kural: yoklama başlangıçtan 30 dakika önce açılır, bitişten 30 dakika sonra kapanır */
export const attendanceWindow = (ev: { start_time: string; end_time: string }): "early" | "open" | "closed" => {
  const now = Date.now();
  const half = 30 * 60_000;
  return now < new Date(ev.start_time).getTime() - half ? "early" : now > new Date(ev.end_time).getTime() + half ? "closed" : "open";
};

/** Yayına çıktıktan sonra SKS'nin iptal ettiği etkinlik; onaydan önce geri çekilen talep değildir */
export const isCalledOff = (ev: EventItem) => ev.status === "CANCELLED" && !!ev.approved_at;

/** Etkinliğin ekrandaki durumu: onaylı etkinlik sürüyorsa veya bittiyse bunu söyler */
export const eventState = (ev: EventItem): { label: string; tone: Tone } =>
  isCalledOff(ev)
    ? { label: tr("İptal edildi"), tone: "rose" }
    : ev.status !== "APPROVED" || new Date(ev.start_time).getTime() > Date.now()
      ? EVENT_STATUS[ev.status]
      : eventIsOver(ev)
        ? { label: tr("Tamamlandı"), tone: "zinc" }
        : { label: tr("Şu an devam ediyor"), tone: "emerald" };

/** İki zaman aralığı kesişiyor mu? Biri biterken öteki başlıyorsa çakışma sayılmaz. */
export const overlaps = (a: { start_time: string; end_time: string }, b: { start_time: string; end_time: string }) =>
  new Date(a.start_time) < new Date(b.end_time) && new Date(b.start_time) < new Date(a.end_time);

/** Sonuç bildiriminin son günü: etkinlikten sonraki 15. iş günü (Yönerge m.7) */
export function reportDue(ev: { end_time: string }): Date {
  const d = new Date(`${istDay(ev.end_time)}T12:00:00+03:00`);
  for (let left = 15; left > 0;) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() % 6) left--;
  }
  return d;
}
/** Bildirimi verilmemiş etkinlik: süresi içindeyse "open", geçtiyse "late". Eski dönemlerin etkinlikleri sayılmaz. */
export function reportState(ev: EventItem, reports: { event_id: number }[]): "open" | "late" | null {
  if (ev.status !== "APPROVED" || !eventIsOver(ev) || reports.some((r) => r.event_id === ev.id)) return null;
  if (academicTerm(new Date(ev.end_time)) !== academicTerm()) return null;
  return istDay(reportDue(ev)) < istDay(new Date()) ? "late" : "open";
}

/** Değerlendirme notları, en yenisi başta. Şema güncellenene kadar tek not etkinlik satırından gelir. */
export function notesOf(ev: EventItem, reviews: EventReview[]): (Pick<EventReview, "id" | "note"> & Partial<EventReview>)[] {
  const list = reviews.filter((r) => r.event_id === ev.id && r.note);
  return list.length === 0 && ev.review_note ? [{ id: 0, note: ev.review_note }] : list;
}

const ISO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" });
/** Türkiye saatine göre gün: YYYY-MM-DD */
export const istDay = (d: Date | string) => ISO_DAY.format(new Date(d));

/** Verideki dönemler, en yenisi başta; içinde bulunulan dönem her zaman vardır */
export function termsOf(isoDates: string[]): string[] {
  const rank = (t: string) => t.replace("Güz", "1").replace("Bahar", "2");
  return [...new Set([academicTerm(), ...isoDates.map((x) => academicTerm(new Date(x)))])].sort((a, b) => rank(b).localeCompare(rank(a)));
}

/** Danışman adının önündeki akademik unvan */
export const titleOf = (name: string | null) =>
  name?.match(/^(Prof\. Dr\.|Doç\. Dr\.|Dr\. Öğr\. Üyesi|Öğr\. Gör\. Dr\.|Öğr\. Gör\.|Arş\. Gör\. Dr\.|Arş\. Gör\.|Dr\.)/)?.[1] ?? tr("Unvan belirtilmemiş");

/** Akademik dönem: Eylül-Ocak güz, Şubat-Ağustos bahar. Kodda Türkçe kullanılır, ekranda termLabel() ile yazılır. */
export function academicTerm(d = new Date()): string {
  const [y, m] = istDay(d).split("-").map(Number);
  const start = m >= 9 ? y : y - 1;
  return `${start}-${start + 1} ${m >= 9 || m === 1 ? "Güz" : "Bahar"}`;
}

/** Dönemin seçili dildeki adı */
export function termLabel(t: string): string {
  const y = t.split(" ")[0];
  return t.endsWith("Güz") ? tr("{y} Güz", { y }) : tr("{y} Bahar", { y });
}

// ISO -> datetime-local (yerel saat)
export function isoToLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export const approvedOf = (evs: EventItem[]) => evs.filter((e) => e.status === "APPROVED");

/** Paylaşılabilir kulüp adresi */
export const clubPath = (c: { id: number; slug: string | null }) => `/clubs/${c.slug ?? c.id}`;
export const eventPath = (id: number) => `/events/${id}`;

/** Çağrılan işlev veritabanında yoksa (PGRST202) gösterilir */
export const OUTDATED = "Bu özellik için veritabanı güncel değil: supabase_schema.sql dosyası SQL Editor'da yeniden çalıştırılmalıdır.";
