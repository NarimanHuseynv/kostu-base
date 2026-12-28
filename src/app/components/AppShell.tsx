"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { EMPTY, PUBLIC_KEYS, api, fetchBundle, getMyProfile, landingPath, type DataKey } from "../lib/api";
import { isSksRole } from "../lib/constants";
import { disablePush } from "../lib/push";
import { hostOf, siteOf, telHref, textsOf } from "../lib/site";
import { recovery, supabase } from "../lib/supabase";
import { setTexts, tr, trx, type Key } from "../lib/i18n";
import type { AppData, ClubRole, Profile } from "../lib/types";
import { AuthModal } from "./AuthModal";
import { BrandWide } from "./brand";
import { AppContext, errMsg, useApp, type AppCtx, type ConfirmOpts, type Notify } from "./ctx";
import { moved, useCurtain } from "./curtain";
import { Header } from "./Header";
import { Inbox } from "./Inbox";
import { useLang } from "./prefs";
import { SearchDialog } from "./Search";
import { ShortcutHelp, useShortcuts } from "./Shortcuts";
import { Button, Modal } from "./ui";
import { usePath } from "./url";
import { ClubModal } from "../clubs/ClubModal";
import { QrModal, ScanModal } from "../events/attendance";
import { FeedbackModal } from "../events/FeedbackModal";
import { ReservationModal } from "../reservations/ReservationModal";

type ConfirmState = (ConfirmOpts & { resolve: (v: boolean) => void }) | null;
type OpenModal = { kind: "club" | "qr" | "feedback" | "reservation"; id: number } | { kind: "scan" | "search" | "inbox" | "help" } | null;
type Toast = { id: number; msg: string; type: "success" | "error" | "info" };

const MANAGER: ClubRole[] = ["president", "vice_president", "committee_head"];
/** İçeriği sunucudan dolu gelen, giriş gerektirmeyen sayfalar */
const SHOWCASE = /^\/($|(clubs|events|statistics|announcements|guide|verify)(\/|$))/;
/** Canlı izlenen tablolar ve değişince tazelenecek veri. Gruplar şemaya sırayla eklenmiştir: yeni bir tablo eski şemada yoksa yalnızca kendi kanalı düşer. */
const LIVE: Record<string, DataKey[]>[] = [
  {
    notifications: ["notifications"],
    event_registrations: ["registrations", "stats"],
    reservations: ["reservations", "reservationEquipment", "board"],
    tasks: ["tasks"],
  },
  {
    events: ["events", "stats"],
    event_reviews: ["reviews"],
    sks_messages: ["messages"],
    clubs: ["clubs"],
    club_members: ["members", "invites"],
    committees: ["committees"],
    announcements: ["announcements"],
  },
  { reservation_reviews: ["resReviews"], event_reports: ["reports"], club_meetings: ["meetings"] },
];

export function AppShell({ initial, children }: { initial: Partial<AppData> | null; children: ReactNode }) {
  const pathname = usePath();
  const lang = useLang();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<AppData>({ ...EMPTY, ...initial });
  const site = useMemo(() => {
    setTexts(textsOf(data.site)); // değiştirilmiş metinler, alt bileşenler çizilmeden sözlüğün önüne geçer
    return siteOf(data.site);
  }, [data.site]);
  const who = useRef<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const waiting = loading && pathname !== "/" && !(initial && SHOWCASE.test(pathname));
  const [loadError, setLoadError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [modal, setModal] = useState<OpenModal>(null);
  // Penceredeki bir bağlantı başka sayfaya götürürse pencere kapanır
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setModal(null);
  }
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // Son üç mesaj üst üste durur: canlı gelen bildirim, işlemin sonucunu silmez
  const notify = useCallback<Notify>((msg, type = "success") => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-2), { id, msg, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), type === "error" ? 7000 : 4500);
  }, []);

  const show = useCallback((p: Profile | null, bundle: Partial<AppData>) => {
    who.current = p;
    setProfile(p);
    setData({ ...EMPTY, ...bundle });
    setLoadError("");
  }, []);
  const reload = useCallback(
    async (keys?: DataKey[]) => {
      if (keys) {
        const owner = who.current;
        const part = await fetchBundle(owner, keys);
        if (owner === who.current) setData((d) => ({ ...d, ...part })); // bu arada oturum değiştiyse eski kullanıcının verisi yazılmaz
        return;
      }
      const p = await getMyProfile();
      show(p, await fetchBundle(p));
    },
    [show],
  );

  const firstLoad = useCallback(() => {
    reload()
      .catch((e) => setLoadError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [reload]);
  useEffect(() => void Promise.resolve().then(firstLoad), [firstLoad]);

  // Şifre yenileme bağlantısı hangi sayfaya dönerse dönsün yeni şifre formu açılır
  const router = useRouter();
  useEffect(() => {
    if (recovery) router.replace("/login");
  }, [router]);

  const { curtain, cover, moving } = useCurtain();
  const enter = useCallback(async () => {
    const here = window.location.pathname;
    const me = getMyProfile();
    const goal = landingPath().then((panel) => {
      // Giriş sayfasından herkes ayrılır. Kulüp kadrosu, giriş penceresini bir etkinlikten açtıysa orada kalır.
      const target = here === "/login" ? (panel ?? "/") : panel === "/panel" && here !== "/" ? null : panel;
      const next = target === here ? null : target;
      if (next) router.prefetch(next);
      return next;
    });
    // Veri perdeden önce iner: geçişin süresi ağın hızına bağlı değildir
    const [p, bundle, next] = await Promise.all([me, me.then(fetchBundle), goal]);
    await cover(tr("Hoş geldiniz, {name}", { name: p?.full_name ?? "" }), next ? tr("Yönlendiriliyorsunuz…") : tr("Yükleniyor…"), async (closed) => {
      await closed;
      show(p, bundle);
      if (!next) return;
      if (here === "/login")
        router.replace(next); // geri tuşu giriş sayfasına dönmez
      else router.push(next);
      await moved(here);
    });
  }, [cover, show, router]);
  const leave = useCallback(async () => {
    await cover(tr("Görüşmek üzere"), tr("Oturumunuz kapatılıyor…"), async (closed) => {
      await disablePush().catch(() => undefined);
      const { error } = await supabase.auth.signOut();
      if (error) await supabase.auth.signOut({ scope: "local" }); // sunucuya ulaşılamadı; bu cihazdaki oturum yine de kapanır
      await closed;
      const here = window.location.pathname;
      router.push("/"); // yetkili sayfadaysa, sayfa girişe yönlendirmeden önce çıkılsın
      if (here !== "/") await moved(here);
      // Ana sayfa eldeki vitrin verisiyle hemen açılır; misafirin göreceği hâli arkada iner, inmezse sunucunun verdiği kalır
      show(null, Object.fromEntries(PUBLIC_KEYS.map((k) => [k, data[k]])));
      void reload(PUBLIC_KEYS).catch(() => {
        if (!who.current) show(null, initial ?? {});
      });
      notify(tr("Oturum kapatıldı."));
    });
  }, [cover, show, reload, notify, router, data, initial]);

  // Canlı güncelleme (FG-05): Realtime; bağlanamayan grup dakikada bir yoklanır
  const userId = profile?.id;
  useEffect(() => {
    if (!userId) return;
    const dirty = new Set<DataKey>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = (keys: DataKey[]) => {
      keys.forEach((k) => dirty.add(k));
      clearTimeout(timer);
      timer = setTimeout(() => {
        const list = [...dirty];
        dirty.clear();
        void reload(list).catch(() => undefined);
      }, 600);
    };
    const groups = LIVE.map((tables, i) => {
      const g = { joined: false, keys: Object.values(tables).flat(), channel: supabase.channel(`kb-${i}-${userId}`) };
      for (const [table, keys] of Object.entries(tables)) g.channel.on("postgres_changes", { event: "*", schema: "public", table }, () => refresh(keys));
      // Yayında olmayan tablo, kanala katıldıktan sonra "system" hatasıyla bildirilir
      g.channel.on("system", {}, (m: { status: string }) => {
        if (m.status === "error") g.joined = false;
      });
      g.channel.subscribe((s) => {
        g.joined = s === "SUBSCRIBED";
      });
      return g;
    });
    const poll = setInterval(() => {
      const missed = groups.filter((g) => !g.joined).flatMap((g) => g.keys);
      if (missed.length && !document.hidden) refresh(missed);
    }, 60000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      groups.forEach((g) => void supabase.removeChannel(g.channel));
    };
  }, [userId, reload]);

  // Zamanı gelen hatırlatmalar portal kullanıldıkça üretilir; sunucu en fazla 15 dakikada bir çalıştırır
  useEffect(() => {
    if (!userId) return;
    const tick = () => void (document.hidden || api.tick().catch(() => undefined));
    tick();
    const timer = setInterval(tick, 15 * 60_000);
    return () => clearInterval(timer);
  }, [userId]);

  // Sayfa açıkken gelen bildirim ekranda da belirir
  const newest = data.notifications[0];
  const seen = useRef<number | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = userId ? (newest?.id ?? 0) : null;
    if (userId && before !== null && newest && newest.id > before && !newest.read_at) notify(newest.title, "info");
  }, [userId, newest, notify]);

  // Sayfa açıkken kaydolan biri kayıtlarda geçerse adı da istenir, "bilinmeyen" görünmesin
  const strangers = useMemo(() => {
    const ids = [
      ...data.members.map((m) => m.user_id),
      ...data.clubs.flatMap((c) => [c.president_id, c.founder_id, c.secretary_id]),
      ...data.tasks.map((t) => t.assignee_id),
      ...data.messages.map((m) => m.sender_id),
    ];
    return [...new Set(ids)].filter((id) => id && !data.profiles[id]).join();
  }, [data]);
  useEffect(() => {
    if (userId && strangers) void reload(["profiles"]).catch(() => undefined);
  }, [userId, strangers, reload]);

  const confirmAsync = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirm({ ...opts, resolve })), []);
  const closeConfirm = useCallback((v: boolean) => {
    setConfirm((c) => {
      c?.resolve(v);
      return null;
    });
  }, []);
  const closeModal = useCallback(() => setModal(null), []);
  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const ctx: AppCtx = useMemo(() => {
    const mine = profile ? data.members.filter((m) => m.user_id === profile.id && m.status === "ACTIVE") : [];
    const isSks = isSksRole(profile?.global_role);
    const managedClubIds = mine.filter((m) => MANAGER.includes(m.role)).map((m) => m.club_id);
    const advisorClubIds = profile ? data.clubs.filter((c) => c.advisor_id === profile.id).map((c) => c.id) : [];
    return {
      data,
      site,
      lang,
      loading: loading && !initial,
      ready: !loading && !loadError,
      profile,
      reload,
      enter,
      leave,
      moving,
      notify,
      confirmAsync,
      isSks,
      isSuper: profile?.global_role === "super_admin",
      managedClubIds,
      staffClubIds: mine.filter((m) => m.role !== "member").map((m) => m.club_id),
      advisorClubIds,
      canReserve: isSks || profile?.global_role === "academic_advisor" || managedClubIds.length + advisorClubIds.length > 0,
      reservableClubs: data.clubs.filter((c) => c.status === "ACTIVE" && (isSks || managedClubIds.includes(c.id) || advisorClubIds.includes(c.id))),
      myClubRole: (clubId) => mine.find((m) => m.club_id === clubId)?.role ?? null,
      nameOf: (id) => (id ? (data.profiles[id]?.full_name ?? tr("Bilinmeyen kullanıcı")) : tr("Atanmadı")),
      colorOf: (id) => (id && data.profiles[id]?.avatar_color) || "emerald",
      openClub: (id) => setModal({ kind: "club", id }),
      openQr: (id) => setModal({ kind: "qr", id }),
      openFeedback: (id) => setModal({ kind: "feedback", id }),
      openReservation: (id) => setModal({ kind: "reservation", id }),
      openScan: () => (profile ? setModal({ kind: "scan" }) : setAuthOpen(true)),
      openWindow: (kind) => setModal({ kind }),
      requireAuth: () => {
        setModal(null); // giriş penceresi açık bir detayın arkasında kalmasın
        setAuthOpen(true);
      },
    };
  }, [data, site, lang, loading, loadError, initial, profile, reload, enter, leave, moving, notify, confirmAsync]);
  useShortcuts({ search: () => ctx.openWindow("search"), help: () => ctx.openWindow("help"), inbox: () => profile && ctx.openWindow("inbox") });

  return (
    <AppContext.Provider value={ctx}>
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        {tr("İçeriğe geç")}
      </a>
      <Header />

      <main id="icerik" className="mx-auto min-h-[60vh] max-w-7xl px-4 py-7">
        {loadError && (
          <div role="alert" className="kb-card mb-6 flex flex-wrap items-center justify-between gap-3 border-warn-line p-4">
            <div>
              <p className="flex items-center gap-2 font-semibold text-warn">
                <AlertTriangle size={17} /> {tr("Veriler yüklenemedi")}
              </p>
              <p className="text-mute mt-1 text-sm">
                {tr("Veritabanı şeması kurulmamış olabilir: önce supabase_schema.sql, sonra seed_data.sql çalıştırılmalıdır. ({x})", { x: trx(loadError) })}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setLoading(true);
                firstLoad();
              }}
            >
              {tr("Yeniden dene")}
            </Button>
          </div>
        )}
        {waiting && (
          <div className="grid min-h-[50vh] place-items-center text-mute" role="status" data-pending>
            <span className="flex items-center gap-2 text-sm">
              <Loader2 className="animate-spin" size={18} /> {tr("Yükleniyor…")}
            </span>
          </div>
        )}
        {/* Sayfa her zaman render edilir (Next.js anlık gezinme doğrulaması); veri gelene kadar gizli kalır */}
        <div hidden={waiting}>
          <Suspense fallback={<span data-pending />}>{children}</Suspense>
        </div>
      </main>

      <Footer />

      <AuthModal open={authOpen} onClose={closeAuth} />
      {modal?.kind === "club" && <ClubModal clubId={modal.id} onClose={closeModal} />}
      {modal?.kind === "qr" && <QrModal eventId={modal.id} onClose={closeModal} />}
      {modal?.kind === "scan" && <ScanModal onClose={closeModal} />}
      {modal?.kind === "inbox" && <Inbox onClose={closeModal} />}
      {modal?.kind === "search" && <SearchDialog onClose={closeModal} onHelp={() => ctx.openWindow("help")} />}
      {modal?.kind === "help" && <ShortcutHelp onClose={closeModal} />}
      {modal?.kind === "feedback" && <FeedbackModal eventId={modal.id} onClose={closeModal} />}
      {modal?.kind === "reservation" && <ReservationModal clubId={modal.id} onClose={closeModal} />}

      {confirm && (
        <Modal
          open
          onClose={() => closeConfirm(false)}
          size="sm"
          title={confirm.title}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => closeConfirm(false)}>
                {tr("Vazgeç")}
              </Button>
              <Button variant={confirm.danger ? "danger" : "primary"} onClick={() => closeConfirm(true)}>
                {confirm.confirmText ?? tr("Onayla")}
              </Button>
            </div>
          }
        >
          <p className="text-sm text-soft">{confirm.body}</p>
        </Modal>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`kb-raised kb-pop flex max-w-md items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium ring-1 ${
              toast.type === "error" ? "text-bad ring-bad-line" : toast.type === "info" ? "text-link ring-pick-line" : "text-ok ring-ok-line"
            }`}
          >
            {toast.type === "error" ? (
              <AlertTriangle className="shrink-0" size={18} />
            ) : toast.type === "info" ? (
              <Info className="shrink-0" size={18} />
            ) : (
              <CheckCircle2 className="shrink-0" size={18} />
            )}
            {trx(toast.msg)}
          </div>
        ))}
      </div>
      {curtain}
    </AppContext.Provider>
  );
}

function Footer() {
  const { canReserve, openWindow, site } = useApp();
  const link = "kb-ring block w-fit rounded hover:text-white hover:underline";
  return (
    <footer className="mt-10 border-t border-line bg-foot text-foot-text">
      <div className="mx-auto grid grid-cols-1 max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <div className="-ml-2">
            <BrandWide width={170} white lazy />
          </div>
          <p className="mt-3 max-w-sm text-sm text-foot-mute">{tr("Öğrenci kulüpleri, etkinlikler ve ortak alanlar için kampüs portalı. YZM319 Web Programlama dönem projesi.")}</p>
        </div>
        <nav aria-label={tr("Alt menü")} className="space-y-2 text-sm">
          <p className="font-semibold text-white">{tr("Portal")}</p>
          {[
            ["/clubs", tr("Kulüpler")],
            ["/events", tr("Etkinlikler")],
            ["/announcements", tr("Duyurular")],
            ["/statistics", tr("İstatistikler")],
            ["/guide", tr("Rehber")],
            ...(canReserve ? [["/reservations", tr("Mekân ve ekipman")]] : []),
          ].map(([h, l]) => (
            <Link key={h} href={h} className={link}>
              {l}
            </Link>
          ))}
          <button onClick={() => openWindow("help")} className={`${link} hidden text-left lg:block`}>
            {tr("Klavye kısayolları")}
          </button>
        </nav>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">{tr("Üniversite")}</p>
          {[
            [site.link_site, hostOf(site.link_site)],
            [site.link_sks, tr("SKS Daire Başkanlığı")],
            [site.link_directive, tr("Öğrenci kulüpleri yönergesi")],
            [site.link_calendar, tr("Akademik takvim")],
            [site.link_news, tr("Üniversite haberleri")],
          ].map(([h, l]) => (
            <a key={l} href={h} target="_blank" rel="noreferrer" className={link}>
              {l}
            </a>
          ))}
        </div>
        <address className="space-y-2 text-sm not-italic">
          <p className="font-semibold text-white">{tr("İletişim")}</p>
          <a href={site.link_map} target="_blank" rel="noreferrer" className={link}>
            {site.address}
          </a>
          <a href={telHref(site.phone)} className={link}>
            {site.phone}
          </a>
          <a href={`mailto:${site.email}`} className={link}>
            {site.email}
          </a>
          <p className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
            {[
              ["Instagram", site.link_instagram],
              ["X", site.link_x],
              ["LinkedIn", site.link_linkedin],
              ["YouTube", site.link_youtube],
            ].map(([l, h]) => (
              <a key={l} href={h} target="_blank" rel="noreferrer" className={link}>
                {l}
              </a>
            ))}
          </p>
        </address>
      </div>
    </footer>
  );
}

/** Sayfa bekçisi: yetki yoksa neden ve ne yapılacağını söyler. Asıl denetim RLS ve RPC'dedir. */
export function Guard({ allow, need, children }: { allow: (a: AppCtx) => boolean; need: Key; children: ReactNode }) {
  const app = useApp();
  if (allow(app)) return <>{children}</>;
  return (
    <div className="kb-card mx-auto max-w-lg p-8 text-center">
      <h1 className="text-lg font-bold text-ink">{app.profile ? tr("Bu sayfaya erişiminiz yok") : tr("Giriş yapmanız gerekiyor")}</h1>
      <p className="text-mute mt-2 text-sm">{trx(need)}</p>
      {!app.profile && (
        <Button className="mt-5" onClick={app.requireAuth}>
          {tr("Giriş yap")}
        </Button>
      )}
    </div>
  );
}
