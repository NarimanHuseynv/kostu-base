"use client";

import { academicTerm, eventIsOver, termLabel } from "../lib/constants";
import { tr } from "../lib/i18n";
import { Guard } from "../components/AppShell";
import { useApp } from "../components/ctx";
import { Card, SectionTitle, Tabs, Empty } from "../components/ui";
import { ClubRequest, EventRequest, EventTable } from "../components/requests";
import { AdvisorHistory } from "./AdvisorHistory";
import { ClubPicker } from "../panel/PanelPage";
import { useUrlState } from "../components/url";

export function AdvisorPage() {
  return (
    <Guard need="Danışman paneli akademik danışmanlara açıktır." allow={(a) => a.profile?.global_role === "academic_advisor" || a.advisorClubIds.length > 0}>
      <Advisor />
    </Guard>
  );
}

const TABS = ["requests", "history", "notes", "club"] as const;

function Advisor() {
  const { data, advisorClubIds } = useApp();
  const [tab, setTab] = useUrlState("t", TABS, "requests");
  const clubs = data.clubs.filter((c) => advisorClubIds.includes(c.id));
  const events = data.events.filter((e) => advisorClubIds.includes(e.club_id));
  const pc = clubs.filter((c) => c.status === "PENDING_ADVISOR");
  const pe = events.filter((e) => e.status === "PENDING_ADVISOR");
  const active = clubs.filter((c) => c.status === "ACTIVE");
  const summary: [string, number][] = [
    [tr("Danışmanı olduğum kulüp"), active.length],
    [tr("Toplam üye"), data.members.filter((m) => m.status === "ACTIVE" && active.some((c) => c.id === m.club_id)).length],
    [tr("Komite"), data.committees.filter((k) => active.some((c) => c.id === k.club_id)).length],
    [tr("Onaylı etkinlik"), events.filter((e) => e.status === "APPROVED").length],
    [tr("Yaklaşan etkinlik"), events.filter((e) => e.status === "APPROVED" && !eventIsOver(e)).length],
    [tr("SKS onayında"), clubs.filter((c) => c.status === "PENDING_SKS").length + events.filter((e) => e.status === "PENDING_SKS").length],
    [tr("Onayımı bekleyen"), pc.length + pe.length],
  ];
  return (
    <div className="space-y-6">
      <SectionTitle page title={tr("Danışman paneli")} subtitle={termLabel(academicTerm())} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {summary.map(([l, n]) => (
          <div key={l} className="kb-card flex flex-col justify-between p-4">
            <dt className="text-mute text-sm">{l}</dt>
            <dd className="text-2xl font-bold text-ink">{n}</dd>
          </div>
        ))}
      </dl>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "requests", label: tr("Bekleyen talepler"), count: pc.length + pe.length },
          { key: "history", label: tr("İletilen ve sonuçlananlar") },
          { key: "notes", label: tr("Gönderdiğim bildirimler") },
          { key: "club", label: tr("Kulüplerim") },
        ]}
      />
      {tab === "requests" &&
        (pc.length + pe.length === 0 ? (
          <Empty>{tr("Onayınızı bekleyen talep yok.")}</Empty>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {pc.map((c) => (
              <ClubRequest key={c.id} club={c} stage="advisor" />
            ))}
            {pe.map((e) => (
              <EventRequest key={e.id} ev={e} />
            ))}
          </div>
        ))}
      {tab === "history" && (
        <Card className="p-2">
          <EventTable events={events.filter((e) => e.status !== "PENDING_ADVISOR")} />
        </Card>
      )}
      {tab === "notes" && <AdvisorHistory clubIds={advisorClubIds} />}
      {tab === "club" && <ClubPicker ids={advisorClubIds} tabParam="s" />}
    </div>
  );
}
