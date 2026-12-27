"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { tr } from "../lib/i18n";
import { useApp } from "./ctx";
import { useLang } from "./prefs";
import { EmptyState } from "./ui";

const BUTTON = "kb-ring inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hi";

export function NotFoundView() {
  useLang();
  return (
    <div className="kb-card mx-auto max-w-lg p-8 text-center">
      <p className="font-head text-5xl font-extrabold text-accent">404</p>
      <h1 className="mt-3 text-xl font-bold text-ink">{tr("Sayfa bulunamadı")}</h1>
      <p className="mb-5 mt-2 text-sm text-mute">{tr("Aradığınız sayfa kaldırılmış veya adresi değişmiş olabilir.")}</p>
      <Link href="/" className={BUTTON}>
        {tr("Ana sayfaya dön")}
      </Link>
    </div>
  );
}

/** Etkinlik veya kulüp sayfasında kayıt yoksa. Oturum okunana kadar bekler: kayıt yalnızca yetkiliye açık olabilir. */
export function Missing({ icon, title, href, label }: { icon: ReactNode; title: string; href: string; label: string }) {
  const { ready } = useApp();
  if (!ready)
    return (
      <p role="status" className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-mute">
        <Loader2 className="animate-spin" size={18} /> {tr("Yükleniyor…")}
      </p>
    );
  return (
    <EmptyState
      icon={icon}
      title={title}
      hint={tr("Kaldırılmış, henüz yayımlanmamış veya size açık olmayan bir kayıt olabilir.")}
      action={
        <Link href={href} className={BUTTON}>
          {label}
        </Link>
      }
    />
  );
}
