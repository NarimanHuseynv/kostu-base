"use client";

import { tr } from "../lib/i18n";
import { Guard } from "../components/AppShell";
import { useApp } from "../components/ctx";
import { Field, Empty } from "../components/ui";
import { useUrlState } from "../components/url";
import { ClubWorkspace } from "./workspace";

export function PanelPage() {
  const { staffClubIds } = useApp();
  return (
    <Guard need="Kulüp paneli kulüp başkanlarına, yardımcılarına ve komite kadrolarına açıktır." allow={(a) => a.staffClubIds.length > 0}>
      <ClubPicker ids={staffClubIds} tabParam="t" />
    </Guard>
  );
}

/** Seçili kulüp (k) ve açık sekme adreste durur: bildirim bağlantısı doğru yeri açar */
export function ClubPicker({ ids, tabParam }: { ids: number[]; tabParam: string }) {
  const { data } = useApp();
  const clubs = data.clubs.filter((c) => ids.includes(c.id) && c.status === "ACTIVE");
  const [sel, setSel] = useUrlState(
    "k",
    clubs.map((c) => String(c.id)),
    String(clubs[0]?.id ?? ""),
  );
  const club = clubs.find((c) => String(c.id) === sel);
  if (!club) return <Empty to={["/clubs", tr("Kulüpleri incele")]}>{tr("Aktif bir kulübünüz yok.")}</Empty>;
  return (
    <div className="space-y-6">
      {clubs.length > 1 && (
        <div className="max-w-sm">
          <Field label={tr("Kulüp")}>
            <select className="kb-input" value={club.id} onChange={(e) => setSel(e.target.value)}>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      <ClubWorkspace key={club.id} club={club} tabParam={tabParam} />
    </div>
  );
}
