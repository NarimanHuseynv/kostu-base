"use client";

import type { ReactNode } from "react";
import { academicTerm, istDay, termLabel, titleOf } from "../lib/constants";
import { fmtNum, fmtWith, pct, tr, trx } from "../lib/i18n";
import type { EventItem } from "../lib/types";
import { Donut, LineChart, type Datum } from "../components/charts";
import { useApp } from "../components/ctx";
import { Card, HBars, SectionTitle } from "../components/ui";

export function tally<T>(xs: T[], f: (x: T) => string): Datum[] {
  const m = new Map<string, number>();
  xs.forEach((x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1));
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/** İlk aydan son aya kadar her ay, boş aylar dahil; en az 6, en çok 12 ay. Aylar "2026-01" biçimindedir. */
function monthly(first: string, last: string, value: (month: string) => number): Datum[] {
  const index = (k: string) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5)) - 1;
  const count = Math.min(12, Math.max(6, index(last) - index(first) + 1));
  return Array.from({ length: count }, (_, i) => {
    const n = index(last) - count + 1 + i;
    const day = new Date(Date.UTC(Math.floor(n / 12), n % 12, 1));
    const name = (month: "short" | "long", year: "2-digit" | "numeric") => fmtWith(day, { timeZone: "UTC", month, year });
    return { label: name("short", "2-digit"), full: name("long", "numeric"), value: value(day.toISOString().slice(0, 7)) };
  });
}
const monthsOf = (dates: string[]) => dates.map((d) => istDay(d).slice(0, 7)).sort();

export function byMonth(events: EventItem[]): Datum[] {
  const keys = monthsOf(events.map((e) => e.start_time));
  return keys.length ? monthly(keys[0], keys[keys.length - 1], (k) => keys.filter((x) => x === k).length) : [];
}

/** Tarihlerin bugüne kadar birikimli sayısı */
export function cumulative(dates: string[]): Datum[] {
  const keys = monthsOf(dates);
  return keys.length ? monthly(keys[0], istDay(new Date()).slice(0, 7), (k) => keys.filter((x) => x <= k).length) : [];
}

const prevTerm = (t: string) => {
  const y = Number(t.slice(0, 4));
  return t.endsWith("Güz") ? `${y - 1}-${y} Bahar` : `${y}-${y + 1} Güz`;
};

/** Bu dönemin önceki döneme göre etkinlik değişimi */
export function growth(events: EventItem[]): string {
  const now = academicTerm();
  const count = (t: string) => events.filter((e) => academicTerm(new Date(e.start_time)) === t).length;
  const [a, b] = [count(now), count(prevTerm(now))];
  if (b === 0) return tr("Karşılaştırılacak önceki dönem verisi yok");
  const p = Math.round(((a - b) / b) * 100);
  return tr("Önceki döneme göre {x}", { x: (p >= 0 ? "+" : "−") + pct(Math.abs(p)) });
}

export const avgHours = (events: EventItem[]) =>
  events.length ? fmtNum(events.reduce((a, e) => a + (new Date(e.end_time).getTime() - new Date(e.start_time).getTime()) / 36e5, 0) / events.length) : "—";

const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card className="p-5">
    <h2 className="mb-4 font-bold text-ink">{title}</h2>
    {children}
  </Card>
);

export function StatisticsView() {
  const { data } = useApp();
  const clubs = data.clubs.filter((c) => c.status === "ACTIVE");
  const events = data.events.filter((e) => e.status === "APPROVED");
  const sum = (k: "confirmed_count" | "attended_count") => data.stats.reduce((a, s) => a + s[k], 0);
  const advisors = [...new Map(clubs.filter((c) => c.advisor_name).map((c) => [c.advisor_id ?? c.advisor_name, c.advisor_name])).values()];
  const term = academicTerm();
  const tiles: [string, string | number, string?][] = [
    [tr("Aktif kulüp"), clubs.length],
    [tr("Bu dönemki etkinlik"), events.filter((e) => academicTerm(new Date(e.start_time)) === term).length, growth(events)],
    [tr("Etkinlik kaydı"), sum("confirmed_count")],
    [tr("Yoklama verilen"), sum("attended_count")],
    [tr("Ortalama süre (saat)"), avgHours(events)],
  ];
  return (
    <div className="space-y-6">
      <SectionTitle page title={tr("İstatistikler")} subtitle={tr("{x} · Aktif kulüpler ve onaylı etkinlikler", { x: termLabel(term) })} />
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([l, n, sub]) => (
          <div key={l} className="kb-card p-4">
            <dt className="text-mute text-sm">{l}</dt>
            <dd className="text-3xl font-extrabold text-ink">{n}</dd>
            {sub && <dd className="mt-1 text-xs text-soft">{sub}</dd>}
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Box title={tr("Aylara göre etkinlik")}>
          <LineChart rows={byMonth(events)} />
        </Box>
        <Box title={tr("Etkinlik türleri")}>
          <Donut rows={tally(events, (e) => trx(e.category))} unit={tr("etkinlik")} />
        </Box>
        <Box title={tr("Kulüp kategorileri")}>
          <Donut rows={tally(clubs, (c) => trx(c.category))} unit={tr("kulüp")} />
        </Box>
        <Box title={tr("Fakültelere göre kulüp")}>
          <HBars rows={tally(clubs, (c) => trx(c.faculty) || tr("Belirtilmemiş"))} />
        </Box>
        <Box title={tr("Danışman unvanları")}>
          <Donut rows={tally(advisors, (n) => trx(titleOf(n)))} unit={tr("danışman")} />
        </Box>
        <Box title={tr("Yere göre etkinlik")}>
          <HBars rows={tally(events, (e) => (e.mode === "Online" ? tr("Online") : (e.location ?? tr("Belirtilmemiş")))).slice(0, 8)} />
        </Box>
        <Box title={tr("Kulüplere göre etkinlik")}>
          <HBars rows={clubs.map((c) => ({ label: c.name, value: events.filter((e) => e.club_id === c.id).length })).sort((a, b) => b.value - a.value)} />
        </Box>
        <Box title={tr("Kulüplere göre üye")}>
          <HBars
            rows={clubs.map((c) => ({ label: c.name, value: data.members.filter((m) => m.club_id === c.id && m.status === "ACTIVE").length })).sort((a, b) => b.value - a.value)}
          />
        </Box>
      </div>
    </div>
  );
}
