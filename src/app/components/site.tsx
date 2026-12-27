"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { tr } from "../lib/i18n";
import { SITE, type ImageKey } from "../lib/site";
import { useApp } from "./ctx";

/** Yüklenmiş görsel: küçültülmüş hâli gelmezse dosyanın kendisi, o da açılmazsa verilen yedek gösterilir */
export function UploadedImage({ src, fallback, alt, ...img }: { src: string; fallback?: string } & Omit<ImageProps, "src" | "onError">) {
  const [failed, setFailed] = useState({ src, step: 0 });
  const step = failed.src === src ? failed.step : 0; // 0: küçültülmüş, 1: dosyanın kendisi, 2: yedek
  const last = src.startsWith("/") ? 0 : fallback ? 2 : 1;
  return (
    <Image {...img} src={step === 2 && fallback ? fallback : src} unoptimized={step === 1} alt={alt} onError={step < last ? () => setFailed({ src, step: step + 1 }) : undefined} />
  );
}

/** Süper adminin değiştirebildiği görsel */
export function SiteImage({ name, alt = "", ...img }: { name: ImageKey; alt?: string } & Omit<ImageProps, "src" | "alt" | "onError">) {
  return <UploadedImage {...img} src={useApp().site[name]} fallback={SITE[name]} alt={alt} />;
}

export type SystemPart = "images" | "texts" | "info" | "users" | "clubs" | "events" | "venues" | "announcements" | "videos" | "certificates";

/** Yalnızca süper adminde görünen kısayol: Sistem yönetiminde ilgili bölümü, q verilirse o kaydı açar */
export function EditLink({
  part,
  q,
  label = tr("Düzenle"),
  className = "rounded text-link hover:underline",
}: {
  part: SystemPart;
  q?: string;
  label?: string;
  className?: string;
}) {
  if (!useApp().isSuper) return null;
  return (
    <Link href={`/system?p=${part}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`kb-ring inline-flex shrink-0 items-center gap-1.5 text-sm font-medium ${className}`}>
      <Pencil size={14} /> {label}
    </Link>
  );
}
