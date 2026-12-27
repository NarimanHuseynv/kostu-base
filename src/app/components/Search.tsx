"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarDays, FileText, Megaphone, Search, Users, type LucideIcon } from "lucide-react";
import { topics } from "../guide/topics";
import { approvedOf, clubPath, eventIsOver, fmtDateTime } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import { matches } from "../lib/search";
import { useApp } from "./ctx";
import { useMenu } from "./menu";
import { Modal } from "./ui";

type Hit = { href: string; label: string; sub?: string; icon: LucideIcon };
const LIMIT = 6;

/** Hızlı erişim (Ctrl K): sayfa, kulüp, etkinlik, duyuru ve rehber tek kutudan aranır; ok tuşları ve Enter ile gezilir */
export function SearchDialog({ onClose, onHelp }: { onClose: () => void; onHelp: () => void }) {
  const { data, profile } = useApp();
  const { main, staff } = useMenu();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const typed = q.trim() !== "";
  const clubName = (id: number | null) => data.clubs.find((c) => c.id === id)?.name ?? tr("SKS Daire Başkanlığı");

  const pages = [...main, ...staff, ...(profile ? [{ href: "/me", label: tr("Profilim") }] : [])];
  const events = approvedOf(data.events);
  const groups = (
    [
      [tr("Sayfalar"), pages.filter((p) => matches(q, p.label)).map((p) => ({ ...p, icon: FileText }))],
      [
        tr("Kulüpler"),
        data.clubs
          .filter((c) => typed && c.status === "ACTIVE" && matches(q, c.name, c.category, trx(c.category), c.faculty, ...(c.activity_areas ?? [])))
          .map((c) => ({ href: clubPath(c), label: c.name, sub: trx(c.category), icon: Users })),
      ],
      [
        tr("Etkinlikler"),
        [...events.filter((e) => !eventIsOver(e)), ...events.filter(eventIsOver).reverse()]
          .filter((e) => typed && matches(q, e.title, e.location, clubName(e.club_id), trx(e.category)))
          .map((e) => ({ href: `/events/${e.id}`, label: e.title, sub: `${fmtDateTime(e.start_time)} · ${clubName(e.club_id)}`, icon: CalendarDays })),
      ],
      [
        tr("Duyurular"),
        data.announcements
          .filter((a) => typed && matches(q, a.title, a.body))
          .map((a) => ({ href: `/announcements?d=${a.id}`, label: a.title, sub: clubName(a.club_id), icon: Megaphone })),
      ],
      [
        tr("Rehber"),
        topics()
          .filter((t) => typed && matches(q, t.title))
          .map((t) => ({ href: `/guide#${t.id}`, label: t.title, icon: BookOpen })),
      ],
    ] as [string, Hit[]][]
  )
    .map(([g, hits]) => [g, g === tr("Sayfalar") ? hits : hits.slice(0, LIMIT)] as [string, Hit[]])
    .filter(([, hits]) => hits.length > 0);
  const flat = groups.flatMap(([, hits]) => hits);
  const current = Math.min(at, flat.length - 1);

  useEffect(() => {
    document.getElementById(`ara-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const go = (h?: Hit) => {
    if (!h) return;
    onClose();
    router.push(h.href);
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && flat.length) setAt((current + step + flat.length) % flat.length);
    else if (e.key === "Enter") go(flat[current]);
    else return;
    e.preventDefault();
  };

  let i = -1;
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Portalda ara")}>
      <label className="relative block">
        <Search size={17} className="absolute left-3 top-3 text-mute" />
        <input
          data-focus
          type="search"
          role="combobox"
          aria-expanded={flat.length > 0}
          aria-controls="ara-liste"
          aria-activedescendant={flat.length ? `ara-${current}` : undefined}
          aria-label={tr("Portalda ara")}
          autoComplete="off"
          className="kb-input !py-2.5 !pl-10 !text-base"
          placeholder={tr("Kulüp, etkinlik, duyuru veya sayfa adı yazın")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={onKey}
        />
      </label>
      <p role="status" className={flat.length ? "sr-only" : "py-8 text-center text-sm text-mute"}>
        {flat.length ? tr("{n} sonuç", { n: flat.length }) : tr("Aramanıza uyan sonuç yok. Daha kısa bir kelime deneyin.")}
      </p>
      <div id="ara-liste" role="listbox" aria-label={tr("Arama sonuçları")} className="mt-3 space-y-4">
        {groups.map(([g, hits]) => (
          <div key={g} role="group" aria-label={g}>
            <p aria-hidden className="mb-1 px-2 text-xs font-semibold text-mute">
              {g}
            </p>
            {hits.map((h) => {
              const n = ++i;
              return (
                <div
                  key={h.href}
                  id={`ara-${n}`}
                  role="option"
                  aria-selected={n === current}
                  onClick={() => go(h)}
                  onMouseMove={() => n !== current && setAt(n)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${n === current ? "bg-pick text-ink ring-1 ring-pick-line" : "text-soft"}`}
                >
                  <h.icon size={17} className="shrink-0 text-link" />
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{h.label}</span>
                    {h.sub && <span className="block text-xs text-mute">{h.sub}</span>}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-xs text-mute">
        <span>{tr("Gezinmek için ok tuşları, açmak için Enter")}</span>
        <button onClick={onHelp} className="kb-ring rounded font-medium text-link hover:underline">
          {tr("Klavye kısayolları")}
        </button>
      </p>
    </Modal>
  );
}
