"use client";

import { useState } from "react";
import { BookOpenCheck, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { today } from "../lib/compliance";
import { MEETING_KINDS, fmtDate } from "../lib/constants";
import { exportXlsx } from "../lib/export";
import { tr } from "../lib/i18n";
import { meetingSchema, parse } from "../lib/schemas";
import type { Club, ClubMeeting, MeetingKind } from "../lib/types";
import { useAct, useApp } from "../components/ctx";
import { useForm, type Ev } from "../components/forms";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Modal } from "../components/ui";

const KINDS = Object.keys(MEETING_KINDS) as MeetingKind[];

/** Karar defteri (Yönerge m.20): başkan ve yardımcısı yazar, kadro ve danışman okur */
export function Meetings({ club, lead }: { club: Club; lead: boolean }) {
  const { data, confirmAsync } = useApp();
  const { busy, run } = useAct();
  const [form, setForm] = useState<{ m?: ClubMeeting } | null>(null);
  const [kind, setKind] = useState("");
  const all = data.meetings.filter((m) => m.club_id === club.id).sort((a, b) => b.held_on.localeCompare(a.held_on) || b.id - a.id);
  const list = all.filter((m) => !kind || m.kind === kind);
  async function del(m: ClubMeeting) {
    if (
      await confirmAsync({
        title: tr("Toplantıyı sil"),
        body: tr("{date} tarihli toplantı karar defterinden silinecek; işlem denetim kaydına yazılır.", { date: fmtDate(m.held_on) }),
        confirmText: tr("Sil"),
        danger: true,
      })
    )
      await run(() => api.deleteMeeting(m.id), tr("Toplantı silindi."));
  }
  const add = lead && (
    <Button onClick={() => setForm({})}>
      <Plus size={15} /> {tr("Toplantı ekle")}
    </Button>
  );
  return (
    <div className="space-y-4">
      <p className="text-mute text-sm">{tr("Yönergeye göre her dönem en az iki yönetim kurulu toplantısı, her öğretim yılı bir olağan genel kurul yapılır.")}</p>
      {all.length === 0 ? (
        <EmptyState icon={<BookOpenCheck size={22} />} title={tr("Karar defteri boş")} hint={tr("Toplantı tarihini, katılanı ve alınan kararları buraya yazın.")} action={add} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <select aria-label={tr("Toplantı türü")} className="kb-input !w-auto max-w-full" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">{tr("Tüm toplantılar")}</option>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {MEETING_KINDS[k]}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              onClick={() =>
                exportXlsx(tr("{name} Karar Defteri", { name: club.name }), [
                  {
                    name: tr("Karar defteri"),
                    rows: [
                      [tr("Tarih"), tr("Tür"), tr("Katılan"), tr("Kararlar")],
                      ...list.map((m) => [fmtDate(m.held_on), MEETING_KINDS[m.kind], m.attendee_count ?? "", m.decisions]),
                    ],
                  },
                ])
              }
            >
              <Download size={15} /> Excel
            </Button>
            <span className="ml-auto">{add}</span>
          </div>
          <ul className="space-y-3">
            {list.map((m) => (
              <li key={m.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{fmtDate(m.held_on)}</p>
                    <Badge tone={m.kind === "general" ? "sky" : m.kind === "audit" ? "violet" : "zinc"}>{MEETING_KINDS[m.kind]}</Badge>
                    {m.attendee_count !== null && <span className="text-mute text-sm">{tr("{n} kişi katıldı", { n: m.attendee_count })}</span>}
                    {lead && (
                      <span className="ml-auto flex">
                        <Button size="sm" variant="ghost" aria-label={tr("{x} düzenle", { x: fmtDate(m.held_on) })} onClick={() => setForm({ m })}>
                          <Pencil size={14} />
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} aria-label={tr("{name} sil", { name: fmtDate(m.held_on) })} onClick={() => del(m)}>
                          <Trash2 size={14} />
                        </Button>
                      </span>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-soft">{m.decisions}</p>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
      {form && <MeetingForm clubId={club.id} meeting={form.m} onClose={() => setForm(null)} />}
    </div>
  );
}

function MeetingForm({ clubId, meeting, onClose }: { clubId: number; meeting?: ClubMeeting; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    kind: meeting?.kind ?? "board",
    held_on: meeting?.held_on ?? today(),
    attendee_count: String(meeting?.attendee_count ?? ""),
    decisions: meeting?.decisions ?? "",
  });
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = () => api.saveMeeting(meeting?.id ?? null, clubId, parse(meetingSchema, { ...f, attendee_count: f.attendee_count ? Number(f.attendee_count) : null }));
  return (
    <Modal open onClose={onClose} title={meeting ? tr("Toplantıyı düzenle") : tr("Toplantı ekle")}>
      <form className="space-y-3" onSubmit={submit(save, tr("Karar defteri güncellendi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={tr("Toplantı türü")} required>
            <select className="kb-input" value={f.kind} onChange={set("kind")}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {MEETING_KINDS[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Tarih")} required>
            <input type="date" className="kb-input" max={today()} value={f.held_on} onChange={set("held_on")} required />
          </Field>
          <Field label={tr("Katılan sayısı")}>
            <input type="number" min={0} className="kb-input" value={f.attendee_count} onChange={set("attendee_count")} />
          </Field>
        </div>
        <Field label={tr("Gündem ve alınan kararlar")} required>
          <textarea className="kb-input min-h-32" value={f.decisions} onChange={set("decisions")} required minLength={10} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}
