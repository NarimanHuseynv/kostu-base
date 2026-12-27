"use client";

import { useState } from "react";
import Image from "next/image";
import { ExternalLink, Loader2, Play } from "lucide-react";
import { tr, trx } from "../lib/i18n";
import { SITES, WRONG_LINK, findVideo, type Video, type VideoLinks, type VideoSite, type VideoText } from "../lib/video";
import { Field, Modal } from "./ui";

type Clip = Video & { title: string };
const NAME = { youtube: "YouTube", instagram: "Instagram" };
const openText = (site: VideoSite) => (site === "youtube" ? tr("YouTube'da aç") : tr("Instagram'da aç"));

/** Satırın videoları: YouTube ve Instagram birlikte bulunabilir */
export const clipsOf = (row: VideoLinks, title: string): Clip[] =>
  SITES.flatMap((site) => {
    const v = findVideo(row[`video_${site}`], site);
    return v ? [{ ...v, title }] : [];
  });

function Cover({ v }: { v: Clip }) {
  const [failed, setFailed] = useState(false);
  const Icon = v.embed ? Play : ExternalLink;
  return (
    <>
      {v.poster && !failed && (
        // Kapak görselini sunucumuz indirir; ziyaretçinin tarayıcısı YouTube'a bağlanmaz
        <Image src={v.poster} alt="" fill sizes="(max-width: 640px) 50vw, 360px" onError={() => setFailed(true)} className="object-cover transition group-hover:scale-105" />
      )}
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-black/75 ring-1 ring-white/50 transition group-hover:bg-black">
          <Icon size={20} className={v.embed ? "ml-0.5 fill-white" : ""} />
        </span>
      </span>
      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-2 py-0.5 text-xs font-semibold">{v.embed ? NAME[v.site] : openText(v.site)}</span>
    </>
  );
}

/** Videolar yalnızca kapaklarıyla durur: oynat düğmesine basılmadan YouTube ve Instagram'a istek gitmez. titled: altında adı yazar */
export function Videos({ clips, titled, className = "grid grid-cols-2 gap-2 sm:grid-cols-3" }: { clips: Clip[]; titled?: boolean; className?: string }) {
  const [open, setOpen] = useState<Clip | null>(null);
  if (clips.length === 0) return null;
  const box = "kb-ring group relative block aspect-video w-full overflow-hidden rounded-lg bg-navy text-white";
  return (
    <>
      <ul className={className} aria-label={tr("Videolar")}>
        {clips.map((v) => (
          <li key={`${v.url} ${v.title}`} className="min-w-0">
            {v.embed ? (
              <button type="button" onClick={() => setOpen(v)} aria-label={tr("{x} videosunu oynat: {title}", { x: NAME[v.site], title: v.title })} className={box}>
                <Cover v={v} />
              </button>
            ) : (
              <a href={v.url} target="_blank" rel="noopener noreferrer" aria-label={`${openText(v.site)}: ${v.title}`} className={box}>
                <Cover v={v} />
              </a>
            )}
            {titled && <p className="mt-1 text-sm text-soft">{v.title}</p>}
          </li>
        ))}
      </ul>
      {open && <Player v={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Player({ v, onClose }: { v: Clip; onClose: () => void }) {
  const size =
    v.site === "instagram"
      ? "h-[62vh] max-sm:-mx-5 sm:mx-auto sm:w-[400px]" // Instagram kendi çerçevesini kaydırır
      : v.tall
        ? "mx-auto aspect-[9/16] h-[62vh] max-w-full"
        : "mx-auto aspect-video max-w-[calc(62vh*16/9)]";
  return (
    <Modal
      open
      onClose={onClose}
      size={v.tall ? "md" : "xl"}
      title={v.title}
      footer={
        <a href={v.url} target="_blank" rel="noopener noreferrer" className="kb-ring inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:underline">
          <ExternalLink size={14} /> {openText(v.site)}
        </a>
      }
    >
      <div className={`relative grid place-items-center overflow-hidden bg-black text-white sm:rounded-lg ${size}`}>
        <Loader2 aria-hidden className="absolute animate-spin" size={26} />
        <iframe
          src={v.embed!}
          title={tr("{x} videosu: {title}", { x: NAME[v.site], title: v.title })}
          allow="autoplay; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" // YouTube oynatmak için sitenin adresini ister
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    </Modal>
  );
}

/** İki bağlantı alanı. Öteki sitenin bağlantısı yapıştırılırsa boş olan doğru alana geçer. */
export function VideoFields({ value, onChange }: { value: VideoText; onChange: (v: VideoText) => void }) {
  const set = (site: VideoSite, text: string) => {
    const other = site === "youtube" ? "instagram" : "youtube";
    const swap = !value[other] && !findVideo(text, site) && findVideo(text, other);
    onChange(swap ? { ...value, [site]: "", [other]: text } : { ...value, [site]: text });
  };
  const hint = {
    youtube: tr("Video veya Shorts bağlantısı. Video herkese açık ya da liste dışı olmalı."),
    instagram: tr("Reels veya gönderi bağlantısı. Hesap herkese açık olmalı."),
  };
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {SITES.map((site) => {
        const v = findVideo(value[site], site);
        return (
          <Field key={site} label={site === "youtube" ? tr("YouTube videosu") : tr("Instagram videosu")} hint={hint[site]}>
            <input
              className="kb-input"
              inputMode="url"
              autoComplete="off"
              placeholder={site === "youtube" ? "https://youtu.be/…" : "https://www.instagram.com/reel/…"}
              value={value[site]}
              onChange={(e) => set(site, e.target.value)}
            />
            <span className="mt-1 block text-xs empty:hidden" aria-live="polite">
              {v?.embed ? (
                <span className="text-ok">
                  {site === "youtube" ? tr("Video tanındı, portalda oynar.") : tr("Video tanındı, portalda oynar. Telifli müzik varsa Instagram'da açılır.")}
                </span>
              ) : v ? (
                <span className="text-warn">
                  {tr("Bu kısa bağlantı Instagram'da açılır. Portalda oynaması için videoyu tarayıcıda açıp adres çubuğundaki bağlantıyı yapıştırın.")}
                </span>
              ) : value[site].trim() ? (
                <span className="text-bad">{trx(WRONG_LINK[site])}</span>
              ) : null}
            </span>
          </Field>
        );
      })}
    </div>
  );
}
