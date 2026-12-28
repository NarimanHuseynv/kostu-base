"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { landingPath } from "../lib/api";
import { approvedOf, eventIsLive, eventIsOver, fmtDateTime } from "../lib/constants";
import { recovery } from "../lib/supabase";
import { AuthForm } from "../components/AuthModal";
import { Brand3D, BrandWide, ClubLogo } from "../components/brand";
import { useApp } from "../components/ctx";
import { EventDetail } from "../components/event";
import { SiteImage } from "../components/site";
import { NewPassword } from "./NewPassword";
import { tr } from "../lib/i18n";
import { SITE } from "../lib/site";

/** Ayrı giriş sayfası. Oturum açıkken gelen kullanıcı kendi paneline yönlendirilir (FG-02). */
export function LoginView() {
  const { profile, data, site, moving } = useApp();
  const router = useRouter();
  const [detail, setDetail] = useState<number | null>(null);
  // Şifre yenileme bağlantısıyla gelen kişi önce yeni şifresini belirler. Sunucu adresin # sonrasını görmez.
  const [reset, setReset] = useState(true);
  const link = useSyncExternalStore(
    () => () => undefined,
    () => recovery,
    () => null,
  );
  const renewing = reset && link !== null;
  useEffect(() => {
    if (profile && !moving.current && !(renewing && link === "open")) void landingPath().then((p) => router.replace(p ?? "/"));
  }, [profile, moving, router, renewing, link]);
  const upcoming = approvedOf(data.events)
    .filter((e) => !eventIsOver(e))
    .slice(0, 3);
  // Form klavye sırasında ve telefonda önce gelir; geniş ekranda tanıtım paneli soldadır
  return (
    <div className="kb-card mx-auto grid grid-cols-1 max-w-5xl overflow-hidden lg:grid-cols-[1fr_1.15fr]">
      <div className="px-5 py-8 sm:px-10">
        <div className="mb-6 flex justify-center lg:hidden">
          <BrandWide width={190} />
        </div>
        <h1 className="mb-5 text-2xl font-bold text-ink">{renewing ? tr("Yeni şifre belirleyin") : tr("Portala giriş")}</h1>
        {renewing ? <NewPassword onDone={() => setReset(false)} /> : <AuthForm onDone={() => undefined} />}
      </div>
      <div className={`relative bg-navy text-white lg:order-first lg:block ${upcoming.length ? "" : "hidden"}`}>
        <SiteImage
          name="image_login"
          fill
          sizes="(max-width: 1024px) 100vw, 480px"
          className={`object-cover opacity-25 ${site.image_login === SITE.image_login ? "object-[25%_60%]" : ""}`}
        />
        <div className="relative flex h-full flex-col justify-between gap-8 px-5 py-6 sm:p-10">
          <div className="hidden lg:block">
            <Brand3D size={148} />
          </div>
          <div className="hidden lg:block">
            <p className="font-head text-3xl font-extrabold leading-tight">{tr("Kulüpler, etkinlikler ve ortak alanlar tek hesapta")}</p>
            <p className="mt-3 text-white/85">{tr("Öğrenciler numarasıyla, danışmanlar ve SKS kurumsal e-postasıyla girer.")}</p>
          </div>
          {upcoming.length > 0 && (
            <section>
              <h2 className="font-semibold">{tr("Yaklaşan etkinlikler")}</h2>
              <ul className="mt-3 space-y-2">
                {upcoming.map((e) => {
                  const club = data.clubs.find((c) => c.id === e.club_id);
                  return (
                    <li key={e.id}>
                      <button
                        onClick={() => setDetail(e.id)}
                        className="flex w-full items-center gap-3 rounded-xl bg-navy/70 p-3 text-left ring-1 ring-white/30 hover:bg-navy focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        {club && <ClubLogo club={club} size={40} />}
                        <span className="min-w-0 text-sm">
                          <span className="block text-white/85">{eventIsLive(e) ? tr("Şu an devam ediyor") : fmtDateTime(e.start_time)}</span>
                          <span className="block font-semibold">{e.title}</span>
                          <span className="block text-white/85">{e.location}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
      {detail !== null && <EventDetail id={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
