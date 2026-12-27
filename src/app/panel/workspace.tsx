"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarPlus, Check, Copy, FileCheck2, Images, ListTodo, Mail, MapPin, Pencil, Phone, Plus, QrCode, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import {
  ADVISOR_SCOPES,
  CLUB_CATEGORIES,
  CLUB_ROLE_LABELS,
  CLUB_STATUS,
  FACULTIES,
  MESSAGE_STATUS,
  SOCIAL_LABELS,
  academicTerm,
  attendanceWindow,
  eventIsOver,
  eventState,
  fmtDate,
  fmtDateTime,
  fmtRange,
  notesOf,
  reportState,
  termLabel,
  withCurrent,
} from "../lib/constants";
import { SKS, UNIVERSITY } from "../lib/kostu";
import { clubAdminSchema, clubInfoSchema, parse } from "../lib/schemas";
import { tr, trx } from "../lib/i18n";
import { changedVideos, videoText } from "../lib/video";
import type { Club, Committee, EventItem, RosterRow, SocialKey } from "../lib/types";
import { ClubLogo } from "../components/brand";
import { OrgChart, type OrgNode } from "../components/charts";
import { ComplianceCard } from "../components/Compliance";
import { errMsg, useAct, useApp } from "../components/ctx";
import { EventDetail } from "../components/event";
import { ReportBadge, ReportModal } from "../components/eventReport";
import { Avatar, Badge, Button, Card, Empty, EmptyState, ErrorBox, Facts, Field, Modal, Options, SectionTitle, Tabs } from "../components/ui";
import { useUrlState } from "../components/url";
import { VideoFields } from "../components/video";
import { ClubStats } from "./ClubStats";
import { Meetings } from "./meetings";
import { Members } from "./members";
import { TaskBoard } from "./tasks";
import { EventCalendar } from "../events/EventCalendar";
import { EventForm, GalleryForm } from "../events/EventForm";
import { EventRosterModal } from "../events/EventRosterModal";
import { DocButton, FileInput, useForm } from "../components/forms";
import { ReservationRow } from "../reservations/custody";
import { AnnouncementForm } from "../announcements/AnnouncementForm";
import { AdvisorHistory } from "../advisor/AdvisorHistory";

/** Kulüp çalışma alanı: başkan, başkan yardımcısı, komite kadrosu ve danışman aynı bileşeni yetkisine göre görür. tabParam: açık sekmenin adresteki adı */
export function ClubWorkspace({ club, tabParam }: { club: Club; tabParam: string }) {
  const app = useApp();
  const role = app.myClubRole(club.id);
  const advisor = club.advisor_id === app.profile?.id;
  const canAssign = role === "president" || app.isSks; // SRS 2.3: üye onayı, ihraç ve rol atama
  const lead = canAssign || role === "vice_president";
  const manager = lead || role === "committee_head";
  const [board, setBoard] = useState(""); // görev panosunda seçili etkinlik
  const [detail, setDetail] = useState<number | null>(null);
  const [form, setForm] = useState<{ event?: EventItem; copy?: EventItem; day?: Date } | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const { data, notify } = app;

  // Üyelik değiştiğinde (reload yeni bir dizi üretir) kadro listesi de tazelenir
  useEffect(() => {
    let alive = true;
    api
      .roster(club.id)
      .then((r) => alive && setRoster(r))
      .catch((e) => alive && notify(errMsg(e), "error"));
    return () => {
      alive = false;
    };
  }, [club.id, data.members, notify]);

  const events = data.events.filter((e) => e.club_id === club.id);
  const shown = events.find((e) => e.id === detail);
  const pending = roster.filter((r) => r.status === "PENDING").length;
  const tabs = (
    [
      { key: "calendar", label: tr("Takvim"), show: true },
      {
        key: "events",
        label: tr("Etkinlikler"),
        show: true,
        count: events.filter((e) => (manager && e.status === "DRAFT") || (lead && reportState(e, data.reports))).length,
      },
      {
        key: "tasks",
        label: tr("Görevler"),
        show: true,
        count: data.tasks.filter((t) => t.club_id === club.id && t.assignee_id === app.profile?.id && (t.status === "TODO" || t.status === "IN_PROGRESS")).length,
      },
      { key: "members", label: tr("Üyeler"), show: true, count: canAssign ? pending : 0 },
      { key: "info", label: tr("Kulüp bilgileri"), show: true },
      { key: "stats", label: tr("İstatistikler"), show: manager || advisor },
      { key: "meetings", label: tr("Karar defteri"), show: manager || advisor },
      { key: "reservations", label: tr("Salon ve ekipman"), show: manager || advisor },
      { key: "contact", label: tr("Duyuru ve SKS"), show: lead || advisor },
    ] as const
  ).filter((t) => t.show);
  const [tab, setTab] = useUrlState(
    tabParam,
    tabs.map((t) => t.key),
    role === "committee_member" || role === "committee_head" ? "tasks" : "calendar",
  );
  const Title = tabParam === "t" ? "h1" : "h2"; // yönetim ve danışman sayfasında alt başlıktır
  const actions = (e: EventItem) => (
    <EventActions
      ev={e}
      lead={lead}
      manager={manager}
      canRoster={manager || advisor}
      onEdit={() => {
        setDetail(null);
        setForm({ event: e });
      }}
      onCopy={() => {
        setDetail(null);
        setForm({ copy: e });
      }}
      onBoard={() => {
        setDetail(null);
        setBoard(String(e.id));
        setTab("tasks");
      }}
    />
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <ClubLogo club={club} size={60} />
        <div className="min-w-0 flex-1 basis-52">
          <Title className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-bold text-ink">
            <span className="min-w-0">{club.name}</span> <Badge tone={CLUB_STATUS[club.status].tone}>{CLUB_STATUS[club.status].label}</Badge>
          </Title>
          <p className="text-mute text-sm">
            {[
              role ? CLUB_ROLE_LABELS[role] : advisor ? tr("Akademik danışman") : tr("SKS yetkilisi olarak yönetiyorsunuz"),
              tr("{n} üye", { n: roster.length - pending }),
              termLabel(academicTerm()),
            ].join(" · ")}
          </p>
        </div>
        {manager && (
          <Button onClick={() => setForm({})}>
            <Plus size={16} /> {tr("Etkinlik talebi")}
          </Button>
        )}
      </div>
      <Tabs items={tabs.map((t) => ({ ...t }))} value={tab} onChange={setTab} />

      {tab === "calendar" && <EventCalendar events={events} onOpen={(e) => setDetail(e.id)} actions={actions} onCreate={manager ? (day) => setForm({ day }) : undefined} />}
      {tab === "events" && (
        <EventsAdmin events={events} reports={lead || advisor} actions={actions} onOpen={(e) => setDetail(e.id)} onCreate={manager ? () => setForm({}) : undefined} />
      )}
      {tab === "tasks" && <TaskBoard clubId={club.id} roster={roster} lead={lead} event={board} onEvent={setBoard} onCalendar={() => setTab("calendar")} />}
      {tab === "members" && <Members club={club} roster={roster} president={role === "president"} canAssign={canAssign} />}
      {tab === "info" && <ClubInfo club={club} roster={roster} lead={lead} audit={lead || advisor} />}
      {tab === "stats" && <ClubStats clubId={club.id} events={events} roster={roster} report={lead || advisor} />}
      {tab === "meetings" && <Meetings club={club} lead={lead} />}
      {tab === "reservations" && <ClubReservations clubId={club.id} />}
      {tab === "contact" && <Contact club={club} lead={lead} advisor={advisor} />}

      {shown && (
        <EventDetail id={shown.id} onClose={() => setDetail(null)}>
          {actions(shown)}
        </EventDetail>
      )}
      {form && <EventForm clubId={club.id} event={form.event} copy={form.copy} day={form.day} onClose={() => setForm(null)} />}
    </div>
  );
}

// ===================== ETKİNLİK YÖNETİMİ =====================
/** Etkinlik düğmeleri: takvimde, listede ve ayrıntı penceresinde aynıdır */
function EventActions({
  ev,
  lead,
  manager,
  canRoster,
  onEdit,
  onCopy,
  onBoard,
}: {
  ev: EventItem;
  lead: boolean;
  manager: boolean;
  canRoster: boolean;
  onEdit: () => void;
  onCopy: () => void;
  onBoard: () => void;
}) {
  const app = useApp();
  const { busy, run } = useAct();
  const [open, setOpen] = useState<"roster" | "gallery" | "report" | null>(null);
  const report = app.data.reports.find((r) => r.event_id === ev.id);
  const approved = ev.status === "APPROVED";
  const attendance = attendanceWindow(ev);
  const tasks = app.data.tasks.filter((t) => t.event_id === ev.id).length;
  async function withdraw() {
    if (
      await app.confirmAsync({
        title: tr("Talebi geri çek"),
        body: tr("“{title}” talebi iptal edilecek. Yeniden istemek için yeni talep açmanız gerekir.", { title: ev.title }),
        confirmText: tr("Talebi geri çek"),
        danger: true,
      })
    )
      await run(() => api.cancelEventRequest(ev.id), tr("Etkinlik talebi geri çekildi."));
  }
  const buttons = [
    approved && eventIsOver(ev) && (lead || report) && (
      <Button key="s" size="sm" variant={lead && (!report || report.status === "REVISION") ? "primary" : "secondary"} onClick={() => setOpen("report")}>
        <FileCheck2 size={14} /> {report ? tr("Sonuç bildirimi") : tr("Sonuç bildirimi ver")}
      </Button>
    ),
    ev.status !== "REJECTED" && ev.status !== "CANCELLED" && (
      <Button key="b" size="sm" variant="secondary" onClick={onBoard}>
        <ListTodo size={14} /> {tr("Görev panosu")} ({tasks})
      </Button>
    ),
    manager && ev.status === "DRAFT" && (
      <Button key="e" size="sm" onClick={onEdit}>
        <Pencil size={14} /> {tr("Düzelt")}
      </Button>
    ),
    manager && ["DRAFT", "PENDING_ADVISOR", "PENDING_SKS"].includes(ev.status) && (
      <Button key="w" size="sm" variant="ghost" className="!text-bad" disabled={busy} onClick={withdraw}>
        {tr("Talebi geri çek")}
      </Button>
    ),
    manager && approved && (
      <Button key="g" size="sm" variant="secondary" onClick={() => setOpen("gallery")}>
        <Images size={14} /> {tr("Fotoğraf ve video")}
      </Button>
    ),
    manager && approved && attendance !== "closed" && (
      <Button key="q" size="sm" variant={attendance === "open" ? "primary" : "secondary"} onClick={() => app.openQr(ev.id)}>
        <QrCode size={14} /> {tr("QR yoklama")}
      </Button>
    ),
    canRoster && approved && (
      <Button key="r" size="sm" variant="secondary" onClick={() => setOpen("roster")}>
        {tr("Katılımcılar")}
      </Button>
    ),
    manager && (eventIsOver(ev) || ev.status === "REJECTED" || ev.status === "CANCELLED") && (
      <Button key="c" size="sm" variant="ghost" onClick={onCopy}>
        <Copy size={14} /> {tr("Yeni talebe kopyala")}
      </Button>
    ),
  ].filter(Boolean);
  return (
    <>
      {buttons.length > 0 && <div className="flex flex-wrap gap-2">{buttons}</div>}
      {open === "roster" && <EventRosterModal ev={ev} onClose={() => setOpen(null)} />}
      {open === "gallery" && <GalleryForm event={ev} onClose={() => setOpen(null)} />}
      {open === "report" && <ReportModal ev={ev} canEdit={lead} onClose={() => setOpen(null)} />}
    </>
  );
}

/** reports: sonuç bildiriminin durumu yalnızca onu okuyabilenlere gösterilir */
function EventsAdmin({
  events,
  reports,
  actions,
  onOpen,
  onCreate,
}: {
  events: EventItem[];
  reports: boolean;
  actions: (e: EventItem) => ReactNode;
  onOpen: (e: EventItem) => void;
  onCreate?: () => void;
}) {
  const { data } = useApp();
  return (
    <div className="space-y-3">
      {events.length === 0 && (
        <EmptyState
          icon={<CalendarPlus size={22} />}
          title={tr("Bu kulübün henüz etkinliği yok.")}
          hint={onCreate && tr("Talep önce danışmana, sonra SKS’ye gider; onaylanınca etkinlikler sayfasında yayımlanır.")}
          action={onCreate && <Button onClick={onCreate}>{tr("İlk etkinlik talebini aç")}</Button>}
        />
      )}
      {[...events].reverse().map((e) => {
        const st = data.stats.find((s) => s.event_id === e.id);
        const state = eventState(e);
        const note = notesOf(e, data.reviews)[0]?.note;
        return (
          <Card key={e.id} className="flex flex-wrap items-center gap-4 p-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="flex flex-wrap items-center gap-2">
                <button onClick={() => onOpen(e)} className="kb-ring min-w-0 rounded text-left font-semibold text-ink hover:underline">
                  {e.title}
                </button>
                <Badge tone={state.tone}>{state.label}</Badge>
                {reports && <ReportBadge ev={e} />}
              </p>
              <p className="text-mute mt-0.5 text-sm">
                {fmtRange(e.start_time, e.end_time)}, {e.location}
              </p>
              {e.status === "APPROVED" && (
                <p className="mt-1 text-sm text-soft">
                  {tr("{n}/{m} katılımcı, {k} yedek, {l} yoklama", { n: st?.confirmed_count ?? 0, m: e.quota, k: st?.waitlist_count ?? 0, l: st?.attended_count ?? 0 })}
                </p>
              )}
              {note && e.status !== "APPROVED" && <p className="mt-1 text-sm text-vio">{tr("Not: {x}", { x: note })}</p>}
            </div>
            {actions(e)}
          </Card>
        );
      })}
    </div>
  );
}

// ===================== KULÜP BİLGİLERİ + ORGANİZASYON ŞEMASI =====================
/** audit: yönerge denetim listesi kulüp yönetimine, danışmana ve SKS'ye gösterilir */
function ClubInfo({ club, roster, lead, audit }: { club: Club; roster: RosterRow[]; lead: boolean; audit: boolean }) {
  const app = useApp();
  const { busy, run } = useAct();
  const [editing, setEditing] = useState(false);
  const [com, setCom] = useState<{ c?: Committee } | null>(null);
  const committees = app.data.committees.filter((c) => c.club_id === club.id);
  const active = roster.filter((r) => r.status === "ACTIVE");
  const top = active.filter((r) => r.role === "president" || r.role === "vice_president").sort((a) => (a.role === "president" ? -1 : 1));
  const node = (r: RosterRow): OrgNode => ({ id: r.member_id, title: r.full_name, sub: CLUB_ROLE_LABELS[r.role] });
  const chief = top.find((r) => r.role === "president");
  const boxes = committees.map((c) => {
    const people = active.filter((r) => r.committee_id === c.id);
    return {
      id: c.id,
      title: c.name,
      sub: [people.find((r) => r.role === "committee_head")?.full_name ?? tr("Başkan atanmadı"), tr("{n} kişi", { n: people.length })].join(" · "),
    };
  });
  const person = (r: RosterRow) => (
    <li key={r.member_id} className="flex items-center gap-2.5">
      <Avatar name={r.full_name} size={30} color={app.colorOf(r.user_id)} />
      <span className="min-w-0 text-sm">
        <span className="block font-medium text-ink">{r.full_name}</span>
        <span className="text-mute text-xs">{CLUB_ROLE_LABELS[r.role]}</span>
      </span>
    </li>
  );

  async function del(c: Committee) {
    if (await app.confirmAsync({ title: tr("Komiteyi sil"), body: tr("{name} silinecek. Bu işlem geri alınamaz.", { name: c.name }), confirmText: tr("Sil"), danger: true }))
      await run(() => api.deleteCommittee(c.id), tr("Komite silindi."));
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-wrap justify-between gap-3">
          <h3 className="text-lg font-bold text-ink">{tr("Kulüp hakkında")}</h3>
          <div className="flex gap-2">
            {club.document_url && <DocButton path={club.document_url} label={tr("Tüzük")} />}
            {lead && (
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <Pencil size={14} /> {tr("Düzenle")}
              </Button>
            )}
          </div>
        </div>
        <p className="mt-2 text-soft">{club.description || tr("Açıklama eklenmemiş.")}</p>
        {club.vision && <p className="mt-2 text-soft">{tr("Vizyon: {x}", { x: club.vision })}</p>}
        <div className="mt-4 border-t border-line pt-4">
          <Facts
            rows={[
              [tr("Kulüp başkanı"), chief?.full_name ?? tr("Atanmadı")],
              [tr("Akademik danışman"), club.advisor_name ?? tr("Atanmadı")],
              [tr("Sekreter"), club.secretary_id && app.nameOf(club.secretary_id)],
              [tr("Kategori"), trx(club.category)],
              [tr("Fakülte"), trx(club.faculty) || tr("Belirtilmemiş")],
              [tr("Kuruluş tarihi"), club.founded_on && fmtDate(club.founded_on)],
              [tr("Faaliyet alanları"), club.activity_areas?.join(", ")],
              [tr("Kulübün ortak e-postası"), club.contact_email || tr("eklenmemiş")],
              ...SOCIAL_KEYS.filter((k) => club.socials?.[k]).map((k): [string, ReactNode] => [
                SOCIAL_LABELS[k],
                <a key={k} href={club.socials![k]} target="_blank" rel="noreferrer" className="kb-ring break-all rounded text-link hover:underline">
                  {club.socials![k]}
                </a>,
              ]),
            ]}
          />
        </div>
      </Card>

      {audit && <ComplianceCard club={club} />}

      <SectionTitle
        title={tr("Organizasyon şeması")}
        action={
          lead && (
            <Button size="sm" onClick={() => setCom({})}>
              <Plus size={14} /> {tr("Komite ekle")}
            </Button>
          )
        }
      />
      <Card className="p-4">
        <OrgChart
          head={chief ? node(chief) : { id: "yok", title: tr("Başkan atanmadı"), sub: CLUB_ROLE_LABELS.president }}
          deputies={top.filter((r) => r !== chief).map(node)}
          committees={boxes}
        />
      </Card>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {committees.length === 0 && <Empty>{tr("Henüz komite yok.")}</Empty>}
        {committees.map((c) => {
          const people = active.filter((r) => r.committee_id === c.id).sort((a) => (a.role === "committee_head" ? -1 : 1));
          return (
            <Card key={c.id} className="p-4">
              <div className="flex justify-between gap-2">
                <h4 className="min-w-0 font-bold text-ink">{c.name}</h4>
                {lead && (
                  <span className="flex">
                    <Button size="sm" variant="ghost" aria-label={tr("{name} düzenle", { name: c.name })} onClick={() => setCom({ c })}>
                      <Pencil size={14} />
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} aria-label={tr("{name} sil", { name: c.name })} onClick={() => del(c)}>
                      <Trash2 size={14} />
                    </Button>
                  </span>
                )}
              </div>
              {c.description && <p className="text-mute mb-3 text-sm">{c.description}</p>}
              <ul className="space-y-2">{people.length ? people.map(person) : <li className="text-mute text-sm">{tr("Üye atanmamış")}</li>}</ul>
            </Card>
          );
        })}
      </div>
      {editing && <EditClub club={club} roster={roster} onClose={() => setEditing(false)} />}
      {com && <CommitteeForm clubId={club.id} committee={com.c} onClose={() => setCom(null)} />}
    </div>
  );
}

const SOCIAL_KEYS = Object.keys(SOCIAL_LABELS) as SocialKey[];
/** Süper adminde kulübün adı, kategorisi, fakültesi ve kuruluş tarihi de açılır. roster: sekreter seçilebilecek üyeler */
export function EditClub({ club, roster, onClose }: { club: Club; roster: Pick<RosterRow, "user_id" | "full_name" | "status">[]; onClose: () => void }) {
  const { isSuper } = useApp();
  const { busy, err, submit } = useForm();
  const [logo, setLogo] = useState(club.logo_url);
  const [video, setVideo] = useState(() => videoText(club));
  const [f, setF] = useState({
    description: club.description ?? "",
    vision: club.vision ?? "",
    contact_email: club.contact_email ?? "",
    areas: (club.activity_areas ?? []).join(", "),
    secretary_id: club.secretary_id ?? "",
    name: club.name,
    category: club.category,
    faculty: club.faculty ?? "",
    founded_on: club.founded_on ?? "",
  });
  const [soc, setSoc] = useState(() => Object.fromEntries(SOCIAL_KEYS.map((k) => [k, club.socials?.[k] ?? ""])) as Record<SocialKey, string>);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = () => {
    const { areas, ...rest } = f;
    const activity_areas = areas
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const p = { ...rest, logo_url: logo, socials: soc, activity_areas };
    return isSuper
      ? api.superSaveClub(club.id, parse(clubAdminSchema, p), changedVideos(club, video))
      : api.updateClub(club.id, parse(clubInfoSchema, p), changedVideos(club, video));
  };
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Kulüp bilgilerini düzenle")}>
      <form className="space-y-3" onSubmit={submit(save, tr("Kulüp bilgileri güncellendi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        {isSuper && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={tr("Kulüp adı")} required hint={tr("Ad değişirse kulüp sayfasının adresi de değişir")}>
              <input className="kb-input" value={f.name} minLength={3} onChange={set("name")} required />
            </Field>
            <Field label={tr("Kategori")} required>
              <select className="kb-input" value={f.category} onChange={set("category")}>
                <Options of={withCurrent(CLUB_CATEGORIES, club.category)} />
              </select>
            </Field>
            <Field label={tr("Fakülte")}>
              <select className="kb-input" value={f.faculty} onChange={set("faculty")}>
                <option value="">{tr("Seçin")}</option>
                <Options of={withCurrent(FACULTIES, club.faculty)} />
              </select>
            </Field>
            <Field label={tr("Kuruluş tarihi")}>
              <input type="date" className="kb-input" value={f.founded_on} onChange={set("founded_on")} />
            </Field>
          </div>
        )}
        <div className="flex items-center gap-4">
          <ClubLogo club={{ ...club, logo_url: logo }} size={64} />
          <div className="min-w-0 flex-1">
            <FileInput bucket="club-media" label={tr("Kulüp logosu")} value={logo !== club.logo_url ? logo : null} onChange={setLogo} />
          </div>
        </div>
        <Field label={tr("Açıklama")} required>
          <textarea className="kb-input" rows={3} value={f.description} onChange={set("description")} required />
        </Field>
        <Field label={tr("Vizyon")}>
          <textarea className="kb-input" rows={2} value={f.vision} onChange={set("vision")} />
        </Field>
        <Field label={tr("Faaliyet alanları")} hint={tr("Virgülle ayırın, en fazla 12")}>
          <input className="kb-input" value={f.areas} onChange={set("areas")} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Kulübün ortak e-postası")} hint={tr("Herkese açık görünür; kişisel adres yazmayın")}>
            <input type="email" className="kb-input" value={f.contact_email} onChange={set("contact_email")} />
          </Field>
          <Field label={tr("Sekreter")}>
            <select className="kb-input" value={f.secretary_id} onChange={set("secretary_id")}>
              <option value="">{tr("Atanmadı")}</option>
              {roster
                .filter((r) => r.status === "ACTIVE")
                .map((r) => (
                  <option key={r.user_id} value={r.user_id}>
                    {r.full_name}
                  </option>
                ))}
            </select>
          </Field>
          {SOCIAL_KEYS.map((k) => (
            <Field key={k} label={SOCIAL_LABELS[k]}>
              <input
                type="url"
                className="kb-input"
                placeholder={k === "instagram" ? "https://instagram.com/…" : "https://…"}
                value={soc[k]}
                onChange={(e) => setSoc({ ...soc, [k]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-ink">{tr("Tanıtım videosu")}</legend>
          <VideoFields value={video} onChange={setVideo} />
        </fieldset>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

function CommitteeForm({ clubId, committee, onClose }: { clubId: number; committee?: Committee; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [n, setN] = useState(committee?.name ?? "");
  const [d, setD] = useState(committee?.description ?? "");
  return (
    <Modal open onClose={onClose} size="sm" title={committee ? tr("Komiteyi düzenle") : tr("Komite ekle")}>
      <form className="space-y-3" onSubmit={submit(() => api.saveCommittee(committee?.id ?? null, clubId, n, d), tr("Komite kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Komite adı")} required>
          <input className="kb-input" value={n} onChange={(e) => setN(e.target.value)} required minLength={3} />
        </Field>
        <Field label={tr("Görev tanımı")}>
          <textarea className="kb-input" rows={3} value={d} onChange={(e) => setD(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

// ===================== KULÜP REZERVASYONLARI =====================
function ClubReservations({ clubId }: { clubId: number }) {
  const app = useApp();
  const list = app.data.reservations.filter((r) => r.club_id === clubId).reverse();
  return (
    <div className="space-y-4">
      <Button onClick={() => app.openReservation(clubId)}>
        <Plus size={15} /> {tr("Salon veya ekipman talep et")}
      </Button>
      {list.length === 0 ? <Empty>{tr("Henüz talep yok.")}</Empty> : list.map((r) => <ReservationRow key={r.id} id={r.id} />)}
    </div>
  );
}

// ===================== DUYURU + SKS İLETİŞİMİ =====================
function Contact({ club, lead, advisor }: { club: Club; lead: boolean; advisor: boolean }) {
  const { data, isSks } = useApp();
  const messages = data.messages.filter((m) => m.club_id === club.id);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        {lead && <AnnouncementForm clubId={club.id} />}
        {advisor && <AdvisorNotify clubId={club.id} />}
        {!isSks && <SksForm clubId={club.id} />}
        {advisor && (
          <section>
            <h3 className="mb-3 text-lg font-bold text-ink">{tr("Gönderdiğim bildirimler")}</h3>
            <AdvisorHistory clubIds={[club.id]} />
          </section>
        )}
      </div>
      <section>
        {!isSks && <SksCard />}
        <h3 className="mb-3 text-lg font-bold text-ink">{tr("SKS’ye gönderilenler")}</h3>
        <ul className="space-y-3">
          {messages.length === 0 && <li className="text-mute text-sm">{tr("Henüz mesaj yok.")}</li>}
          {messages.map((m) => (
            <li key={m.id} className="kb-card p-4 text-sm">
              <p className="flex flex-wrap items-center justify-between gap-2 font-semibold text-ink">
                <span className="min-w-0">{m.subject}</span>
                <Badge tone={MESSAGE_STATUS[m.status].tone}>{MESSAGE_STATUS[m.status].label}</Badge>
              </p>
              <p className="mt-1 text-soft">{m.body}</p>
              {m.reply && (
                <p className="mt-2 rounded-lg bg-pick px-3 py-2 text-ink">
                  <span className="font-semibold">{tr("SKS yanıtı")}</span>
                  {m.replied_at && <span className="text-mute"> · {fmtDateTime(m.replied_at)}</span>}
                  <span className="mt-0.5 block">{m.reply}</span>
                </p>
              )}
              <p className="text-mute mt-2 flex flex-wrap gap-x-3 text-xs">
                <span>{fmtDateTime(m.created_at)}</span>
                {m.read_at && (
                  <span className="flex items-center gap-1">
                    <Check size={13} /> {tr("SKS okudu: {date}", { date: fmtDateTime(m.read_at) })}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SksCard() {
  return (
    <Card className="mb-6 p-5">
      <h3 className="mb-3 text-lg font-bold text-ink">{tr("SKS Daire Başkanlığı")}</h3>
      <ul className="space-y-2 text-sm text-soft">
        <li className="flex items-center gap-2">
          <Mail size={15} className="text-link" />
          <a href={`mailto:${SKS.email}`} className="kb-ring rounded hover:underline">
            {SKS.email}
          </a>
        </li>
        <li className="flex items-center gap-2">
          <Phone size={15} className="text-link" />
          {UNIVERSITY.phone}
        </li>
        <li className="flex items-center gap-2">
          <MapPin size={15} className="text-link" />
          {UNIVERSITY.address}
        </li>
      </ul>
    </Card>
  );
}

function AdvisorNotify({ clubId }: { clubId: number }) {
  const [scope, setScope] = useState("leads");
  const [t, setT] = useState("");
  const [b, setB] = useState("");
  const { busy, err, submit } = useForm();
  return (
    <Card className="p-5">
      <h3 className="mb-3 text-lg font-bold text-ink">{tr("Kulübe bildirim gönder")}</h3>
      <form
        className="space-y-3"
        onSubmit={submit(
          () => api.advisorNotify(clubId, scope, t, b),
          tr("Bildirim gönderildi."),
          () => {
            setT("");
            setB("");
          },
        )}
      >
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Alıcılar")}>
          <select className="kb-input" value={scope} onChange={(e) => setScope(e.target.value)}>
            {Object.entries(ADVISOR_SCOPES).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tr("Başlık")} required>
          <input className="kb-input" value={t} onChange={(e) => setT(e.target.value)} required />
        </Field>
        <Field label={tr("Mesaj")}>
          <textarea className="kb-input" rows={3} value={b} onChange={(e) => setB(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          {tr("Gönder")}
        </Button>
      </form>
    </Card>
  );
}

function SksForm({ clubId }: { clubId: number }) {
  const [s, setS] = useState("");
  const [b, setB] = useState("");
  const { busy, err, submit } = useForm();
  return (
    <Card className="p-5">
      <h3 className="mb-3 text-lg font-bold text-ink">{tr("SKS’ye mesaj gönder")}</h3>
      <form
        className="space-y-3"
        onSubmit={submit(
          () => api.sendSksMessage(clubId, s, b),
          tr("Mesajınız SKS’ye iletildi."),
          () => {
            setS("");
            setB("");
          },
        )}
      >
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Konu")} required>
          <input className="kb-input" value={s} onChange={(e) => setS(e.target.value)} required />
        </Field>
        <Field label={tr("Mesaj")} required>
          <textarea className="kb-input" rows={4} value={b} onChange={(e) => setB(e.target.value)} required />
        </Field>
        <Button type="submit" disabled={busy}>
          {tr("Gönder")}
        </Button>
      </form>
    </Card>
  );
}
