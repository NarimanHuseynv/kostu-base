"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { acceptOf, api, uploadFile } from "../lib/api";
import { EVENT_MODES, daysUntil, defaultLocal, isoToLocal, istDay, localToIso, notesOf, withCurrent } from "../lib/constants";
import { eventSchema, parse } from "../lib/schemas";
import { tr } from "../lib/i18n";
import { changedVideos, videoText } from "../lib/video";
import type { EventItem } from "../lib/types";
import { errMsg, useApp } from "../components/ctx";
import { Button, ErrorBox, Field, Modal, Options } from "../components/ui";
import { FileButton, FileInput, useForm } from "../components/forms";
import { VideoFields } from "../components/video";
import type { Ev } from "../components/forms";

const LIVE = ["PENDING_ADVISOR", "PENDING_SKS", "APPROVED"];

/**
 * event: düzeltilen talep. copy: yeni talebin bilgileri bu etkinlikten gelir, tarih ve afiş yeniden seçilir.
 * direct: süper admin, etkinliği onaya göndermeden ve aşamasını değiştirmeden düzeltir.
 */
export function EventForm({
  clubId,
  event,
  copy,
  day,
  direct,
  onClose,
}: {
  clubId: number;
  event?: EventItem;
  copy?: EventItem;
  day?: Date;
  direct?: boolean;
  onClose: () => void;
}) {
  const from = event ?? copy;
  const { data, isSks, site } = useApp();
  const { busy, err, submit } = useForm();
  const at = (h: number) => {
    if (!day) return defaultLocal(7, h);
    const d = new Date(day);
    d.setHours(h, 0, 0, 0);
    return isoToLocal(d.toISOString());
  };
  const [f, setF] = useState(() => ({
    title: from?.title ?? "",
    description: from?.description ?? "",
    category: from?.category ?? site.list_event_categories[0],
    mode: from?.mode ?? EVENT_MODES[0],
    committee_id: from?.committee_id ? String(from.committee_id) : "",
    location: from?.location ?? "",
    venue_id: String(from?.venue_id ?? ""),
    quota: String(from?.quota ?? 50),
    start: event ? isoToLocal(event.start_time) : at(14),
    end: event ? isoToLocal(event.end_time) : at(17),
    out: (from?.service_quota_out ?? 0) > 0,
    out_point: from?.outbound_point ?? "",
    out_arrival: from?.outbound_arrival ?? "",
    out_time: event?.outbound_time ? isoToLocal(event.outbound_time) : at(13),
    sq_out: String(from?.service_quota_out || 40),
    ret: (from?.service_quota_return ?? 0) > 0,
    ret_departure: from?.return_departure ?? "",
    ret_point: from?.return_point ?? "",
    ret_time: event?.return_time ? isoToLocal(event.return_time) : at(18),
    sq_ret: String(from?.service_quota_return || 40),
    poster_url: event?.poster_url ?? (null as string | null),
  }));
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const committees = data.committees.filter((c) => c.club_id === clubId);
  const note = event && !direct && notesOf(event, data.reviews)[0]?.note;
  // Dönüş servisi etkinlikten önce kalkamaz; bitiş ileri alınınca saat de taşınır
  const setEnd = (e: Ev) => setF((p) => ({ ...p, end: e.target.value, ret_time: p.ret_time < e.target.value ? e.target.value : p.ret_time }));
  const venue = f.mode === "Online" ? undefined : data.venues.find((v) => v.id === Number(f.venue_id));
  const earliest = direct ? undefined : isSks ? defaultLocal(0, new Date().getHours()) : defaultLocal(2, 0);

  // Kulübün onaylı salon rezervasyonuyla başka onaylı etkinliğin çakışması kullanıcıya önceden gösterilir
  const s = f.start ? new Date(f.start).getTime() : 0;
  const e = f.end ? new Date(f.end).getTime() : 0;
  const own = event ? data.reservations.filter((r) => r.event_id === event.id).map((r) => r.id) : []; // etkinliğin kendi salonu çakışma sayılmaz
  const busyVenue =
    venue &&
    data.board.find((b) => b.venue_id === venue.id && b.status === "APPROVED" && !own.includes(b.id) && new Date(b.start_time).getTime() < e && new Date(b.end_time).getTime() > s);
  const sameDay =
    f.start &&
    (!direct || LIVE.includes(event!.status)) &&
    data.events.find((x) => x.club_id === clubId && x.id !== event?.id && LIVE.includes(x.status) && istDay(x.start_time) === f.start.slice(0, 10));
  const overlaps = data.events.filter((x) => x.id !== event?.id && x.status === "APPROVED" && new Date(x.start_time).getTime() < e && new Date(x.end_time).getTime() > s);

  const save = () => {
    const p = parse(eventSchema, {
      title: f.title,
      description: f.description,
      category: f.category,
      mode: f.mode,
      committee_id: f.committee_id ? Number(f.committee_id) : null,
      start: localToIso(f.start) ?? "",
      end: localToIso(f.end) ?? "",
      location: venue?.name ?? f.location,
      venue_id: venue?.id ?? null,
      quota: Number(f.quota),
      poster_url: f.poster_url,
      sq_out: f.out ? Number(f.sq_out) : 0,
      out_point: f.out ? f.out_point : "",
      out_arrival: f.out ? f.out_arrival : "",
      out_time: f.out ? localToIso(f.out_time) : null,
      sq_ret: f.ret ? Number(f.sq_ret) : 0,
      ret_departure: f.ret ? f.ret_departure : "",
      ret_point: f.ret ? f.ret_point : "",
      ret_time: f.ret ? localToIso(f.ret_time) : null,
    });
    return direct ? api.superSaveEvent(event!.id, p) : api.saveEvent(event?.id ?? null, clubId, p);
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={direct ? tr("Etkinliği düzenle: {title}", { title: event!.title }) : event ? tr("Etkinliği düzelt ve yeniden gönder") : tr("Etkinlik talebi oluştur")}
    >
      <form onSubmit={submit(save, direct ? tr("Etkinlik güncellendi.") : tr("Etkinlik danışman onayına gönderildi."), onClose)} className="space-y-4">
        <ErrorBox>{err}</ErrorBox>
        {note && <p className="rounded-lg bg-vio-bg px-3 py-2 text-sm text-vio">{tr("Revizyon notu: {x}", { x: note })}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Etkinlik başlığı")} required>
            <input className="kb-input" value={f.title} onChange={set("title")} required />
          </Field>
          <Field label={tr("Komite")}>
            <select className="kb-input" value={f.committee_id} onChange={set("committee_id")}>
              <option value="">{tr("Tüm kulüp")}</option>
              {committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Tür")} required>
            <select className="kb-input" value={f.category} onChange={set("category")}>
              <Options of={withCurrent(site.list_event_categories, from?.category)} />
            </select>
          </Field>
          <Field label={tr("Ortam")} required>
            <select className="kb-input" value={f.mode} onChange={set("mode")}>
              <Options of={EVENT_MODES} />
            </select>
          </Field>
          <Field label={tr("Başlangıç")} required hint={isSks ? undefined : tr("En az 2 gün sonrası")}>
            <input type="datetime-local" className="kb-input" value={f.start} min={earliest} onChange={set("start")} required />
          </Field>
          <Field label={tr("Bitiş")} required>
            <input type="datetime-local" className="kb-input" value={f.end} min={f.start} onChange={setEnd} required />
          </Field>
          {f.mode !== "Online" && (
            <Field label={tr("Salon")} hint={tr("Salon seçilirse SKS onayıyla birlikte ayrılır")}>
              <select className="kb-input" value={f.venue_id} onChange={set("venue_id")}>
                <option value="">{tr("Başka bir yer")}</option>
                {data.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {tr("{name} ({n} kişi)", { name: v.name, n: v.capacity })}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {!venue && (
            <Field label={f.mode === "Online" ? tr("Bağlantı veya platform") : tr("Konum")} required>
              <input className="kb-input" value={f.location} onChange={set("location")} required />
            </Field>
          )}
          <Field label={tr("Kontenjan")} required>
            <input type="number" min={1} className="kb-input" value={f.quota} onChange={set("quota")} required />
          </Field>
        </div>
        {!isSks && f.start && daysUntil(f.start) < 15 && (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">
            {tr("Yönerge, talebin etkinlikten en az 15 gün önce verilmesini ister. Daha kısa süreli talepler reddedilebilir.")}
          </p>
        )}
        {busyVenue && <p className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{tr("{name} bu saatte dolu: {x}.", { name: venue.name, x: busyVenue.club_name })}</p>}
        {venue && Number(f.quota) > venue.capacity && (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{tr("Kontenjan salon kapasitesini ({n}) aşıyor.", { n: venue.capacity })}</p>
        )}
        {sameDay && (
          <p className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">
            {tr("Kulübün bu tarihte zaten bir etkinliği var: {title}. Aynı güne tek etkinlik açılabilir.", { title: sameDay.title })}
          </p>
        )}
        {overlaps.length > 0 && (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">
            {tr("Aynı saatte onaylı etkinlik var: {x}. Öğrenciler çakışan iki etkinliğe birden kaydolamaz.", { x: overlaps.map((x) => x.title).join(", ") })}
          </p>
        )}
        <Field label={tr("Açıklama")} required>
          <textarea className="kb-input min-h-24" value={f.description} onChange={set("description")} required />
        </Field>
        <FileInput bucket="club-media" label={tr("Afiş")} value={f.poster_url} onChange={(v) => setF((p) => ({ ...p, poster_url: v }))} />

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-ink">{tr("Gidiş servisi")}</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-brand" checked={f.out} onChange={(x) => setF((p) => ({ ...p, out: x.target.checked }))} /> {tr("Gidiş servisi var")}
          </label>
          {f.out && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr("Gidiş kalkış noktası")} required>
                <input className="kb-input" value={f.out_point} onChange={set("out_point")} required />
              </Field>
              <Field label={tr("Gidiş varış noktası")} required>
                <input className="kb-input" value={f.out_arrival} onChange={set("out_arrival")} required />
              </Field>
              <Field label={tr("Gidiş kalkış saati")} required>
                <input type="datetime-local" className="kb-input" value={f.out_time} onChange={set("out_time")} required />
              </Field>
              <Field label={tr("Gidiş koltuk sayısı")} required>
                <input type="number" min={1} className="kb-input" value={f.sq_out} onChange={set("sq_out")} required />
              </Field>
            </div>
          )}
        </fieldset>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-ink">{tr("Dönüş servisi")}</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-brand" checked={f.ret} onChange={(x) => setF((p) => ({ ...p, ret: x.target.checked }))} /> {tr("Dönüş servisi var")}
          </label>
          {f.ret && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr("Dönüş kalkış noktası")} required>
                <input className="kb-input" value={f.ret_departure} onChange={set("ret_departure")} required />
              </Field>
              <Field label={tr("Dönüş bırakış noktası")} required>
                <input className="kb-input" value={f.ret_point} onChange={set("ret_point")} required />
              </Field>
              <Field label={tr("Tahmini dönüş kalkış saati")} required hint={tr("Etkinlik bitişinden önce olamaz")}>
                <input type="datetime-local" className="kb-input" min={f.end} value={f.ret_time} onChange={set("ret_time")} required />
              </Field>
              <Field label={tr("Dönüş koltuk sayısı")} required>
                <input type="number" min={1} className="kb-input" value={f.sq_ret} onChange={set("sq_ret")} required />
              </Field>
            </div>
          )}
        </fieldset>
        <Button type="submit" className="w-full" disabled={busy}>
          {direct ? tr("Kaydet") : tr("Danışman onayına gönder")}
        </Button>
      </form>
    </Modal>
  );
}

/** Etkinliğin en fazla 12 fotoğrafı ile YouTube ve Instagram videosu */
export function GalleryForm({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [urls, setUrls] = useState(event.gallery ?? []);
  const [video, setVideo] = useState(() => videoText(event));
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  async function add(files: File[]) {
    setUploading(true);
    setMsg("");
    try {
      for (const f of files.slice(0, 12 - urls.length)) {
        const u = await uploadFile(f, "club-media");
        setUrls((p) => [...p, u]);
      }
      if (files.length > 12 - urls.length) setMsg(tr("En fazla 12 fotoğraf eklenebilir; fazlası alınmadı."));
    } catch (x) {
      setMsg(errMsg(x));
    } finally {
      setUploading(false);
    }
  }
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Fotoğraf ve video: {title}", { title: event.title })}>
      <form className="space-y-4" onSubmit={submit(() => api.setEventGallery(event.id, urls, changedVideos(event, video)), tr("Galeri kaydedildi."), onClose)}>
        <ErrorBox>{err || msg}</ErrorBox>
        <Field label={tr("Fotoğraf ekle")} hint={tr("JPEG, PNG veya WEBP, her biri en fazla 5 MB. Kişilerin izni olmadan fotoğraflarını yayımlamayın.")}>
          <FileButton
            multiple
            accept={acceptOf("club-media")}
            disabled={uploading || urls.length >= 12}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              void add(files);
            }}
          />
        </Field>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {urls.map((u, i) => (
            <li key={u} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi */}
              <img src={u} alt={tr("Fotoğraf {n}", { n: i + 1 })} className="aspect-[4/3] w-full rounded-lg object-cover" />
              <button
                type="button"
                aria-label={tr("Fotoğraf {n}, çıkar", { n: i + 1 })}
                onClick={() => setUrls(urls.filter((x) => x !== u))}
                className="kb-ring absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white hover:bg-black"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
        <VideoFields value={video} onChange={setVideo} />
        <Button type="submit" className="w-full" disabled={busy || uploading}>
          {uploading ? tr("Yükleniyor…") : tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}
