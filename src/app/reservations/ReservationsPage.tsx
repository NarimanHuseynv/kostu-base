"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { defaultLocal, eventIsOver, fmtDate, fmtRange } from "../lib/constants";
import { tr } from "../lib/i18n";
import { Guard } from "../components/AppShell";
import { useApp } from "../components/ctx";
import { Button, Card, Field, SectionTitle, Table } from "../components/ui";
import { VenueMatrix } from "./VenueMatrix";

/** Misafir girişe yönlendirilir, yetkisiz hesap uyarı görür. Veriyi asıl koruyan RLS'tir (can_use_reservations). */
export function ReservationsPage() {
  const { ready, profile, notify } = useApp();
  const router = useRouter();
  const guest = ready && !profile;
  useEffect(() => {
    if (!guest) return;
    notify(tr("Mekân ve ekipman sayfası için yetkili bir hesapla giriş yapın."), "info");
    router.replace("/login");
  }, [guest, notify, router]);
  if (!profile) return null;
  return (
    <Guard
      need="Mekân ve ekipman modülü kulüp başkanlarına ve yardımcılarına, komite başkanlarına, akademik danışmanlara ve SKS yetkililerine açıktır."
      allow={(a) => a.canReserve}
    >
      <Reservations />
    </Guard>
  );
}

function Reservations() {
  const app = useApp();
  const [date, setDate] = useState(() => defaultLocal(0).slice(0, 10));
  const [clubId, setClubId] = useState(0);
  const clubs = app.reservableClubs;
  const club = clubs.find((c) => c.id === clubId) ?? clubs[0];
  return (
    <div className="space-y-6">
      <SectionTitle page title={tr("Mekân ve ekipman")} subtitle={tr("Salonların saatlik doluluğu ve depodaki ekipman.")} />
      {club && (
        <div className="flex flex-wrap gap-3">
          {clubs.length > 1 && (
            <select aria-label={tr("Talep açılacak kulüp")} className="kb-input !w-auto max-w-full" value={club.id} onChange={(e) => setClubId(Number(e.target.value))}>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <Button onClick={() => app.openReservation(club.id)}>
            <Plus size={15} /> {tr("Rezervasyon talebi")}
          </Button>
        </div>
      )}
      <Card className="p-5">
        <div className="mb-4 w-48">
          <Field label={tr("Tarih")}>
            <input type="date" className="kb-input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </Field>
        </div>
        <VenueMatrix date={date} venues={app.data.venues} />
      </Card>
      <Card className="p-2">
        <Table
          head={[tr("Ekipman"), tr("Depoda"), tr("Toplam")]}
          empty={tr("Ekipman tanımlı değil.")}
          rows={app.data.equipment.map((e) => [e.id, e.name, e.available_qty, e.total_qty])}
        />
      </Card>
      <StandList />
    </div>
  );
}

/** Onaylı stantlar (rezervasyon modülü): kulüp, amaç, yer veya tarihe göre aranır */
export function StandList() {
  const { data } = useApp();
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const lc = (s: string | null | undefined) => (s ?? "").toLocaleLowerCase("tr");
  const stands = data.venues.filter((v) => /stant|stand/i.test(`${v.name} ${v.kind}`));
  const placeOf = (id: number) => stands.find((v) => v.id === id)?.name;
  const list = data.board
    .filter((b) => b.status === "APPROVED" && placeOf(b.venue_id) && !eventIsOver(b))
    .filter((b) => [b.club_name, b.title, placeOf(b.venue_id), fmtDate(b.start_time)].some((s) => lc(s).includes(lc(q))))
    .filter((b) => !date || (new Date(b.start_time) <= new Date(`${date}T23:59:59`) && new Date(b.end_time) >= new Date(`${date}T00:00:00`)));
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-ink">{tr("Açılacak stantlar")}</h2>
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-52 flex-1">
          <Search size={16} className="absolute left-3 top-3 text-mute" />
          <span className="sr-only">{tr("Stant ara")}</span>
          <input type="search" className="kb-input !pl-9" placeholder={tr("Kulüp, stant veya yer ara")} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <input type="date" aria-label={tr("Stant tarihi")} className="kb-input !w-auto max-w-full" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <Card className="p-2">
        <Table
          head={[tr("Kulüp"), tr("Stant"), tr("Yer"), tr("Zaman")]}
          empty={tr("Eşleşen stant yok.")}
          rows={list.map((b) => [
            b.id,
            <span key="c" className="font-medium text-ink">
              {b.club_name}
            </span>,
            b.title ?? tr("Tanıtım standı"),
            placeOf(b.venue_id),
            fmtRange(b.start_time, b.end_time),
          ])}
        />
      </Card>
    </section>
  );
}
