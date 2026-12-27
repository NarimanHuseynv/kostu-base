"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { eventState, fmtDateTime, notesOf } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import type { Club, EventItem } from "../lib/types";
import { useApp } from "./ctx";
import { Badge, Button, Card, Table } from "./ui";
import { EventDecision, EventDetail, EventInfo } from "./event";
import { ReportModal } from "./eventReport";
import { DecisionBar, DocButton } from "./forms";
import { EventRosterModal } from "../events/EventRosterModal";

export function ClubRequest({ club, stage }: { club: Club; stage: "advisor" | "sks" }) {
  const app = useApp();
  return (
    <Card className="p-5">
      <p className="text-lg font-bold text-ink">{club.name}</p>
      <p className="text-mute text-sm">
        {[trx(club.category), trx(club.faculty), tr("Başvuran: {name}", { name: app.nameOf(club.founder_id) }), tr("Danışman: {x}", { x: club.advisor_name ?? tr("Atanmadı") })]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p className="mt-3 text-sm text-soft">{club.description}</p>
      {club.vision && <p className="mt-1 text-sm text-soft">{tr("Vizyon: {x}", { x: club.vision })}</p>}
      {club.founding_members.length > 0 && <p className="text-mute mt-2 text-sm">{tr("Kurucu yönetim: {x}", { x: club.founding_members.join(", ") })}</p>}
      {club.founding_members.length + 1 < 10 && (
        <p className="mt-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">
          {tr("Başvuruda {n} kurucu üye yazılı; yönerge en az 10 kurucu ister.", { n: club.founding_members.length + 1 })}
        </p>
      )}
      {stage === "sks" && club.review_note && <p className="mt-3 rounded-lg bg-wash px-3 py-2 text-sm text-soft">{tr("Danışman notu: {x}", { x: club.review_note })}</p>}
      {club.document_url && (
        <div className="mt-3">
          <DocButton path={club.document_url} label={tr("Tüzüğü aç")} />
        </div>
      )}
      {stage === "advisor" ? (
        <DecisionBar approveLabel={tr("Uygun bul ve SKS’ye gönder")} done={tr("Kararınız kaydedildi.")} onDecide={(d, n) => api.advisorReviewClub(club.id, d, n)} />
      ) : (
        <DecisionBar approveLabel={tr("Onayla ve kulübü aç")} done={tr("Kararınız kaydedildi.")} onDecide={(d, n) => api.sksReviewClub(club.id, d, n)} />
      )}
    </Card>
  );
}

export function EventRequest({ ev }: { ev: EventItem }) {
  return (
    <Card className="p-5">
      <p className="mb-3 text-lg font-bold text-ink">{ev.title}</p>
      <EventInfo ev={ev} />
      <EventDecision ev={ev} />
    </Card>
  );
}

/** SKS ve danışman ekranlarındaki ayrıntı penceresi: onaylı etkinliğin katılımcıları da buradan açılır */
export function EventWindow({ id, onClose }: { id: number; onClose: () => void }) {
  const { data } = useApp();
  const ev = data.events.find((e) => e.id === id);
  const [open, setOpen] = useState<"roster" | "report" | null>(null);
  return (
    <EventDetail id={id} onClose={onClose}>
      {ev?.status === "APPROVED" && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOpen("roster")}>
            {tr("Katılımcılar")}
          </Button>
          {data.reports.some((r) => r.event_id === id) && (
            <Button size="sm" variant="secondary" onClick={() => setOpen("report")}>
              {tr("Sonuç bildirimi")}
            </Button>
          )}
        </div>
      )}
      {ev && open === "roster" && <EventRosterModal ev={ev} onClose={() => setOpen(null)} />}
      {ev && open === "report" && <ReportModal ev={ev} canEdit={false} onClose={() => setOpen(null)} />}
    </EventDetail>
  );
}

export function EventTable({ events }: { events: EventItem[] }) {
  const { data } = useApp();
  const [detail, setDetail] = useState<number | null>(null);
  const [roster, setRoster] = useState<EventItem | null>(null);
  return (
    <>
      <Table
        head={[tr("Etkinlik"), tr("Kulüp"), tr("Tarih"), tr("Durum"), tr("Not"), tr("İşlem")]}
        empty={tr("Kayıt yok.")}
        rows={[...events].reverse().map((e) => [
          e.id,
          <span key="t" className="font-medium text-ink">
            {e.title}
          </span>,
          data.clubs.find((c) => c.id === e.club_id)?.name,
          fmtDateTime(e.start_time),
          <Badge key="s" tone={eventState(e).tone}>
            {eventState(e).label}
          </Badge>,
          notesOf(e, data.reviews)[0]?.note ?? "—",
          <span key="b" className="flex gap-1">
            <Button size="sm" variant="secondary" onClick={() => setDetail(e.id)}>
              {tr("Ayrıntı")}
            </Button>
            {e.status === "APPROVED" && (
              <Button size="sm" variant="ghost" onClick={() => setRoster(e)}>
                {tr("Katılımcılar")}
              </Button>
            )}
          </span>,
        ])}
      />
      {detail !== null && <EventWindow id={detail} onClose={() => setDetail(null)} />}
      {roster && <EventRosterModal ev={roster} onClose={() => setRoster(null)} />}
    </>
  );
}
