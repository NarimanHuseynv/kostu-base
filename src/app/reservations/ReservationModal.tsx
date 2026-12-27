"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { defaultLocal, eventIsOver, localToIso } from "../lib/constants";
import { parse, reservationSchema } from "../lib/schemas";
import { tr } from "../lib/i18n";
import { errMsg, useAct, useApp } from "../components/ctx";
import { Button, ErrorBox, Field, Modal } from "../components/ui";
import { VenueMatrix } from "./VenueMatrix";

export function ReservationModal({ clubId, onClose }: { clubId: number; onClose: () => void }) {
  const { data } = useApp();
  const { busy, run } = useAct();
  const [venueId, setVenueId] = useState(String(data.venues[0]?.id ?? ""));
  const [purpose, setPurpose] = useState("");
  const [err, setErr] = useState("");
  /** Seçilen saatte boşta olan adet; veritabanı güncel değilse depodaki toplam boş adet gösterilir */
  const [free, setFree] = useState<Record<number, number>>({});
  const [eventId, setEventId] = useState("");
  const [start, setStart] = useState(() => defaultLocal(7, 13));
  const [end, setEnd] = useState(() => defaultLocal(7, 17));
  const [qty, setQty] = useState<Record<number, number>>({});
  const events = data.events.filter((e) => e.club_id === clubId && !eventIsOver(e) && e.status !== "REJECTED" && e.status !== "CANCELLED");
  const venue = data.venues.filter((v) => v.id === Number(venueId));
  const freeOf = (eq: { id: number; available_qty: number }) => free[eq.id] ?? eq.available_qty;

  useEffect(() => {
    const [a, b] = [localToIso(start), localToIso(end)];
    if (!a || !b || a >= b) return;
    let alive = true;
    api
      .equipmentFree(a, b)
      .then((r) => alive && setFree(Object.fromEntries(r.map((x) => [x.equipment_id, x.free]))))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [start, end]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const equipment = Object.entries(qty)
      .filter(([, q]) => q > 0)
      .map(([id, q]) => ({ equipment_id: Number(id), qty: q }));
    setErr("");
    try {
      const input = parse(reservationSchema, {
        club_id: clubId,
        event_id: eventId ? Number(eventId) : null,
        venue_id: venueId ? Number(venueId) : null,
        purpose,
        start: localToIso(start) ?? "",
        end: localToIso(end) ?? "",
        equipment,
      });
      if (await run(() => api.requestReservation(input), tr("Talebiniz SKS onayına gönderildi."))) onClose();
    } catch (x) {
      setErr(errMsg(x));
    }
  }

  return (
    <Modal open onClose={onClose} title={tr("Ortak alan ve ekipman talebi")} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox>{err}</ErrorBox>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Mekân")}>
            <select className="kb-input" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
              <option value="">{tr("Salon gerekmiyor, yalnızca ekipman")}</option>
              {data.venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {tr("{name} ({n} kişi)", { name: v.name, n: v.capacity })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("İlgili etkinlik")}>
            <select className="kb-input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">{tr("Etkinliğe bağlı değil")}</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={tr("Kullanım amacı")} hint={tr("Stant taleplerinde stant listesinde görünür")}>
              <input className="kb-input" maxLength={200} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            </Field>
          </div>
          <Field label={tr("Alış")} required>
            <input
              type="datetime-local"
              className="kb-input"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (e.target.value > end) setEnd(e.target.value);
              }}
              required
            />
          </Field>
          <Field label={tr("Teslim")} required>
            <input type="datetime-local" className="kb-input" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
          </Field>
        </div>
        {start && venue.length > 0 && <VenueMatrix date={start.slice(0, 10)} venues={venue} />}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">{tr("Zimmetli ekipman")}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {data.equipment.map((eq) => (
              <label key={eq.id} className="flex items-center justify-between gap-3 rounded-lg bg-wash px-3 py-2 text-sm">
                <span className="min-w-0">
                  {eq.name}
                  <span className="text-mute block text-xs">{tr("Bu saatte boşta {n} adet", { n: freeOf(eq) })}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={freeOf(eq)}
                  className="kb-input w-20"
                  value={qty[eq.id] ?? 0}
                  onChange={(e) => setQty({ ...qty, [eq.id]: Math.max(0, Number(e.target.value)) })}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("SKS onayına gönder")}
        </Button>
      </form>
    </Modal>
  );
}
