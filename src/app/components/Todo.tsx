"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarCheck, ClipboardList, FileCheck2, Mail, PencilLine, Star, UserPlus, Warehouse } from "lucide-react";
import { eventIsOver, eventPath, fmtDate, fmtDateTime, reportState } from "../lib/constants";
import { tr } from "../lib/i18n";
import { useApp } from "./ctx";
import { SectionTitle } from "./ui";

type Item = { key: string; icon: ReactNode; text: string; sub?: string; href?: string; onClick?: () => void };

/** Kişiyi bekleyen işler, rolüne göre: onay, görev, sonuç bildirimi, sıradaki etkinlik. Bekleyen iş yoksa bölüm hiç görünmez. */
export function Todo() {
  const app = useApp();
  const { data, profile } = app;
  if (!profile) return null;
  const count = <T,>(list: T[], f: (x: T) => boolean) => list.filter(f).length;
  const nameOf = (id: number) => data.clubs.find((c) => c.id === id)?.name ?? "";
  const items: Item[] = [];

  if (app.isSks) {
    const requests = count(data.clubs, (c) => c.status === "PENDING_SKS") + count(data.events, (e) => e.status === "PENDING_SKS");
    const rooms = count(data.reservations, (r) => r.status === "PENDING_SKS");
    const mail = count(data.messages, (m) => m.status === "OPEN");
    const reports = count(data.reports, (r) => r.status === "SUBMITTED");
    if (requests) items.push({ key: "sks-r", icon: <ClipboardList size={18} />, text: tr("Onayınızı bekleyen {n} talep", { n: requests }), href: "/admin?t=requests" });
    if (rooms) items.push({ key: "sks-s", icon: <Warehouse size={18} />, text: tr("Onay bekleyen {n} salon veya ekipman talebi", { n: rooms }), href: "/admin?t=reservations" });
    if (reports) items.push({ key: "sks-b", icon: <FileCheck2 size={18} />, text: tr("İncelenecek {n} sonuç bildirimi", { n: reports }), href: "/admin?t=reports" });
    const orphan = data.clubs.filter((c) => c.status === "ACTIVE" && !c.president_id); // başkanı atanmamış kulübün başvurusu SKS'yi bekler
    for (const c of orphan) {
      const n = count(data.members, (m) => m.club_id === c.id && m.status === "PENDING");
      if (n) items.push({ key: `sks-u${c.id}`, icon: <UserPlus size={18} />, text: tr("{n} üyelik başvurusu", { n }), sub: c.name, href: `/admin?t=clubs&k=${c.id}&s=members` });
    }
    if (mail) items.push({ key: "sks-m", icon: <Mail size={18} />, text: tr("Yanıt bekleyen {n} kulüp mesajı", { n: mail }), href: "/admin?t=inbox" });
  }

  const advised = (id: number) => app.advisorClubIds.includes(id);
  const waiting = count(data.clubs, (c) => c.status === "PENDING_ADVISOR" && advised(c.id)) + count(data.events, (e) => e.status === "PENDING_ADVISOR" && advised(e.club_id));
  if (waiting) items.push({ key: "danisman", icon: <ClipboardList size={18} />, text: tr("Onayınızı bekleyen {n} talep", { n: waiting }), href: "/advisor" });

  for (const id of app.staffClubIds) {
    const role = app.myClubRole(id);
    const lead = role === "president" || role === "vice_president";
    const applicants = role === "president" ? count(data.members, (m) => m.club_id === id && m.status === "PENDING") : 0;
    const drafts = app.managedClubIds.includes(id) ? count(data.events, (e) => e.club_id === id && e.status === "DRAFT") : 0;
    const due = lead ? count(data.events, (e) => e.club_id === id && reportState(e, data.reports) !== null) : 0;
    const go = (tab: string) => `/panel?k=${id}&t=${tab}`;
    if (applicants) items.push({ key: `uye${id}`, icon: <UserPlus size={18} />, text: tr("{n} üyelik başvurusu", { n: applicants }), sub: nameOf(id), href: go("members") });
    if (drafts)
      items.push({ key: `taslak${id}`, icon: <PencilLine size={18} />, text: tr("Düzeltme bekleyen {n} etkinlik talebi", { n: drafts }), sub: nameOf(id), href: go("events") });
    if (due) items.push({ key: `bildirim${id}`, icon: <FileCheck2 size={18} />, text: tr("Verilecek {n} sonuç bildirimi", { n: due }), sub: nameOf(id), href: go("events") });
  }

  const tasks = data.tasks.filter((t) => t.assignee_id === profile.id && (t.status === "TODO" || t.status === "IN_PROGRESS"));
  if (tasks.length > 0) {
    const next = tasks
      .map((t) => t.due_date)
      .filter((d) => !!d)
      .sort()[0];
    items.push({
      key: "gorev",
      icon: <ClipboardList size={18} />,
      text: tr("Yapılacak {n} göreviniz var", { n: tasks.length }),
      sub: next ? tr("En yakın teslim: {date}", { date: fmtDate(next) }) : undefined,
      href: `/panel?k=${tasks[0].club_id}&t=tasks`,
    });
  }

  if (data.clubs.some((c) => c.founder_id === profile.id && c.status === "REVISION"))
    items.push({ key: "kurulus", icon: <PencilLine size={18} />, text: tr("Kulüp başvurunuz düzeltme bekliyor"), href: "/clubs" });

  const mine = data.registrations.filter((r) => r.user_id === profile.id && r.status !== "CANCELLED");
  const eventOf = (id: number) => data.events.find((e) => e.id === id && e.status === "APPROVED");
  const joined = mine
    .map((r) => ({ r, e: eventOf(r.event_id) }))
    .filter((x): x is { r: typeof x.r; e: NonNullable<typeof x.e> } => !!x.e)
    .sort((a, b) => a.e.start_time.localeCompare(b.e.start_time));
  const upcoming = joined.find(({ e }) => !eventIsOver(e));
  if (upcoming)
    items.push({
      key: "sirada",
      icon: <CalendarCheck size={18} />,
      text: upcoming.e.title,
      sub: [upcoming.r.status === "WAITLIST" ? tr("Yedek liste") : tr("Sıradaki etkinliğiniz"), fmtDateTime(upcoming.e.start_time), upcoming.e.location]
        .filter(Boolean)
        .join(" · "),
      href: eventPath(upcoming.e.id),
    });
  const unrated = joined.find(({ r, e }) => r.attended && eventIsOver(e) && !data.feedback.some((f) => f.event_id === e.id && f.user_id === profile.id));
  if (unrated)
    items.push({
      key: "puan",
      icon: <Star size={18} />,
      text: tr("Katıldığınız etkinliği değerlendirin"),
      sub: unrated.e.title,
      onClick: () => app.openFeedback(unrated.e.id),
    });

  if (items.length === 0) return null;
  const box = "kb-ring kb-card kb-card-hover flex h-full w-full items-center gap-3 p-4 text-left";
  return (
    <section aria-label={tr("Sizi bekleyenler")}>
      <SectionTitle title={tr("Sizi bekleyenler")} />
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((x) => {
          const body = (
            <>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pick text-link ring-1 ring-pick-line">{x.icon}</span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{x.text}</span>
                {x.sub && <span className="text-mute block text-sm">{x.sub}</span>}
              </span>
            </>
          );
          return (
            <li key={x.key}>
              {x.href ? (
                <Link href={x.href} className={box}>
                  {body}
                </Link>
              ) : (
                <button onClick={x.onClick} className={box}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
