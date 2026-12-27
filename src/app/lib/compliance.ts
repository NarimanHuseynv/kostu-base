// Öğrenci Kulüpleri Yönergesi denetim listesi. Kulüp paneli ve SKS kulüp listesi aynı sonucu gösterir.
import { academicTerm, istDay, reportState } from "./constants";
import { tr } from "./i18n";
import type { AppData, Club } from "./types";

export interface Check {
  ok: boolean;
  label: string;
  detail: string;
}

/** Öğretim yılı eylülde başlar: "2026" = 2026-2027 */
export const schoolYear = (d: Date | string) => academicTerm(new Date(d)).slice(0, 4);

export function compliance(club: Club, d: AppData): Check[] {
  const people = d.members.filter((m) => m.club_id === club.id && m.status === "ACTIVE");
  const board = new Set(people.filter((m) => ["president", "vice_president", "committee_head"].includes(m.role)).map((m) => m.user_id));
  if (club.secretary_id) board.add(club.secretary_id);
  const vice = people.some((m) => m.role === "vice_president");
  const meetings = d.meetings.filter((m) => m.club_id === club.id);
  const boardMeetings = meetings.filter((m) => m.kind === "board" && academicTerm(new Date(m.held_on)) === academicTerm()).length;
  const assembly = meetings.some((m) => m.kind === "general" && schoolYear(m.held_on) === schoolYear(new Date()));
  const events = d.events.filter((e) => e.club_id === club.id && e.status === "APPROVED");
  const late = events.filter((e) => reportState(e, d.reports) === "late").length;
  const yearAgo = Date.now() - 365 * 864e5;
  const recent = events.some((e) => new Date(e.start_time).getTime() > yearAgo) || new Date(club.founded_on ?? club.created_at).getTime() > yearAgo;
  const missing = [!club.president_id && tr("başkan"), !vice && tr("başkan yardımcısı"), !club.secretary_id && tr("sekreter")].filter(Boolean).join(", ");
  return [
    { ok: people.length >= 10, label: tr("En az 10 üye"), detail: tr("{n} aktif üye", { n: people.length }) },
    { ok: board.size >= 5, label: tr("En az 5 kişilik yönetim kurulu"), detail: tr("{n} kişi (komite başkanları dahil)", { n: board.size }) },
    { ok: !missing, label: tr("Başkan, başkan yardımcısı ve sekreter"), detail: missing ? tr("Eksik: {x}", { x: missing }) : tr("Tamam") },
    { ok: !!club.advisor_id, label: tr("Akademik danışman"), detail: club.advisor_name ?? tr("Atanmadı") },
    { ok: !!club.document_url, label: tr("Kulüp tüzüğü"), detail: club.document_url ? tr("Yüklü") : tr("Yüklenmemiş") },
    { ok: boardMeetings >= 2, label: tr("Dönemde en az 2 yönetim kurulu toplantısı"), detail: tr("{n} toplantı kayıtlı", { n: boardMeetings }) },
    { ok: assembly, label: tr("Yıllık olağan genel kurul"), detail: assembly ? tr("Tamam") : tr("Bu öğretim yılında kayıt yok") },
    { ok: late === 0, label: tr("Geciken sonuç bildirimi yok"), detail: late ? tr("{n} etkinlik için gecikti", { n: late }) : tr("Tamam") },
    { ok: recent, label: tr("Son bir yılda etkinlik"), detail: recent ? tr("Tamam") : tr("Etkinliği olmayan kulüp uyarılır") },
  ];
}

/** Bugünün Türkiye tarihi, tarih alanlarının üst sınırı */
export const today = () => istDay(new Date());
