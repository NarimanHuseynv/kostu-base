"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, FileText, Plus, Search, UsersRound } from "lucide-react";
import { CLUB_STATUS, approvedOf } from "../lib/constants";
import { SKS } from "../lib/kostu";
import { tr, trx } from "../lib/i18n";
import { matches } from "../lib/search";
import type { Club } from "../lib/types";
import { ClubLogo } from "../components/brand";
import { useApp } from "../components/ctx";
import type { Ev } from "../components/forms";
import { Badge, Button, Card, EmptyState, Options, SectionTitle } from "../components/ui";
import { ApplicationForm } from "./ApplicationForm";

export function ClubsPage() {
  const app = useApp();
  const [form, setForm] = useState<{ club?: Club } | null>(null);
  const mine = app.data.clubs.filter((c) => c.founder_id === app.profile?.id && c.status !== "ACTIVE");
  const mayApply = !app.profile || app.profile.global_role === "student";
  const link = "kb-ring inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:underline";
  return (
    <div className="space-y-6">
      <SectionTitle
        page
        title={tr("Öğrenci kulüpleri")}
        subtitle={tr("Kulüp kartını açarak yönetimini, komitelerini ve etkinliklerini görebilirsiniz.")}
        action={
          mayApply && (
            <Button onClick={() => (app.profile ? setForm({}) : app.requireAuth())}>
              <Plus size={16} /> {tr("Kulüp kur")}
            </Button>
          )
        }
      />
      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold text-ink">{tr("Başvurularım")}</h2>
          {mine.map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-52">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  <span className="min-w-0">{c.name}</span>
                  <Badge tone={CLUB_STATUS[c.status].tone}>{CLUB_STATUS[c.status].label}</Badge>
                </p>
                {c.review_note && <p className="mt-1 text-sm text-soft">{tr("Not: {x}", { x: c.review_note })}</p>}
              </div>
              {c.status === "REVISION" && (
                <Button size="sm" onClick={() => setForm({ club: c })}>
                  {tr("Düzelt ve yeniden gönder")}
                </Button>
              )}
            </Card>
          ))}
        </section>
      )}
      <ClubDirectory />
      <Card className="flex flex-wrap items-center gap-x-8 gap-y-3 p-5">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-bold text-ink">{tr("İlgi alanınızda kulüp yok mu?")}</h2>
          <p className="mt-1 text-sm text-soft">{tr("En az 10 kurucu öğrenci ve bir akademik danışmanla yeni kulüp kurabilirsiniz. Başvurular ekim ve şubat aylarında alınır.")}</p>
        </div>
        <Link href="/guide#kulup-kurma" className={link}>
          <BookOpen size={16} className="shrink-0" /> {tr("Kulüp nasıl kurulur?")}
        </Link>
        <a href={SKS.directive} target="_blank" rel="noreferrer" className={link}>
          <FileText size={16} className="shrink-0" /> {tr("Öğrenci kulüpleri yönergesi (kocaelisaglik.edu.tr)")}
        </a>
      </Card>
      {form && <ApplicationForm club={form.club} onClose={() => setForm(null)} />}
    </div>
  );
}

const BLANK = { q: "", cat: "", faculty: "", sort: "name" };

export function ClubDirectory() {
  const { data } = useApp();
  const [f, setF] = useState(BLANK);
  const set = (k: keyof typeof BLANK) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const active = data.clubs.filter((c) => c.status === "ACTIVE");
  const options = (pick: (c: Club) => string | null) => [...new Set(active.map(pick).filter((x) => !!x))].sort((a, b) => a!.localeCompare(b!, "tr")) as string[];
  const members = (id: number) => data.members.filter((m) => m.club_id === id && m.status === "ACTIVE").length;
  const events = (id: number) => approvedOf(data.events).filter((e) => e.club_id === id).length;
  const list = active.filter(
    (c) =>
      (!f.cat || c.category === f.cat) &&
      (!f.faculty || c.faculty === f.faculty) &&
      matches(f.q, c.name, c.faculty, trx(c.faculty), c.category, trx(c.category), c.advisor_name, ...(c.activity_areas ?? [])),
  );
  if (f.sort === "members") list.sort((a, b) => members(b.id) - members(a.id));
  if (f.sort === "events") list.sort((a, b) => events(b.id) - events(a.id));
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-3 text-mute" />
          <span className="sr-only">{tr("Kulüp ara")}</span>
          <input type="search" className="kb-input !pl-9" placeholder={tr("Kulüp, fakülte, danışman veya faaliyet alanı ara")} value={f.q} onChange={set("q")} />
        </label>
        <select aria-label={tr("Kategori")} className="kb-input !w-auto max-w-full" value={f.cat} onChange={set("cat")}>
          <option value="">{tr("Tüm kategoriler")}</option>
          <Options of={options((c) => c.category)} />
        </select>
        <select aria-label={tr("Fakülte")} className="kb-input !w-auto max-w-full" value={f.faculty} onChange={set("faculty")}>
          <option value="">{tr("Tüm fakülteler")}</option>
          <Options of={options((c) => c.faculty)} />
        </select>
        <select aria-label={tr("Sıralama")} className="kb-input !w-auto max-w-full" value={f.sort} onChange={set("sort")}>
          <option value="name">{tr("Ada göre")}</option>
          <option value="members">{tr("En çok üye önce")}</option>
          <option value="events">{tr("En çok etkinlik önce")}</option>
        </select>
      </div>
      <p role="status" className="text-mute text-sm">
        {tr("{n} kulüp", { n: list.length })}
      </p>
      {list.length === 0 ? (
        <EmptyState
          icon={<UsersRound size={22} />}
          title={active.length ? tr("Aramanıza uyan kulüp yok.") : tr("Henüz aktif kulüp yok.")}
          action={
            active.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setF(BLANK)}>
                {tr("Filtreleri temizle")}
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <ClubCard key={c.id} club={c} />
          ))}
        </div>
      )}
    </>
  );
}

export function ClubCard({ club }: { club: Club }) {
  const app = useApp();
  const members = app.data.members.filter((m) => m.club_id === club.id && m.status === "ACTIVE").length;
  const events = approvedOf(app.data.events).filter((e) => e.club_id === club.id).length;
  const rows = club.president_id
    ? [
        [tr("Başkan"), app.nameOf(club.president_id)],
        [tr("Danışman"), club.advisor_name ?? tr("Atanmadı")],
      ]
    : [
        [tr("Fakülte"), trx(club.faculty)],
        [tr("Görevliler"), tr("Henüz portala eklenmedi")],
      ];
  if (club.president_id || members + events > 0) rows.push([tr("Topluluk"), tr("{n} üye, {m} etkinlik", { n: members, m: events })]);
  return (
    <button onClick={() => app.openClub(club.id)} className="kb-ring kb-card kb-card-hover flex h-full flex-col p-5 text-left" data-testid="club-card">
      <span className="flex items-center gap-3.5">
        <ClubLogo club={club} size={56} />
        <span className="min-w-0">
          <span className="block font-bold leading-snug text-ink">{club.name}</span>
          <span className="text-sm text-link">{trx(club.category)}</span>
        </span>
      </span>
      <span className="mt-3 line-clamp-2 flex-1 text-sm text-soft">{club.description}</span>
      <span className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-line pt-3 text-sm">
        {rows.map(([l, v]) => (
          <span key={l} className="contents">
            <span className="text-mute">{l}</span>
            <span className="text-ink">{v}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
