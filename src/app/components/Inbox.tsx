"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { api } from "../lib/api";
import { fmtDate, fmtTime, istDay } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import type { Notification } from "../lib/types";
import { useAct, useApp } from "./ctx";
import { Button, Modal, Tabs } from "./ui";

/** Bildirimin geldiği gün, konuşma dilindeki adıyla */
function dayName(iso: string): string {
  const daysAgo = Math.round((Date.parse(istDay(new Date())) - Date.parse(istDay(iso))) / 864e5);
  return daysAgo <= 0 ? tr("Bugün") : daysAgo === 1 ? tr("Dün") : fmtDate(iso);
}

/** Bildirim merkezi: güne göre gruplanır; satıra basınca ilgili sayfa açılır ve bildirim okunmuş olur */
export function Inbox({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { busy, run } = useAct();
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "new">("all");
  const all = app.data.notifications;
  const unread = all.filter((n) => !n.read_at).length;
  const groups = new Map<string, Notification[]>();
  for (const n of all) {
    if (tab === "new" && n.read_at) continue;
    const day = dayName(n.created_at);
    groups.set(day, [...(groups.get(day) ?? []), n]);
  }
  const visit = (n: Notification) => {
    if (!n.read_at) void run(() => api.markNotificationRead(n.id));
    if (!n.link) return;
    onClose();
    router.push(n.link);
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={tr("Bildirimler")}
      footer={
        unread > 0 && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(api.markNotificationsRead)}>
            {tr("Tümünü okundu işaretle")}
          </Button>
        )
      }
    >
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "all", label: tr("Tümü") },
          { key: "new", label: tr("Okunmamış"), count: unread },
        ]}
      />
      {groups.size === 0 && <p className="py-6 text-center text-sm text-mute">{all.length ? tr("Okunmamış bildiriminiz yok.") : tr("Bildiriminiz yok.")}</p>}
      {[...groups].map(([day, list]) => (
        <section key={day} className="mt-4">
          <h3 className="mb-2 text-xs font-semibold text-mute">{day}</h3>
          <ul className="space-y-2">
            {list.map((n) => (
              <li key={n.id} className={`flex items-start gap-2 rounded-lg pr-3 ${n.read_at ? "bg-wash" : "bg-pick ring-1 ring-pick-line"}`}>
                <button onClick={() => visit(n)} disabled={!n.link && !!n.read_at} className="kb-ring min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left disabled:cursor-default">
                  <span className="block text-sm font-semibold text-ink">{trx(n.title)}</span>
                  {n.body && <span className="mt-0.5 block text-sm text-soft">{trx(n.body)}</span>}
                  <span className="mt-1 block text-xs text-mute">
                    {trx(n.sender)} · {fmtTime(n.created_at)}
                  </span>
                </button>
                {!n.read_at && (
                  <button
                    disabled={busy}
                    onClick={() => run(() => api.markNotificationRead(n.id))}
                    className="kb-ring mt-2.5 shrink-0 rounded text-xs font-medium text-link hover:underline"
                  >
                    {tr("Okundu")}
                    <span className="sr-only">: {trx(n.title)}</span>
                  </button>
                )}
                {n.link && n.read_at && <ChevronRight size={16} aria-hidden className="mt-3 shrink-0 text-mute" />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  );
}
