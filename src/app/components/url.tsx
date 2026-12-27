"use client";

import { Suspense, useEffect, useEffectEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Sayfanın yolu. Vercel ana sayfayı arka planda yenilerken yolu "/index" verir; düzeltilmezse sunucunun çizdiği sayfa tarayıcınınkiyle uyuşmaz. */
export function usePath(): string {
  const path = usePathname();
  return path === "/index" ? "/" : path;
}

/**
 * Adresteki parametreyi durum olarak kullanır: bildirim bağlantısı doğru sekmeyi açar, sayfa yenilenince sekme kaybolmaz.
 * Kullanan bileşen Suspense içinde olmalıdır (sayfa dosyasında).
 */
export function useUrlState<K extends string>(name: string, allowed: readonly K[], fallback: K): [value: K, set: (v: K) => void] {
  const q = useSearchParams();
  const pathname = usePathname();
  const now = q.get(name) as K;
  const set = (v: K) => {
    const next = new URLSearchParams(window.location.search);
    next.set(name, v);
    window.history.replaceState(null, "", `${pathname}?${next}`);
  };
  return [allowed.includes(now) ? now : fallback, set];
}

function Reader({ name, onValue }: { name: string; onValue: (v: string) => void }) {
  const v = useSearchParams().get(name);
  const send = useEffectEvent(onValue);
  useEffect(() => {
    if (v) send(v);
  }, [v]);
  return null;
}

/** Vitrin sayfaları için: parametre ayrı bir sınırda okunur, sayfanın içeriği sunucudan dolu gelmeye devam eder */
export function UrlParam(props: { name: string; onValue: (v: string) => void }) {
  return (
    <Suspense fallback={null}>
      <Reader {...props} />
    </Suspense>
  );
}
