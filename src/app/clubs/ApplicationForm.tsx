"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { istDay, withCurrent } from "../lib/constants";
import { applicationSchema, parse } from "../lib/schemas";
import { tr } from "../lib/i18n";
import type { Club } from "../lib/types";
import { useApp } from "../components/ctx";
import { Button, ErrorBox, Field, Modal, Options } from "../components/ui";
import { AdvisorSelect, FileInput, useForm } from "../components/forms";
import type { Ev } from "../components/forms";

export function ApplicationForm({ club, onClose }: { club?: Club; onClose: () => void }) {
  const { site } = useApp();
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    name: club?.name ?? "",
    category: club?.category ?? site.list_club_categories[0],
    faculty: club?.faculty ?? site.list_faculties[0],
    description: club?.description ?? "",
    vision: club?.vision ?? "",
    advisor_id: club?.advisor_id ?? "",
    document_url: club?.document_url ?? "",
    members: club?.founding_members.join(", ") ?? "",
  });
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const numbers = [...new Set(f.members.split(/[\s,;]+/).filter(Boolean))];
  // Yönerge m.5: en az 10 kurucu, başvuru ekim ve şubatta. Portal uyarır, kararı danışman ve SKS verir.
  const notes = [
    numbers.length + 1 < 10 && tr("Sizinle birlikte {n} kurucu yazdınız; yönerge en az 10 kurucu öğrenci ister.", { n: numbers.length + 1 }),
    !["02", "10"].includes(istDay(new Date()).slice(5, 7)) && tr("Kuruluş başvuruları ekim ve şubat aylarında alınır. Başvurunuz bir sonraki döneme bırakılabilir."),
  ].filter((x) => x !== false);
  const save = () =>
    api.saveApplication(
      club?.id ?? null,
      parse(applicationSchema, {
        name: f.name,
        category: f.category,
        faculty: f.faculty,
        description: f.description,
        vision: f.vision,
        advisor_id: f.advisor_id,
        document_url: f.document_url,
        founding_members: numbers,
      }),
    );
  return (
    <Modal open onClose={onClose} size="lg" title={club ? tr("Başvuruyu düzelt") : tr("Kulüp kuruluş başvurusu")}>
      <form className="space-y-3" onSubmit={submit(save, tr("Başvurunuz akademik danışman onayına gönderildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        {club?.review_note && <p className="rounded-lg bg-vio-bg px-3 py-2 text-sm text-vio">{tr("Revizyon notu: {x}", { x: club.review_note })}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Kulüp adı")} required>
            <input className="kb-input" value={f.name} onChange={set("name")} required />
          </Field>
          <Field label={tr("Kategori")} required>
            <select className="kb-input" value={f.category} onChange={set("category")}>
              <Options of={withCurrent(site.list_club_categories, club?.category)} />
            </select>
          </Field>
          <Field label={tr("Fakülte")} required>
            <select className="kb-input" value={f.faculty} onChange={set("faculty")}>
              <Options of={withCurrent(site.list_faculties, club?.faculty)} />
            </select>
          </Field>
          <AdvisorSelect value={f.advisor_id} onChange={set("advisor_id")} />
        </div>
        <Field label={tr("Açıklama")} required>
          <textarea className="kb-input" rows={3} value={f.description} onChange={set("description")} required />
        </Field>
        <Field label={tr("Vizyon")} required>
          <textarea className="kb-input" rows={3} value={f.vision} onChange={set("vision")} required />
        </Field>
        <Field
          label={tr("Kurucu yönetim listesi")}
          required
          hint={tr("Öğrenci numaralarını virgülle ayırın; ilk kişi başkan yardımcısı olur. Portala kayıtlı olmayanlar kayıt oldukları anda kadroya eklenir.")}
        >
          <textarea className="kb-input" rows={2} value={f.members} onChange={set("members")} required />
        </Field>
        <p className="text-sm">
          <a href={site.link_directive} target="_blank" rel="noreferrer" className="kb-ring rounded text-link hover:underline">
            {tr("Öğrenci kulüpleri yönergesi (kocaelisaglik.edu.tr)")}
          </a>
        </p>
        <FileInput bucket="club-documents" label={tr("Kulüp tüzüğü")} required value={f.document_url || null} onChange={(v) => setF((p) => ({ ...p, document_url: v }))} />
        {notes.length > 0 && (
          <ul className="space-y-1.5 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">
            {notes.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Başvuruyu gönder")}
        </Button>
      </form>
    </Modal>
  );
}
