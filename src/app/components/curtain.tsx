"use client";

// Giriş ve çıkış geçişi: perde kapanır, altında kullanıcının verisi iner ve sayfa değişir, perde açılır.
// Süreler globals.css'teki .kb-curtain ile aynıdır. Veri hazırsa geçişin tamamı yarım saniyeden kısadır.
import { useCallback, useRef, useState } from "react";
import { Brand } from "./brand";

const CLOSE = 160; // ms
const HOLD = 120; // yazının okunması için perdenin kapalı kaldığı en kısa süre
const OPEN = 200;
const LIMIT = 6000; // ağ çok yavaşsa perde daha fazla beklemez; iş arkada sürer

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Adres değişene kadar bekler; sayfa gelmezse birkaç saniye sonra beklemeyi bırakır */
export async function moved(from: string) {
  for (let i = 0; i < 100 && window.location.pathname === from; i++) await wait(30);
}

export function useCurtain() {
  const [look, setLook] = useState<{ title: string; text: string; open?: boolean } | null>(null);
  const moving = useRef(false);

  /**
   * work, ekranı değiştirmeden önce closed sözünü bekler: değişiklik yarı saydam perdeden görünmez.
   * Dönen söz perde açılmaya başlarken sonuçlanır; geçiş sürerken gelen ikinci istek yok sayılır.
   * Hareketi azaltmayı seçen kullanıcıda iş perdesiz yapılır.
   */
  const cover = useCallback(async (title: string, text: string, work: (closed: Promise<void>) => Promise<void>) => {
    if (moving.current) return;
    moving.current = true;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) setLook({ title, text });
    const lift = () => setLook((l) => l && { ...l, open: true });
    const late = setTimeout(lift, LIMIT);
    try {
      await Promise.all(still ? [work(Promise.resolve())] : [work(wait(CLOSE)), wait(CLOSE + HOLD)]);
    } finally {
      moving.current = false;
      clearTimeout(late);
      lift();
      setTimeout(() => setLook((l) => (l?.open ? null : l)), OPEN);
    }
  }, []);

  const curtain = look && (
    <div role="status" className="kb-curtain" data-open={look.open}>
      <div>
        <Brand size={84} />
        <p className="mt-5 font-head text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{look.title}</p>
        <p className="mt-1.5 text-soft">{look.text}</p>
        <span aria-hidden />
      </div>
    </div>
  );
  return { curtain, cover, moving };
}
