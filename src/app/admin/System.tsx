"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { CLUB_STATUS, EVENT_STATUS, eventIsOver, eventState, fmtDate, fmtDateTime } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import { matches } from "../lib/search";
import { changedVideos, findVideo, videoText } from "../lib/video";
import type { Announcement, CertificateRow, Club, EventItem } from "../lib/types";
import { AnnouncementFields } from "../announcements/AnnouncementForm";
import { ClubLogo } from "../components/brand";
import { errMsg, useAct, useApp } from "../components/ctx";
import { DeleteForm, useForm } from "../components/forms";
import { Badge, Button, Card, Empty, ErrorBox, Modal, SectionTitle, Table, Tabs } from "../components/ui";
import { useUrlState } from "../components/url";
import { VideoFields } from "../components/video";
import { EventForm, GalleryForm } from "../events/EventForm";
import { EditClub } from "../panel/workspace";
import { Inventory } from "./tools";
import { Users } from "./Users";

const PARTS = ["users", "clubs", "events", "venues", "announcements", "videos", "certificates"] as const;

/** Sistem yönetimi (FG-28): süper admin her kaydı veritabanına girmeden düzeltir veya siler. Yetkiyi her işlemde veritabanı yeniden denetler. */
export function System() {
  const [part, setPart] = useUrlState("p", PARTS, "users");
  return (
    <div className="space-y-5">
      <SectionTitle
        title={tr("Sistem yönetimi")}
        subtitle={tr("Buradaki değişiklikler onay beklemeden geçerli olur ve denetim kaydına yazılır. Silinen kayıt geri getirilemez.")}
      />
      <Tabs
        value={part}
        onChange={setPart}
        items={[
          { key: "users", label: tr("Kullanıcılar") },
          { key: "clubs", label: tr("Kulüpler") },
          { key: "events", label: tr("Etkinlikler") },
          { key: "venues", label: tr("Salon ve ekipman") },
          { key: "announcements", label: tr("Duyurular") },
          { key: "videos", label: tr("Videolar") },
          { key: "certificates", label: tr("Katılım belgeleri") },
        ]}
      />
      {part === "users" && <Users />}
      {part === "clubs" && <Clubs />}
      {part === "events" && <Events />}
      {part === "venues" && <Inventory />}
      {part === "announcements" && <Announcements />}
      {part === "videos" && <VideoList />}
      {part === "certificates" && <Certificates />}
    </div>
  );
}

/** Aranabilir kayıt listesi: ilk 25 satır, gerisi istendikçe gelir. text: aramanın baktığı alanlar, filter: aramanın yanındaki seçim */
function Records<T>({
  items,
  text,
  label,
  filter,
  ...table
}: {
  items: T[];
  text: (x: T) => (string | null | undefined)[];
  label: string;
  filter?: ReactNode;
  head: string[];
  empty: string;
  row: (x: T) => ReactNode[];
}) {
  const [q, setQ] = useState("");
  const [size, setSize] = useState(25);
  const list = items.filter((x) => matches(q, ...text(x)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <input type="search" aria-label={label} placeholder={label} className="kb-input min-w-52 flex-1" value={q} onChange={(e) => setQ(e.target.value)} />
        {filter}
      </div>
      <Card className="p-2">
        <Table head={table.head} empty={table.empty} rows={list.slice(0, size).map(table.row)} />
      </Card>
      {list.length > size && (
        <p className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + 75)}>
            {tr("Daha fazla göster ({n})", { n: list.length - size })}
          </Button>
        </p>
      )}
    </div>
  );
}

/** Satırın düğmeleri; ekran okuyucu hangi kaydın düzenleneceğini de okur */
function Actions({ name, onEdit, onDelete, children }: { name: string; onEdit: () => void; onDelete: () => void; children?: ReactNode }) {
  return (
    <span className="flex gap-1">
      <Button size="sm" variant="secondary" aria-label={tr("{x} düzenle", { x: name })} onClick={onEdit}>
        <Pencil size={14} /> {tr("Düzenle")}
      </Button>
      {children}
      <Button size="sm" variant="ghost" className="!text-bad" aria-label={tr("{name} sil", { name })} onClick={onDelete}>
        <Trash2 size={14} /> {tr("Sil")}
      </Button>
    </span>
  );
}

/** Kaydın adı ve altında bir satır açıklaması */
const Name = ({ title, sub }: { title: string; sub?: ReactNode }) => (
  <span className="block min-w-40 font-medium text-ink">
    {title}
    {sub && <span className="text-mute block text-xs font-normal">{sub}</span>}
  </span>
);

function Clubs() {
  const { data, nameOf } = useApp();
  const [edit, setEdit] = useState<Club | null>(null);
  const [drop, setDrop] = useState<Club | null>(null);
  const members = (c: Club) => data.members.filter((m) => m.club_id === c.id && m.status === "ACTIVE");
  return (
    <>
      <Records
        items={data.clubs}
        text={(c) => [c.name, c.faculty, trx(c.faculty), c.advisor_name]}
        label={tr("Kulüp veya fakülte ara")}
        head={[tr("Kulüp"), tr("Durum"), tr("Başkan"), tr("Danışman"), tr("İşlem")]}
        empty={tr("Eşleşen kulüp yok.")}
        row={(c) => [
          c.id,
          <span key="n" className="flex items-center gap-3">
            <ClubLogo club={c} size={34} />
            <Name title={c.name} sub={[trx(c.category), trx(c.faculty)].filter(Boolean).join(" · ")} />
          </span>,
          <Badge key="s" tone={CLUB_STATUS[c.status].tone}>
            {CLUB_STATUS[c.status].label}
          </Badge>,
          nameOf(c.president_id),
          c.advisor_name ?? "—",
          <Actions key="a" name={c.name} onEdit={() => setEdit(c)} onDelete={() => setDrop(c)} />,
        ]}
      />
      {edit && <EditClub club={edit} roster={members(edit).map((m) => ({ user_id: m.user_id, full_name: nameOf(m.user_id), status: "ACTIVE" }))} onClose={() => setEdit(null)} />}
      {drop && (
        <DeleteForm name={drop.name} done={tr("Kulüp silindi.")} onDelete={() => api.superDelete("club", drop.id)} onClose={() => setDrop(null)}>
          <p className="text-sm text-soft">
            {tr("Kulüple birlikte {n} etkinlik, {m} üyelik ile bütün duyuru, görev, yorum, rezervasyon ve yazışmaları silinir. Üyelere bildirim gider.", {
              n: data.events.filter((e) => e.club_id === drop.id).length,
              m: members(drop).length,
            })}
          </p>
          <p className="text-sm text-soft">{tr("Bu işlem geri alınamaz. Kayıtlar kalsın istiyorsanız silmek yerine kulübü pasife alın (Kulüpler sekmesi).")}</p>
        </DeleteForm>
      )}
    </>
  );
}

function Events() {
  const { data, confirmAsync } = useApp();
  const { run } = useAct();
  const [status, setStatus] = useState("");
  const [edit, setEdit] = useState<{ ev: EventItem; gallery?: boolean } | null>(null);
  const club = (e: EventItem) => data.clubs.find((c) => c.id === e.club_id)?.name;
  const count = (e: EventItem) => data.stats.find((s) => s.event_id === e.id)?.confirmed_count ?? 0;
  const remove = async (e: EventItem) => {
    const ok = await confirmAsync({
      title: tr("Kalıcı olarak sil: {name}", { name: e.title }),
      body: tr(
        "Etkinlikle birlikte {n} katılımcının kaydı, yoklaması ve katılım belgesi ile salon rezervasyonu silinir. Henüz bitmediyse kayıtlılara iptal bildirimi gider. Bu işlem geri alınamaz.",
        {
          n: count(e),
        },
      ),
      confirmText: tr("Kalıcı olarak sil"),
      danger: true,
    });
    if (ok) await run(() => api.superDelete("event", e.id), tr("Etkinlik silindi."));
  };
  const close = () => setEdit(null);
  return (
    <>
      <Records
        items={data.events.filter((e) => !status || e.status === status).reverse()}
        text={(e) => [e.title, club(e), e.location]}
        label={tr("Etkinlik veya kulüp ara")}
        filter={
          <select aria-label={tr("Durum")} className="kb-input !w-auto max-w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{tr("Tüm durumlar")}</option>
            {Object.entries(EVENT_STATUS).map(([k, s]) => (
              <option key={k} value={k}>
                {s.label}
              </option>
            ))}
          </select>
        }
        head={[tr("Etkinlik"), tr("Tarih"), tr("Durum"), tr("Katılımcı"), tr("İşlem")]}
        empty={tr("Eşleşen etkinlik yok.")}
        row={(e) => [
          e.id,
          <Name key="t" title={e.title} sub={club(e)} />,
          fmtDateTime(e.start_time),
          <Badge key="s" tone={eventState(e).tone}>
            {eventState(e).label}
          </Badge>,
          e.status === "APPROVED" ? `${count(e)} / ${e.quota}` : "—",
          <Actions key="a" name={e.title} onEdit={() => setEdit({ ev: e })} onDelete={() => remove(e)}>
            {e.status === "APPROVED" && (
              <Button size="sm" variant="ghost" aria-label={tr("Fotoğraf ve video: {title}", { title: e.title })} onClick={() => setEdit({ ev: e, gallery: true })}>
                {tr("Fotoğraf ve video")}
              </Button>
            )}
          </Actions>,
        ]}
      />
      {edit?.gallery && <GalleryForm event={edit.ev} onClose={close} />}
      {edit && !edit.gallery && <EventForm direct event={edit.ev} clubId={edit.ev.club_id} day={new Date(edit.ev.start_time)} onClose={close} />}
    </>
  );
}

function Announcements() {
  const { data, confirmAsync } = useApp();
  const { run } = useAct();
  const [edit, setEdit] = useState<Announcement | null>(null);
  const sender = (a: Announcement) => data.clubs.find((c) => c.id === a.club_id)?.name ?? tr("SKS Daire Başkanlığı");
  const remove = async (a: Announcement) => {
    const ok = await confirmAsync({
      title: tr("Kalıcı olarak sil: {name}", { name: a.title }),
      body: tr("Duyuru yayından kalkar ve görseliyle birlikte silinir. Bu işlem geri alınamaz."),
      confirmText: tr("Kalıcı olarak sil"),
      danger: true,
    });
    if (ok) await run(() => api.superDelete("announcement", a.id), tr("Duyuru silindi."));
  };
  return (
    <>
      <Records
        items={data.announcements}
        text={(a) => [a.title, a.body, sender(a)]}
        label={tr("Duyuru ara")}
        head={[tr("Duyuru"), tr("Yayın tarihi"), tr("Bitiş tarihi"), tr("İşlem")]}
        empty={tr("Eşleşen duyuru yok.")}
        row={(a) => [
          a.id,
          <Name key="t" title={a.title} sub={a.pinned ? `${sender(a)} · ${tr("Sabitlendi")}` : sender(a)} />,
          fmtDate(a.created_at),
          a.expires_at ? fmtDate(a.expires_at) : tr("Süresiz"),
          <Actions key="a" name={a.title} onEdit={() => setEdit(a)} onDelete={() => remove(a)} />,
        ]}
      />
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={tr("Duyuruyu düzenle")}>
          <AnnouncementFields clubId={edit.club_id} item={edit} onDone={() => setEdit(null)} />
        </Modal>
      )}
    </>
  );
}

type VideoRow = { type: "club"; row: Club; name: string } | { type: "event"; row: EventItem; name: string };

/** Kulüplerin tanıtım videoları ve etkinlik videoları tek listede */
function VideoList() {
  const { data, confirmAsync } = useApp();
  const { run } = useAct();
  const [all, setAll] = useState(false);
  const [edit, setEdit] = useState<VideoRow | null>(null);
  const rows: VideoRow[] = [
    ...data.clubs.filter((c) => c.status === "ACTIVE" || c.status === "CLOSED").map((row) => ({ type: "club" as const, row, name: row.name })),
    ...data.events
      .filter((e) => e.status === "APPROVED")
      .reverse()
      .map((row) => ({ type: "event" as const, row, name: row.title })),
  ];
  const has = (v: VideoRow) => !!(v.row.video_youtube || v.row.video_instagram);
  const link = (v: VideoRow, site: "youtube" | "instagram") => {
    const url = findVideo(v.row[`video_${site}`], site)?.url;
    return url ? (
      <a key={site} href={url} target="_blank" rel="noopener noreferrer" className="kb-ring rounded text-link hover:underline">
        {tr("Bağlantıyı aç")}
      </a>
    ) : (
      "—"
    );
  };
  const remove = async (v: VideoRow) => {
    const ok = await confirmAsync({
      title: tr("Videoyu kaldır: {name}", { name: v.name }),
      body: tr("YouTube ve Instagram bağlantıları portaldan kalkar. Videonun kendisi o sitelerde durur."),
      confirmText: tr("Kaldır"),
      danger: true,
    });
    if (ok) await run(() => api.superSetVideo(v.type, v.row.id, "", ""), tr("Video kaldırıldı."));
  };
  return (
    <>
      <Records
        items={all ? rows : rows.filter(has)}
        text={(v) => [v.name]}
        label={tr("Etkinlik veya kulüp ara")}
        filter={
          <label className="flex items-center gap-2 text-sm text-soft">
            <input type="checkbox" className="accent-brand" checked={all} onChange={(e) => setAll(e.target.checked)} /> {tr("Videosu olmayanları da göster")}
          </label>
        }
        head={[tr("Kayıt"), "YouTube", "Instagram", tr("İşlem")]}
        empty={tr("Eşleşen video yok.")}
        row={(v) => [
          v.type + v.row.id,
          <Name key="n" title={v.name} sub={v.type === "club" ? tr("Kulüp tanıtımı") : tr("Etkinlik")} />,
          link(v, "youtube"),
          link(v, "instagram"),
          has(v) ? (
            <Actions key="a" name={v.name} onEdit={() => setEdit(v)} onDelete={() => remove(v)} />
          ) : (
            <Button key="a" size="sm" variant="secondary" aria-label={tr("Video ekle: {name}", { name: v.name })} onClick={() => setEdit(v)}>
              {tr("Video ekle")}
            </Button>
          ),
        ]}
      />
      {edit && <VideoForm v={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function VideoForm({ v, onClose }: { v: VideoRow; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [text, setText] = useState(() => videoText(v.row));
  const save = async () => {
    const next = changedVideos(v.row, text);
    if (next) await api.superSetVideo(v.type, v.row.id, next.video_youtube, next.video_instagram);
  };
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Video bağlantıları: {name}", { name: v.name })}>
      <form className="space-y-4" onSubmit={submit(save, tr("Video bağlantıları kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <VideoFields value={text} onChange={setText} />
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

/** Belge ayrıca saklanmaz: biten etkinlikte yoklaması olan kayıt belge demektir. Vermek ve geri almak yoklamayı değiştirir. */
function Certificates() {
  const { data } = useApp();
  const { busy, run } = useAct();
  const [id, setId] = useState("");
  const [round, setRound] = useState(0); // işlemden sonra liste yeniden okunur
  const [found, setFound] = useState<{ id: string; rows: CertificateRow[] } | null>(null);
  const [err, setErr] = useState("");
  const events = data.events.filter((e) => e.status === "APPROVED" && eventIsOver(e)).reverse();
  useEffect(() => {
    if (!id) return;
    let alive = true;
    api
      .superCertificates(Number(id))
      .then((rows) => {
        if (!alive) return;
        setFound({ id, rows });
        setErr("");
      })
      .catch((e) => alive && setErr(errMsg(e)));
    return () => {
      alive = false;
    };
  }, [id, round]);
  const change = async (r: CertificateRow) => {
    if (await run(() => api.superSetAttendance(r.reg_id, !r.attended), r.attended ? tr("Belge geri alındı.") : tr("Belge verildi."))) setRound((n) => n + 1);
  };
  return (
    <div className="space-y-4">
      <p className="text-mute text-sm">
        {tr(
          "Belge, biten etkinliğin yoklaması alınmış katılımcısına verilir. Üzerindeki ad kişinin hesabından, etkinlik bilgisi etkinlikten gelir; düzeltmek için o kaydı düzenleyin.",
        )}
      </p>
      <select aria-label={tr("Etkinlik")} className="kb-input" value={id} onChange={(e) => setId(e.target.value)}>
        <option value="">{tr("Biten bir etkinlik seçin")}</option>
        {events.map((e) => (
          <option key={e.id} value={e.id}>
            {e.title} · {fmtDate(e.start_time)}
          </option>
        ))}
      </select>
      <ErrorBox>{err}</ErrorBox>
      {id && found?.id !== id && !err && <Empty>{tr("Yükleniyor…")}</Empty>}
      {id && found?.id === id && (
        <Records
          key={id}
          items={found.rows}
          text={(r) => [r.full_name, r.student_no]}
          label={tr("Katılımcı ara")}
          head={[tr("Katılımcı"), tr("Belge"), tr("Doğrulama kodu"), tr("İşlem")]}
          empty={tr("Eşleşen katılımcı yok.")}
          row={(r) => [
            r.reg_id,
            <Name key="n" title={r.full_name} sub={r.student_no} />,
            <Badge key="b" tone={r.attended ? "emerald" : "zinc"}>
              {r.attended ? tr("Verildi") : tr("Yok")}
            </Badge>,
            r.code ? (
              <Link key="c" href={`/verify?code=${r.code}`} className="kb-ring rounded font-mono text-link hover:underline">
                {r.code}
              </Link>
            ) : (
              "—"
            ),
            <Button key="a" size="sm" variant={r.attended ? "ghost" : "secondary"} className={r.attended ? "!text-bad" : ""} disabled={busy} onClick={() => change(r)}>
              {r.attended ? tr("Belgeyi geri al") : tr("Belge ver")}
            </Button>,
          ]}
        />
      )}
    </div>
  );
}
