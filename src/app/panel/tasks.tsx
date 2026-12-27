"use client";

import { useState } from "react";
import { ArrowLeft, Download, ImageIcon, Plus, Search, Trash2 } from "lucide-react";
import { api, downloadDocument, fileNameOf, signedUrl } from "../lib/api";
import { TASK_STATUS, eventIsOver, eventState, fmtDate, fmtDateTime, fmtRange, istDay } from "../lib/constants";
import { tr } from "../lib/i18n";
import type { RosterRow, Task, TaskStatus } from "../lib/types";
import { errMsg, useAct, useApp } from "../components/ctx";
import { Badge, Button, Card, Lightbox, Table, scroller } from "../components/ui";
import { DocButton } from "../components/forms";
import { SubmitTaskForm, TaskForm, assignable } from "./TaskForms";

const COLUMNS: TaskStatus[] = ["TODO", "IN_PROGRESS", "SUBMITTED", "DONE"];
type Filter = "all" | "open" | "unassigned" | "delivered" | "mine";

/** Teslim dosyası: görsel pencerede, PDF ve metin yeni sekmede açılır; hepsi özgün adıyla indirilir */
function TaskFile({ task }: { task: Task }) {
  const { notify } = useApp();
  const [src, setSrc] = useState<string | null>(null);
  const path = task.submission_path;
  if (!path) return null;
  const bucket = task.submission_bucket ?? "club-documents";
  const fail = (e: unknown) => notify(errMsg(e), "error");
  const download = (
    <Button size="sm" variant="ghost" aria-label={tr("{x} indir", { x: fileNameOf(path) })} onClick={() => downloadDocument(path, bucket).catch(fail)}>
      <Download size={14} /> {tr("İndir")}
    </Button>
  );
  return (
    <span className="flex flex-wrap gap-1.5">
      {/\.(jpe?g|png|webp)$/i.test(path) && (
        <Button variant="secondary" size="sm" onClick={() => signedUrl(path, bucket).then(setSrc).catch(fail)}>
          <ImageIcon size={14} /> {tr("Görseli önizle")}
        </Button>
      )}
      {/\.(pdf|txt)$/i.test(path) && <DocButton path={path} bucket={bucket} label={tr("Teslim dosyası")} />}
      {download}
      {src && <Lightbox images={[{ src, alt: tr("{title} teslim görseli", { title: task.title }) }]} start={0} footer={download} onClose={() => setSrc(null)} />}
    </span>
  );
}

/** Satırdan sorumlu atama. Seçim tek başına kaydetmez: ok tuşlarıyla gezerken herkese bildirim gitmesin. */
function Assign({ task, roster }: { task: Task; roster: RosterRow[] }) {
  const { nameOf } = useApp();
  const { busy, run } = useAct();
  const now = task.assignee_id ?? "";
  const [who, setWho] = useState(now);
  const people = assignable(roster, task.committee_id);
  const save = () =>
    api.saveTask(task.id, task.club_id, {
      title: task.title,
      description: task.description ?? "",
      committee_id: task.committee_id,
      event_id: task.event_id,
      assignee_id: who || null,
      due_date: task.due_date ?? "",
    });
  return (
    <span className="flex items-center gap-1.5">
      <select aria-label={tr("{title} sorumlusu", { title: task.title })} className="kb-input !w-44 min-w-0 !py-1.5" value={who} onChange={(e) => setWho(e.target.value)}>
        <option value="">{tr("Atanmamış")}</option>
        {now && !people.some((p) => p.user_id === now) && <option value={now}>{nameOf(now)}</option>}
        {people.map((p) => (
          <option key={p.user_id} value={p.user_id}>
            {p.full_name}
          </option>
        ))}
      </select>
      {who !== now && (
        <Button size="sm" disabled={busy} onClick={() => run(save, tr("Görev kaydedildi."))}>
          {tr("Ata")}
        </Button>
      )}
    </span>
  );
}

export function TaskBoard({
  clubId,
  roster,
  lead,
  event,
  onEvent,
  onCalendar,
}: {
  clubId: number;
  roster: RosterRow[];
  lead: boolean;
  /** "" bütün etkinlikler, "none" etkinliğe bağlı olmayanlar, yoksa etkinlik numarası */ event: string;
  onEvent: (v: string) => void;
  onCalendar: () => void;
}) {
  const app = useApp();
  const { busy, run } = useAct();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"board" | "table">("board");
  const [edit, setEdit] = useState<{ task?: Task } | null>(null);
  const [submitting, setSubmitting] = useState<Task | null>(null);
  const me = app.profile?.id;
  const today = istDay(new Date());
  const headed = app.data.committees.filter((c) => c.club_id === clubId && c.head_id === me).map((c) => c.id);
  const assigner = lead || headed.length > 0;
  const lc = (s: string | null) => (s ?? "").toLocaleLowerCase("tr");
  const all = app.data.tasks.filter((t) => t.club_id === clubId);
  const scoped = all.filter(
    (t) =>
      (!event || (event === "none" ? !t.event_id : t.event_id === Number(event))) &&
      [t.title, t.description, t.assignee_id && app.nameOf(t.assignee_id)].some((s) => lc(s || "").includes(lc(q))),
  );
  const isOpen = (t: Task) => t.status === "TODO" || t.status === "IN_PROGRESS";
  const pick: Record<Filter, (t: Task) => boolean> = {
    all: () => true,
    open: isOpen,
    unassigned: (t) => !t.assignee_id && isOpen(t),
    delivered: (t) => !isOpen(t),
    mine: (t) => t.assignee_id === me,
  };
  const list = scoped.filter(pick[filter]);
  const canEdit = (t: Task) => lead || (t.committee_id !== null && headed.includes(t.committee_id));
  const eventName = (t: Task) => app.data.events.find((e) => e.id === t.event_id)?.title;
  const comName = (t: Task) => app.data.committees.find((c) => c.id === t.committee_id)?.name ?? tr("Tüm kulüp");
  const events = app.data.events.filter((e) => e.club_id === clubId && ((e.status !== "REJECTED" && e.status !== "CANCELLED") || all.some((t) => t.event_id === e.id)));
  const late = (t: Task) => !!t.due_date && t.due_date < today && isOpen(t);
  const ev = events.find((e) => e.id === Number(event));
  const closed = !!ev && (eventIsOver(ev) || ev.status === "REJECTED" || ev.status === "CANCELLED"); // save_task ile aynı kural
  const files = ev ? all.filter((t) => t.event_id === ev.id && t.submission_path) : [];

  async function del(t: Task) {
    if (
      await app.confirmAsync({
        title: tr("Görevi sil"),
        body: tr("“{title}” kalıcı olarak silinecek. Bu işlem geri alınamaz.", { title: t.title }),
        confirmText: tr("Sil"),
        danger: true,
      })
    )
      await run(() => api.deleteTask(t.id), tr("Görev silindi."));
  }

  const actions = (t: Task) => (
    <div className="flex flex-wrap gap-1.5">
      {t.assignee_id === me && t.status === "TODO" && (
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => api.setTaskStatus(t.id, "IN_PROGRESS"))}>
          {tr("Başla")}
        </Button>
      )}
      {t.assignee_id === me && isOpen(t) && (
        <Button size="sm" disabled={busy} onClick={() => setSubmitting(t)}>
          {tr("Görevi teslim et")}
        </Button>
      )}
      {canEdit(t) && t.status === "SUBMITTED" && (
        <Button size="sm" disabled={busy} onClick={() => run(() => api.setTaskStatus(t.id, "DONE"), tr("Görev tamamlandı."))}>
          {tr("Tamamla")}
        </Button>
      )}
      {canEdit(t) && t.status === "SUBMITTED" && (
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => api.setTaskStatus(t.id, "IN_PROGRESS"), tr("Görev geri gönderildi."))}>
          {tr("Geri gönder")}
        </Button>
      )}
      {canEdit(t) && t.status !== "DONE" && (
        <Button size="sm" variant="ghost" onClick={() => setEdit({ task: t })}>
          {tr("Düzenle")}
        </Button>
      )}
      {canEdit(t) && (
        <Button size="sm" variant="ghost" className="!text-bad" disabled={busy} aria-label={tr("{title} görevini sil", { title: t.title })} onClick={() => del(t)}>
          <Trash2 size={14} />
        </Button>
      )}
    </div>
  );
  const owner = (t: Task) => (t.assignee_id ? app.nameOf(t.assignee_id) : tr("Atanmamış"));
  const assign = (t: Task) => <Assign key={`${t.id}-${t.assignee_id}`} task={t} roster={roster} />;
  const due = (t: Task) =>
    t.due_date && <span className={late(t) ? "font-semibold text-bad" : ""}>{late(t) ? tr("{date} (gecikti)", { date: fmtDate(t.due_date) }) : fmtDate(t.due_date)}</span>;
  const cards = (
    [
      ["all", tr("Toplam görev")],
      ["open", tr("Bekleyen")],
      ["unassigned", tr("Üye ataması bekleyen")],
      ["delivered", tr("Teslim edilen")],
      ["mine", tr("Bana atanan")],
    ] as const
  ).filter(([k]) => k !== "unassigned" || assigner);

  return (
    <div className="space-y-4">
      {ev && (
        <Card className={`grid grid-cols-1 gap-5 p-4 ${files.length > 0 ? "lg:grid-cols-2" : ""}`}>
          <div>
            <Button size="sm" variant="ghost" className="-ml-2 mb-1" onClick={onCalendar}>
              <ArrowLeft size={15} /> {tr("Takvime dön")}
            </Button>
            <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
              <span className="min-w-0">{ev.title}</span> <Badge tone={eventState(ev).tone}>{eventState(ev).label}</Badge>
            </h3>
            <p className="text-mute text-sm">
              {fmtRange(ev.start_time, ev.end_time)}, {ev.location}
            </p>
            {closed && <p className="mt-2 text-sm text-soft">{tr("Bu etkinliğe yeni görev eklenemez; açık görevler teslim edilebilir.")}</p>}
          </div>
          {files.length > 0 && (
            <section>
              <h4 className="text-sm font-bold text-ink">
                {tr("Yüklenen belgeler")} ({files.length})
              </h4>
              <ul ref={scroller} className="kb-ring mt-1 max-h-56 divide-y divide-line overflow-y-auto rounded text-sm">
                {files.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block break-all font-medium text-ink">{fileNameOf(t.submission_path!)}</span>
                      <span className="text-mute text-xs">{[t.title, owner(t), t.submitted_at && fmtDateTime(t.submitted_at)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <TaskFile task={t} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Card>
      )}
      <div role="group" aria-label={tr("Görev filtresi")} className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${assigner ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        {cards.map(([k, l]) => (
          <button
            key={k}
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`kb-ring kb-card p-3 text-left transition ${filter === k ? "!border-link !bg-pick" : "hover:bg-wash"}`}
          >
            <span className="block text-2xl font-bold tabular-nums text-ink">{scoped.filter(pick[k]).length}</span>
            <span className="block text-sm text-soft">{l}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-52 flex-1">
          <Search size={16} className="absolute left-3 top-3 text-mute" />
          <span className="sr-only">{tr("Görev ara")}</span>
          <input type="search" className="kb-input !pl-9" placeholder={tr("Görev veya sorumlu ara")} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select aria-label={tr("Etkinlik")} className="kb-input !w-auto max-w-full" value={event} onChange={(e) => onEvent(e.target.value)}>
          <option value="">{tr("Tüm etkinlikler")}</option>
          <option value="none">{tr("Etkinliğe bağlı değil")}</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
        <select aria-label={tr("Görünüm")} className="kb-input !w-auto max-w-full" value={view} onChange={(e) => setView(e.target.value as typeof view)}>
          <option value="board">{tr("Pano")}</option>
          <option value="table">{tr("Tablo")}</option>
        </select>
        {assigner && !closed && (
          <Button onClick={() => setEdit({})}>
            <Plus size={15} /> {tr("Görev ekle")}
          </Button>
        )}
      </div>
      {view === "table" ? (
        <Card className="p-2">
          <Table
            head={[tr("Görev"), ...(ev ? [] : [tr("Etkinlik")]), tr("Komite"), tr("Sorumlu"), tr("Son tarih"), tr("Durum"), tr("Teslim edilen"), tr("İşlem")]}
            empty={tr("Eşleşen görev yok.")}
            rows={list.map((t) => [
              t.id,
              <span key="t" className="font-medium text-ink">
                {t.title}
              </span>,
              ...(ev ? [] : [eventName(t) ?? "—"]),
              comName(t),
              canEdit(t) && t.status !== "DONE" ? assign(t) : owner(t),
              due(t) || "—",
              <Badge key="s" tone={TASK_STATUS[t.status].tone}>
                {TASK_STATUS[t.status].label}
              </Badge>,
              t.submission_note || t.submission_path ? (
                <span key="f" className="block max-w-60 space-y-1">
                  {t.submission_note && <span className="block">{t.submission_note}</span>}
                  <TaskFile task={t} />
                </span>
              ) : (
                "—"
              ),
              actions(t),
            ])}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = list.filter((t) => t.status === col);
            return (
              <section key={col} aria-label={TASK_STATUS[col].label} className="rounded-2xl bg-wash p-3">
                <h3 className="mb-3 flex justify-between px-1 text-sm font-bold text-ink">
                  {TASK_STATUS[col].label}
                  <span className="text-mute font-normal">{items.length}</span>
                </h3>
                <ul className="space-y-2.5">
                  {items.map((t) => (
                    <li key={t.id} className="kb-card space-y-2 p-3 text-sm">
                      {!ev && eventName(t) && <p className="text-xs font-semibold text-link">{eventName(t)}</p>}
                      <p className="font-semibold text-ink">{t.title}</p>
                      {t.description && <p className="text-soft">{t.description}</p>}
                      <p className="text-mute text-xs">
                        {comName(t)} · {owner(t)}
                        {t.due_date && (
                          <>
                            {" · "}
                            {tr("Son tarih")} {due(t)}
                          </>
                        )}
                      </p>
                      {!t.assignee_id && canEdit(t) && t.status !== "DONE" && assign(t)}
                      {t.submission_note && <p className="rounded bg-wash px-2 py-1.5 text-soft">{tr("Teslim: {x}", { x: t.submission_note })}</p>}
                      <TaskFile task={t} />
                      {actions(t)}
                    </li>
                  ))}
                  {items.length === 0 && <li className="text-mute px-1 text-sm">{tr("Görev yok")}</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {edit && <TaskForm clubId={clubId} task={edit.task} eventId={ev?.id} roster={roster} committeeIds={lead ? null : headed} onClose={() => setEdit(null)} />}
      {submitting && <SubmitTaskForm task={submitting} onClose={() => setSubmitting(null)} />}
    </div>
  );
}
