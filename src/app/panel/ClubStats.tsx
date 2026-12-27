"use client";

import type { ReactNode } from "react";
import { CLUB_ROLE_LABELS, classLabel, eventIsOver } from "../lib/constants";
import { fmtNum, pct, tr } from "../lib/i18n";
import type { EventItem, RosterRow } from "../lib/types";
import { Donut, LineChart, type Datum } from "../components/charts";
import { useApp } from "../components/ctx";
import { ReportBar } from "../components/reports";
import { Card, HBars } from "../components/ui";
import { avgHours, byMonth, cumulative, growth, tally } from "../statistics/StatisticsView";

const LAST = 10; // etkinlik başına grafiklerde gösterilen etkinlik sayısı

/** Kulüp istatistikleri: her grafiğin altında veriden hesaplanan tek cümle vardır */
export function ClubStats({ clubId, events, roster, report }: { clubId: number; events: EventItem[]; roster: RosterRow[]; report: boolean }) {
  const { data } = useApp();
  const members = roster.filter((r) => r.status === "ACTIVE");
  const approved = events.filter((e) => e.status === "APPROVED");
  const count = (e: EventItem, k: "confirmed_count" | "attended_count") => data.stats.find((s) => s.event_id === e.id)?.[k] ?? 0;
  const sum = (xs: EventItem[], k: "confirmed_count" | "attended_count") => xs.reduce((a, e) => a + count(e, k), 0);
  const per = (k: "confirmed_count" | "attended_count") =>
    approved
      .slice(-LAST)
      .reverse()
      .map((e) => ({ label: e.title, value: count(e, k) }));
  const best = (rows: Datum[]) => rows.reduce<Datum | null>((a, r) => (r.value > (a?.value ?? 0) ? r : a), null);
  const share = (n: number, of: number) => pct(Math.round((n / Math.max(1, of)) * 100));

  const over = approved.filter(eventIsOver);
  const average = approved.length ? fmtNum(sum(approved, "confirmed_count") / approved.length) : "—";
  const months = byMonth(approved);
  const joined = per("confirmed_count");
  const departments = tally(members, (r) => r.department ?? tr("Belirtilmemiş"));
  const classes = tally(members, (r) => (r.class_level ? classLabel(r.class_level) : tr("Belirtilmemiş")));
  const staff = members.filter((r) => r.role !== "member").length;
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const recent = members.filter((r) => new Date(r.joined_at) > yearAgo).length;
  const peak = best(months);
  const top = best(joined);

  const box = (title: string, body: ReactNode, note?: string | false | null) => (
    <Card key={title} className="p-5">
      <h3 className="mb-4 font-bold text-ink">{title}</h3>
      {body}
      {note && <p className="mt-4 border-t border-line pt-3 text-sm text-soft">{note}</p>}
    </Card>
  );
  return (
    <div className="space-y-5">
      {report && <ReportBar clubId={clubId} />}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(
          [
            [tr("Onaylı etkinlik"), approved.length, growth(approved)],
            [tr("Aktif üye"), members.length, ""],
            [tr("Ortalama katılımcı"), average, ""],
            [tr("Ortalama etkinlik süresi (saat)"), avgHours(approved), ""],
          ] as const
        ).map(([l, n, sub]) => (
          <div key={l} className="kb-card p-4">
            <dt className="text-mute text-sm">{l}</dt>
            <dd className="text-2xl font-bold text-ink">{n}</dd>
            {sub && <dd className="mt-1 text-xs text-soft">{sub}</dd>}
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {box(tr("Aylara göre etkinlik"), <LineChart rows={months} />, peak && tr("En yoğun ay: {x}, {n} etkinlik.", { x: peak.full ?? peak.label, n: peak.value }))}
        {box(
          tr("Üye sayısının değişimi"),
          <LineChart rows={cumulative(members.map((r) => r.joined_at))} />,
          members.length > 0 &&
            `${tr("Son 12 ayda {n} üye katıldı ({p}).", { n: recent, p: share(recent, members.length) })} ${tr("Bugünkü üyelerin katılım tarihinden hesaplanır; ayrılanlar dahil değildir.")}`,
        )}
        {box(
          tr("Etkinlik başına katılımcı"),
          <HBars rows={joined} />,
          top &&
            [approved.length > LAST && tr("Son {n} etkinlik gösteriliyor.", { n: LAST }), tr("En yüksek katılım: {title}, {n} kişi.", { title: top.label, n: top.value })]
              .filter(Boolean)
              .join(" "),
        )}
        {box(
          tr("Etkinlik başına yoklama"),
          <HBars rows={per("attended_count")} />,
          sum(over, "confirmed_count") > 0 &&
            tr("Tamamlanan etkinliklerde kayıtlıların {p} kadarı yoklama verdi.", { p: share(sum(over, "attended_count"), sum(over, "confirmed_count")) }),
        )}
        {box(
          tr("Bölümlere göre üye"),
          <HBars rows={departments} total={members.length} />,
          departments[0] && tr("En kalabalık bölüm: {x} ({p}).", { x: departments[0].label, p: share(departments[0].value, members.length) }),
        )}
        {box(
          tr("Sınıflara göre üye"),
          <HBars rows={[...classes].sort((a, b) => a.label.localeCompare(b.label, "tr"))} total={members.length} />,
          classes[0] && tr("En kalabalık sınıf: {x} ({p}).", { x: classes[0].label, p: share(classes[0].value, members.length) }),
        )}
        {box(
          tr("Üyelerin görev dağılımı"),
          <Donut rows={tally(members, (r) => CLUB_ROLE_LABELS[r.role])} unit={tr("üye")} />,
          members.length > 0 && tr("Yönetim ve komitelerde {n} kişi görevli ({p}).", { n: staff, p: share(staff, members.length) }),
        )}
      </div>
    </div>
  );
}
