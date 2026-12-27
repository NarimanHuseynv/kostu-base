"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { api } from "../lib/api";
import { CLASS_LEVELS, CLUB_ROLE_LABELS, GLOBAL_ROLE_LABELS, REG_STATUS, classLabel, eventIsOver, eventPath, fmtDate, isCalledOff, withCurrent } from "../lib/constants";
import { downloadIcs } from "../lib/export";
import { tr } from "../lib/i18n";
import { Guard } from "../components/AppShell";
import { useApp } from "../components/ctx";
import { Badge, Button, Card, ErrorBox, Field, Options, SectionTitle, Table } from "../components/ui";
import { CertificateButton } from "../events/EventCard";
import { CloseAccount, DataCard, PushCard, SecurityCard } from "./account";
import { DepartmentInput, useCancelRsvp, useForm } from "../components/forms";

export function MePage() {
  return (
    <Guard need="Kayıtlarınızı görmek için giriş yapın." allow={(a) => !!a.profile}>
      <Me />
    </Guard>
  );
}

function Me() {
  const app = useApp();
  const { data } = app;
  const p = app.profile!;
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    full_name: p.full_name,
    student_no: p.student_no ?? "",
    faculty: p.faculty ?? "",
    department: p.department ?? "",
    class_level: p.class_level ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const { cancel, busy: cancelling } = useCancelRsvp();
  const student = p.global_role === "student";
  const coming = data.events.filter(
    (e) => e.status === "APPROVED" && new Date(e.start_time) > new Date() && data.registrations.some((r) => r.event_id === e.id && r.user_id === p.id && r.status === "CONFIRMED"),
  );
  const regs = data.registrations.filter((r) => r.user_id === p.id).reverse();
  const clubs = data.members.filter((m) => m.user_id === p.id && m.status !== "REMOVED");
  return (
    <div className="space-y-8">
      <SectionTitle page title={p.full_name} subtitle={`${p.email} · ${GLOBAL_ROLE_LABELS[p.global_role]}`} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {(student || regs.length > 0) && (
            <Card className="p-2">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <h3 className="text-lg font-bold text-ink">{tr("Etkinlik kayıtlarım")}</h3>
                {coming.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => downloadIcs(coming, (id) => data.clubs.find((c) => c.id === id)?.name ?? "", tr("KOSTÜ Etkinlik Takvimim"))}>
                    <CalendarPlus size={14} /> {tr("Takvime ekle ({n})", { n: coming.length })}
                  </Button>
                )}
              </div>
              <Table
                head={[tr("Etkinlik"), tr("Tarih"), tr("Durum"), tr("Yoklama"), ""]}
                empty={tr("Henüz bir etkinliğe kaydolmadınız.")}
                to={["/events", tr("Etkinlik takvimi")]}
                rows={regs.map((r) => {
                  const e = data.events.find((x) => x.id === r.event_id);
                  return [
                    r.id,
                    e ? (
                      <Link key="t" href={eventPath(e.id)} className="kb-ring rounded font-medium text-ink hover:underline">
                        {e.title}
                      </Link>
                    ) : (
                      tr("Etkinlik")
                    ),
                    fmtDate(e?.start_time ?? null),
                    e && isCalledOff(e) ? (
                      <Badge key="b" tone="rose">
                        {tr("Etkinlik iptal edildi")}
                      </Badge>
                    ) : (
                      <Badge key="b" tone={REG_STATUS[r.status].tone}>
                        {REG_STATUS[r.status].label}
                      </Badge>
                    ),
                    r.attended ? tr("Verildi") : "—",
                    e && r.attended && eventIsOver(e) && !isCalledOff(e) ? (
                      <span key="f" className="flex flex-wrap gap-1.5">
                        <Button size="sm" onClick={() => app.openFeedback(e.id)}>
                          {data.feedback.some((x) => x.event_id === e.id && x.user_id === p.id) ? tr("Değerlendirmeyi düzenle") : tr("Değerlendir")}
                        </Button>
                        <CertificateButton ev={e} />
                      </span>
                    ) : e && r.status !== "CANCELLED" && !isCalledOff(e) && new Date(e.start_time) > new Date() ? (
                      <Button key="x" size="sm" variant="ghost" className="!text-bad" disabled={cancelling} onClick={() => cancel(e.id)}>
                        {tr("Kaydı iptal et")}
                      </Button>
                    ) : (
                      ""
                    ),
                  ];
                })}
              />
            </Card>
          )}
          {student && (
            <Card className="p-2">
              <h3 className="p-3 text-lg font-bold text-ink">{tr("Kulüplerim")}</h3>
              <Table
                head={[tr("Kulüp"), tr("Rol"), tr("Durum"), ""]}
                empty={tr("Bir kulübe üye değilsiniz.")}
                to={["/clubs", tr("Kulüpleri incele")]}
                rows={clubs.map((m) => [
                  m.id,
                  data.clubs.find((c) => c.id === m.club_id)?.name ?? tr("Pasif kulüp"),
                  CLUB_ROLE_LABELS[m.role],
                  m.status === "ACTIVE" ? tr("Aktif") : tr("Onay bekliyor"),
                  <Button key="o" size="sm" variant="secondary" onClick={() => app.openClub(m.club_id)}>
                    {tr("Aç")}
                  </Button>,
                ])}
              />
            </Card>
          )}
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="mb-3 text-lg font-bold text-ink">{tr("Profil bilgilerim")}</h3>
            <form
              className="space-y-3"
              onSubmit={submit(
                () => api.saveProfile(f),
                tr("Profiliniz güncellendi."),
                () => undefined,
              )}
            >
              <ErrorBox>{err}</ErrorBox>
              <Field label={tr("Ad soyad")} required>
                <input className="kb-input" value={f.full_name} onChange={set("full_name")} required />
              </Field>
              {student && (
                <Field label={tr("Öğrenci numarası")} required>
                  <input className="kb-input" value={f.student_no} onChange={set("student_no")} disabled={!!p.student_no} required />
                </Field>
              )}
              <Field label={tr("Fakülte")} required={student}>
                <select className="kb-input" required={student} value={f.faculty} onChange={set("faculty")}>
                  <option value="">{tr("Seçin")}</option>
                  <Options of={withCurrent(app.site.list_faculties, p.faculty)} />
                </select>
              </Field>
              <Field label={tr("Bölüm")} required={student}>
                <DepartmentInput faculty={f.faculty} value={f.department} onChange={set("department")} required={student} />
              </Field>
              {student && (
                <Field label={tr("Sınıf")} required>
                  <select className="kb-input" required value={f.class_level} onChange={set("class_level")}>
                    <option value="">{tr("Seçin")}</option>
                    <Options of={withCurrent(CLASS_LEVELS, p.class_level)} text={classLabel} />
                  </select>
                </Field>
              )}
              <Button type="submit" disabled={busy}>
                {tr("Kaydet")}
              </Button>
            </form>
          </Card>
          <PushCard />
          <SecurityCard />
          <DataCard />
          {student && <CloseAccount />}
        </div>
      </div>
    </div>
  );
}
