"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TONE_CLASSES, clubColor, eventState, fmtTime } from "../lib/constants";
import { fmtWith, tr, trx } from "../lib/i18n";
import type { EventItem } from "../lib/types";
import { useApp } from "../components/ctx";
import { Badge, Button, Card } from "../components/ui";

/** Pazartesiden başlayan kısa gün adları (5 Ocak 2026 pazartesidir) */
const dayNames = () => Array.from({ length: 7 }, (_, i) => fmtWith(new Date(2026, 0, 5 + i), { weekday: "short" }));

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Aylık ve haftalık takvim. Etkinliğe basınca onOpen çağrılır; actions seçili günün listesine düğme ekler. onCreate verilirse seçili güne etkinlik talebi açılabilir. */
export function EventCalendar({
  events,
  onOpen,
  actions,
  onCreate,
  initial = "month",
}: {
  events: EventItem[];
  onOpen: (e: EventItem) => void;
  actions?: (e: EventItem) => ReactNode;
  onCreate?: (d: Date) => void;
  initial?: "month" | "week";
}) {
  const { data, isSks } = useApp();
  const [view, setView] = useState(initial);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [sel, setSel] = useState(() => new Date());
  const byDay = useMemo(() => {
    const m = new Map<string, EventItem[]>();
    for (const e of events) {
      const k = dayKey(new Date(e.start_time));
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return m;
  }, [events]);
  const lead = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monday = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - ((sel.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const move = (n: number) => {
    if (view === "month") return setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
    const d = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + 7 * n);
    setSel(d);
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };
  const dm = (d: Date) => fmtWith(d, { day: "numeric", month: "long" });
  const today = new Date();
  const days = dayNames();
  const selected = byDay.get(dayKey(sel)) ?? [];
  // save_event ile aynı kural: SKS dışında en erken iki gün sonrası
  const dayFrom = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
  const open = sel >= dayFrom(isSks ? 0 : 2);
  // Birden çok kulüp gösteriliyorsa sol şerit kulübün rengidir
  const many = new Set(events.map((e) => e.club_id)).size > 1;
  const clubName = (e: EventItem) => data.clubs.find((c) => c.id === e.club_id)?.name;
  const number = (d: Date) => <span className={dayKey(d) === dayKey(today) ? "rounded bg-accent-fill px-1.5 font-bold text-white" : "font-semibold"}>{d.getDate()}</span>;
  const chip = (e: EventItem, d: Date, className: string, body: ReactNode) => (
    <button
      key={e.id}
      onClick={() => {
        setSel(d);
        onOpen(e);
      }}
      style={many ? { borderLeft: `4px solid ${clubColor(e.club_id)}` } : undefined}
      className={`kb-ring w-full rounded border text-left hover:brightness-95 dark:hover:brightness-125 ${TONE_CLASSES[eventState(e).tone]} ${className}`}
    >
      {body}
      <span className="sr-only">, {eventState(e).label}</span>
    </button>
  );

  return (
    <div className={`grid grid-cols-1 gap-5 ${view === "month" ? "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" : ""}`}>
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-ink">{view === "month" ? fmtWith(month, { month: "long", year: "numeric" }) : `${dm(week[0])} – ${dm(week[6])}`}</h3>
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" onClick={() => setView(view === "month" ? "week" : "month")}>
              {view === "month" ? tr("Haftalık görünüm") : tr("Aylık görünüm")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setSel(today);
              }}
            >
              {tr("Bugün")}
            </Button>
            <Button variant="ghost" size="sm" aria-label={view === "month" ? tr("Önceki ay") : tr("Önceki hafta")} onClick={() => move(-1)}>
              <ChevronLeft size={16} />
            </Button>
            <Button variant="ghost" size="sm" aria-label={view === "month" ? tr("Sonraki ay") : tr("Sonraki hafta")} onClick={() => move(1)}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
        {view === "week" ? (
          <ul className="grid grid-cols-1 gap-1.5 md:grid-cols-7">
            {week.map((d, i) => {
              const evs = byDay.get(dayKey(d)) ?? [];
              const on = dayKey(d) === dayKey(sel);
              return (
                <li key={i} className={`flex flex-col gap-1.5 rounded-lg p-2 md:min-h-56 ${on ? "bg-pick ring-2 ring-link" : "bg-wash"}`}>
                  <button
                    onClick={() => setSel(d)}
                    aria-pressed={on}
                    className="kb-ring flex w-full items-center justify-between gap-1 rounded text-left text-sm text-soft hover:text-ink"
                  >
                    <span>
                      {days[i]} {number(d)}
                    </span>
                    <span className="sr-only">, {tr("{n} etkinlik", { n: evs.length })}</span>
                    {evs.length > 0 && (
                      <span aria-hidden className="rounded-full bg-surface px-1.5 text-xs font-semibold tabular-nums text-ink ring-1 ring-edge">
                        {evs.length}
                      </span>
                    )}
                  </button>
                  {evs.length === 0 && (
                    <span aria-hidden className="text-mute text-sm">
                      —
                    </span>
                  )}
                  {evs.map((e) =>
                    chip(
                      e,
                      d,
                      "px-2 py-1.5 text-xs",
                      <>
                        <span className="block font-semibold tabular-nums">{fmtTime(e.start_time)}</span>
                        {many && <span className="block break-words font-bold text-ink">{clubName(e)}</span>}
                        <span className="line-clamp-3 break-words">{e.title}</span>
                        {e.location && <span className="mt-1 line-clamp-2 break-words border-t border-line pt-1 text-soft">{e.location}</span>}
                      </>,
                    ),
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => (
              <span key={d} className="text-mute py-1 text-center text-xs">
                {d}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
              const evs = byDay.get(dayKey(d)) ?? [];
              const on = dayKey(d) === dayKey(sel);
              return (
                <div
                  key={i}
                  className={`relative flex min-h-14 flex-col items-start gap-1 rounded-lg p-1.5 text-sm text-soft sm:min-h-20 ${on ? "bg-pick ring-2 ring-link" : "bg-wash hover:bg-wash2"}`}
                >
                  {/* Günün tamamına yayılan düğme; etkinlik düğmeleri üstünde durur */}
                  <button onClick={() => setSel(d)} aria-pressed={on} className="kb-ring absolute inset-0 rounded-lg">
                    <span className="sr-only">
                      {dm(d)}, {tr("{n} etkinlik", { n: evs.length })}
                    </span>
                  </button>
                  <span aria-hidden className="pointer-events-none relative">
                    {number(d)}
                  </span>
                  {evs.slice(0, 2).map((e) => chip(e, d, "relative hidden truncate px-1 text-[11px] sm:block", e.title))}
                  {evs.length > 2 && (
                    <span aria-hidden className="text-mute pointer-events-none relative hidden text-[11px] sm:block">
                      +{evs.length - 2}
                    </span>
                  )}
                  {evs.length > 0 && <span aria-hidden className="pointer-events-none relative h-1.5 w-1.5 rounded-full bg-accent-fill sm:hidden" />}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <div>
        <h3 className="text-lg font-bold text-ink">{fmtWith(sel, { day: "numeric", month: "long", weekday: "long" })}</h3>
        <ul className={`mt-3 grid grid-cols-1 gap-2 ${view === "week" ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
          {selected.length === 0 && <li className="text-mute text-sm">{tr("Bu tarihte etkinlik yok.")}</li>}
          {selected.map((e) => (
            <li key={e.id} className="kb-card p-3.5">
              <button onClick={() => onOpen(e)} className="kb-ring max-w-full rounded text-left font-semibold text-ink hover:underline">
                {e.title}
              </button>
              <p className="text-mute mt-0.5 text-sm">
                {fmtTime(e.start_time)}–{fmtTime(e.end_time)}, {e.location}
              </p>
              <p className="mt-1 text-sm text-soft">{clubName(e)}</p>
              <Badge tone={eventState(e).tone} className="mt-2">
                {eventState(e).label}
              </Badge>
              {actions && <div className="mt-3 empty:hidden">{actions(e)}</div>}
            </li>
          ))}
        </ul>
        {onCreate && !open && sel >= dayFrom(0) && <p className="text-mute mt-4 text-sm">{trx("Etkinlik talebi en az 2 gün önceden oluşturulmalıdır.")}</p>}
        {onCreate && open && (
          <Button className="mt-4" onClick={() => onCreate(sel)}>
            {tr("Bu güne etkinlik talebi oluştur")}
          </Button>
        )}
      </div>
    </div>
  );
}
