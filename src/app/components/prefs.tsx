"use client";

// Dil, tema ve arka plan videosu tercihi; üçü de localStorage'da saklanır. Dil ile temayı layout.tsx'teki betik ilk boyamadan önce uygular.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Globe, Moon, Sun, Video, VideoOff } from "lucide-react";
import { LANGS, getLang, onLang, setLang, tr, trx, type Lang } from "../lib/i18n";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // depolama kapalıysa tercih yalnızca bu sayfada geçerli olur
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* depolama kapalı */
  }
};

// ---------- Tema ----------
const systemDark = () => matchMedia("(prefers-color-scheme: dark)");

function applyTheme(choice = read("kb-theme")) {
  const theme = choice ?? (systemDark().matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  // Tarayıcı çubuğu, sistem temasından farklı bir seçime de uysun
  document.querySelectorAll("meta[name=theme-color]").forEach((m) => m.setAttribute("content", theme === "dark" ? "#121920" : "#ffffff"));
}

/** Açık / koyu tema. Seçim yapılana kadar sistem temasını izler. */
export function ThemeToggle() {
  useLayoutEffect(() => {
    const sync = () => applyTheme();
    sync(); // geliştirme modunda React, betiğin yazdığı özniteliği siler
    const q = systemDark();
    q.addEventListener("change", sync);
    addEventListener("storage", sync); // başka sekmede değişirse
    return () => {
      q.removeEventListener("change", sync);
      removeEventListener("storage", sync);
    };
  }, []);
  const label = tr("Açık ve koyu tema arasında geçiş yap");
  return (
    <button
      type="button"
      onClick={() => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        write("kb-theme", next);
        applyTheme(next);
      }}
      aria-label={label}
      title={label}
      className="kb-ring rounded-lg p-2 text-soft hover:bg-wash hover:text-ink"
    >
      <Moon size={19} className="dark:hidden" />
      <Sun size={19} className="hidden dark:block" />
    </button>
  );
}

// ---------- Ana sayfanın arka plan videosu ----------
let film: "on" | "off" | null = null; // bu sayfada yapılan seçim; depolama kapalıysa yalnızca burada durur
const films = new Set<() => void>();
const onFilm = (f: () => void) => {
  films.add(f);
  addEventListener("storage", f); // başka sekmede değişirse
  return () => {
    films.delete(f);
    removeEventListener("storage", f);
  };
};

/** Varsayılan açıktır. Cihazında hareketi azaltmayı veya veri tasarrufunu seçmiş ziyaretçide, kendisi açana kadar kapalıdır (WCAG 2.2.2). */
function filmOn(): boolean {
  const choice = read("kb-film") ?? film;
  if (choice) return choice === "on";
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !net?.saveData && !net?.effectiveType?.includes("2g") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export const useFilm = () => useSyncExternalStore(onFilm, filmOn, () => true);
/** Videoyu ziyaretçi bu sayfada kendisi mi açtı? Açılamazsa nedenini öğrenmek ister. */
export const filmAsked = () => film === "on";

/** Arka plan videosunu tek tuşla açar ve kapatır */
export function FilmToggle() {
  const on = useFilm();
  return (
    <button
      type="button"
      onClick={() => {
        film = on ? "off" : "on";
        write("kb-film", film);
        films.forEach((f) => f());
      }}
      aria-pressed={on}
      aria-label={tr("Arka plan videosu")}
      title={on ? tr("Arka plan videosunu kapat") : tr("Arka plan videosunu aç")}
      className="kb-ring rounded-lg p-2 text-soft hover:bg-wash hover:text-ink"
    >
      {on ? <Video size={19} /> : <VideoOff size={19} />}
    </button>
  );
}

// ---------- Dil ----------
export const useLang = () => useSyncExternalStore(onLang, getLang, (): Lang => "tr");

const savedLang = (): Lang => {
  const v = read("kb-lang");
  return v && Object.hasOwn(LANGS, v) ? (v as Lang) : "tr";
};
if (typeof window !== "undefined" && savedLang() !== "tr") void import("../lib/dict").catch(() => undefined); // sözlük erkenden insin

export function LangMenu() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    // Safari tıklanan düğmeye odak vermez; Escape bu yüzden pencereden dinlenir
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener("pointerdown", away);
    addEventListener("focusin", away);
    addEventListener("keydown", escape);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("focusin", away);
      removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={box} className="relative max-sm:static">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`${tr("Dil seçin")}: ${lang.toUpperCase()}`}
        title={tr("Dil seçin")}
        className="kb-ring flex items-center gap-1 rounded-lg p-2 text-soft hover:bg-wash hover:text-ink"
      >
        <Globe size={18} className="hidden sm:block" />
        <span className="text-sm font-semibold uppercase">{lang}</span>
        <ChevronDown size={14} className="max-[359px]:hidden" />
      </button>
      {open && (
        // Dar ekranda düğme sola yakın durur; liste üst çubuğun sağına yaslanır ki taşmasın
        <div className="kb-raised kb-pop absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl p-1.5 max-sm:right-4 max-sm:top-auto">
          {(Object.keys(LANGS) as Lang[]).map((k) => (
            <button
              key={k}
              type="button"
              lang={k}
              aria-current={k === lang}
              onClick={() => {
                write("kb-lang", k);
                void setLang(k).catch(() => undefined);
                close();
              }}
              className={`kb-ring flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${k === lang ? "bg-pick font-semibold text-ink" : "text-soft hover:bg-wash hover:text-ink"}`}
            >
              <span className="w-6 text-xs font-bold uppercase text-mute">{k}</span>
              <span className="flex-1 whitespace-nowrap">{LANGS[k]}</span>
              {k === lang && <Check size={16} className="text-link" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

let source = "";
let shown = "";
/** Sekme başlığını sunucu Türkçe üretir; seçili dilde yeniden yazılır */
function syncTitle() {
  if (document.title !== shown) source = document.title;
  shown = source.split(" | ").map(trx).join(" | ");
  if (document.title !== shown) document.title = shown;
}

/**
 * Kayıtlı dili uygular; her page.tsx'in sonunda durur. İlk HTML Türkçedir ve React her sayfayı ayrı bir sınırda devralır:
 * dil daha önce değişirse sunucudan gelen metinle uyuşmaz. Etkiler, sayfa devralındıktan sonra çalışır.
 */
export function LangBoot() {
  const lang = useLang();
  useEffect(() => {
    const sync = () => {
      void setLang(savedLang())
        .catch(() => undefined) // sözlük inmezse Türkçe kalır
        .finally(() => delete document.documentElement.dataset.wait);
    };
    sync();
    addEventListener("storage", sync);
    const watch = new MutationObserver(syncTitle);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      removeEventListener("storage", sync);
      watch.disconnect();
    };
  }, []);
  useEffect(syncTitle, [lang]);
  return null;
}
