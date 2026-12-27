"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, Star } from "lucide-react";
import { AVATAR_CLASSES, TONE_CLASSES, initials, type Tone } from "../lib/constants";
import { pct, tr, trx } from "../lib/i18n";

// ---------- Badge ----------
export function Badge({ tone = "zinc", children, className = "" }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]} ${className}`}>{children}</span>;
}

// ---------- Button ----------
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-hi shadow-sm font-semibold",
  secondary: "bg-surface text-ink hover:bg-wash2 border border-edge",
  ghost: "text-soft hover:bg-wash2 hover:text-ink",
  danger: "bg-danger text-white hover:bg-danger-hi font-medium",
  subtle: "bg-pick text-link hover:bg-wash2 border border-pick-line font-semibold",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  const pad = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  return (
    <button
      {...rest}
      className={`kb-ring inline-flex items-center justify-center gap-1.5 rounded-lg ${pad} transition disabled:cursor-not-allowed disabled:opacity-50 ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// ---------- Card ----------
export function Card({ children, className = "", hover = false }: { children: React.ReactNode; className?: string; hover?: boolean }) {
  return <div className={`kb-card ${hover ? "kb-card-hover" : ""} ${className}`}>{children}</div>;
}

// ---------- SectionTitle ----------
/** page: sayfanın ana başlığı (h1); bölüm başlıkları h2'dir */
export function SectionTitle({ page, icon, title, subtitle, action }: { page?: boolean; icon?: React.ReactNode; title: string; subtitle?: string; action?: React.ReactNode }) {
  const H = page ? "h1" : "h2";
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pick text-link ring-1 ring-pick-line">{icon}</div>
        ) : (
          <span aria-hidden className="mt-1 h-6 w-1 shrink-0 rounded-full bg-accent-fill" />
        )}
        <div className="min-w-0">
          <H className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{title}</H>
          {subtitle && <p className="text-mute mt-0.5 max-w-2xl text-sm">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

// ---------- Avatar ----------
export function Avatar({ name, color = "emerald", size = 36 }: { name: string; color?: string; size?: number }) {
  const cls = AVATAR_CLASSES[color] ?? AVATAR_CLASSES.emerald;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold ring-1 ${cls}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  );
}

// ---------- Stat ----------
export function Stat({ label, value, icon, tone = "emerald" }: { label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: Tone }) {
  return (
    <div className="kb-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-mute text-xs font-medium uppercase tracking-wide">{label}</span>
        {icon && <span className={`rounded-lg border p-1.5 ${TONE_CLASSES[tone]}`}>{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-bold text-ink">{value}</div>
    </div>
  );
}

// ---------- Progress ----------
export function Progress({ value, max, tone = "emerald" }: { value: number; max: number; tone?: Tone }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const bar = tone === "amber" ? "bg-warn" : tone === "rose" ? "bg-bad" : "bg-c1";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-wash2">
      <div className={`h-full rounded-full ${bar} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

// ---------- Field ----------
export function Field({ label, hint, children, required }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1 text-xs font-medium text-soft">
        {label}
        {required && <span className="text-accent">*</span>}
      </span>
      {children}
      {hint && <span className="text-mute mt-1 block text-[11px]">{hint}</span>}
    </label>
  );
}

/** Seçenekler: değer veritabanındaki Türkçe metindir, ekranda seçili dilde görünür */
export function Options({ of, text = trx }: { of: string[]; text?: (v: string) => string }) {
  return of.map((v) => (
    <option key={v} value={v}>
      {text(v)}
    </option>
  ));
}

/** Kayan alana ref olarak verilir: içerik taşıyorsa klavyeyle odaklanır ve ok tuşlarıyla kaydırılır (WCAG 2.1.1) */
export function scroller(el: HTMLElement | null) {
  if (!el) return;
  const fit = () => {
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) el.tabIndex = 0;
    else el.removeAttribute("tabindex");
  };
  const watch = new ResizeObserver(fit);
  watch.observe(el);
  if (el.firstElementChild) watch.observe(el.firstElementChild);
  return () => watch.disconnect();
}

// ---------- Modal ----------
const openModals: symbol[] = []; // iç içe pencerede klavye yalnızca en üsttekine gider

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const id = Symbol();
    openModals.push(id);
    const before = document.activeElement as HTMLElement | null;
    (box.current?.querySelector<HTMLElement>("[data-focus]") ?? box.current)?.focus();
    // Odak pencerenin içinde döner, kapanınca açan düğmeye geri verilir (WCAG 2.4.3)
    const onKey = (e: KeyboardEvent) => {
      if (openModals.at(-1) !== id) return;
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !box.current) return;
      const f = [
        ...box.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex='0']"),
      ].filter((x) => x.offsetParent);
      const edge = e.shiftKey ? f[0] : f.at(-1);
      if (f.length && (document.activeElement === edge || (e.shiftKey && document.activeElement === box.current))) {
        e.preventDefault();
        (e.shiftKey ? f.at(-1)! : f[0]).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      openModals.splice(openModals.indexOf(id), 1);
      document.removeEventListener("keydown", onKey);
      if (openModals.length === 0) document.body.style.overflow = "";
      before?.focus();
    };
  }, [open]);

  if (!open) return null;
  const w = size === "xl" ? "max-w-5xl" : size === "lg" ? "max-w-2xl" : size === "sm" ? "max-w-sm" : "max-w-lg";
  // Gövdeye çizilir: iç içe açılan pencere üsttekinin kutusuna sıkışmaz
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === "string" ? title : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm sm:p-4"
    >
      <div ref={box} tabIndex={-1} className={`kb-raised kb-pop my-auto outline-none w-full ${w} rounded-2xl shadow-xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="min-w-0 text-base font-bold text-ink">{title}</h2>
          <button onClick={onClose} className="kb-ring shrink-0 rounded-lg p-1 text-mute hover:bg-wash2 hover:text-ink" aria-label={tr("Kapat")}>
            <X size={18} />
          </button>
        </div>
        <div ref={scroller} className="kb-ring max-h-[70vh] overflow-y-auto px-5 py-4 !-outline-offset-3">
          {children}
        </div>
        {footer && <div className="border-t border-line px-5 py-3 empty:hidden">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Lightbox ----------
export function Lightbox({ images, start, footer, onClose }: { images: { src: string; alt: string }[]; start: number; footer?: ReactNode; onClose: () => void }) {
  const [i, setI] = useState(start);
  const n = images.length;
  const go = (d: number) => setI((x) => (x + d + n) % n);
  const img = images[i];
  return (
    <Modal open onClose={onClose} size="xl" footer={footer} title={n > 1 ? `${img.alt} (${i + 1}/${n})` : img.alt}>
      <div
        className="relative"
        onKeyDown={(e) => {
          if (n > 1 && e.key === "ArrowLeft") go(-1);
          if (n > 1 && e.key === "ArrowRight") go(1);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi veya imzalı bağlantı */}
        <img src={img.src} alt={img.alt} className="mx-auto max-h-[62vh] w-auto rounded-lg object-contain" />
        {n > 1 && (
          <>
            <button
              onClick={() => go(-1)}
              aria-label={tr("Önceki görsel")}
              className="kb-ring absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-2 text-white hover:bg-black"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              onClick={() => go(1)}
              aria-label={tr("Sonraki görsel")}
              className="kb-ring absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-2 text-white hover:bg-black"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

// ---------- StarRating ----------
export function StarRating({ value, onChange, size = 20 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  if (!onChange) {
    return (
      <span role="img" aria-label={tr("5 üzerinden {n} yıldız", { n: value })} className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={size} className={n <= value ? "fill-star text-star" : "text-mute"} />
        ))}
      </span>
    );
  }
  return (
    <div className="inline-flex items-center gap-0.5" role="group" aria-label={tr("Puan")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className="kb-ring rounded transition hover:scale-110"
          aria-pressed={n === value}
          aria-label={tr("{n} yıldız", { n })}
        >
          <Star size={size} className={n <= value ? "fill-star text-star" : "text-mute"} />
        </button>
      ))}
    </div>
  );
}

// ---------- EmptyState ----------
/** Boş ekranda ne olduğunu ve sıradaki adımı söyler; action: o adımı başlatan düğme veya bağlantı */
export function EmptyState({ icon, title, hint, action }: { icon: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="kb-card flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-wash text-mute">{icon}</div>
      <p className="font-semibold text-soft">{title}</p>
      {hint && <p className="text-mute max-w-sm text-sm">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ---------- HBar: tek renkli yatay çubuk (değer her satırda yazılı; total verilirse payı da) ----------
export function HBars({ rows, unit = "", total }: { rows: { label: string; value: number }[]; unit?: string; total?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-mute text-sm">{tr("Henüz veri yok.")}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}${unit}`}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-soft">{r.label}</span>
            <span className="font-semibold tabular-nums text-ink">
              {r.value}
              {unit}
              {!!total && <span className="text-mute ml-1.5 font-normal">{pct(Math.round((r.value / total) * 100))}</span>}
            </span>
          </div>
          <div className="h-2 rounded-r bg-wash2">
            <div className="h-2 rounded-r bg-c1" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------- Tabs ----------
/** Geniş ekranda sığmayan sekme alt satıra geçer, telefonda çubuk yana kayar ve seçili sekmeyi ortalar. Ok tuşları sekmeler arasında gezdirir. */
export function Tabs<K extends string>({ items, value, onChange }: { items: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const at = Math.max(
    0,
    items.findIndex((t) => t.key === value),
  );
  useEffect(() => {
    const el = bar.current;
    const tab = el?.children[at] as HTMLElement | undefined;
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [at]);
  function move(e: React.KeyboardEvent) {
    const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 } as Record<string, number | undefined>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + items.length) % items.length;
    onChange(items[next].key);
    (bar.current?.children[next] as HTMLElement | undefined)?.focus();
  }
  return (
    <div ref={bar} role="tablist" onKeyDown={move} className="relative flex gap-x-0.5 overflow-x-auto scroll-smooth border-b border-line pb-px [scrollbar-width:none] sm:flex-wrap">
      {items.map((t, i) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          tabIndex={i === at ? 0 : -1}
          onClick={() => onChange(t.key)}
          className={`kb-ring shrink-0 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm font-medium transition ${value === t.key ? "border-accent font-semibold text-ink" : "border-transparent text-mute hover:text-ink"}`}
        >
          {t.label}
          {!!t.count && <span className="ml-1.5 rounded-full bg-accent-fill px-1.5 py-0.5 text-[10px] font-bold text-white">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });
/** Hata metni kaynak dilde gelir, seçili dilde gösterilir. Uzun formun altındayken de görünsün diye kutuya kaydırılır. */
export function ErrorBox({ children }: { children: string }) {
  if (!children) return null;
  return (
    <div role="alert" ref={reveal} className="mb-3 scroll-mt-24 rounded-lg border border-bad-line bg-bad-bg px-3 py-2 text-sm text-bad">
      {trx(children)}
    </div>
  );
}

/** Etiketli bilgi satırları; boş değer gösterilmez */
export function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
      {rows
        .filter(([, v]) => v)
        .map(([l, v]) => (
          <div key={l} className="min-w-0">
            <dt className="text-mute text-xs">{l}</dt>
            <dd className="text-ink">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

/** İlk hücre satır anahtarıdır, gösterilmez */
export function Table({ head, rows, empty, to }: { head: string[]; rows: ReactNode[][]; empty: string; to?: [href: string, label: string] }) {
  if (rows.length === 0) return <Empty to={to}>{empty}</Empty>;
  return (
    <div ref={scroller} role="group" aria-label={head.filter(Boolean).join(", ")} className="kb-ring relative overflow-x-auto rounded-lg">
      <table className="w-full text-left text-sm [&_:is(button,.rounded-full)]:whitespace-nowrap">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 font-medium text-soft">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...cells]) => (
            <tr key={String(key)} className="border-b border-line">
              {cells.map((c, i) => (
                <td key={i} className="px-3 py-2.5 align-middle text-soft">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Düz metindeki web adresleri tıklanabilir olur */
export function Linked({ children }: { children: string }) {
  return children.split(/(https?:\/\/\S*[^\s.,;:!?)])/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="kb-ring break-all rounded text-link underline">
        {part.replace(/^https?:\/\/(www\.)?/, "")}
      </a>
    ) : (
      part
    ),
  );
}

/** Boş liste metni; to verilirse sıradaki adıma giden bağlantı da görünür */
export function Empty({ children, to }: { children: ReactNode; to?: [href: string, label: string] }) {
  return (
    <div className="py-6 text-center text-sm">
      <p className="text-mute">{children}</p>
      {to && (
        <Link href={to[0]} className="kb-ring mt-1.5 inline-block rounded font-medium text-link hover:underline">
          {to[1]}
        </Link>
      )}
    </div>
  );
}
