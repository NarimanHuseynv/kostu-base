"use client";

import { FileText, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { CUSTODY_STATUS, fmtDateTime, RES_STATUS, fmtRange } from "../lib/constants";
import { downloadHandover } from "../lib/export";
import { errMsg, useAct, useApp } from "../components/ctx";
import { Badge, Button, Card } from "../components/ui";
import { tr, trx } from "../lib/i18n";
import { type ReactNode } from "react";

/** FG-12: Talep Edildi → Teslim Edildi → İade Alındı. Geçişleri yalnızca SKS yapar. */
export function EquipmentList({ reservationId }: { reservationId: number }) {
  const { data, isSks, confirmAsync, notify } = useApp();
  const { busy, run } = useAct();
  const res = data.reservations.find((r) => r.id === reservationId);
  const items = data.reservationEquipment.filter((q) => q.reservation_id === reservationId);
  if (items.length === 0) return null;
  const nameOf = (id: number) => data.equipment.find((e) => e.id === id)?.name ?? tr("Ekipman");
  // SRS 3.5.3: stoğu değiştiren işlem ikinci adımda onaylanır
  async function move(q: (typeof items)[number], to: "DELIVERED" | "RETURNED") {
    const give = to === "DELIVERED";
    if (
      await confirmAsync({
        title: give ? tr("Ekipmanı teslim et") : tr("Ekipmanı iade al"),
        confirmText: give ? tr("Teslim et") : tr("İade al"),
        body: give
          ? tr("{n} × {name} kulübe zimmetlenecek ve stoktan düşülecek.", { n: q.qty, name: nameOf(q.equipment_id) })
          : tr("{n} × {name} depoya geri eklenecek. İade kaydı geri alınamaz.", { n: q.qty, name: nameOf(q.equipment_id) }),
      })
    )
      await run(() => api.setCustody(q.id, to), give ? tr("Ekipman teslim edildi.") : tr("Ekipman iade alındı."));
  }
  return (
    <>
      <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
        {items.map((q) => (
          <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
            <span className="min-w-0 flex-1 basis-32 text-ink">
              {q.qty} × {nameOf(q.equipment_id)}
              {q.delivered_at && (
                <span className="text-mute block text-xs">
                  {[tr("Teslim: {date}", { date: fmtDateTime(q.delivered_at) }), q.returned_at && tr("İade: {date}", { date: fmtDateTime(q.returned_at) })]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              )}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Badge tone={CUSTODY_STATUS[q.custody_status].tone}>{CUSTODY_STATUS[q.custody_status].label}</Badge>
              {isSks && res?.status === "APPROVED" && q.custody_status === "REQUESTED" && (
                <Button size="sm" disabled={busy} onClick={() => move(q, "DELIVERED")}>
                  {tr("Teslim et")}
                </Button>
              )}
              {isSks && q.custody_status === "DELIVERED" && (
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => move(q, "RETURNED")}>
                  {tr("İade al")}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {res?.status === "APPROVED" && (
        <Button size="sm" variant="ghost" onClick={() => downloadHandover(reservationId).catch((e) => notify(errMsg(e), "error"))}>
          <FileText size={14} /> {tr("Teslim tutanağı (PDF)")}
        </Button>
      )}
    </>
  );
}

/** Silme yalnızca süper adminde görünür: onaylanmış ayırma başka türlü geri alınamaz */
export function ReservationRow({ id, children }: { id: number; children?: ReactNode }) {
  const { data, isSuper, confirmAsync } = useApp();
  const { busy, run } = useAct();
  const r = data.reservations.find((x) => x.id === id);
  if (!r) return null;
  // Gerekçeyi RLS yalnızca SKS'ye, danışmana, başkana ve yardımcısına verir; satırdaki not sistemin "etkinlik iptal edildi" açıklamasıdır
  const reason = data.resReviews.find((x) => x.reservation_id === id && x.note)?.note;
  const name = (r.venue_id && data.venues.find((v) => v.id === r.venue_id)?.name) || tr("Yalnızca ekipman");
  const remove = async () => {
    const ok = await confirmAsync({
      title: tr("Rezervasyonu sil"),
      body: tr("{x}, {date}: salon ve ekipman bu saatte boşa çıkar, kulübün yöneticilerine bildirim gider. Bu işlem geri alınamaz.", {
        x: name,
        date: fmtRange(r.start_time, r.end_time),
      }),
      confirmText: tr("Kalıcı olarak sil"),
      danger: true,
    });
    if (ok) await run(() => api.superDelete("reservation", id), tr("Rezervasyon silindi."));
  };
  return (
    <Card className="p-4">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
        <span className="min-w-0">{name}</span> <Badge tone={RES_STATUS[r.status].tone}>{RES_STATUS[r.status].label}</Badge>
        {isSuper && (
          <Button size="sm" variant="ghost" className="ml-auto !text-bad" disabled={busy} aria-label={tr("Rezervasyonu sil: {x}", { x: name })} onClick={remove}>
            <Trash2 size={14} /> {tr("Sil")}
          </Button>
        )}
      </p>
      <p className="text-mute text-sm">
        {fmtRange(r.start_time, r.end_time)} · {data.clubs.find((c) => c.id === r.club_id)?.name}
        {r.event_id && ` · ${data.events.find((e) => e.id === r.event_id)?.title ?? ""}`}
      </p>
      {r.purpose && <p className="mt-1 text-sm text-soft">{tr("Amaç: {x}", { x: r.purpose })}</p>}
      {reason && <p className="mt-1 text-sm text-soft">{tr("SKS notu: {x}", { x: reason })}</p>}
      {r.note && <p className="mt-1 text-sm text-soft">{trx(r.note)}</p>}
      <EquipmentList reservationId={id} />
      {children}
    </Card>
  );
}
