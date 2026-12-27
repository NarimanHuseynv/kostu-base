"use client";

import { useState } from "react";
import { tr } from "../lib/i18n";
import { SITE } from "../lib/site";
import type { Club } from "../lib/types";
import { useApp } from "./ctx";
import { SiteImage } from "./site";

/** Üniversitenin amblemi (varsayılanı kocaelisaglik.edu.tr'deki resmî amblem) */
export function Brand({ size = 40 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-white" style={{ width: size, height: size }}>
      <SiteImage
        name="image_logo"
        alt={tr("Kocaeli Sağlık ve Teknoloji Üniversitesi logosu")}
        width={size}
        height={size}
        loading="eager"
        className="h-full w-full rounded-full object-contain"
      />
    </span>
  );
}

const EDGE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

/** Üç boyutlu amblem: açılışta ve üzerine gelince bir tur döner. Kalınlığı üst üste dairelerden oluşur. */
export function Brand3D({ size = 132 }: { size?: number }) {
  const face = { name: "image_logo", width: size, height: size, loading: "eager", className: "bg-white object-contain" } as const;
  return (
    <span className="kb-coin" style={{ width: size, height: size }}>
      <span>
        {EDGE.map((z) => (
          <span key={z} aria-hidden className="kb-coin-edge" style={{ transform: `translateZ(${z}px)` }} />
        ))}
        <SiteImage {...face} alt={tr("Kocaeli Sağlık ve Teknoloji Üniversitesi logosu")} style={{ width: size, height: size, transform: "translateZ(5.5px)" }} />
        <SiteImage {...face} style={{ width: size, height: size, transform: "rotateY(180deg) translateZ(5.5px)" }} />
      </span>
    </span>
  );
}

/**
 * Yatay logo. Resmî logonun lacivert yazısı koyu zeminde okunmadığından orada, üniversite sitesindeki gibi beyaz kullanılır.
 * Süper adminin yüklediği logo kendi renkleriyle, beyaz bir zeminde durur.
 */
export function BrandWide({ width = 200, white = false, lazy = false }: { width?: number; white?: boolean; lazy?: boolean }) {
  const own = useApp().site.image_logo_wide !== SITE.image_logo_wide;
  const height = Math.round(width * 0.554);
  return (
    <SiteImage
      name="image_logo_wide"
      alt={tr("KOSTÜ, Kocaeli Sağlık ve Teknoloji Üniversitesi")}
      width={width}
      height={height}
      loading={lazy ? "lazy" : "eager"}
      className={own ? "rounded-lg bg-white object-contain p-2" : white ? "brightness-0 invert" : "dark:brightness-0 dark:invert"}
      style={own ? { width, height } : undefined}
    />
  );
}

/** Kulüp amblemi; görsel yoksa veya yüklenemezse kulüp simgesi gösterilir (kırık görsel kalmaz) */
export function ClubLogo({ club, size = 52 }: { club: Pick<Club, "name" | "logo_url" | "logo_emoji">; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (club.logo_url && failed !== club.logo_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- adres kulüp başkanının yüklediği dosya olabilir
      <img
        src={club.logo_url}
        alt={tr("{name} amblemi", { name: club.name })}
        width={size}
        height={size}
        onError={() => setFailed(club.logo_url)}
        className="shrink-0 rounded-full bg-white object-cover ring-1 ring-line"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-wash ring-1 ring-line" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {club.logo_emoji}
    </span>
  );
}
