"use client";

import { createContext, useCallback, useContext, useState, type RefObject } from "react";
import type { DataKey } from "../lib/api";
import type { Lang } from "../lib/i18n";
import type { Site } from "../lib/site";
import type { AppData, Club, ClubRole, Profile } from "../lib/types";

export interface ConfirmOpts {
  title: string;
  body: string;
  confirmText?: string;
  danger?: boolean;
}

export type Notify = (msg: string, type?: "success" | "error" | "info") => void;

export interface AppCtx {
  data: AppData;
  /** Sitenin görselleri, iletişim bilgileri ve listeleri; süper admin değiştirebilir */
  site: Site;
  /** Seçili dil; değişince bağlamı kullanan her bileşen yeniden çizilir */
  lang: Lang;
  loading: boolean;
  /** Oturum bilgisi okundu: profile artık kesin (null = misafir) */
  ready: boolean;
  profile: Profile | null;
  /** SKS yetkilisi veya süper admin */
  isSks: boolean;
  isSuper: boolean;
  /** Etkinlik/rezervasyon yönetebildiğim kulüpler */
  managedClubIds: number[];
  /** Kadrosunda (komite üyeliği dahil) olduğum kulüpler */
  staffClubIds: number[];
  advisorClubIds: number[];
  /** Mekân ve ekipman modülü: SKS, akademik danışman, kulüp başkanı ve yardımcısı, komite başkanı */
  canReserve: boolean;
  /** Adına rezervasyon talebi açabildiğim aktif kulüpler */
  reservableClubs: Club[];
  myClubRole: (clubId: number) => ClubRole | null;
  nameOf: (id: string | null | undefined) => string;
  colorOf: (id: string | null | undefined) => string;
  /** keys verilirse yalnızca o tablolar tazelenir */
  reload: (keys?: DataKey[]) => Promise<void>;
  /** Oturum açıldıktan sonra: hoş geldiniz geçişi, kullanıcının verisi ve rolünün paneli (FG-02) */
  enter: () => Promise<void>;
  /** Oturumu kapatır ve ana sayfaya döner */
  leave: () => Promise<void>;
  /** enter veya leave sürüyor; yönlendirmeyi o yapar */
  moving: RefObject<boolean>;
  notify: Notify;
  confirmAsync: (opts: ConfirmOpts) => Promise<boolean>;
  openClub: (clubId: number) => void;
  openQr: (eventId: number) => void;
  openScan: () => void;
  openFeedback: (eventId: number) => void;
  openReservation: (clubId: number) => void;
  /** Üst başlıktaki ortak pencereler: arama, bildirimler, klavye kısayolları */
  openWindow: (kind: "search" | "inbox" | "help") => void;
  requireAuth: () => void;
}

export const AppContext = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const v = useContext(AppContext);
  if (!v) throw new Error("useApp must be used within AppContext");
  return v;
}

/** Hata metni kaynak dilde (Türkçe) döner; ErrorBox ve bildirim seçili dile çevirir */
export function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return typeof e === "string" ? e : "Beklenmeyen bir hata oluştu.";
}

/** İşlemi çalıştırır, veriyi yeniler ve sonucu bildirir. Başarılıysa true döner. */
export function useAct() {
  const { reload, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: () => Promise<unknown>, ok?: string) => {
      setBusy(true);
      try {
        await fn();
        await reload();
        if (ok) notify(ok);
        return true;
      } catch (e) {
        notify(errMsg(e), "error");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [reload, notify],
  );
  return { busy, run };
}
