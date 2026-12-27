"use client";

import { Share2 } from "lucide-react";
import { tr } from "../lib/i18n";
import { useApp } from "./ctx";
import { Button } from "./ui";

/** Telefonda paylaşım menüsünü açar, bilgisayarda bağlantıyı panoya kopyalar */
export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const { notify } = useApp();
  async function share() {
    const url = window.location.origin + path;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) return navigator.share({ title, url }).catch(() => undefined); // menüyü kapatmak hata değildir
    try {
      await navigator.clipboard.writeText(url);
      notify(tr("Bağlantı kopyalandı."));
    } catch {
      notify(url, "info"); // pano izni yoksa adres ekranda gösterilir
    }
  }
  return (
    <Button variant="ghost" size="sm" className={className} onClick={share}>
      <Share2 size={14} /> {tr("Paylaş")}
    </Button>
  );
}
