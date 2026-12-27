// iCalendar (RFC 5545, "ics" kütüphanesi): indirilen .ics dosyası ve abone olunan takvim adresi aynı içeriği üretir
import { createEvents, type DateArray } from "ics";
import { eventPath, isCalledOff } from "./constants";
import { tr } from "./i18n";
import type { EventItem } from "./types";

const utc = (iso: string): DateArray => {
  const d = new Date(iso);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()];
};

/** name verilirse takvim uygulamasında abonelik bu adla görünür */
export function toIcs(events: EventItem[], organizerOf: (clubId: number) => string, site: string, name?: string): string {
  const { error, value } = createEvents(
    events.map((e) => {
      const organizer = organizerOf(e.club_id);
      const url = site + eventPath(e.id);
      return {
        uid: `kostu-base-event-${e.id}@kocaelisaglik.edu.tr`,
        title: e.title,
        description: [e.description, organizer && tr("Düzenleyen: {x}", { x: organizer }), url].filter(Boolean).join("\n"),
        location: e.location ?? undefined,
        url,
        status: isCalledOff(e) ? "CANCELLED" : "CONFIRMED",
        start: utc(e.start_time),
        startInputType: "utc",
        end: utc(e.end_time),
        endInputType: "utc",
        alarms: [{ action: "display", description: e.title, trigger: { hours: 1, before: true } }],
      };
    }),
    { productId: "-//KOSTU Base//Kampus Portali//TR", ...(name && { calName: name }) },
  );
  if (error || !value) throw new Error("Takvim dosyası oluşturulamadı.");
  return value;
}
