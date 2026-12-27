import type { Metadata } from "next";
import { LangBoot } from "../../components/prefs";
import { fmtDateTime, isCalledOff } from "../../lib/constants";
import { SITE_URL, getPublicData } from "../../lib/public-data";
import { siteOf } from "../../lib/site";
import type { EventItem } from "../../lib/types";
import { EventPage } from "./EventPage";

const published = async () => ((await getPublicData().catch(() => null))?.events ?? []).filter((e) => e.status === "APPROVED" || isCalledOff(e));

/** Yayındaki etkinlikler derlemede hazırlanır, sonradan eklenenler ilk istekte. Liste boş olamaz; "0" hiçbir etkinliğin numarası değildir. */
export async function generateStaticParams() {
  return [{ id: "0" }, ...(await published()).map((e) => ({ id: String(e.id) }))];
}

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const { id } = await params;
  const ev = (await published()).find((e) => String(e.id) === id);
  if (!ev) return { title: "Etkinlik", robots: { index: false } };
  const description = [fmtDateTime(ev.start_time), ev.location, ev.description].filter(Boolean).join(" · ").slice(0, 180);
  return { title: ev.title, description, openGraph: { title: ev.title, description, images: [ev.poster_url ?? siteOf((await getPublicData()).site).image_poster] } };
}

/** Arama motorlarının etkinlik kartı göstermesi için schema.org verisi */
const jsonLd = (ev: EventItem, club: string) => ({
  "@context": "https://schema.org",
  "@type": "Event",
  name: ev.title,
  description: ev.description ?? undefined,
  startDate: ev.start_time,
  endDate: ev.end_time,
  eventStatus: `https://schema.org/${isCalledOff(ev) ? "EventCancelled" : "EventScheduled"}`,
  eventAttendanceMode: `https://schema.org/${ev.mode === "Online" ? "Online" : "Offline"}EventAttendanceMode`,
  location:
    ev.mode === "Online" ? { "@type": "VirtualLocation", url: `${SITE_URL}/events/${ev.id}` } : { "@type": "Place", name: ev.location, address: "Başiskele, Kocaeli, Türkiye" },
  organizer: { "@type": "Organization", name: club, url: SITE_URL },
  image: ev.poster_url ? new URL(ev.poster_url, SITE_URL).href : undefined,
});

export default async function Page({ params }: PageProps<"/events/[id]">) {
  const { id } = await params;
  const ev = (await published()).find((e) => String(e.id) === id);
  const club = ev && (await getPublicData()).clubs?.find((c) => c.id === ev.club_id)?.name;
  return (
    <>
      {ev && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(ev, club ?? "KOSTÜ")).replace(/</g, "\\u003c") }} />}
      <EventPage id={Number(id)} />
      <LangBoot />
    </>
  );
}
