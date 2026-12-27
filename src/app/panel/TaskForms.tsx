"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { eventIsOver, istDay } from "../lib/constants";
import { parse, taskSchema } from "../lib/schemas";
import { tr } from "../lib/i18n";
import type { RosterRow, Task } from "../lib/types";
import { useApp } from "../components/ctx";
import { Button, ErrorBox, Field, Modal } from "../components/ui";
import { FileInput, useForm } from "../components/forms";
import type { Ev } from "../components/forms";

/** save_task ile aynı kural: komitenin aktif üyeleri, kulüp başkanı ve yardımcısı */
export const assignable = (roster: RosterRow[], committeeId: number | null) =>
  roster.filter((r) => r.status === "ACTIVE" && (!committeeId || r.committee_id === committeeId || r.role === "president" || r.role === "vice_president"));

export function TaskForm({
  clubId,
  task,
  eventId,
  roster,
  committeeIds,
  onClose,
}: {
  clubId: number;
  task?: Task;
  /** Yeni görevin bağlanacağı etkinlik */ eventId?: number;
  roster: RosterRow[];
  /** null = kulüp yönetimi: tüm komiteler */ committeeIds: number[] | null;
  onClose: () => void;
}) {
  const { data } = useApp();
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    title: task?.title ?? "",
    description: task?.description ?? "",
    committee_id: task ? String(task.committee_id ?? "") : String(committeeIds?.[0] ?? ""),
    event_id: String((task ? task.event_id : eventId) ?? ""),
    assignee_id: task?.assignee_id ?? "",
    due_date: task?.due_date ?? "",
  });
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const committees = data.committees.filter((c) => c.club_id === clubId && (!committeeIds || committeeIds.includes(c.id)));
  const people = assignable(roster, Number(f.committee_id) || null);
  const linked = data.events.find((e) => e.id === Number(f.event_id));
  const save = () =>
    api.saveTask(
      task?.id ?? null,
      clubId,
      parse(taskSchema, {
        title: f.title,
        description: f.description,
        due_date: f.due_date,
        committee_id: f.committee_id ? Number(f.committee_id) : null,
        event_id: f.event_id ? Number(f.event_id) : null,
        assignee_id: f.assignee_id || null,
      }),
    );
  return (
    <Modal open onClose={onClose} title={task ? tr("Görevi düzenle") : tr("Görev ekle")}>
      <form className="space-y-3" onSubmit={submit(save, tr("Görev kaydedildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Görev başlığı")} required>
          <input className="kb-input" value={f.title} onChange={set("title")} required />
        </Field>
        <Field label={tr("Açıklama")}>
          <textarea className="kb-input" rows={3} value={f.description} onChange={set("description")} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tr("Komite")}>
            <select className="kb-input" value={f.committee_id} onChange={(e) => setF((p) => ({ ...p, committee_id: e.target.value, assignee_id: "" }))}>
              {!committeeIds && <option value="">{tr("Tüm kulüp")}</option>}
              {committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Sorumlu")}>
            <select className="kb-input" value={f.assignee_id} onChange={set("assignee_id")}>
              <option value="">{tr("Atanmamış")}</option>
              {people.map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Etkinlik")}>
            <select className="kb-input" value={f.event_id} onChange={set("event_id")}>
              <option value="">{tr("Etkinliğe bağlı değil")}</option>
              {data.events
                .filter((e) => e.club_id === clubId && (e.id === task?.event_id || (e.status !== "CANCELLED" && e.status !== "REJECTED" && !eventIsOver(e))))
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={tr("Son tarih")} hint={linked ? tr("En geç etkinlik günü") : undefined}>
            <input
              type="date"
              className="kb-input"
              min={task?.due_date && task.due_date < istDay(new Date()) ? task.due_date : istDay(new Date())}
              max={linked && istDay(linked.start_time)}
              value={f.due_date}
              onChange={set("due_date")}
            />
          </Field>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

export function SubmitTaskForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [note, setNote] = useState("");
  const [path, setPath] = useState<string | null>(null);
  return (
    <Modal open onClose={onClose} title={tr("Görevi teslim et")} size="sm">
      <form className="space-y-3" onSubmit={submit(() => api.submitTask(task.id, note, path), tr("Görev teslim edildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="font-semibold text-ink">{task.title}</p>
        <Field label={tr("Teslim notu")}>
          <textarea className="kb-input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <FileInput bucket="task-files" label={tr("Dosya")} value={path} onChange={setPath} />
        <Button type="submit" className="w-full" disabled={busy || (!note.trim() && !path)}>
          {tr("Görevi teslim et")}
        </Button>
      </form>
    </Modal>
  );
}
