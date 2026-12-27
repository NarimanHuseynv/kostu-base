// Dışa aktarım: CSV, Excel, iCalendar ve sunucuda üretilen PDF belgeleri
import { authFetch } from "./api";
import { toIcs } from "./calendar";
import { tr } from "./i18n";
import type { EventItem } from "./types";
import { xlsx, type Sheet } from "./xlsx";

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").trim();

export function exportCsv(name: string, header: string[], rows: (string | number)[][]) {
  // =,+,-,@ ile başlayan hücreler Excel'de formül sayılmasın diye kaçırılır
  const esc = (v: string | number) =>
    `"${String(v)
      .replace(/^([=+\-@])/, "'$1")
      .replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
  save(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }), `${fileName(name)}.csv`);
}

/** Bir veya birden çok etkinliği tek .ics dosyasında indirir */
export function downloadIcs(events: EventItem[], organizerOf: (clubId: number) => string, name = events[0]?.title ?? tr("Etkinlikler")) {
  save(new Blob([toIcs(events, organizerOf, window.location.origin)], { type: "text/calendar;charset=utf-8" }), `${fileName(name)}.ics`);
}

/** term: "2026-2027 Güz" veya "all"; clubId verilirse tek kulüp karnesi */
export async function downloadActivityReport(term: string, clubId?: number) {
  const q = new URLSearchParams({ term, ...(clubId && { club: String(clubId) }) });
  const res = await authFetch(`/api/reports/activity?${q}`);
  save(await res.blob(), `KOSTU Faaliyet Karnesi ${term === "all" ? "Tüm Dönemler" : term}.pdf`);
}

export async function downloadHandover(reservationId: number) {
  const res = await authFetch(`/api/reports/handover?id=${reservationId}`);
  save(await res.blob(), `Teslim Tutanağı ${reservationId}.pdf`);
}

/** Yoklaması alınmış katılımcının belgesi */
export async function downloadCertificate(eventId: number, title: string) {
  const res = await authFetch(`/api/reports/certificate?event=${eventId}`);
  save(await res.blob(), `${fileName(tr("{x} Katılım Belgesi", { x: title }))}.pdf`);
}

/** Etkinlik sonuç bildirimi (EK-6) */
export async function downloadEventReport(eventId: number, title: string) {
  const res = await authFetch(`/api/reports/event?id=${eventId}`);
  save(await res.blob(), `${fileName(tr("{x} Sonuç Bildirimi", { x: title }))}.pdf`);
}

export function exportJson(name: string, value: unknown) {
  save(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }), `${fileName(name)}.json`);
}

export function exportXlsx(name: string, sheets: Sheet[]) {
  save(new Blob([xlsx(sheets)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileName(name)}.xlsx`);
}
