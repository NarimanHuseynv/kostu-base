"use client";

import Link from "next/link";
import { ArrowLeft, CalendarX } from "lucide-react";
import { approvedOf, clubPath, eventIsOver, eventPath, fmtDateTime, isCalledOff } from "../../lib/constants";
import { tr } from "../../lib/i18n";
import { ClubLogo } from "../../components/brand";
import { useApp } from "../../components/ctx";
import { EventInfo } from "../../components/event";
import { EditLink } from "../../components/site";
import { Card, SectionTitle } from "../../components/ui";
import { Missing } from "../../components/NotFound";
import { EventCard } from "../EventCard";

/** Etkinliğin paylaşılabilir sayfası; bildirim ve takvim bağlantıları buraya gelir */
export function EventPage({ id }: { id: number }) {
  const { data } = useApp();
  const ev = data.events.find((e) => e.id === id);
  if (!ev) return <Missing icon={<CalendarX size={22} />} title={tr("Etkinlik bulunamadı")} href="/events" label={tr("Tüm etkinlikler")} />;
  const club = data.clubs.find((c) => c.id === ev.club_id);
  const others = approvedOf(data.events)
    .filter((e) => e.id !== id && e.club_id === ev.club_id && !eventIsOver(e))
    .slice(0, 4);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/events" className="kb-ring inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:underline">
          <ArrowLeft size={15} /> {tr("Tüm etkinlikler")}
        </Link>
        <EditLink part="events" q={ev.title} />
      </div>
      {ev.status === "APPROVED" || isCalledOff(ev) ? (
        <EventCard ev={ev} linked={false} />
      ) : (
        <Card className="p-5">
          <h1 className="mb-3 text-xl font-bold text-ink">{ev.title}</h1>
          <EventInfo ev={ev} />
        </Card>
      )}
      {club && (
        <Link href={clubPath(club)} className="kb-ring kb-card kb-card-hover flex items-center gap-4 p-4">
          <ClubLogo club={club} size={48} />
          <span className="min-w-0">
            <span className="text-mute block text-sm">{tr("Düzenleyen kulüp")}</span>
            <span className="block font-bold text-ink">{club.name}</span>
          </span>
        </Link>
      )}
      {others.length > 0 && (
        <section>
          <SectionTitle title={tr("Kulübün diğer etkinlikleri")} />
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {others.map((e) => (
              <li key={e.id}>
                <Link href={eventPath(e.id)} className="kb-ring kb-card kb-card-hover block h-full p-4">
                  <span className="block text-xs font-semibold text-link">{fmtDateTime(e.start_time)}</span>
                  <span className="block font-bold text-ink">{e.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
