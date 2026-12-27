"use client";

import { fmtTime } from "../lib/constants";
import { tr } from "../lib/i18n";
import type { Venue } from "../lib/types";
import { useApp } from "../components/ctx";
import { scroller } from "../components/ui";

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 – 22:00

/** FG-11: seçilen gün için saatlik salon doluluk matrisi. date = "YYYY-MM-DD" */
export function VenueMatrix({ date, venues }: { date: string; venues: Venue[] }) {
  const { data } = useApp();
  const title = tr("Saatlik salon doluluğu, {x}", { x: date });
  return (
    <div>
      <div ref={scroller} role="group" aria-label={title} className="kb-ring relative overflow-x-auto rounded-lg">
        <table className="w-full min-w-[600px] border-separate sm:min-w-[720px] border-spacing-0.5 text-xs">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-28 p-1 text-left sm:w-52 font-medium text-soft">
                {tr("Mekân")}
              </th>
              {HOURS.map((h) => (
                <th key={h} scope="col" className="p-1 text-left font-medium tabular-nums text-mute">
                  {String(h).padStart(2, "0")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {venues.map((v) => (
              <tr key={v.id}>
                <th scope="row" className="p-1 text-left font-medium text-ink">
                  {v.name}
                  <span className="text-mute block font-normal">{tr("{n} kişi", { n: v.capacity })}</span>
                </th>
                {HOURS.map((h) => {
                  const from = new Date(`${date}T${String(h).padStart(2, "0")}:00`).getTime();
                  const hit = data.board
                    .filter((b) => b.venue_id === v.id && new Date(b.start_time).getTime() < from + 36e5 && new Date(b.end_time).getTime() > from)
                    .sort((a) => (a.status === "APPROVED" ? -1 : 1))[0];
                  const locked = hit?.status === "APPROVED";
                  const label = hit ? `${hit.club_name}, ${fmtTime(hit.start_time)}–${fmtTime(hit.end_time)}, ${locked ? tr("dolu") : tr("onay bekliyor")}` : tr("Boş");
                  return (
                    <td
                      key={h}
                      title={label}
                      className={`h-10 rounded text-center ${locked ? "bg-bad-bg text-bad ring-1 ring-inset ring-bad-line" : hit ? "bg-warn-bg text-warn ring-1 ring-inset ring-warn-line" : "bg-wash"}`}
                    >
                      <span className="sr-only">{label}</span>
                      <span aria-hidden>{locked ? "●" : hit ? "◌" : ""}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-mute mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span>
          <span aria-hidden>●</span> {tr("Dolu (kilitli)")}
        </span>
        <span>
          <span aria-hidden>◌</span> {tr("SKS onayı bekliyor")}
        </span>
        <span>{tr("Boş hücre: uygun")}</span>
      </p>
    </div>
  );
}
