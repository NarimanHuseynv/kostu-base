"use client";

// Giriş ve çıkış geçişi: perde kapanır, altında kullanıcının verisi iner ve sayfa değişir, perde açılır.
// Kapanış ve açılış süreleri globals.css'teki .kb-curtain ile aynıdır. Veri hazırsa geçişin tamamı yaklaşık yarım saniyedir.
import { useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "./brand";

const CLOSE = 160; // ms
const HOLD = 80; // yazının okunması için perdenin kapalı kaldığı en kısa süre
const OPEN = 200;
const LIMIT = 8000; // ağ çok yavaşsa perde daha fazla beklemez, iş arkada sürer. Supabase istemcisi düşen isteği 7 saniye yineler; perde hata yazısından önce açılmaz.

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Adres değişene kadar bekler; sayfa gelmezse birkaç saniye sonra beklemeyi bırakır */
export async function moved(from: string) {
  for (let i = 0; i < 100 && window.location.pathname === from; i++) await wait(30);
}

export function useCurtain() {
  const [look, setLook] = useState<{ title: string; text: string; shut: () => void; open?: boolean } | null>(null);
  const moving = useRef(false);

  // Perde, açılışı bitince kalkar (onTransitionEnd). Tarayıcı haber vermezse saydam duran perdeyi bu zamanlayıcı kaldırır.
  const open = look?.open;
  useEffect(() => {
    if (!open) return;
    const done = setTimeout(() => setLook(null), OPEN * 5);
    return () => clearTimeout(done);
  }, [open]);

  /**
   * Kapanış ve açılışın bittiğini tarayıcı bildirir; yoğun bir bilgisayarda ikisi de geç başlayabildiği için süre saymak yetmez.
   * work, ekranı değiştirmeden önce closed sözünü bekler: değişiklik yarı saydam perdeden görünmez.
   * Dönen söz perde açılmaya başlarken sonuçlanır; geçiş sürerken gelen ikinci istek yok sayılır.
   * Hareketi azaltmayı seçen kullanıcıda iş perdesiz yapılır.
   */
  const cover = useCallback(async (title: string, text: string, work: (closed: Promise<void>) => Promise<void>) => {
    if (moving.current) return;
    moving.current = true;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const closed = new Promise<void>((shut) => {
      if (still) return shut();
      setLook({ title, text, shut });
      setTimeout(shut, CLOSE * 4); // haber gelmezse (örneğin arka plandaki sekme) beklenmez
    });
    const read = closed.then(() => (still ? undefined : wait(HOLD)));
    const lift = () => setLook((l) => l && { ...l, open: true });
    const late = setTimeout(lift, LIMIT);
    try {
      await work(closed);
    } finally {
      await read; // iş hata verse de perde yarıda dönmez, önce kapanır
      clearTimeout(late);
      moving.current = false;
      lift();
    }
  }, []);

  const curtain = look && (
    <div role="status" className="kb-curtain" data-open={look.open} onAnimationEnd={look.shut} onTransitionEnd={(e) => look.open && e.target === e.currentTarget && setLook(null)}>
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
