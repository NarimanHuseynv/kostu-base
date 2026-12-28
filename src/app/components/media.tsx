"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { eventPath, fmtDateTime } from "../lib/constants";
import { tr } from "../lib/i18n";
import { SITE } from "../lib/site";
import type { EventItem } from "../lib/types";
import { useApp } from "./ctx";
import { HomeFilm } from "./film";
import { EditLink, SiteImage } from "./site";
import { Lightbox } from "./ui";
import { Videos, clipsOf } from "./video";

type Photo = { src: string; alt: string };

function Thumbs({ photos, className }: { photos: Photo[]; className: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className={className}>
        {photos.map((p, i) => (
          <li key={`${i}-${p.src}`}>
            <button onClick={() => setOpen(i)} aria-label={tr("{x}, büyüt", { x: p.alt })} className="kb-ring block w-full overflow-hidden rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi */}
              <img src={p.src} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Lightbox images={photos} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Etkinlik sonrası fotoğraflar */
export function PhotoGrid({ events }: { events: EventItem[] }) {
  const photos = events.flatMap((e) => (e.gallery ?? []).map((src) => ({ src, alt: e.title })));
  return photos.length > 0 ? <Thumbs photos={photos} className="grid grid-cols-3 gap-2 sm:grid-cols-4" /> : null;
}

/** Afişler, etkinlik fotoğrafları ve videoları */
export function PosterGallery({ events }: { events: EventItem[] }) {
  const { data } = useApp();
  const club = (e: EventItem) => data.clubs.find((c) => c.id === e.club_id)?.name ?? "";
  const posters = [...events]
    .reverse()
    .filter((e) => e.poster_url)
    .map((e) => ({ src: e.poster_url!, alt: `${e.title}, ${club(e)}` }));
  const shot = events.filter((e) => e.gallery?.length);
  const clips = [...events].reverse().flatMap((e) => clipsOf(e, e.title));
  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-xl font-bold text-ink">{tr("Afişler")}</h2>
        {posters.length ? (
          <Thumbs photos={posters} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" />
        ) : (
          <p className="text-mute text-sm">{tr("Bu seçimde afiş yok.")}</p>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold text-ink">{tr("Etkinlik fotoğrafları")}</h2>
        {shot.length ? <PhotoGrid events={shot} /> : <p className="text-mute text-sm">{tr("Henüz fotoğraf eklenmemiş.")}</p>}
      </section>
      {clips.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold text-ink">{tr("Etkinlik videoları")}</h2>
          <Videos clips={clips} titled className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" />
        </section>
      )}
    </div>
  );
}

/** Ana sayfa vitrini: tanıtım ve öne çıkan yaklaşan etkinlikler. Otomatik geçiş durdurulabilir (WCAG 2.2.2). */
export function HeroSlider({ featured }: { featured: EventItem[] }) {
  const { data, site } = useApp();
  const [at, setAt] = useState(0);
  const [play, setPlay] = useState(true);
  const n = featured.length + 1;
  const i = at % n;
  const go = (d: number) => {
    setPlay(false);
    setAt((i + d + n) % n);
  };
  useEffect(() => {
    if (!play || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAt((x) => (x + 1) % n), 7000);
    return () => clearInterval(t);
  }, [play, n]);
  const ev = i === 0 ? null : featured[i - 1];
  const image = ev ? "image_event" : "image_home";
  const builtIn = site[image] === SITE[image];
  const link = "rounded-lg px-5 py-2.5 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";
  const edit = "absolute right-4 top-4 rounded-lg bg-navy px-3 py-2 text-white ring-1 ring-white/50 hover:bg-navy/80";
  return (
    <section
      aria-roledescription={tr("slayt gösterisi")}
      aria-label={tr("Öne çıkanlar")}
      className="kb-hero relative -mx-4 -mt-7 grid grid-cols-1 overflow-hidden bg-navy text-white sm:mx-0 sm:mt-0 sm:rounded-3xl lg:min-h-[430px] lg:grid-cols-[1fr_1.25fr]"
    >
      <HomeFilm />
      <div className="kb-hero-media relative h-60 sm:h-80 lg:order-2 lg:h-auto">
        {ev?.poster_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- afiş Supabase Storage adresi olabilir
          <img key={ev.id} src={ev.poster_url} alt="" className="kb-fade absolute inset-0 h-full w-full object-cover" />
        ) : (
          <SiteImage
            name={image}
            alt={ev || !builtIn ? "" : tr("KOSTÜ kampüsü ve “I love KOSTÜ” yazısı")}
            fill
            sizes="(max-width: 1024px) 100vw, 720px"
            preload={!ev}
            className={`kb-hero-photo object-cover ${builtIn ? "object-[25%_70%]" : ""}`}
          />
        )}
        {/* Afişli slaytta görsel etkinliğin kendi kaydından değişir. Video oynarken fotoğrafın yerinde video görünür. */}
        {ev?.poster_url ? (
          <EditLink part="events" q={ev.title} label={tr("Görseli değiştir")} className={edit} />
        ) : (
          <>
            <EditLink part="images" label={tr("Görseli değiştir")} className={`kb-film-off ${edit}`} />
            <EditLink part="images" label={tr("Videoları düzenle")} className={`kb-film-on ${edit}`} />
          </>
        )}
      </div>
      <div className="flex flex-col justify-center px-5 pb-16 pt-8 sm:px-10">
        {ev ? (
          <div key={ev.id} className="kb-fade">
            <span className="rounded-full bg-accent-fill px-3 py-1 text-xs font-semibold">{tr("Öne çıkan etkinlik")}</span>
            <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{ev.title}</h2>
            <p className="mt-3 text-base">
              {fmtDateTime(ev.start_time)}, {ev.location}
            </p>
            <p className="text-white/80">{data.clubs.find((c) => c.id === ev.club_id)?.name}</p>
            <div className="mt-6 flex">
              <Link href={eventPath(ev.id)} className={`${link} bg-white text-navy hover:bg-white/85`}>
                {tr("Etkinliği gör")}
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{tr("KOSTÜ’de kulüpler ve etkinlikler")}</h1>
            <p className="mt-3 max-w-xl text-base sm:text-lg">{tr("Kulüplere başvurun, servisli etkinliklere kaydolun, yoklamanızı QR ile verin.")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/clubs" className={`${link} bg-white text-navy hover:bg-white/85`}>
                {tr("Kulüpleri incele")}
              </Link>
              <Link href="/events" className={`${link} ring-1 ring-white/60 hover:bg-white/15`}>
                {tr("Etkinlik takvimi")}
              </Link>
            </div>
          </div>
        )}
      </div>
      {n > 1 && (
        <div className="absolute bottom-4 left-5 flex items-center gap-1 sm:left-10">
          {(
            [
              [tr("Önceki"), () => go(-1), ChevronLeft],
              [play ? tr("Otomatik geçişi durdur") : tr("Otomatik geçişi başlat"), () => setPlay(!play), play ? Pause : Play],
              [tr("Sonraki"), () => go(1), ChevronRight],
            ] as const
          ).map(([l, fn, Icon]) => (
            <button
              key={l}
              onClick={fn}
              aria-label={l}
              title={l}
              className="rounded-full p-2 ring-1 ring-white/40 hover:bg-white/15 focus-visible:outline-3 focus-visible:outline-white"
            >
              <Icon size={17} />
            </button>
          ))}
          <span className="ml-2 text-sm tabular-nums">
            {i + 1}/{n}
          </span>
        </div>
      )}
    </section>
  );
}

/** Afiş yoksa veya yüklenemezse sitenin etkinlik görseli kullanılır. whole: afiş kırpılmaz, boşluğu bulanık kopyası doldurur. zoom: tıklanınca büyür. */
export function Poster({ ev, className, whole, zoom }: { ev: EventItem; className: string; whole?: boolean; zoom?: boolean }) {
  const { site } = useApp();
  const [failed, setFailed] = useState(0); // açılmayan adres sayısı
  const [open, setOpen] = useState(false);
  const sources = [ev.poster_url, site.image_poster, SITE.image_poster].filter((x) => !!x) as string[];
  const src = sources[Math.min(failed, sources.length - 1)];
  const own = src === ev.poster_url;
  const fill = "absolute inset-0 h-full w-full";
  const box = `relative block w-full overflow-hidden ${className}`;
  /* eslint-disable @next/next/no-img-element -- afiş Supabase Storage adresi olabilir */
  const body = (
    <>
      {own && whole && <img src={src} alt="" loading="lazy" className={`${fill} scale-125 object-cover blur-lg`} />}
      <img src={src} alt="" loading="lazy" onError={() => setFailed(failed + 1)} className={`${fill} ${own && whole ? "object-contain" : "object-cover"}`} />
    </>
  );
  /* eslint-enable @next/next/no-img-element */
  if (!zoom || !own) return <span className={box}>{body}</span>;
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={tr("{x}, büyüt", { x: ev.title })} className={`kb-ring focus-visible:-outline-offset-4 ${box}`}>
        {body}
      </button>
      {open && <Lightbox images={[{ src, alt: ev.title }]} start={0} onClose={() => setOpen(false)} />}
    </>
  );
}
