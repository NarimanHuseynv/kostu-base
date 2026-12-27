"use client";

import { useState } from "react";
import { ExternalLink, Megaphone, Pin } from "lucide-react";
import { fmtDate } from "../lib/constants";
import { tr } from "../lib/i18n";
import { matches } from "../lib/search";
import type { Announcement } from "../lib/types";
import { useApp } from "../components/ctx";
import { ShareButton } from "../components/share";
import { EditLink } from "../components/site";
import { Button, EmptyState, Lightbox, Linked, Modal, SectionTitle } from "../components/ui";
import { UrlParam } from "../components/url";

function useSender() {
  const { data } = useApp();
  return (a: Announcement) => data.clubs.find((c) => c.id === a.club_id)?.name ?? tr("SKS Daire Başkanlığı");
}

/** Duyuru satırları; başlığa tıklanınca yayın ve bitiş tarihiyle tam metin açılır */
export function NewsList({ items }: { items: Announcement[] }) {
  const from = useSender();
  const [open, setOpen] = useState<Announcement | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {items.length === 0 && <li className="text-mute text-sm">{tr("Duyuru yok.")}</li>}
        {items.map((a) => (
          <li key={a.id} className="py-3.5 first:pt-0">
            <button onClick={() => setOpen(a)} className="kb-ring flex w-full items-start gap-3 rounded text-left">
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-1.5 font-semibold text-ink hover:underline">
                  {a.pinned && <Pin size={15} className="mt-1 shrink-0 text-warn" aria-label={tr("Sabitlendi")} />}
                  <span className="min-w-0">{a.title}</span>
                </span>
                {a.body && <span className="mt-1 line-clamp-2 block text-sm text-soft">{a.body.split("\n\n")[0].replace(/https?:\/\/\S+/g, "")}</span>}
                <span className="text-mute mt-1 block text-xs">
                  {from(a)}, {fmtDate(a.created_at)}
                </span>
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi */}
              {a.image_url && <img src={a.image_url} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-lg bg-wash object-cover" />}
            </button>
          </li>
        ))}
      </ul>
      {open && <AnnouncementModal a={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function AnnouncementModal({ a, onClose }: { a: Announcement; onClose: () => void }) {
  const from = useSender();
  const [zoom, setZoom] = useState(false);
  return (
    <Modal
      open
      onClose={onClose}
      title={a.title}
      footer={
        <div className="flex flex-wrap items-center gap-4">
          <ShareButton path={`/announcements?d=${a.id}`} title={a.title} />
          <EditLink part="announcements" q={a.title} />
        </div>
      }
    >
      {a.image_url && (
        <button onClick={() => setZoom(true)} aria-label={tr("{x}, büyüt", { x: a.title })} className="kb-ring mb-4 block w-full overflow-hidden rounded-lg bg-wash">
          {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi */}
          <img src={a.image_url} alt="" className="mx-auto max-h-[45vh] w-auto object-contain" />
        </button>
      )}
      {zoom && a.image_url && <Lightbox images={[{ src: a.image_url, alt: a.title }]} start={0} onClose={() => setZoom(false)} />}
      <p className="whitespace-pre-line text-soft">{a.body ? <Linked>{a.body}</Linked> : tr("Bu duyurunun metni yok.")}</p>
      <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-line pt-4 text-sm">
        <dt className="text-mute">{tr("Yayımlayan")}</dt>
        <dd className="text-ink">{from(a)}</dd>
        <dt className="text-mute">{tr("Yayın tarihi")}</dt>
        <dd className="text-ink">{fmtDate(a.created_at)}</dd>
        <dt className="text-mute">{tr("Bitiş tarihi")}</dt>
        <dd className="text-ink">{a.expires_at ? fmtDate(a.expires_at) : tr("Süresiz")}</dd>
      </dl>
    </Modal>
  );
}

const PAGE = 20;

export function AnnouncementsPage() {
  const { data, site } = useApp();
  const [q, setQ] = useState("");
  const [club, setClub] = useState("");
  const [size, setSize] = useState(PAGE);
  const [linked, setLinked] = useState<number | null>(null); // adresten açılan duyuru
  const shown = data.announcements.find((a) => a.id === linked);
  const list = [...data.announcements]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    .filter((a) => (!club || (club === "sks" ? a.club_id === null : a.club_id === Number(club))) && matches(q, a.title, a.body));
  const clubs = data.clubs.filter((c) => data.announcements.some((a) => a.club_id === c.id));
  const link = "kb-ring inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:underline";
  return (
    <div className="space-y-6">
      <UrlParam name="d" onValue={(v) => setLinked(Number(v))} />
      <SectionTitle page title={tr("Duyurular")} subtitle={tr("SKS Daire Başkanlığı ve kulüplerin yayındaki duyuruları.")} />
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={tr("Duyuru ara")}
          className="kb-input min-w-52 flex-1"
          placeholder={tr("Duyurularda ara")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label={tr("Yayımlayan")} className="kb-input !w-auto max-w-full" value={club} onChange={(e) => setClub(e.target.value)}>
          <option value="">{tr("Tüm yayımlayanlar")}</option>
          <option value="sks">{tr("SKS Daire Başkanlığı")}</option>
          {clubs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p role="status" className="text-mute text-sm">
          {tr("{n} duyuru", { n: list.length })}
        </p>
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <a href={site.link_news} target="_blank" rel="noreferrer" className={link}>
            {tr("Üniversite haberleri")} <ExternalLink size={13} />
          </a>
          <a href={site.link_announcements} target="_blank" rel="noreferrer" className={link}>
            {tr("Üniversite duyuruları")} <ExternalLink size={13} />
          </a>
        </p>
      </div>
      {list.length === 0 && (q || club) ? (
        <EmptyState
          icon={<Megaphone size={22} />}
          title={tr("Seçiminize uyan duyuru yok")}
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ("");
                setClub("");
              }}
            >
              {tr("Filtreleri temizle")}
            </Button>
          }
        />
      ) : (
        <NewsList items={list.slice(0, size)} />
      )}
      {list.length > size && (
        <p className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + PAGE)}>
            {tr("Daha fazla göster ({n})", { n: list.length - size })}
          </Button>
        </p>
      )}
      {shown && (
        <AnnouncementModal
          a={shown}
          onClose={() => {
            setLinked(null);
            window.history.replaceState(null, "", "/announcements"); // aynı bağlantı yeniden açılabilsin
          }}
        />
      )}
    </div>
  );
}
