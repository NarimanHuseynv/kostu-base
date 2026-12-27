"use client";

import { useState } from "react";
import { ArrowLeft, ChevronDown, Plus } from "lucide-react";
import { api } from "../lib/api";
import { CLUB_CATEGORIES, CLUB_ROLE_LABELS, CLUB_STATUS, FACULTIES, MESSAGE_STATUS, academicTerm, fmtDateTime, termLabel } from "../lib/constants";
import { parse, sksClubSchema } from "../lib/schemas";
import { tr, trx } from "../lib/i18n";
import { matches } from "../lib/search";
import type { Club, SksMessage } from "../lib/types";
import { Guard } from "../components/AppShell";
import { ClubLogo } from "../components/brand";
import { ComplianceBadge, ComplianceModal } from "../components/Compliance";
import { useAct, useApp } from "../components/ctx";
import { Badge, Button, Card, ErrorBox, Field, Modal, Options, SectionTitle, Tabs, Empty, Table } from "../components/ui";
import { ReportsAdmin } from "../components/eventReport";
import { ReportBar } from "../components/reports";
import { ClubRequest, EventRequest, EventTable } from "../components/requests";
import { AdminCalendar, ApprovedEvents, Inventory } from "./tools";
import { ReservationRow } from "../reservations/custody";
import { AdvisorSelect, DecisionBar, useForm } from "../components/forms";
import { AnnouncementForm } from "../announcements/AnnouncementForm";
import { ClubWorkspace } from "../panel/workspace";
import { useUrlState } from "../components/url";
import { AuditLog } from "./AuditLog";
import { System } from "./System";
import { Users } from "./Users";

export function AdminPage() {
  return (
    <Guard need="Bu panel yalnızca SKS yetkililerine açıktır." allow={(a) => a.isSks}>
      <Admin />
    </Guard>
  );
}

const TABS = ["requests", "approved", "reports", "clubs", "calendar", "reservations", "inventory", "inbox", "announce", "users", "audit"] as const;
type Tab = (typeof TABS)[number] | "system";

function Admin() {
  const { data, isSuper } = useApp();
  const [tab, setTab] = useUrlState<Tab>("t", isSuper ? [...TABS, "system"] : TABS, "requests");
  const reports = data.reports.filter((r) => r.status === "SUBMITTED").length;
  const pc = data.clubs.filter((c) => c.status === "PENDING_SKS");
  const pe = data.events.filter((e) => e.status === "PENDING_SKS");
  const pr = data.reservations.filter((r) => r.status === "PENDING_SKS");
  const open = data.messages.filter((m) => m.status === "OPEN");
  const custody = data.reservations.filter((r) => r.status === "APPROVED").reverse();
  return (
    <div className="space-y-6">
      <SectionTitle page title={tr("SKS yönetim paneli")} subtitle={termLabel(academicTerm())} />
      <ReportBar />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "requests", label: tr("Talepler"), count: pc.length + pe.length },
          { key: "approved", label: tr("Onaylananlar") },
          { key: "reports", label: tr("Sonuç bildirimleri"), count: reports },
          { key: "clubs", label: tr("Kulüpler") },
          { key: "calendar", label: tr("Takvim") },
          { key: "reservations", label: tr("Salon ve zimmet"), count: pr.length },
          { key: "inventory", label: tr("Mekân ve stok") },
          { key: "inbox", label: tr("Gelen kutusu"), count: open.length },
          { key: "announce", label: tr("Duyuru") },
          { key: "users", label: tr("Kullanıcılar") },
          { key: "audit", label: tr("Denetim kaydı") },
          ...(isSuper ? [{ key: "system" as const, label: tr("Sistem yönetimi") }] : []),
        ]}
      />
      {tab === "requests" && (
        <div className="space-y-6">
          {pc.length + pe.length === 0 ? (
            <Empty>{tr("Bekleyen talep yok.")}</Empty>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
              {pc.map((c) => (
                <ClubRequest key={c.id} club={c} stage="sks" />
              ))}
              {pe.map((e) => (
                <EventRequest key={e.id} ev={e} />
              ))}
            </div>
          )}
          <div>
            <h3 className="mb-2 text-lg font-bold text-ink">{tr("Danışman onayındaki, revizyondaki ve sonuçlanan talepler")}</h3>
            <Card className="p-2">
              <EventTable events={data.events.filter((e) => e.status !== "PENDING_SKS" && e.status !== "APPROVED")} />
            </Card>
          </div>
        </div>
      )}
      {tab === "approved" && <ApprovedEvents />}
      {tab === "reports" && <ReportsAdmin />}
      {tab === "clubs" && <AdminClubs />}
      {tab === "inventory" && <Inventory />}
      {tab === "calendar" && <AdminCalendar />}
      {tab === "reservations" && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-ink">{tr("Onay bekleyen talepler")}</h3>
            {pr.length === 0 && <Empty>{tr("Bekleyen salon veya ekipman talebi yok.")}</Empty>}
            {pr.map((r) => (
              <ReservationRow key={r.id} id={r.id}>
                <DecisionBar
                  revise={false}
                  approveLabel={r.venue_id ? tr("Onayla ve salonu kilitle") : tr("Ekipman talebini onayla")}
                  done={tr("Kararınız kaydedildi.")}
                  onDecide={(d, n) => api.sksReviewReservation(r.id, d, n)}
                />
              </ReservationRow>
            ))}
          </section>
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-ink">{tr("Onaylı rezervasyonlar ve zimmet")}</h3>
            {custody.length === 0 && <Empty>{tr("Onaylı rezervasyon yok.")}</Empty>}
            {custody.map((r) => (
              <ReservationRow key={r.id} id={r.id} />
            ))}
          </section>
        </div>
      )}
      {tab === "inbox" && <Inbox />}
      {tab === "announce" && (
        <div className="max-w-xl">
          <AnnouncementForm clubId={null} />
        </div>
      )}
      {tab === "users" && <Users />}
      {tab === "audit" && <AuditLog />}
      {tab === "system" && <System />}
    </div>
  );
}

function AdminClubs() {
  const app = useApp();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "ACTIVE" | "CLOSED">("all");
  const [adding, setAdding] = useState(false);
  const [toggle, setToggle] = useState<Club | null>(null);
  const [officers, setOfficers] = useState<Club | null>(null);
  const [check, setCheck] = useState<Club | null>(null);
  const [manage, setManage] = useUrlState("k", ["", ...app.data.clubs.map((c) => String(c.id))], "");
  const managed = app.data.clubs.find((c) => String(c.id) === manage);
  const found = app.data.clubs.filter((c) => matches(q, c.name, c.faculty, trx(c.faculty)));
  const list = found.filter((c) => status === "all" || c.status === status);
  if (managed)
    return (
      <div className="space-y-5">
        <Button size="sm" variant="ghost" onClick={() => setManage("")}>
          <ArrowLeft size={15} /> {tr("Kulüp listesine dön")}
        </Button>
        <ClubWorkspace club={managed} tabParam="s" />
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={tr("Kulüp ara")}
          className="kb-input min-w-52 flex-1"
          placeholder={tr("Kulüp veya fakülte ara")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="flex items-center gap-1" role="group" aria-label={tr("Durum")}>
          {(
            [
              ["all", tr("Tümü")],
              ["ACTIVE", tr("Aktif")],
              ["CLOSED", tr("Pasif")],
            ] as const
          ).map(([k, l]) => (
            <Button key={k} size="sm" variant={status === k ? "subtle" : "ghost"} aria-pressed={status === k} onClick={() => setStatus(k)}>
              {l} ({k === "all" ? found.length : found.filter((c) => c.status === k).length})
            </Button>
          ))}
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus size={15} /> {tr("Yeni kulüp ekle")}
        </Button>
      </div>
      <Card className="p-2">
        <Table
          head={[tr("Kulüp"), tr("Başkan"), tr("Danışman"), tr("Üye"), tr("Yönerge"), tr("Durum"), ""]}
          empty={tr("Eşleşen kulüp yok.")}
          rows={list.map((c) => [
            c.id,
            <span key="n" className="flex items-center gap-3 font-medium text-ink">
              <ClubLogo club={c} size={34} />
              <span>
                {c.name}
                <span className="text-mute block text-xs font-normal">{[trx(c.faculty), c.founded_on?.slice(0, 4)].filter(Boolean).join(" · ")}</span>
              </span>
            </span>,
            app.nameOf(c.president_id),
            c.advisor_name ?? "—",
            app.data.members.filter((m) => m.club_id === c.id && m.status === "ACTIVE").length,
            c.status === "ACTIVE" ? (
              <button key="u" className="kb-ring rounded-full" title={tr("Yönerge uyumu")} onClick={() => setCheck(c)}>
                <span className="sr-only">{tr("Yönerge uyumu: {name}", { name: c.name })}</span>
                <ComplianceBadge club={c} />
              </button>
            ) : (
              "—"
            ),
            <Badge key="s" tone={CLUB_STATUS[c.status].tone}>
              {CLUB_STATUS[c.status].label}
            </Badge>,
            <span key="a" className="flex gap-1">
              {c.status === "ACTIVE" && (
                <Button size="sm" onClick={() => setManage(String(c.id))}>
                  {tr("Yönet")}
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => app.openClub(c.id)}>
                {tr("İncele")}
              </Button>
              {(c.status === "ACTIVE" || c.status === "CLOSED") && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setOfficers(c)}>
                    {tr("Görevliler")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setToggle(c)}>
                    {c.status === "ACTIVE" ? tr("Pasife al") : tr("Aktifleştir")}
                  </Button>
                </>
              )}
            </span>,
          ])}
        />
      </Card>
      {adding && <AddClub onClose={() => setAdding(false)} />}
      {toggle && <ToggleClub club={toggle} onClose={() => setToggle(null)} />}
      {officers && <OfficersForm club={officers} onClose={() => setOfficers(null)} />}
      {check && <ComplianceModal club={check} onClose={() => setCheck(null)} />}
    </div>
  );
}

/** Danışman ayrıldığında veya başkan devir yapamadığında (mezuniyet, kayıt dondurma) görevliyi SKS değiştirir */
function OfficersForm({ club, onClose }: { club: Club; onClose: () => void }) {
  const { data, nameOf } = useApp();
  const { busy, err, submit } = useForm();
  const [advisor, setAdvisor] = useState(club.advisor_id ?? "");
  const [president, setPresident] = useState(club.president_id ?? "");
  const members = data.members.filter((m) => m.club_id === club.id && m.status === "ACTIVE").sort((a, b) => nameOf(a.user_id).localeCompare(nameOf(b.user_id), "tr"));
  const changed = advisor !== (club.advisor_id ?? "") || president !== (club.president_id ?? "");
  return (
    <Modal open onClose={onClose} size="sm" title={tr("Görevlileri değiştir: {name}", { name: club.name })}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetOfficers(club.id, advisor || null, president || null), tr("Kulüp görevlileri güncellendi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <AdvisorSelect value={advisor} onChange={(e) => setAdvisor(e.target.value)} />
        <Field
          label={tr("Kulüp başkanı")}
          required={!!club.president_id}
          hint={members.length ? tr("Yalnızca kulübün aktif üyeleri. Eski başkan üye olarak kalır.") : tr("Başkan seçmek için önce Yönet > Üyeler ekranından üye ekleyin.")}
        >
          <select className="kb-input" value={president} onChange={(e) => setPresident(e.target.value)} required={!!club.president_id}>
            <option value="">{tr("Seçin")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.user_id}>
                {nameOf(m.user_id)} ({CLUB_ROLE_LABELS[m.role]})
              </option>
            ))}
          </select>
        </Field>
        <p className="text-mute text-sm">{tr("Değişiklik ilgililere bildirilir ve denetim kaydına yazılır.")}</p>
        <Button type="submit" className="w-full" disabled={busy || !changed}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

function ToggleClub({ club, onClose }: { club: Club; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [note, setNote] = useState("");
  const on = club.status !== "ACTIVE";
  return (
    <Modal open onClose={onClose} size="sm" title={on ? tr("Kulübü aktifleştir") : tr("Kulübü pasife al")}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetClubStatus(club.id, on, note), on ? tr("Kulüp aktifleştirildi.") : tr("Kulüp pasife alındı."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="text-sm text-soft">
          {on
            ? tr("{name} yeniden vitrinde görünecek ve etkinlik açabilecek.", { name: club.name })
            : tr("{name} vitrinden kalkacak; yeni etkinlik ve üyelik alamayacak. Veriler silinmez.", { name: club.name })}
        </p>
        <Field label={tr("Gerekçe")} required={!on}>
          <textarea className="kb-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} required={!on} />
        </Field>
        <Button type="submit" variant={on ? "primary" : "danger"} className="w-full" disabled={busy}>
          {on ? tr("Aktifleştir") : tr("Pasife al")}
        </Button>
      </form>
    </Modal>
  );
}

function AddClub({ onClose }: { onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    name: "",
    category: CLUB_CATEGORIES[0],
    faculty: FACULTIES[0],
    description: "",
    founded_on: "",
    advisor_id: "",
    president_no: "",
    president_name: "",
    president_department: "",
    status: "ACTIVE",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Yeni kulüp ekle")}>
      <form className="space-y-3" onSubmit={submit(() => api.sksCreateClub(parse(sksClubSchema, f)), tr("Kulüp açıldı."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Kulüp adı")} required>
          <input className="kb-input" value={f.name} onChange={set("name")} required />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Kategori")} required>
            <select className="kb-input" value={f.category} onChange={set("category")}>
              <Options of={CLUB_CATEGORIES} />
            </select>
          </Field>
          <Field label={tr("Fakülte")} required>
            <select className="kb-input" value={f.faculty} onChange={set("faculty")}>
              <Options of={FACULTIES} />
            </select>
          </Field>
          <AdvisorSelect value={f.advisor_id} onChange={set("advisor_id")} />
          <Field label={tr("Başkanın öğrenci numarası")} required hint={tr("Portala kayıtlı değilse kayıt olduğu anda başkan olur")}>
            <input className="kb-input" inputMode="numeric" value={f.president_no} onChange={set("president_no")} required />
          </Field>
          <Field label={tr("Başkanın adı soyadı")} hint={tr("Yalnızca kayıtlı değilse gerekir")}>
            <input className="kb-input" value={f.president_name} onChange={set("president_name")} />
          </Field>
          <Field label={tr("Başkanın bölümü")} hint={tr("Yalnızca kayıtlı değilse gerekir")}>
            <input className="kb-input" value={f.president_department} onChange={set("president_department")} />
          </Field>
          <Field label={tr("Kuruluş tarihi")}>
            <input type="date" className="kb-input" value={f.founded_on} onChange={set("founded_on")} />
          </Field>
          <Field label={tr("Başlangıç durumu")} hint={tr("Pasif kulüp, siz aktifleştirene kadar vitrinde görünmez")}>
            <select className="kb-input" value={f.status} onChange={set("status")}>
              <option value="ACTIVE">{tr("Aktif")}</option>
              <option value="CLOSED">{tr("Pasif")}</option>
            </select>
          </Field>
        </div>
        <Field label={tr("Açıklama")}>
          <textarea className="kb-input" rows={3} value={f.description} onChange={set("description")} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kulübü aç")}
        </Button>
      </form>
    </Modal>
  );
}

function Inbox() {
  const { data } = useApp();
  const [tab, setTab] = useState<"open" | "done">("open");
  const open = data.messages.filter((m) => m.status === "OPEN");
  const done = data.messages.filter((m) => m.status !== "OPEN");
  const list = tab === "open" ? open : done;
  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="group" aria-label={tr("Mesaj durumu")}>
        {(
          [
            ["open", tr("Yanıt bekleyen"), open.length],
            ["done", tr("Yanıtlanan ve kapatılan"), done.length],
          ] as const
        ).map(([k, l, n]) => (
          <Button key={k} size="sm" variant={tab === k ? "subtle" : "ghost"} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {l} ({n})
          </Button>
        ))}
      </div>
      {list.length === 0 && <Empty>{tab === "open" ? tr("Yanıt bekleyen mesaj yok.") : tr("Yanıtlanmış mesaj yok.")}</Empty>}
      {list.map((m) => (
        <Message key={m.id} m={m} />
      ))}
    </div>
  );
}

/** Mesaj ilk açıldığında okundu işaretlenir; gönderen kulüp de okunduğunu görür */
function Message({ m }: { m: SksMessage }) {
  const { data, nameOf, reload } = useApp();
  const [open, setOpen] = useState(false);
  const club = data.clubs.find((c) => c.id === m.club_id);
  function toggle() {
    setOpen(!open);
    if (!open && m.read_at === null)
      void api
        .markSksMessageRead(m.id)
        .then(() => reload(["messages"]))
        .catch(() => undefined);
  }
  return (
    <Card>
      <h3>
        <button onClick={toggle} aria-expanded={open} className="kb-ring flex w-full items-start gap-3 rounded-2xl p-4 text-left font-sans">
          {club && <ClubLogo club={club} size={38} />}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className={`min-w-0 text-ink ${m.read_at === null ? "font-bold" : "font-medium"}`}>{m.subject}</span>
              {m.read_at === null && <Badge tone="sky">{tr("Yeni")}</Badge>}
              {m.read_at && m.status === "OPEN" && <Badge>{tr("Okundu")}</Badge>}
              <Badge tone={MESSAGE_STATUS[m.status].tone}>{MESSAGE_STATUS[m.status].label}</Badge>
            </span>
            <span className="text-mute mt-0.5 block text-sm font-normal">
              {club?.name} · {nameOf(m.sender_id)} · {fmtDateTime(m.created_at)}
            </span>
          </span>
          <ChevronDown aria-hidden size={18} className={`mt-1 shrink-0 text-mute transition ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      {open && (
        <div className="border-t border-line p-4">
          <p className="whitespace-pre-line text-sm text-soft">{m.body}</p>
          {m.reply && (
            <p className="mt-3 rounded-lg bg-pick px-3 py-2 text-sm text-ink">
              <span className="font-semibold">{tr("Yanıtınız")}</span>
              {m.replied_at && <span className="text-mute"> · {fmtDateTime(m.replied_at)}</span>}
              <span className="mt-0.5 block whitespace-pre-line">{m.reply}</span>
            </p>
          )}
          {m.status === "OPEN" && <ReplyForm id={m.id} />}
        </div>
      )}
    </Card>
  );
}

function ReplyForm({ id }: { id: number }) {
  const { busy, run } = useAct();
  const [r, setR] = useState("");
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => api.replySksMessage(id, r), tr("Yanıt gönderildi."));
      }}
    >
      <input aria-label={tr("Yanıt")} className="kb-input min-w-52 flex-1" placeholder={tr("Yanıtınız")} value={r} onChange={(e) => setR(e.target.value)} />
      <Button type="submit" disabled={busy || !r.trim()}>
        {tr("Yanıtla")}
      </Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => run(() => api.replySksMessage(id, ""), tr("Mesaj kapatıldı."))}>
        {tr("Yanıtsız kapat")}
      </Button>
    </form>
  );
}
