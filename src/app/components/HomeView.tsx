"use client";

import Link from "next/link";
import { BadgeCheck, BookOpen, CalendarDays, ExternalLink, GraduationCap, Library, Mail, MapPin, Newspaper, Phone, UsersRound } from "lucide-react";
import { eventIsLive, eventIsOver, eventPath, fmtDateTime, approvedOf } from "../lib/constants";
import { hostOf, telHref } from "../lib/site";
import { tr, trx } from "../lib/i18n";
import { useApp } from "./ctx";
import { EditLink, UploadedImage } from "./site";
import { Todo } from "./Todo";
import { Button, Card, EmptyState, SectionTitle } from "./ui";
import { SubscribeButton } from "../events/Subscribe";
import { NewsList } from "../announcements/AnnouncementsPage";
import { HeroSlider, Poster } from "./media";
import { ClubCard } from "../clubs/ClubsPage";

export function HomeView() {
  const app = useApp();
  const featured = approvedOf(app.data.events)
    .filter((e) => !eventIsOver(e))
    .slice(0, 3);
  return (
    <div className="space-y-12">
      <HeroSlider featured={featured} />
      <div className="kb-film-veil space-y-12">
        {app.loading ? (
          <p role="status" className="text-mute text-sm">
            {tr("Duyurular ve etkinlikler yükleniyor…")}
          </p>
        ) : (
          <HomeContent />
        )}
      </div>
    </div>
  );
}

function HomeContent() {
  const app = useApp();
  const d = app.data;
  const clubs = d.clubs.filter((c) => c.status === "ACTIVE");
  const approved = approvedOf(d.events);
  const upcoming = approved.filter((e) => !eventIsOver(e));
  const stats: [string, number][] = [
    [tr("Aktif kulüp"), clubs.length],
    [tr("Kulüp üyesi"), new Set(d.members.filter((m) => m.status === "ACTIVE").map((m) => m.user_id)).size],
    [tr("Onaylı etkinlik"), approved.length],
    [tr("Yaklaşan etkinlik"), upcoming.length],
  ];
  // En hareketli kulüpler öne çıkar: önce yaklaşan etkinliği, sonra üyesi çok olan
  const score = (id: number) => upcoming.filter((e) => e.club_id === id).length * 1000 + d.members.filter((m) => m.club_id === id && m.status === "ACTIVE").length;
  const lively = [...clubs].sort((a, b) => score(b.id) - score(a.id));
  const news = [...d.announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, 5);

  return (
    <>
      <Todo />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" data-testid="stats">
        {stats.map(([l, n]) => (
          <div key={l} className="kb-card flex flex-col-reverse border-t-[3px] border-t-brand p-4 sm:p-5">
            <dt className="text-mute text-sm">{l}</dt>
            <dd className="font-head text-3xl font-extrabold tabular-nums text-ink">{n}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle
            title={tr("Yaklaşan etkinlikler")}
            action={
              <Link href="/events" className="text-sm font-medium text-link hover:underline">
                {tr("Tüm etkinlikler")}
              </Link>
            }
          />
          {upcoming.length === 0 && (
            <div className="mt-4">
              <EmptyState
                icon={<CalendarDays size={22} />}
                title={tr("Şu anda yayında etkinlik yok.")}
                hint={tr("Takvime abone olursanız yeni etkinlikler kendiliğinden takviminizde görünür.")}
                action={<SubscribeButton />}
              />
            </div>
          )}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {upcoming.slice(0, 4).map((e) => (
              <Link key={e.id} href={eventPath(e.id)} className="kb-ring kb-card kb-card-hover flex flex-col overflow-hidden">
                <Poster ev={e} className="h-36" />
                <span className="flex flex-1 flex-col gap-1 p-4">
                  <span className="text-xs font-semibold text-link">{eventIsLive(e) ? tr("Şu an devam ediyor") : fmtDateTime(e.start_time)}</span>
                  <span className="font-bold leading-snug text-ink">{e.title}</span>
                  <span className="text-mute text-sm">{d.clubs.find((c) => c.id === e.club_id)?.name}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle
            title={tr("Duyurular")}
            action={
              <Link href="/announcements" className="text-sm font-medium text-link hover:underline">
                {tr("Tüm duyurular")}
              </Link>
            }
          />
          <div className="mt-4">
            <NewsList items={news} />
          </div>
        </section>
      </div>

      <section>
        <SectionTitle
          title={tr("Kulüpler")}
          action={
            <Link href="/clubs" className="text-sm font-medium text-link hover:underline">
              {tr("Tüm kulüpler")}
            </Link>
          }
        />
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {lively.slice(0, 6).map((c) => (
            <ClubCard key={c.id} club={c} />
          ))}
        </div>
      </section>

      <QuickLinks />

      {app.site.photos.length > 0 && (
        <section>
          <SectionTitle title={tr("Kampüsten")} action={<EditLink part="images" label={tr("Fotoğrafları düzenle")} />} />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {app.site.photos.map((p, i) => (
              <UploadedImage
                key={`${i}${p.src}`}
                src={p.src}
                alt={trx(p.alt)}
                width={1200}
                height={800}
                sizes="(max-width: 640px) 100vw, 400px"
                className="aspect-[3/2] w-full rounded-2xl object-cover"
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** Portaldan ve üniversitenin resmî sitesinden sık gidilen yerler ile SKS'nin iletişim bilgileri */
function QuickLinks() {
  const app = useApp();
  const { site } = app;
  const portal = [
    ["/clubs", tr("Kulüp bul"), tr("Fakülte ve ilgi alanına göre arayın"), UsersRound],
    ["/guide#kulup-kurma", tr("Kulüp nasıl kurulur?"), tr("Yönergenin adım adım özeti"), BookOpen],
    ["/verify", tr("Belge doğrulama"), tr("Katılım belgesini kodla denetleyin"), BadgeCheck],
  ] as const;
  const official = [
    [site.link_news, tr("Üniversite haberleri"), Newspaper],
    [site.link_calendar, tr("Akademik takvim"), CalendarDays],
    [site.link_library, tr("Kütüphane"), Library],
    [site.link_units, tr("Fakülteler ve birimler"), GraduationCap],
  ] as const;
  const line = "kb-ring flex w-fit items-start gap-2 rounded hover:underline";
  return (
    <section>
      <SectionTitle title={tr("Hızlı erişim")} action={<EditLink part="info" />} />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-2 font-bold text-ink">{tr("Portal")}</h3>
          <ul className="divide-y divide-line">
            {portal.map(([href, title, sub, Icon]) => (
              <li key={href}>
                <Link href={href} className="kb-ring group flex items-start gap-3 rounded py-2.5">
                  <Icon size={18} className="mt-0.5 shrink-0 text-link" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink group-hover:underline">{title}</span>
                    <span className="text-mute block text-xs">{sub}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h3 className="mb-2 font-bold text-ink">{tr("Üniversite")}</h3>
          <ul className="divide-y divide-line">
            {official.map(([href, title, Icon]) => (
              <li key={title}>
                <a href={href} target="_blank" rel="noreferrer" className="kb-ring group flex items-center gap-3 rounded py-2.5 text-sm font-semibold text-ink">
                  <Icon size={18} className="shrink-0 text-link" />
                  <span className="min-w-0 flex-1 group-hover:underline">{title}</span>
                  <ExternalLink size={14} className="shrink-0 text-mute" />
                </a>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col p-5">
          <h3 className="mb-2 font-bold text-ink">{tr("SKS Daire Başkanlığı")}</h3>
          <p className="text-sm text-soft">{tr("Kulüplerin kuruluşu, etkinlik onayı, kültür, spor ve sağlık hizmetleri için başvuru yeri.")}</p>
          <address className="mt-4 flex-1 space-y-2.5 text-sm not-italic text-soft">
            <a href={site.link_map} target="_blank" rel="noreferrer" className={line}>
              <MapPin size={16} className="mt-0.5 shrink-0 text-link" /> <span className="min-w-0">{site.address}</span>
            </a>
            <a href={telHref(site.phone)} className={line}>
              <Phone size={16} className="mt-0.5 shrink-0 text-link" /> {site.phone}
            </a>
            <a href={`mailto:${site.email}`} className={line}>
              <Mail size={16} className="mt-0.5 shrink-0 text-link" /> <span className="min-w-0">{site.email}</span>
            </a>
          </address>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!app.profile && (
              <Button size="sm" onClick={app.requireAuth}>
                {tr("Portala giriş")}
              </Button>
            )}
            <a href={site.link_sks} target="_blank" rel="noreferrer" className="kb-ring rounded text-sm font-medium text-link hover:underline">
              {hostOf(site.link_sks)}
            </a>
          </div>
        </Card>
      </div>
    </section>
  );
}
