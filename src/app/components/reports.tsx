"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { academicTerm, eventIsOver, fmtDate, fmtTime, termLabel, termsOf } from "../lib/constants";
import { downloadActivityReport, exportXlsx } from "../lib/export";
import { errMsg, useApp } from "./ctx";
import { Button, Card, Options } from "./ui";
import { tr, trx } from "../lib/i18n";

/** FG-16: döneme ve isteğe bağlı olarak kulübe göre faaliyet karnesi (PDF ve Excel) */
export function ReportBar({ clubId }: { clubId?: number }) {
  const { data, notify } = useApp();
  const approved = data.events.filter((e) => e.status === "APPROVED");
  const [term, setTerm] = useState(() => academicTerm());
  const [club, setClub] = useState(clubId ? String(clubId) : "");
  const [busy, setBusy] = useState(false);

  async function pdf() {
    setBusy(true);
    try {
      await downloadActivityReport(term, club ? Number(club) : undefined);
      notify(tr("Faaliyet karnesi indirildi."));
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  }

  function excel() {
    const events = approved.filter((e) => (!club || e.club_id === Number(club)) && (term === "all" || academicTerm(new Date(e.start_time)) === term));
    const st = (id: number) => data.stats.find((s) => s.event_id === id);
    const name = (id: number) => data.clubs.find((c) => c.id === id)?.name ?? tr("Pasif kulüp");
    const clubs = data.clubs.filter((c) => (!club || c.id === Number(club)) && (c.status === "ACTIVE" || events.some((e) => e.club_id === c.id)));
    exportXlsx(tr("KOSTÜ Faaliyet Raporu {x}", { x: term === "all" ? tr("Tüm dönemler") : termLabel(term) }), [
      {
        name: tr("Kulüpler"),
        rows: [
          [tr("Kulüp"), tr("Danışman"), tr("Etkinlik"), tr("Asil katılımcı"), tr("Yoklama"), tr("Aktif üye")],
          ...clubs.map((c) => {
            const evs = events.filter((e) => e.club_id === c.id);
            return [
              c.name,
              c.advisor_name ?? "",
              evs.length,
              evs.reduce((a, e) => a + (st(e.id)?.confirmed_count ?? 0), 0),
              evs.reduce((a, e) => a + (st(e.id)?.attended_count ?? 0), 0),
              data.members.filter((m) => m.club_id === c.id && m.status === "ACTIVE").length,
            ];
          }),
        ],
      },
      {
        name: tr("Etkinlikler"),
        rows: [
          [tr("Tarih"), tr("Saat"), tr("Etkinlik"), tr("Kulüp"), tr("Tür"), tr("Yer"), tr("Kontenjan"), tr("Asil"), tr("Yedek"), tr("Yoklama"), tr("Durum")],
          ...events.map((e) => [
            fmtDate(e.start_time),
            fmtTime(e.start_time),
            e.title,
            name(e.club_id),
            trx(e.category),
            e.location ?? "",
            e.quota,
            st(e.id)?.confirmed_count ?? 0,
            st(e.id)?.waitlist_count ?? 0,
            st(e.id)?.attended_count ?? 0,
            eventIsOver(e) ? tr("Tamamlandı") : tr("Planlandı"),
          ]),
        ],
      },
    ]);
  }

  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      <p className="mr-auto font-semibold text-ink">{tr("Faaliyet karnesi")}</p>
      <select aria-label={tr("Akademik dönem")} className="kb-input !w-auto max-w-full" value={term} onChange={(e) => setTerm(e.target.value)}>
        <Options of={termsOf(approved.map((e) => e.start_time))} text={termLabel} />
        <option value="all">{tr("Tüm dönemler")}</option>
      </select>
      {!clubId && (
        <select aria-label={tr("Rapor kulübü")} className="kb-input !w-auto max-w-full" value={club} onChange={(e) => setClub(e.target.value)}>
          <option value="">{tr("Tüm kulüpler")}</option>
          {data.clubs
            .filter((c) => c.status === "ACTIVE" || c.status === "CLOSED")
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      )}
      <Button variant="secondary" disabled={busy} onClick={pdf}>
        <Download size={15} /> {busy ? tr("Hazırlanıyor…") : "PDF"}
      </Button>
      <Button variant="secondary" onClick={excel}>
        <Download size={15} /> Excel
      </Button>
    </Card>
  );
}
