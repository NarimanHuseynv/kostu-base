"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { VENUE_KINDS, fmtDate, fmtDateTime } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import type { Equipment, Venue } from "../lib/types";
import { useAct, useApp } from "../components/ctx";
import { Button, Card, ErrorBox, Field, Modal, Options, Table } from "../components/ui";
import { EventCalendar } from "../events/EventCalendar";
import { EventForm } from "../events/EventForm";
import { EventWindow } from "../components/requests";
import { useForm } from "../components/forms";

/** SKS takvimi: haftalık görünümle açılır. Etkinliğe basınca ayrıntı ve bekleyen talepte karar düğmeleri gelir; seçilen kulüp adına etkinlik açılabilir. */
export function AdminCalendar() {
  const { data } = useApp();
  const clubs = data.clubs.filter((c) => c.status === "ACTIVE");
  const [club, setClub] = useState("");
  const [form, setForm] = useState<{ day?: Date } | null>(null);
  const [detail, setDetail] = useState<number | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label={tr("Kulüp")} className="kb-input !w-auto max-w-full" value={club} onChange={(e) => setClub(e.target.value)}>
          <option value="">{tr("Tüm kulüpler")}</option>
          {clubs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button disabled={!club} onClick={() => setForm({})}>
          <Plus size={15} /> {tr("Etkinlik oluştur")}
        </Button>
        {!club && <span className="text-mute text-sm">{tr("Etkinlik oluşturmak için kulüp seçin.")}</span>}
      </div>
      <EventCalendar
        initial="week"
        events={data.events.filter((e) => e.status !== "CANCELLED" && (!club || e.club_id === Number(club)))}
        onOpen={(e) => setDetail(e.id)}
        onCreate={club ? (day) => setForm({ day }) : undefined}
      />
      {detail !== null && <EventWindow id={detail} onClose={() => setDetail(null)} />}
      {form && <EventForm clubId={Number(club)} day={form.day} onClose={() => setForm(null)} />}
    </div>
  );
}

/** Onaylanan talepler: onay tarihine veya etkinlik tarihine göre sıralanır */
export function ApprovedEvents() {
  const { data } = useApp();
  const [by, setBy] = useState<"approved" | "new" | "old">("approved");
  const [open, setOpen] = useState<number | null>(null);
  const list = data.events
    .filter((e) => e.status === "APPROVED")
    .sort((a, b) => (by === "approved" ? (b.approved_at ?? "").localeCompare(a.approved_at ?? "") : (by === "new" ? -1 : 1) * a.start_time.localeCompare(b.start_time)));
  return (
    <div className="space-y-3">
      <select aria-label={tr("Sıralama")} className="kb-input !w-auto max-w-full" value={by} onChange={(e) => setBy(e.target.value as typeof by)}>
        <option value="approved">{tr("Son onaylanan önce")}</option>
        <option value="new">{tr("Etkinlik tarihi: yeniden eskiye")}</option>
        <option value="old">{tr("Etkinlik tarihi: eskiden yeniye")}</option>
      </select>
      <Card className="p-2">
        <Table
          head={[tr("Etkinlik"), tr("Kulüp"), tr("Etkinlik tarihi"), tr("Onay tarihi"), tr("İşlem")]}
          empty={tr("Onaylanmış etkinlik yok.")}
          rows={list.map((e) => [
            e.id,
            <span key="t" className="font-medium text-ink">
              {e.title}
            </span>,
            data.clubs.find((c) => c.id === e.club_id)?.name,
            fmtDateTime(e.start_time),
            e.approved_at ? fmtDate(e.approved_at) : tr("Kayıtlı değil"),
            <Button key="b" size="sm" variant="secondary" onClick={() => setOpen(e.id)}>
              {tr("Ayrıntı")}
            </Button>,
          ])}
        />
      </Card>
      {open !== null && <EventWindow id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Mekân ve ekipman tanımları; silme yalnızca süper adminde görünür */
export function Inventory() {
  const { data, isSuper, confirmAsync } = useApp();
  const { busy, run } = useAct();
  const [venue, setVenue] = useState<{ v?: Venue } | null>(null);
  const [eq, setEq] = useState<{ e?: Equipment } | null>(null);
  const remove = async (type: "venue" | "equipment", { id, name }: { id: number; name: string }) => {
    const body =
      type === "venue"
        ? tr("Bu salonun rezervasyonları da silinir ve gelecekte yeri olan kulüplere bildirim gider. Etkinliklerde salonun adı yazılı kalır. Bu işlem geri alınamaz.")
        : tr("Bu ekipman, taleplerden ve zimmet geçmişinden de silinir. Bu işlem geri alınamaz.");
    if (await confirmAsync({ title: tr("Kalıcı olarak sil: {name}", { name }), body, confirmText: tr("Kalıcı olarak sil"), danger: true }))
      await run(() => api.superDelete(type, id), tr("Kayıt silindi."));
  };
  const actions = (type: "venue" | "equipment", row: { id: number; name: string }, onEdit: () => void) => (
    <span key="a" className="flex gap-1">
      <Button size="sm" variant="ghost" aria-label={tr("{x} düzenle", { x: row.name })} onClick={onEdit}>
        <Pencil size={14} /> {tr("Düzenle")}
      </Button>
      {isSuper && (
        <Button size="sm" variant="ghost" className="!text-bad" disabled={busy} aria-label={tr("{name} sil", { name: row.name })} onClick={() => remove(type, row)}>
          <Trash2 size={14} /> {tr("Sil")}
        </Button>
      )}
    </span>
  );
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-ink">{tr("Mekânlar")}</h3>
          <Button size="sm" onClick={() => setVenue({})}>
            <Plus size={14} /> {tr("Mekân ekle")}
          </Button>
        </div>
        <Card className="p-2">
          <Table
            head={[tr("Ad"), tr("Tür"), tr("Kapasite"), tr("İşlem")]}
            empty={tr("Mekân yok.")}
            rows={data.venues.map((v) => [v.id, v.name, trx(v.kind), v.capacity, actions("venue", v, () => setVenue({ v }))])}
          />
        </Card>
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-ink">{tr("Ekipman stoku")}</h3>
          <Button size="sm" onClick={() => setEq({})}>
            <Plus size={14} /> {tr("Ekipman ekle")}
          </Button>
        </div>
        <Card className="p-2">
          <Table
            head={[tr("Ad"), tr("Depoda"), tr("Toplam"), tr("İşlem")]}
            empty={tr("Ekipman yok.")}
            rows={data.equipment.map((e) => [e.id, e.name, e.available_qty, e.total_qty, actions("equipment", e, () => setEq({ e }))])}
          />
        </Card>
      </section>
      {venue && <VenueForm venue={venue.v} onClose={() => setVenue(null)} />}
      {eq && <EquipmentForm item={eq.e} onClose={() => setEq(null)} />}
    </div>
  );
}

function VenueForm({ venue, onClose }: { venue?: Venue; onClose: () => void }) {
  const { data } = useApp();
  const { busy, err, submit } = useForm();
  const kinds = [...new Set([...data.venues.map((v) => v.kind), ...VENUE_KINDS])];
  const [f, setF] = useState({ name: venue?.name ?? "", kind: venue?.kind ?? kinds[0], capacity: String(venue?.capacity ?? 50) });
  return (
    <Modal open onClose={onClose} size="sm" title={venue ? tr("Mekânı düzenle") : tr("Mekân ekle")}>
      <form className="space-y-3" onSubmit={submit(() => api.saveVenue(venue?.id ?? null, f.name, f.kind, Number(f.capacity)), tr("Mekân kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Ad")} required>
          <input className="kb-input" value={f.name} minLength={3} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </Field>
        <Field label={tr("Tür")} required>
          <select className="kb-input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            <Options of={kinds} />
          </select>
        </Field>
        <Field label={tr("Kapasite")} required>
          <input type="number" min={1} className="kb-input" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} required />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

function EquipmentForm({ item, onClose }: { item?: Equipment; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [name, setName] = useState(item?.name ?? "");
  const [total, setTotal] = useState(String(item?.total_qty ?? 1));
  const out = item ? item.total_qty - item.available_qty : 0;
  return (
    <Modal open onClose={onClose} size="sm" title={item ? tr("Ekipmanı düzenle") : tr("Ekipman ekle")}>
      <form className="space-y-3" onSubmit={submit(() => api.saveEquipment(item?.id ?? null, name, Number(total)), tr("Ekipman kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Ad")} required>
          <input className="kb-input" value={name} minLength={2} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label={tr("Toplam adet")} required hint={out ? tr("Şu anda {n} adet zimmette", { n: out }) : undefined}>
          <input type="number" min={out} className="kb-input" value={total} onChange={(e) => setTotal(e.target.value)} required />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}
