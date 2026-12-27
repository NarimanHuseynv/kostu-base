"use client";

import { useState } from "react";
import { CalendarPlus, Clock, Search, SlidersHorizontal } from "lucide-react";
import { EVENT_CATEGORIES, EVENT_MODES, eventIsOver, isCalledOff, istDay } from "../lib/constants";
import { downloadIcs } from "../lib/export";
import { tr, trx } from "../lib/i18n";
import { matches } from "../lib/search";
import { useApp } from "../components/ctx";
import type { Ev } from "../components/forms";
import { Button, Card, EmptyState, Field, Modal, Options, SectionTitle } from "../components/ui";
import { PosterGallery } from "../components/media";
import { EventCalendar } from "./EventCalendar";
import { EventCard } from "./EventCard";
import { SubscribeButton } from "./Subscribe";

const BLANK = { q: "", club: "", cat: "", mode: "", from: "", to: "", seats: false, bus: false, sort: "date" };
const PAGE = 8;

export function EventsView() {
  const { data } = useApp();
  const [mode, setMode] = useState<"list" | "calendar" | "gallery">("list");
  const [f, setF] = useState(BLANK);
  const [more, setMore] = useState(false);
  const [size, setSize] = useState(PAGE);
  const [opened, setOpened] = useState<number | null>(null);
  const set = (k: keyof typeof BLANK) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const shown = data.events.find((e) => e.id === opened);
  const clubName = (id: number) => data.clubs.find((c) => c.id === id)?.name ?? "";
  const joined = (id: number) => data.stats.find((s) => s.event_id === id)?.confirmed_count ?? 0;
  const extra = [f.mode, f.from, f.to, f.seats, f.bus, f.sort !== "date"].filter(Boolean).length;
  const filtered = extra > 0 || !!(f.q.trim() || f.club || f.cat);

  // Yayına çıktıktan sonra iptal edilen etkinlik, tarihi geçene kadar "İptal edildi" yazısıyla listede kalır
  const events = data.events.filter((e) => {
    const day = istDay(e.start_time);
    return (
      (e.status === "APPROVED" || (isCalledOff(e) && !eventIsOver(e))) &&
      (!f.club || e.club_id === Number(f.club)) &&
      (!f.cat || e.category === f.cat) &&
      (!f.mode || e.mode === f.mode) &&
      (!f.from || day >= f.from) &&
      (!f.to || day <= f.to) &&
      (!f.seats || joined(e.id) < e.quota) &&
      (!f.bus || e.service_quota_out + e.service_quota_return > 0) &&
      matches(f.q, e.title, e.description, e.location, clubName(e.club_id), trx(e.category))
    );
  });
  const upcoming = events.filter((e) => !eventIsOver(e));
  if (f.sort === "popular") upcoming.sort((a, b) => joined(b.id) - joined(a.id));
  if (f.sort === "new") upcoming.sort((a, b) => b.id - a.id);
  const past = events.filter((e) => eventIsOver(e)).reverse();
  const active = upcoming.filter((e) => e.status === "APPROVED");

  const check = (k: "seats" | "bus", label: string) => (
    <label className="flex items-center gap-2 text-sm text-soft">
      <input type="checkbox" className="accent-brand" checked={f[k]} onChange={(e) => setF((p) => ({ ...p, [k]: e.target.checked }))} /> {label}
    </label>
  );
  const clear = (
    <Button variant="ghost" size="sm" onClick={() => setF(BLANK)}>
      {tr("Filtreleri temizle")}
    </Button>
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        page
        title={tr("Etkinlikler")}
        subtitle={tr("Kayıt olurken gidiş ve dönüş ulaşımınızı ayrı ayrı seçersiniz.")}
        action={
          <div className="flex rounded-lg bg-wash p-1" role="group" aria-label={tr("Görünüm")}>
            {(["list", "calendar", "gallery"] as const).map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`kb-ring rounded-md px-3 py-1.5 text-sm ${mode === m ? "bg-surface font-semibold text-ink shadow-sm ring-1 ring-line" : "text-soft hover:text-ink"}`}
              >
                {{ list: tr("Liste"), calendar: tr("Takvim"), gallery: tr("Galeri") }[m]}
              </button>
            ))}
          </div>
        }
      />
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <label className="relative min-w-56 flex-1">
            <Search size={16} className="absolute left-3 top-3 text-mute" />
            <span className="sr-only">{tr("Etkinlik ara")}</span>
            <input type="search" className="kb-input !pl-9" placeholder={tr("Etkinlik, kulüp veya yer ara")} value={f.q} onChange={set("q")} />
          </label>
          <select aria-label={tr("Kulüp")} className="kb-input !w-auto max-w-full" value={f.club} onChange={set("club")}>
            <option value="">{tr("Tüm kulüpler")}</option>
            {data.clubs
              .filter((c) => c.status === "ACTIVE")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <select aria-label={tr("Etkinlik türü")} className="kb-input !w-auto max-w-full" value={f.cat} onChange={set("cat")}>
            <option value="">{tr("Tüm türler")}</option>
            <Options of={EVENT_CATEGORIES} />
          </select>
          <Button variant={extra ? "subtle" : "secondary"} aria-expanded={more} aria-controls="etkinlik-filtre" onClick={() => setMore(!more)}>
            <SlidersHorizontal size={15} /> {tr("Filtreler")}
            {extra > 0 && ` (${extra})`}
          </Button>
        </div>
        <div id="etkinlik-filtre" hidden={!more}>
          <Card className="grid grid-cols-1 items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={tr("Ortam")}>
              <select className="kb-input" value={f.mode} onChange={set("mode")}>
                <option value="">{tr("Tümü")}</option>
                <Options of={EVENT_MODES} />
              </select>
            </Field>
            <Field label={tr("Şu tarihten")}>
              <input type="date" className="kb-input" value={f.from} max={f.to || undefined} onChange={set("from")} />
            </Field>
            <Field label={tr("Şu tarihe kadar")}>
              <input type="date" className="kb-input" value={f.to} min={f.from || undefined} onChange={set("to")} />
            </Field>
            <Field label={tr("Sıralama")}>
              <select className="kb-input" value={f.sort} onChange={set("sort")}>
                <option value="date">{tr("Tarihi en yakın önce")}</option>
                <option value="popular">{tr("En çok katılımcı önce")}</option>
                <option value="new">{tr("Son eklenen önce")}</option>
              </select>
            </Field>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-2 lg:col-span-4">
              {check("seats", tr("Boş yeri olanlar"))}
              {check("bus", tr("Servisi olanlar"))}
              {filtered && clear}
            </div>
          </Card>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-mute mr-auto text-sm">
            {tr("{n} yaklaşan, {m} tamamlanan etkinlik", { n: upcoming.length, m: past.length })}
          </p>
          {active.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => downloadIcs(active, clubName, tr("KOSTÜ Etkinlikleri"))}>
              <CalendarPlus size={15} /> {tr("Yaklaşanları takvime ekle ({n})", { n: active.length })}
            </Button>
          )}
          <SubscribeButton />
        </div>
      </div>
      {mode === "calendar" ? (
        <EventCalendar events={events} onOpen={(e) => setOpened(e.id)} />
      ) : mode === "gallery" ? (
        <PosterGallery events={events} />
      ) : (
        <>
          {upcoming.length === 0 && (
            <EmptyState
              icon={<Clock size={22} />}
              title={filtered ? tr("Seçiminize uyan yaklaşan etkinlik yok") : tr("Yaklaşan etkinlik yok")}
              hint={filtered ? undefined : tr("Takvime abone olursanız yeni etkinlikler kendiliğinden takviminizde görünür.")}
              action={filtered ? clear : <SubscribeButton />}
            />
          )}
          <div className="space-y-5">
            {upcoming.map((e) => (
              <EventCard key={e.id} ev={e} />
            ))}
          </div>
          {past.length > 0 && (
            <>
              <h2 className="pt-4 text-xl font-bold text-ink">{tr("Tamamlanan etkinlikler")}</h2>
              <div className="space-y-5">
                {past.slice(0, size).map((e) => (
                  <EventCard key={e.id} ev={e} />
                ))}
              </div>
              {past.length > size && (
                <p className="text-center">
                  <Button variant="secondary" onClick={() => setSize(size + PAGE)}>
                    {tr("Daha fazla göster ({n})", { n: past.length - size })}
                  </Button>
                </p>
              )}
            </>
          )}
        </>
      )}
      {shown && (
        <Modal open onClose={() => setOpened(null)} size="xl" title={tr("Etkinlik ayrıntısı")}>
          <EventCard ev={shown} />
        </Modal>
      )}
    </div>
  );
}
