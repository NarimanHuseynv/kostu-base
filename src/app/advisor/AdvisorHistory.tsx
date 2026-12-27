"use client";

import { ADVISOR_SCOPES, fmtDateTime } from "../lib/constants";
import { tr } from "../lib/i18n";
import { useApp } from "../components/ctx";
import { Empty } from "../components/ui";

/** Danışmanın kulüplere gönderdiği bildirimlerin geçmişi */
export function AdvisorHistory({ clubIds }: { clubIds: number[] }) {
  const { data } = useApp();
  const notes = data.advisorNotes.filter((n) => clubIds.includes(n.club_id));
  if (notes.length === 0) return <Empty>{tr("Henüz bildirim gönderilmedi.")}</Empty>;
  return (
    <ul className="space-y-3">
      {notes.map((n) => (
        <li key={n.id} className="kb-card p-4 text-sm">
          <p className="font-semibold text-ink">{n.title}</p>
          {n.body && <p className="mt-1 text-soft">{n.body}</p>}
          <p className="text-mute mt-2 text-xs">
            {data.clubs.find((c) => c.id === n.club_id)?.name} · {ADVISOR_SCOPES[n.scope] ?? n.scope} · {fmtDateTime(n.created_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
