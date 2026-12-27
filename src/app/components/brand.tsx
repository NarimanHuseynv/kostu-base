"use client";

import Image from "next/image";
import { useState } from "react";
import { tr } from "../lib/i18n";
import type { Club } from "../lib/types";

/** Resmî KOSTÜ amblemi (kocaelisaglik.edu.tr) */
export function Brand({ size = 40 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-white" style={{ width: size, height: size }}>
      <Image src="/images/kostu-logo.png" alt={tr("Kocaeli Sağlık ve Teknoloji Üniversitesi logosu")} width={size} height={size} loading="eager" />
    </span>
  );
}

const EDGE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

/** Üç boyutlu amblem: açılışta ve üzerine gelince bir tur döner. Kalınlığı üst üste dairelerden oluşur. */
export function Brand3D({ size = 132 }: { size?: number }) {
  const face = { src: "/images/kostu-logo.png", width: size, height: size, loading: "eager" } as const;
  return (
    <span className="kb-coin" style={{ width: size, height: size }}>
      <span>
        {EDGE.map((z) => (
          <span key={z} aria-hidden className="kb-coin-edge" style={{ transform: `translateZ(${z}px)` }} />
        ))}
        <Image {...face} alt={tr("Kocaeli Sağlık ve Teknoloji Üniversitesi logosu")} className="bg-white" style={{ transform: "translateZ(5.5px)" }} />
        <Image {...face} alt="" className="bg-white" style={{ transform: "rotateY(180deg) translateZ(5.5px)" }} />
      </span>
    </span>
  );
}

/** Resmî yatay logo. Lacivert yazı koyu zeminde okunmadığından orada, üniversite sitesindeki gibi beyaz kullanılır. */
export function BrandWide({ width = 200, white = false, lazy = false }: { width?: number; white?: boolean; lazy?: boolean }) {
  return (
    <Image
      src="/images/kostu-logo-yatay.png"
      alt={tr("KOSTÜ, Kocaeli Sağlık ve Teknoloji Üniversitesi")}
      width={width}
      height={Math.round(width * 0.554)}
      loading={lazy ? "lazy" : "eager"}
      className={white ? "brightness-0 invert" : "dark:brightness-0 dark:invert"}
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
