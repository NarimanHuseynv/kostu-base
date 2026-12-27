"use client";

import { useState } from "react";
import { Download, FileCheck2, Pencil } from "lucide-react";
import { api } from "../lib/api";
import { REPORT_STATUS, fmtDate, fmtDateTime, reportDue, reportState } from "../lib/constants";
import { downloadEventReport, exportXlsx } from "../lib/export";
import { fmtNum, tr } from "../lib/i18n";
import { parse, reportSchema } from "../lib/schemas";
import type { EventItem, EventReport } from "../lib/types";
import { errMsg, useApp } from "./ctx";
import { DecisionBar, useForm, type Ev } from "./forms";
import { Badge, Button, Card, Empty, ErrorBox, Facts, Field, Modal, Table } from "./ui";

// Etkinlik sonuç bildirimi (Yönerge m.7, EK-6): kulüp başkanlığı doldurur, SKS inceler, danışman okur.

const useReport = (id: number) => useApp().data.reports.find((r) => r.event_id === id);

/** Bildirimin durumu; süresi içindeyse son gün, geçtiyse gecikme yazar */
export function ReportBadge({ ev }: { ev: EventItem }) {
  const { data } = useApp();
  const report = useReport(ev.id);
  if (report) return <Badge tone={REPORT_STATUS[report.status].tone}>{tr("Sonuç bildirimi: {x}", { x: REPORT_STATUS[report.status].label })}</Badge>;
  const state = reportState(ev, data.reports);
  if (!state) return null;
  return (
    <Badge tone={state === "late" ? "rose" : "amber"}>
      {state === "late" ? tr("Sonuç bildirimi gecikti") : tr("Sonuç bildirimi için son gün: {date}", { date: fmtDate(reportDue(ev).toISOString()) })}
    </Badge>
  );
}

function PdfButton({ ev }: { ev: EventItem }) {
  const { notify } = useApp();
  return (
    <Button size="sm" variant="secondary" onClick={() => downloadEventReport(ev.id, ev.title).catch((e) => notify(errMsg(e), "error"))}>
      <Download size={14} /> PDF
    </Button>
  );
}

function ReportFacts({ r }: { r: EventReport }) {
  const { nameOf } = useApp();
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line text-sm text-soft">{r.summary}</p>
      <Facts
        rows={[
          [tr("Konuşmacılar ve eğitmenler"), r.speakers],
          [tr("İş birliği yapılan kurumlar"), r.partners],
          [tr("Katılımcı sayısı"), String(r.participant_count)],
          [tr("Verilen belge sayısı"), String(r.certificate_count)],
          [tr("Nakit gelir"), `${fmtNum(r.cash_income, 2)} TL`],
          [tr("Ayni gelir"), r.in_kind_income],
          [tr("Bildirimi veren"), `${nameOf(r.submitted_by)} · ${fmtDateTime(r.submitted_at)}`],
        ]}
      />
      {r.review_note && <p className="rounded-lg bg-wash px-3 py-2 text-sm text-soft">{tr("SKS notu: {x}", { x: r.review_note })}</p>}
    </div>
  );
}

const ReportDecision = ({ id }: { id: number }) => (
  <DecisionBar reject={false} approveLabel={tr("Bildirimi kabul et")} done={tr("Kararınız kaydedildi.")} onDecide={(d, n) => api.reviewReport(id, d, n)} />
);

/** canEdit: kulüp başkanı, yardımcısı veya SKS. Kabul edilen bildirim değişmez. */
export function ReportModal({ ev, canEdit, onClose }: { ev: EventItem; canEdit: boolean; onClose: () => void }) {
  const { isSks } = useApp();
  const report = useReport(ev.id);
  const [edit, setEdit] = useState(!report || report.status === "REVISION");
  const open = canEdit && report?.status !== "APPROVED";
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Sonuç bildirimi: {title}", { title: ev.title })}>
      {open && edit ? (
        <ReportForm ev={ev} report={report} onClose={onClose} />
      ) : report ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <ReportBadge ev={ev} />
            <PdfButton ev={ev} />
            {open && (
              <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>
                <Pencil size={14} /> {tr("Düzenle")}
              </Button>
            )}
          </div>
          <ReportFacts r={report} />
          {isSks && report.status === "SUBMITTED" && <ReportDecision id={ev.id} />}
        </div>
      ) : (
        <Empty>{tr("Sonuç bildirimi henüz verilmedi.")}</Empty>
      )}
    </Modal>
  );
}

function ReportForm({ ev, report, onClose }: { ev: EventItem; report?: EventReport; onClose: () => void }) {
  const { data } = useApp();
  const { busy, err, submit } = useForm();
  const attended = data.stats.find((s) => s.event_id === ev.id)?.attended_count ?? 0;
  const [f, setF] = useState({
    summary: report?.summary ?? "",
    speakers: report?.speakers ?? "",
    partners: report?.partners ?? "",
    participant_count: String(report?.participant_count ?? attended),
    certificate_count: String(report?.certificate_count ?? 0),
    cash_income: String(report?.cash_income ?? 0),
    in_kind_income: report?.in_kind_income ?? "",
  });
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
  const save = () =>
    api.saveReport(ev.id, parse(reportSchema, { ...f, participant_count: num(f.participant_count), certificate_count: num(f.certificate_count), cash_income: num(f.cash_income) }));
  return (
    <form className="space-y-3" onSubmit={submit(save, tr("Sonuç bildirimi SKS’ye iletildi."), onClose)}>
      <ErrorBox>{err}</ErrorBox>
      {report?.review_note && <p className="rounded-lg bg-vio-bg px-3 py-2 text-sm text-vio">{tr("Revizyon notu: {x}", { x: report.review_note })}</p>}
      <p className="text-mute text-sm">
        {tr("Son gün: {date}. Süresinde verilmeyen bildirim, kulübün yeni etkinlik taleplerini bekletir.", { date: fmtDate(reportDue(ev).toISOString()) })}
      </p>
      <Field label={tr("Etkinliğin içeriği ve sonucu")} required hint={tr("En az 20 karakter: ne yapıldı, amacına ulaştı mı?")}>
        <textarea className="kb-input min-h-28" value={f.summary} onChange={set("summary")} required minLength={20} />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tr("Konuşmacılar ve eğitmenler")}>
          <textarea className="kb-input" rows={2} value={f.speakers} onChange={set("speakers")} />
        </Field>
        <Field label={tr("İş birliği yapılan kurumlar")}>
          <textarea className="kb-input" rows={2} value={f.partners} onChange={set("partners")} />
        </Field>
        <Field label={tr("Katılımcı sayısı")} required hint={tr("QR yoklamada {n} kişi kayıtlı", { n: attended })}>
          <input type="number" min={0} className="kb-input" value={f.participant_count} onChange={set("participant_count")} required />
        </Field>
        <Field label={tr("Verilen belge sayısı")}>
          <input type="number" min={0} className="kb-input" value={f.certificate_count} onChange={set("certificate_count")} required />
        </Field>
        <Field label={tr("Nakit gelir (TL)")}>
          <input type="number" min={0} step="0.01" className="kb-input" value={f.cash_income} onChange={set("cash_income")} required />
        </Field>
        <Field label={tr("Ayni gelir")} hint={tr("Ürün veya hizmet desteği")}>
          <input className="kb-input" value={f.in_kind_income} onChange={set("in_kind_income")} />
        </Field>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {tr("SKS’ye gönder")}
      </Button>
    </form>
  );
}

/** SKS paneli: inceleme bekleyen, verilmeyen ve sonuçlanan bildirimler */
export function ReportsAdmin() {
  const { data } = useApp();
  const [open, setOpen] = useState<EventItem | null>(null);
  const eventOf = (id: number) => data.events.find((e) => e.id === id);
  const clubOf = (id: number) => data.clubs.find((c) => c.id === id)?.name ?? "";
  const waiting = data.reports.filter((r) => r.status === "SUBMITTED");
  const missing = data.events
    .map((e) => ({ e, state: reportState(e, data.reports) }))
    .filter((x) => x.state)
    .sort((a, b) => a.e.end_time.localeCompare(b.e.end_time));
  const settled = data.reports.filter((r) => r.status !== "SUBMITTED");
  const excel = () =>
    exportXlsx(tr("KOSTÜ Sonuç Bildirimleri"), [
      {
        name: tr("Bildirimler"),
        rows: [
          [
            tr("Etkinlik"),
            tr("Kulüp"),
            tr("Tarih"),
            tr("Durum"),
            tr("Katılımcı sayısı"),
            tr("Verilen belge sayısı"),
            tr("Nakit gelir"),
            tr("Ayni gelir"),
            tr("Konuşmacılar ve eğitmenler"),
            tr("İçerik"),
          ],
          ...data.reports.map((r) => {
            const e = eventOf(r.event_id);
            return [
              e?.title ?? "",
              e ? clubOf(e.club_id) : "",
              fmtDate(e?.start_time ?? null),
              REPORT_STATUS[r.status].label,
              r.participant_count,
              r.certificate_count,
              r.cash_income,
              r.in_kind_income ?? "",
              r.speakers ?? "",
              r.summary,
            ];
          }),
        ],
      },
      {
        name: tr("Verilmeyenler"),
        rows: [
          [tr("Etkinlik"), tr("Kulüp"), tr("Bitiş"), tr("Son gün"), tr("Durum")],
          ...missing.map(({ e, state }) => [
            e.title,
            clubOf(e.club_id),
            fmtDate(e.end_time),
            fmtDate(reportDue(e).toISOString()),
            state === "late" ? tr("Gecikti") : tr("Bekleniyor"),
          ]),
        ],
      },
    ]);
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-ink">{tr("İnceleme bekleyen bildirimler")}</h3>
          <Button size="sm" variant="secondary" onClick={excel}>
            <Download size={14} /> Excel
          </Button>
        </div>
        {waiting.length === 0 && <Empty>{tr("İnceleme bekleyen sonuç bildirimi yok.")}</Empty>}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {waiting.map((r) => {
            const e = eventOf(r.event_id);
            return (
              e && (
                <Card key={r.event_id} className="p-5">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-lg font-bold text-ink">{e.title}</p>
                      <p className="text-mute text-sm">
                        {clubOf(e.club_id)} · {fmtDate(e.start_time)}
                      </p>
                    </div>
                    <PdfButton ev={e} />
                  </div>
                  <ReportFacts r={r} />
                  <ReportDecision id={r.event_id} />
                </Card>
              )
            );
          })}
        </div>
      </section>
      <section>
        <h3 className="mb-2 text-lg font-bold text-ink">{tr("Bildirimi verilmeyen etkinlikler")}</h3>
        <Card className="p-2">
          <Table
            head={[tr("Etkinlik"), tr("Kulüp"), tr("Bitiş"), tr("Son gün"), tr("Durum")]}
            empty={tr("Bu dönem eksik bildirim yok.")}
            rows={missing.map(({ e, state }) => [
              e.id,
              <span key="t" className="font-medium text-ink">
                {e.title}
              </span>,
              clubOf(e.club_id),
              fmtDate(e.end_time),
              fmtDate(reportDue(e).toISOString()),
              <Badge key="s" tone={state === "late" ? "rose" : "amber"}>
                {state === "late" ? tr("Gecikti") : tr("Bekleniyor")}
              </Badge>,
            ])}
          />
        </Card>
      </section>
      <section>
        <h3 className="mb-2 text-lg font-bold text-ink">{tr("Sonuçlanan bildirimler")}</h3>
        <Card className="p-2">
          <Table
            head={[tr("Etkinlik"), tr("Kulüp"), tr("Tarih"), tr("Durum"), tr("Katılımcı sayısı"), tr("İşlem")]}
            empty={tr("Kayıt yok.")}
            rows={settled.map((r) => {
              const e = eventOf(r.event_id);
              return [
                r.event_id,
                <span key="t" className="font-medium text-ink">
                  {e?.title}
                </span>,
                e && clubOf(e.club_id),
                fmtDate(r.reviewed_at),
                <Badge key="s" tone={REPORT_STATUS[r.status].tone}>
                  {REPORT_STATUS[r.status].label}
                </Badge>,
                r.participant_count,
                e && (
                  <Button key="b" size="sm" variant="secondary" onClick={() => setOpen(e)}>
                    <FileCheck2 size={14} /> {tr("Ayrıntı")}
                  </Button>
                ),
              ];
            })}
          />
        </Card>
      </section>
      {open && <ReportModal ev={open} canEdit={false} onClose={() => setOpen(null)} />}
    </div>
  );
}
