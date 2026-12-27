"use client";

import Link from "next/link";
import { ArrowLeft, UsersRound } from "lucide-react";
import { clubPath, eventIsOver, eventPath, eventState, fmtDateTime, isCalledOff } from "../../lib/constants";
import { tr } from "../../lib/i18n";
import { useApp } from "../../components/ctx";
import { Missing } from "../../components/NotFound";
import { ShareButton } from "../../components/share";
import { EditLink } from "../../components/site";
import { Badge, Card, SectionTitle } from "../../components/ui";
import { NewsList } from "../../announcements/AnnouncementsPage";
import { SubscribeButton } from "../../events/Subscribe";
import { ClubDetail } from "../ClubDetail";

/** Kulübün paylaşılabilir sayfası. Adres kulübün kısa adı veya numarasıdır (bildirimler numarayla gelir). */
export function ClubPage({ slug }: { slug: string }) {
  const { data } = useApp();
  const club = data.clubs.find((c) => c.slug === slug || String(c.id) === slug);
  if (!club) return <Missing icon={<UsersRound size={22} />} title={tr("Kulüp bulunamadı")} href="/clubs" label={tr("Tüm kulüpler")} />;
  const upcoming = data.events.filter((e) => e.club_id === club.id && (e.status === "APPROVED" || isCalledOff(e)) && !eventIsOver(e));
  return (
    <div className="space-y-6">
      <Link href="/clubs" className="kb-ring inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:underline">
        <ArrowLeft size={15} /> {tr("Tüm kulüpler")}
      </Link>
      <SectionTitle
        page
        title={club.name}
        action={
          <div className="flex flex-wrap items-center gap-1">
            <EditLink part="clubs" q={club.name} className="rounded-lg px-3 py-1.5 text-link hover:bg-wash2" />
            {club.status === "ACTIVE" && <SubscribeButton club={club} />}
            <ShareButton path={clubPath(club)} title={club.name} />
          </div>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <ClubDetail club={club} />
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="mb-3 font-bold text-ink">{tr("Yaklaşan etkinlikler")}</h3>
            {upcoming.length === 0 && <p className="text-mute text-sm">{tr("Yaklaşan etkinlik yok")}</p>}
            <ul className="space-y-3">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link href={eventPath(e.id)} className="kb-ring block rounded-lg bg-wash p-3 hover:bg-wash2">
                    <span className="block text-xs font-semibold text-link">{fmtDateTime(e.start_time)}</span>
                    <span className="block font-semibold text-ink">{e.title}</span>
                    <span className="text-mute block text-sm">{e.location}</span>
                    {e.status !== "APPROVED" && (
                      <Badge tone={eventState(e).tone} className="mt-1.5">
                        {eventState(e).label}
                      </Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 font-bold text-ink">{tr("Kulübün duyuruları")}</h3>
            <NewsList items={data.announcements.filter((a) => a.club_id === club.id)} />
          </Card>
        </div>
      </div>
    </div>
  );
}
