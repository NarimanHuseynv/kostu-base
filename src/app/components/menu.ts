"use client";

import { tr } from "../lib/i18n";
import { useApp } from "./ctx";

/** Kişinin görebildiği bölümler: üst menü ve arama penceresi aynı listeyi kullanır */
export function useMenu() {
  const { profile, isSks, isSuper, staffClubIds, advisorClubIds, canReserve } = useApp();
  const main = [
    { href: "/", label: tr("Ana sayfa") },
    { href: "/clubs", label: tr("Kulüpler") },
    { href: "/events", label: tr("Etkinlikler") },
    { href: "/announcements", label: tr("Duyurular") },
    { href: "/statistics", label: tr("İstatistikler") },
    { href: "/guide", label: tr("Rehber") },
  ];
  /** Yalnızca yetkili rollerin gördüğü bölüm */
  const staff = [
    { href: "/panel", label: tr("Kulüp paneli"), show: staffClubIds.length > 0 },
    { href: "/advisor", label: tr("Danışman paneli"), show: profile?.global_role === "academic_advisor" || advisorClubIds.length > 0 },
    { href: "/admin", label: tr("SKS paneli"), show: isSks },
    { href: "/admin?t=system", label: tr("Sistem yönetimi"), show: isSuper },
    { href: "/reservations", label: tr("Mekân ve ekipman"), show: canReserve },
  ].filter((l) => l.show);
  return { main, staff };
}
