"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, Bus, Lock } from "lucide-react";
import { api } from "../lib/api";
import { DECISION_LABELS, eventIsOver, eventState, fmtDate, fmtDateTime, fmtRange, fmtTime, notesOf, overlaps, reportState } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import type { EventItem } from "../lib/types";
import { useApp } from "./ctx";
import { DecisionBar, useForm } from "./forms";
import { Badge, Button, ErrorBox, Facts, Field, Modal } from "./ui";

export function RouteInfo({ ev }: { ev: EventItem }) {
  const st = useApp().data.stats.find((s) => s.event_id === ev.id);
  const legs = [
    ev.service_quota_out > 0 && {
      t: tr("Gidiş servisi"),
      from: ev.outbound_point,
      to: ev.outbound_arrival,
      at: ev.outbound_time,
      n: st?.out_service_count ?? 0,
      q: ev.service_quota_out,
    },
    ev.service_quota_return > 0 && {
      t: tr("Dönüş servisi"),
      from: ev.return_departure,
      to: ev.return_point,
      at: ev.return_time,
      n: st?.return_service_count ?? 0,
      q: ev.service_quota_return,
    },
  ].filter((x) => !!x);
  if (legs.length === 0) return null;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {legs.map((l) => (
        <div key={l.t} className="rounded-xl bg-wash p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <Bus size={15} className="text-link" /> {l.t}
          </p>
          <p className="mt-1 text-soft">
            {l.from} → {l.to}
          </p>
          <p className="text-mute mt-0.5">{tr("Kalkış {date}, {n}/{m} koltuk dolu", { date: fmtTime(l.at), n: l.n, m: l.q })}</p>
        </div>
      ))}
    </div>
  );
}

/** Danışman ve SKS notları. Satırları yalnızca yetkili okuyabildiğinden (RLS) başkasında hiç görünmez. */
function ReviewNotes({ ev }: { ev: EventItem }) {
  const list = notesOf(ev, useApp().data.reviews);
  if (list.length === 0) return null;
  return (
    <div className="rounded-xl bg-wash p-3 text-sm">
      <p className="flex items-center gap-1.5 font-semibold text-ink">
        <Lock size={14} className="text-link" /> {tr("Değerlendirme notları")}
      </p>
      <ul className="mt-1.5 space-y-2">
        {list.map((r) => (
          <li key={r.id}>
            {r.decision && (
              <span className="text-mute block text-xs">
                {r.stage === "sks" ? "SKS" : tr("Danışman")} · {DECISION_LABELS[r.decision]} · {fmtDateTime(r.created_at ?? null)}
              </span>
            )}
            <span className="text-soft">{r.note}</span>
          </li>
        ))}
      </ul>
      <p className="text-mute mt-2 text-xs">{tr("Notu yalnızca SKS, akademik danışman, kulüp başkanı ve yardımcısı görür.")}</p>
    </div>
  );
}

/** Etkinliğin bütün bilgileri: talep kartında ve ayrıntı penceresinde aynıdır */
export function EventInfo({ ev }: { ev: EventItem }) {
  const { data } = useApp();
  const state = eventState(ev);
  const joined = data.stats.find((s) => s.event_id === ev.id)?.confirmed_count ?? 0;
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-2">
        <Badge tone={state.tone}>{state.label}</Badge>
        {ev.poster_url && (
          <a href={ev.poster_url} target="_blank" rel="noreferrer" className="kb-ring rounded text-sm text-link hover:underline">
            {tr("Afişi aç")}
          </a>
        )}
      </p>
      <Facts
        rows={[
          [tr("Kulüp"), data.clubs.find((c) => c.id === ev.club_id)?.name],
          [tr("Komite"), data.committees.find((c) => c.id === ev.committee_id)?.name ?? tr("Tüm kulüp")],
          [tr("Tarih"), fmtRange(ev.start_time, ev.end_time)],
          [tr("Konum"), ev.location],
          [tr("Tür"), `${trx(ev.category)} · ${trx(ev.mode)}`],
          [tr("Kontenjan"), ev.status === "APPROVED" ? `${joined}/${ev.quota}` : ev.quota],
          [tr("Onay tarihi"), ev.approved_at && fmtDate(ev.approved_at)],
        ]}
      />
      {ev.description && <p className="text-sm text-soft">{ev.description}</p>}
      <RouteInfo ev={ev} />
      <ReviewNotes ev={ev} />
    </div>
  );
}

/** Karar verirken göz önünde tutulacak durumlar. Yalnızca uyarır; salon çakışmasını sunucu ayrıca reddeder. */
function RequestAlerts({ ev }: { ev: EventItem }) {
  const { data } = useApp();
  const venue = data.venues.find((v) => v.id === ev.venue_id);
  const taken = venue && data.board.find((b) => b.venue_id === venue.id && b.status === "APPROVED" && overlaps(b, ev));
  const same = data.events.filter((e) => e.id !== ev.id && e.status === "APPROVED" && overlaps(e, ev)).map((e) => e.title);
  const late = data.events.filter((e) => e.club_id === ev.club_id && reportState(e, data.reports) === "late").length;
  const notice = ev.created_at ? (new Date(ev.start_time).getTime() - new Date(ev.created_at).getTime()) / 864e5 : 15;
  const list = [
    taken && tr("{name} bu saatte dolu: {x}.", { name: venue.name, x: taken.club_name }),
    venue && ev.quota > venue.capacity && tr("Kontenjan salon kapasitesini ({n}) aşıyor.", { n: venue.capacity }),
    same.length > 0 && tr("Aynı saatte onaylı etkinlik var: {x}. Öğrenciler çakışan iki etkinliğe birden kaydolamaz.", { x: same.join(", ") }),
    late > 0 && tr("Kulübün süresi geçen {n} sonuç bildirimi var.", { n: late }),
    notice < 15 && tr("Talep, yönergedeki 15 günlük süreden kısa bir süre önce açılmış."),
    !ev.poster_url && tr("Talebe afiş eklenmemiş."),
  ].filter((x) => !!x);
  if (list.length === 0) return null;
  return (
    <ul className="mt-4 space-y-1.5 rounded-xl bg-warn-bg p-3 text-sm text-warn" aria-label={tr("Dikkat edilecekler")}>
      {list.map((x) => (
        <li key={String(x)} className="flex items-start gap-2">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> <span className="min-w-0">{x}</span>
        </li>
      ))}
    </ul>
  );
}

/** Yayındaki etkinliğin iptali: neden kayıtlı öğrencilere ve kulübe bildirilir */
function CancelEvent({ ev }: { ev: EventItem }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, err, submit } = useForm();
  return (
    <div className="mt-4 border-t border-line pt-4">
      <Button size="sm" variant="ghost" className="!text-bad" onClick={() => setOpen(true)}>
        {tr("Etkinliği iptal et")}
      </Button>
      {open && (
        <Modal open onClose={() => setOpen(false)} size="sm" title={tr("Etkinliği iptal et")}>
          <form
            className="space-y-3"
            onSubmit={submit(
              () => api.cancelApprovedEvent(ev.id, reason),
              tr("Etkinlik iptal edildi, katılımcılara bildirildi."),
              () => setOpen(false),
            )}
          >
            <ErrorBox>{err}</ErrorBox>
            <p className="text-sm text-soft">
              {tr("“{title}” iptal edilecek, salonu boşalacak ve kayıtlı herkese bildirim gidecek. Bu işlem geri alınamaz.", { title: ev.title })}
            </p>
            <Field label={tr("İptal nedeni")} required hint={tr("Katılımcılar bu metni görür")}>
              <textarea className="kb-input" rows={3} minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} required />
            </Field>
            <Button type="submit" variant="danger" className="w-full" disabled={busy}>
              {tr("Etkinliği iptal et")}
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}

/** Karar sırası bakan kişideyse uyarılar ile onay, revizyon ve ret düğmeleri; SKS yayındaki etkinliği iptal edebilir */
export function EventDecision({ ev }: { ev: EventItem }) {
  const { isSks, advisorClubIds } = useApp();
  if (ev.status === "PENDING_SKS" && isSks)
    return (
      <>
        <RequestAlerts ev={ev} />
        <DecisionBar approveLabel={tr("Onayla ve yayımla")} done={tr("Kararınız kaydedildi.")} onDecide={(d, n) => api.sksReviewEvent(ev.id, d, n)} />
      </>
    );
  if (ev.status === "PENDING_ADVISOR" && advisorClubIds.includes(ev.club_id))
    return (
      <>
        <RequestAlerts ev={ev} />
        <DecisionBar approveLabel={tr("Uygun bul ve SKS’ye gönder")} done={tr("Kararınız kaydedildi.")} onDecide={(d, n) => api.advisorReviewEvent(ev.id, d, n)} />
      </>
    );
  return isSks && ev.status === "APPROVED" && !eventIsOver(ev) ? <CancelEvent ev={ev} /> : null;
}

/** Ayrıntı penceresi. Etkinlik numarasıyla açılır; karar veya düzenlemeden sonra güncel halini gösterir. children: alttaki düğmeler */
export function EventDetail({ id, onClose, children }: { id: number; onClose: () => void; children?: ReactNode }) {
  const ev = useApp().data.events.find((e) => e.id === id);
  if (!ev) return null;
  return (
    <Modal open onClose={onClose} size="lg" title={ev.title} footer={children}>
      <EventInfo ev={ev} />
      <EventDecision ev={ev} />
    </Modal>
  );
}
