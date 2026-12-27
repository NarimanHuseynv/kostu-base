"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { tr } from "../lib/i18n";
import { SITE, type ImageKey } from "../lib/site";
import { useApp } from "./ctx";

/** Süper adminin değiştirebildiği görsel. Yüklediği dosya açılmazsa sitenin kendi görseli gösterilir. */
export function SiteImage({ name, alt = "", ...img }: { name: ImageKey; alt?: string } & Omit<ImageProps, "src" | "alt" | "onError">) {
  const src = useApp().site[name];
  const [failed, setFailed] = useState("");
  return <Image {...img} src={failed === src ? SITE[name] : src} alt={alt} onError={src === SITE[name] ? undefined : () => setFailed(src)} />;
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
