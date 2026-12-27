"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogIn, LogOut, ScanLine, Search } from "lucide-react";
import { CLUB_ROLE_LABELS, GLOBAL_ROLE_LABELS } from "../lib/constants";
import { disablePush } from "../lib/push";
import { supabase } from "../lib/supabase";
import { Brand } from "./brand";
import { useApp } from "./ctx";
import { useMenu } from "./menu";
import { LangMenu, ThemeToggle } from "./prefs";
import { Avatar, Button } from "./ui";
import { usePath } from "./url";
import { tr } from "../lib/i18n";

/** Kurumsal başlık: amblem, dikey ayırıcı, portal adı ve üniversite adı */
function BrandLink({ className }: { className: string }) {
  return (
    <Link href="/" className={`kb-ring min-w-0 items-center rounded-lg ${className}`}>
      <span className="shrink-0 border-r border-edge pr-3 sm:pr-4">
        <Brand size={60} />
      </span>
      <span className="min-w-0 pl-3 sm:pl-4">
        <span className="block font-head text-2xl font-extrabold leading-tight tracking-tight text-ink lg:text-3xl lg:leading-tight">{tr("KOSTÜ Base")}</span>
        <span className="block text-sm font-semibold leading-snug text-soft lg:text-[0.9375rem]">{tr("Kocaeli Sağlık ve Teknoloji Üniversitesi · Öğrenci Kulüpleri Portalı")}</span>
      </span>
      <span className="sr-only">{tr("Ana sayfa")}</span>
    </Link>
  );
}

export function Header() {
  const app = useApp();
  const pathname = usePath();
  const router = useRouter();
  const { main, staff } = useMenu();
  const { profile, staffClubIds } = app;
  const unread = app.data.notifications.filter((n) => !n.read_at).length;

  const clubRole = staffClubIds.length > 0 ? app.myClubRole(staffClubIds[0]) : null;
  const role = !profile ? "" : profile.global_role === "student" && clubRole ? CLUB_ROLE_LABELS[clubRole] : GLOBAL_ROLE_LABELS[profile.global_role];

  async function signOut() {
    await disablePush().catch(() => undefined);
    await supabase.auth.signOut();
    router.push("/"); // yetkili sayfadaysa, sayfa girişe yönlendirmeden önce çıkılsın
    await app.reload();
    app.notify(tr("Oturum kapatıldı."));
  }

  const navLink = (l: { href: string; label: string }) => {
    const here = pathname === l.href;
    const under = l.href !== "/" && pathname.startsWith(l.href + "/"); // /clubs/… altındayken Kulüpler işaretli kalır
    return (
      <Link
        key={l.href}
        href={l.href}
        aria-current={here ? "page" : under ? "true" : undefined}
        className={`kb-ring shrink-0 whitespace-nowrap border-b-[3px] px-3 py-2.5 text-sm font-semibold transition ${here || under ? "border-accent text-ink" : "border-transparent text-soft hover:border-line hover:text-ink"}`}
      >
        {l.label}
      </Link>
    );
  };
  const searchButton = (className: string) => (
    <button
      onClick={() => app.openWindow("search")}
      aria-keyshortcuts="Control+K"
      className={`kb-ring min-w-9 items-center gap-2 rounded-lg border border-edge bg-surface px-2.5 py-2 text-sm text-mute hover:bg-wash hover:text-ink ${className}`}
    >
      <Search size={16} className="shrink-0" />
      <span className="truncate max-[430px]:sr-only">{tr("Portalda ara")}</span>
      <kbd aria-hidden className="ml-auto hidden shrink-0 rounded border border-line bg-wash px-1.5 font-sans text-[11px] lg:block">
        Ctrl K
      </kbd>
    </button>
  );

  return (
    // Dar ekranda kurumsal başlık sayfayla birlikte kayar; araçlar ve menü üstte kalır
    <header className="contents">
      <div className="border-b border-line bg-surface px-4 py-3 lg:hidden">
        <BrandLink className="flex w-fit" />
      </div>
      <div className="sticky top-0 z-40 border-b border-line bg-surface shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pt-2 lg:gap-6 lg:pt-3">
          <BrandLink className="hidden lg:flex" />
          {searchButton("flex flex-1 sm:max-w-72 lg:hidden")}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <LangMenu />
            <ThemeToggle />
            {profile ? (
              <>
                {profile.global_role === "student" && (
                  <Button variant="subtle" size="sm" onClick={app.openScan}>
                    <ScanLine size={16} /> <span className="sr-only sm:not-sr-only">{tr("QR okut")}</span>
                  </Button>
                )}
                <button
                  onClick={() => app.openWindow("inbox")}
                  className="kb-ring relative rounded-lg p-2 text-soft hover:bg-wash hover:text-ink"
                  aria-label={tr("Bildirimler, {n} okunmamış", { n: unread })}
                >
                  <Bell size={19} />
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent-fill px-1 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </button>
                <Link href="/me" title={profile.full_name} className="kb-ring flex items-center gap-2 rounded-lg p-1 hover:bg-wash">
                  <span className="sr-only">{tr("Profilim")}</span>
                  <Avatar name={profile.full_name} color={profile.avatar_color} />
                  <span className="hidden max-w-44 text-left xl:block">
                    <span className="block truncate text-sm font-semibold leading-tight text-ink">{profile.full_name}</span>
                    <span className="block truncate text-xs text-link">{role}</span>
                  </span>
                </Link>
                <button onClick={signOut} className="kb-ring rounded-lg p-2 text-soft hover:bg-wash hover:text-ink" aria-label={tr("Çıkış yap")} title={tr("Çıkış yap")}>
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="kb-ring ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-hi"
              >
                <LogIn size={16} className="hidden sm:block" /> {tr("Giriş yap")}
              </Link>
            )}
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-2 lg:pr-4">
          <nav aria-label={tr("Ana menü")} className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none]">
            {main.map(navLink)}
            {staff.length > 0 && <span aria-hidden className="mx-2 my-2.5 w-px shrink-0 bg-line" />}
            {staff.map(navLink)}
          </nav>
          {searchButton("my-1 hidden w-52 !py-1.5 lg:flex")}
        </div>
      </div>
    </header>
  );
}
