"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Award, CalendarPlus, Clock, EyeOff, MapPin, ScanLine, Star } from "lucide-react";
import { api } from "../lib/api";
import { REG_STATUS, eventIsLive, eventIsOver, eventPath, fmtRange, fmtTime, isCalledOff, overlaps } from "../lib/constants";
import { downloadCertificate, downloadIcs } from "../lib/export";
import { fmtNum, tr, trx } from "../lib/i18n";
import type { EventItem } from "../lib/types";
import { errMsg, useAct, useApp } from "../components/ctx";
import { RouteInfo } from "../components/event";
import { useCancelRsvp } from "../components/forms";
import { PhotoGrid, Poster } from "../components/media";
import { ShareButton } from "../components/share";
import { Videos, clipsOf } from "../components/video";
import { Avatar, Badge, Button, Card, Modal, Progress, StarRating } from "../components/ui";

/** Yoklaması alınmış katılımcı, etkinlik bitince belgesini indirir */
export function CertificateButton({ ev, className }: { ev: EventItem; className?: string }) {
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  async function get() {
    setBusy(true);
    await downloadCertificate(ev.id, ev.title).catch((e) => notify(errMsg(e), "error"));
    setBusy(false);
  }
  return (
    <Button size="sm" variant="secondary" className={className} disabled={busy} onClick={get}>
      <Award size={15} /> {busy ? tr("Hazırlanıyor…") : tr("Katılım belgesi (PDF)")}
    </Button>
  );
}

/** linked: başlık etkinliğin paylaşılabilir sayfasına gider */
export function EventCard({ ev, linked = true }: { ev: EventItem; linked?: boolean }) {
  const app = useApp();
  const { busy, run } = useAct();
  const { cancel, busy: cancelling } = useCancelRsvp();
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const off = isCalledOff(ev);
  const over = eventIsOver(ev);
  const live = !off && eventIsLive(ev);
  const club = app.data.clubs.find((c) => c.id === ev.club_id);
  const stat = app.data.stats.find((s) => s.event_id === ev.id);
  const joined = stat?.confirmed_count ?? 0;
  const full = joined >= ev.quota;
  const mine = app.data.registrations.filter((r) => r.user_id === app.profile?.id);
  const reg = mine.find((r) => r.event_id === ev.id);
  // rsvp_event ile aynı kural: aynı saatte iki etkinliğe kayıt olunamaz
  const clash =
    !reg && !over && !off
      ? app.data.events.find((e) => e.status === "APPROVED" && overlaps(e, ev) && mine.some((r) => r.event_id === e.id && r.status !== "CANCELLED"))
      : undefined;
  const reviews = app.data.feedback.filter((f) => f.event_id === ev.id && !f.hidden);
  const Title = linked ? "h3" : "h1"; // etkinliğin kendi sayfasında ana başlık
  const canModerate = app.isSks || app.myClubRole(ev.club_id) === "president";
  const avg = reviews.reduce((a, r) => a + r.rating, 0) / (reviews.length || 1);

  async function hide(id: number) {
    if (
      await app.confirmAsync({
        title: tr("Değerlendirmeyi kaldır"),
        body: tr("Değerlendirme herkese açık görünümden ve ortalamadan çıkarılır; işlem denetim kaydına yazılır."),
        confirmText: tr("Kaldır"),
        danger: true,
      })
    )
      await run(() => api.hideFeedback(id), tr("Değerlendirme kaldırıldı."));
  }

  return (
    <Card className={`overflow-hidden md:grid ${linked ? "md:grid-cols-[240px_minmax(0,1fr)]" : "md:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]"}`}>
      <Poster ev={ev} whole zoom={!linked} className={linked ? "h-44 md:h-full" : "h-56 md:h-full"} />
      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_230px]" data-testid={`event-${ev.id}`}>
        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium text-link">
              {trx(ev.category)} · {club?.name}
              {live && (
                <Badge tone="amber" className="ml-2">
                  {tr("Şu an devam ediyor")}
                </Badge>
              )}
              {off && (
                <Badge tone="rose" className="ml-2">
                  {tr("İptal edildi")}
                </Badge>
              )}
            </p>
            <Title className={`mt-0.5 text-xl font-bold text-ink ${off ? "line-through decoration-2" : ""}`}>
              {linked ? (
                <Link href={eventPath(ev.id)} className="kb-ring rounded hover:underline">
                  {ev.title}
                </Link>
              ) : (
                ev.title
              )}
            </Title>
          </div>
          <p className="whitespace-pre-line text-sm text-soft">{ev.description}</p>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
            <span className="flex items-center gap-1.5">
              <Clock size={15} className="text-link" /> {fmtRange(ev.start_time, ev.end_time)}
            </span>
            <span className="flex min-w-0 items-center gap-1.5">
              <MapPin size={15} className="shrink-0 text-link" />
              <span className="min-w-0">
                {ev.location} ({trx(ev.mode)})
              </span>
            </span>
          </p>
          {!off && <RouteInfo ev={ev} />}
          <PhotoGrid events={[ev]} />
          <Videos clips={clipsOf(ev, ev.title)} />
          {reviews.length > 0 && (
            <div className="border-t border-line pt-3">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Star size={15} className="fill-star text-star" /> {tr("{x} / 5, {n} değerlendirme", { x: fmtNum(avg, 1, 1), n: reviews.length })}
              </p>
              <ul className="mt-2 space-y-2">
                {reviews.slice(0, linked ? 5 : undefined).map((r) => (
                  <li key={r.id} className="flex gap-2 text-sm">
                    <Avatar name={app.nameOf(r.user_id)} color={app.colorOf(r.user_id)} size={26} />
                    <span className="min-w-0">
                      <span className="mr-2 font-medium text-ink">{app.nameOf(r.user_id)}</span>
                      <StarRating value={r.rating} size={12} />
                      {r.comment && <span className="block text-soft">{r.comment}</span>}
                    </span>
                    {canModerate && (
                      <button
                        disabled={busy}
                        onClick={() => hide(r.id)}
                        className="kb-ring ml-auto h-fit rounded p-1.5 text-mute hover:text-bad"
                        aria-label={tr("Değerlendirmeyi kaldır")}
                        title={tr("Değerlendirmeyi kaldır")}
                      >
                        <EyeOff size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {off ? (
            <p className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{tr("Bu etkinlik iptal edildi. Kayıtlı katılımcılara bildirim gönderildi.")}</p>
          ) : (
            <div>
              <p className="mb-1.5 flex justify-between text-sm">
                <span className="text-mute">{tr("Kontenjan")}</span>
                <span className="font-semibold tabular-nums text-ink">
                  {joined}/{ev.quota}
                </span>
              </p>
              <Progress value={joined} max={ev.quota} tone={full ? "amber" : "emerald"} />
              {!!stat?.waitlist_count && <p className="text-mute mt-1 text-xs">{tr("Yedek listede {n} kişi", { n: stat.waitlist_count })}</p>}
            </div>
          )}
          {reg && !off && (
            <div className="space-y-1.5 text-sm">
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={REG_STATUS[reg.status].tone}>{REG_STATUS[reg.status].label}</Badge>
                {reg.attended && <Badge tone="emerald">{tr("Yoklama verildi")}</Badge>}
              </div>
              {reg.status !== "CANCELLED" && (ev.service_quota_out > 0 || ev.service_quota_return > 0) && (
                <p className="text-mute">
                  {tr("Gidiş: {x}, dönüş: {y}", { x: reg.outbound_service ? tr("servis") : tr("kendi imkânım"), y: reg.return_service ? tr("servis") : tr("kendi imkânım") })}
                </p>
              )}
              {reg.status === "CANCELLED" && <p className="text-mute">{tr("Tek iptal hakkınızı kullandınız; bu etkinliğe yeniden kayıt olamazsınız.")}</p>}
            </div>
          )}
          {clash && (
            <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span className="min-w-0">{tr("Aynı saatte “{title}” etkinliğine kaydınız var.", { title: clash.title })}</span>
            </p>
          )}
          {!reg && !over && !off && (
            <Button className="w-full" disabled={busy || !!clash} onClick={() => (app.profile ? setRsvpOpen(true) : app.requireAuth())}>
              {full ? tr("Yedek sırasına gir") : tr("Katılıyorum")}
            </Button>
          )}
          {reg?.status === "CONFIRMED" && live && !reg.attended && (
            <Button className="w-full" onClick={app.openScan}>
              <ScanLine size={16} /> {tr("Yoklama ver")}
            </Button>
          )}
          {reg?.attended && over && !off && (
            <>
              <Button className="w-full" onClick={() => app.openFeedback(ev.id)}>
                <Star size={16} /> {reviews.some((r) => r.user_id === app.profile?.id) ? tr("Değerlendirmeyi düzenle") : tr("Değerlendir")}
              </Button>
              <CertificateButton ev={ev} className="w-full" />
            </>
          )}
          {reg && reg.status !== "CANCELLED" && !over && !live && !off && (
            <Button variant="ghost" size="sm" className="w-full" disabled={cancelling} onClick={() => cancel(ev.id)}>
              {tr("Kaydı iptal et")}
            </Button>
          )}
          {!over && !off && (
            <Button variant="secondary" size="sm" className="w-full" onClick={() => downloadIcs([ev], () => club?.name ?? "")}>
              <CalendarPlus size={15} /> {tr("Takvime ekle (.ics)")}
            </Button>
          )}
          <ShareButton path={eventPath(ev.id)} title={ev.title} className="w-full" />
        </div>
      </div>
      {rsvpOpen && <RsvpModal ev={ev} full={full} onClose={() => setRsvpOpen(false)} />}
    </Card>
  );
}

/** FG-05: gidiş ve dönüş ulaşımı birbirinden bağımsız seçilir */
function RsvpModal({ ev, full, onClose }: { ev: EventItem; full: boolean; onClose: () => void }) {
  const { reload, notify } = useApp();
  const { busy, run } = useAct();
  const [out, setOut] = useState(false);
  const [ret, setRet] = useState(false);

  const choice = (title: string, name: string, info: string, v: boolean, set: (b: boolean) => void) => (
    <fieldset>
      <legend className="font-semibold text-ink">{title}</legend>
      <p className="text-mute mb-2 text-sm">{info}</p>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            [true, tr("Servis")],
            [false, tr("Kendi imkânım")],
          ] as const
        ).map(([val, l]) => (
          <label
            key={l}
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm ${v === val ? "border-link bg-pick text-ink" : "border-line text-soft"}`}
          >
            <input type="radio" name={name} checked={v === val} onChange={() => set(val)} className="accent-brand" /> {l}
          </label>
        ))}
      </div>
    </fieldset>
  );

  async function submit() {
    let status = "";
    const ok = await run(async () => {
      status = await api.rsvp(ev.id, out, ret);
    });
    if (ok) {
      notify(status === "WAITLIST" ? tr("Yedek listeye alındınız. Yer açılırsa bildirim alacaksınız.") : tr("Kaydınız onaylandı."), status === "WAITLIST" ? "info" : "success");
      onClose();
    } else void reload(); // kontenjan bu arada değişmiş olabilir
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={full ? tr("Yedek listeye katıl") : tr("Etkinliğe katıl")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {tr("Vazgeç")}
          </Button>
          <Button disabled={busy} onClick={submit}>
            {full ? tr("Yedek sırasına gir") : tr("Katılımı onayla")}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="font-bold text-ink">{ev.title}</p>
          <p className="text-mute text-sm">
            {fmtRange(ev.start_time, ev.end_time)}, {ev.location}
          </p>
        </div>
        {ev.service_quota_out > 0 && choice(tr("Gidiş ulaşımı"), "out", `${ev.outbound_point} → ${ev.outbound_arrival}, ${fmtTime(ev.outbound_time)}`, out, setOut)}
        {ev.service_quota_return > 0 && choice(tr("Dönüş ulaşımı"), "ret", `${ev.return_departure} → ${ev.return_point}, ${fmtTime(ev.return_time)}`, ret, setRet)}
        <p className="text-mute text-sm">{tr("Kaydınızı iptal ederseniz bu etkinliğe yeniden kayıt olamazsınız.")}</p>
      </div>
    </Modal>
  );
}
