"use client";

// Ana sayfanın arkasında sessizce ve sırayla dönen tanıtım videoları.
// Video oynadığı sürece <html> data-film özniteliğini taşır; görünümü globals.css buna göre değiştirir. Öznitelik yokken
// (video kapalı, henüz hazır değil veya açılamadı) sayfa durağan görünümündedir. Yerleşim iki durumda da aynıdır.
import { useEffect, useEffectEvent, useRef } from "react";
import { tr } from "../lib/i18n";
import { filmsOf } from "../lib/site";
import { useApp } from "./ctx";
import { filmAsked, useFilm } from "./prefs";

const FADE = 900; // ms: videodan videoya geçiş, globals.css ile aynı
const AHEAD = 5; // sn: sıradaki video, oynayanın bitmesine bu kadar kala indirilmeye başlar
const PATIENCE = 10_000; // ms: bu sürede açılmayan veya ilerlemeyen video atlanır

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const drop = (v: HTMLVideoElement) => {
  v.pause();
  v.removeAttribute("src"); // inmekte olan dosya da bırakılır
  v.load();
  v.remove();
};
const start = (v: HTMLVideoElement) =>
  v.play().then(
    () => true,
    () => false,
  );

async function visible() {
  while (document.hidden) await new Promise((ok) => document.addEventListener("visibilitychange", ok, { once: true }));
}
/** Sayfa yüklenip boşa çıkınca sonuçlanır: video, ilk açılışın bant genişliğini almaz */
async function settled() {
  if (document.readyState !== "complete") await new Promise((ok) => addEventListener("load", ok, { once: true }));
  await new Promise<void>((ok) => ("requestIdleCallback" in window ? requestIdleCallback(() => ok(), { timeout: 1500 }) : setTimeout(ok, 300)));
}

/** Tarayıcı, indirme hızına bakıp videoyu takılmadan oynatabileceğine karar verince sonuçlanır */
const enough = async (v: HTMLVideoElement) => {
  if (v.readyState < v.HAVE_ENOUGH_DATA) await new Promise((ok) => v.addEventListener("canplaythrough", ok, { once: true }));
};

/** Videoyu görünmeden açıp ilk karesinde bekletir. Açılamazsa veya tarayıcı kendiliğinden oynatmaya izin vermezse null döner. */
async function open(box: HTMLElement, src: string) {
  const v = document.createElement("video");
  v.muted = v.playsInline = true;
  v.src = src;
  box.append(v);
  const late = wait(PATIENCE).then(() => false);
  if (await Promise.race([start(v), late])) {
    v.pause();
    await Promise.race([enough(v), late]); // yavaş ağda önce biraz birikir; süre dolarsa olduğu kadarıyla başlar
    return v;
  }
  drop(v);
  return null;
}

/** Videonun bitmesine s saniye kalınca true, video takılırsa veya bozulursa false döner */
function until(v: HTMLVideoElement, s: number) {
  return new Promise<boolean>((done) => {
    const near = () => v.ended || v.duration - v.currentTime <= s;
    if (near()) return done(true);
    let timer: ReturnType<typeof setTimeout>;
    const end = (ok: boolean) => {
      clearTimeout(timer);
      v.ontimeupdate = v.onended = v.onerror = null;
      done(ok);
    };
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(() => (document.hidden ? watch() : end(false)), PATIENCE); // sekme gizliyken video zaten duruyordur
    };
    v.ontimeupdate = () => (near() ? end(true) : watch());
    v.onended = () => end(true);
    v.onerror = () => end(false);
    watch();
  });
}

/**
 * Videoları sırayla oynatır; dönen işlev durdurur. Art arda hiçbiri açılamazsa failed çağrılır, bağlantı gelince yeniden denenir.
 * Video katmanı (.kb-film) yalnızca bu sırada vardır: video kapalıyken sayfa, bu özellik hiç yokmuş gibi çizilir.
 */
function play(host: HTMLElement, list: string[], failed: () => void) {
  const root = document.documentElement;
  const box = document.createElement("div");
  box.className = "kb-film";
  let stopped = false;
  const onHide = () => {
    for (const v of box.querySelectorAll<HTMLVideoElement>("video[data-on]")) {
      if (document.hidden) v.pause();
      else void start(v);
    }
  };
  async function run() {
    await settled();
    let now: HTMLVideoElement | null = null;
    for (let i = 0, misses = 0; misses < list.length; i = (i + 1) % list.length) {
      await visible();
      if (stopped) return;
      if (!box.isConnected) host.append(box);
      const next = await open(box, list[i]);
      if (stopped) return;
      if (!next) {
        misses++;
        continue;
      }
      if (now) await until(now, FADE / 1000 + 0.3);
      await visible();
      if (stopped) return;
      misses = 0;
      void start(next);
      next.dataset.on = "";
      root.dataset.film = "";
      const old = now;
      now = next;
      if (old) {
        await wait(FADE + 100); // yenisi tam belirmeden eskisi kalkmaz
        drop(old);
      }
      const well = await until(next, AHEAD);
      if (stopped) return;
      if (well) continue;
      delete root.dataset.film; // takıldı: sıradaki açılana kadar durağan görünüm
      now = null;
      void wait(300).then(() => drop(next));
    }
    close();
    failed();
    addEventListener("online", () => stopped || void run(), { once: true });
  }
  /** Durağan görünüme döner; katman, soluklaşma bitince kalkar */
  function close() {
    delete root.dataset.film;
    const rest = [...box.querySelectorAll("video")];
    rest.forEach((v) => v.pause());
    void wait(300).then(() => {
      rest.forEach(drop);
      if (!box.firstChild) box.remove();
    });
  }
  document.addEventListener("visibilitychange", onHide);
  void run();
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onHide);
    close();
  };
}

/** Yalnızca ana sayfada durur. Sayfadan ayrılınca Next.js onu gizler, etkinin temizliği videoyu durdurur. */
export function HomeFilm() {
  const { site, notify } = useApp();
  const on = useFilm();
  const host = useRef<HTMLDivElement>(null);
  const list = filmsOf(site).join("\n"); // veri tazelenince aynı liste baştan başlamaz
  const failed = useEffectEvent(() => {
    if (filmAsked()) notify(tr("Tanıtım videoları şu anda açılamıyor; sayfa durağan görünümde."), "info");
  });
  useEffect(() => (on && list ? play(host.current!, list.split("\n"), () => failed()) : undefined), [on, list]);
  return <div ref={host} aria-hidden className="contents" />;
}
