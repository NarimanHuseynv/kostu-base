"use client";

import { useState, type ReactNode } from "react";
import { Download, Plus, UsersRound } from "lucide-react";
import { api } from "../lib/api";
import { CLUB_ROLE_LABELS, REMOVAL_REASONS, fmtDate } from "../lib/constants";
import { exportCsv, exportXlsx } from "../lib/export";
import { tr } from "../lib/i18n";
import { matches } from "../lib/search";
import type { Club, ClubRole, Committee, RosterRow } from "../lib/types";
import { useAct, useApp } from "../components/ctx";
import { useForm } from "../components/forms";
import { Button, Card, ErrorBox, Field, Modal, Options, Table, Tabs } from "../components/ui";

type RosterTab = "add" | "assign" | "committees" | "remove";
type Place = { role: ClubRole; committee_id: number | null };
const isLead = (r: Place) => r.role === "president" || r.role === "vice_president";
const needsCommittee = (role: string) => role === "committee_head" || role === "committee_member";
const placeOf = (r: Place, committees: Committee[]) => (isLead(r) ? tr("Genel yönetim") : (committees.find((c) => c.id === r.committee_id)?.name ?? "—"));

/** canAssign: kulüp başkanı veya SKS. Devir yalnızca başkanın kendisine açıktır. */
export function Members({ club, roster, president, canAssign }: { club: Club; roster: RosterRow[]; president: boolean; canAssign: boolean }) {
  const app = useApp();
  const { busy, run } = useAct();
  const [q, setQ] = useState("");
  const [com, setCom] = useState("");
  const [manage, setManage] = useState<{ tab: RosterTab; member?: number } | null>(null);
  const [transfer, setTransfer] = useState(false);
  const committees = app.data.committees.filter((c) => c.club_id === club.id);
  const pending = roster.filter((r) => r.status === "PENDING");
  const invites = app.data.invites.filter((i) => i.club_id === club.id);
  async function review(r: RosterRow, ok: boolean) {
    if (
      await app.confirmAsync({
        title: ok ? tr("Üyeliği onayla") : tr("Başvuruyu reddet"),
        body: ok ? tr("{name} kulübe üye olarak eklenecek.", { name: r.full_name }) : tr("{name} adlı öğrencinin başvurusu reddedilecek.", { name: r.full_name }),
        confirmText: ok ? tr("Onayla") : tr("Reddet"),
        danger: !ok,
      })
    )
      await run(() => api.reviewMembership(r.member_id, ok), ok ? tr("Üyelik onaylandı.") : tr("Başvuru reddedildi."));
  }
  const list = roster.filter(
    (r) => r.status === "ACTIVE" && (!com || (com === "lead" ? isLead(r) : r.committee_id === Number(com))) && matches(q, r.full_name, r.student_no, r.department),
  );
  const fileName = tr("{name} Üyeler", { name: club.name });
  const head = [tr("Ad soyad"), tr("Öğrenci no"), tr("Bölüm"), tr("Sınıf"), tr("Komite"), tr("Rol"), tr("Katılım")];
  const table = list.map((r) => [r.full_name, r.student_no ?? "", r.department ?? "", r.class_level ?? "", placeOf(r, committees), CLUB_ROLE_LABELS[r.role], fmtDate(r.joined_at)]);

  return (
    <div className="space-y-5">
      {canAssign && pending.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 font-bold text-ink">{tr("Üyelik başvuruları")}</h3>
          <ul className="divide-y divide-line">
            {pending.map((r) => (
              <li key={r.member_id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-ink">{r.full_name}</span>
                  <span className="text-mute">
                    {" "}
                    · {r.student_no} · {r.department}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" disabled={busy} onClick={() => review(r, true)}>
                    {tr("Onayla")}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => review(r, false)}>
                    {tr("Reddet")}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={tr("Üye ara")}
          className="kb-input min-w-52 flex-1"
          placeholder={tr("Ad, numara veya bölüm ara")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label={tr("Komite")} className="kb-input !w-auto max-w-full" value={com} onChange={(e) => setCom(e.target.value)}>
          <option value="">{tr("Tüm komiteler")}</option>
          <option value="lead">{tr("Genel yönetim")}</option>
          {committees.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button variant="secondary" onClick={() => exportXlsx(fileName, [{ name: tr("Üyeler"), rows: [head, ...table] }])}>
          <Download size={15} /> Excel
        </Button>
        <Button variant="secondary" onClick={() => exportCsv(fileName, head, table)}>
          <Download size={15} /> CSV
        </Button>
        {canAssign && (
          <Button onClick={() => setManage({ tab: "add" })}>
            <UsersRound size={15} /> {tr("Üye ve komite yönetimi")}
          </Button>
        )}
        {president && (
          <Button variant="secondary" onClick={() => setTransfer(true)}>
            {tr("Başkanlığı devret")}
          </Button>
        )}
      </div>
      <Card className="p-2">
        <Table
          head={[tr("Öğrenci no"), tr("Ad soyad"), tr("Bölüm"), tr("Komite"), tr("Rol"), ...(canAssign ? [tr("İşlem")] : [])]}
          empty={tr("Eşleşen üye yok.")}
          rows={list.map((r) => [
            r.member_id,
            r.student_no ?? "—",
            <span key="n" className="font-medium text-ink">
              {r.full_name}
            </span>,
            r.department ?? "—",
            placeOf(r, committees),
            CLUB_ROLE_LABELS[r.role],
            ...(canAssign
              ? [
                  r.role === "president" ? (
                    ""
                  ) : (
                    <span key="a" className="flex gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setManage({ tab: "assign", member: r.member_id })}>
                        {tr("Görev ata")}
                      </Button>
                      <Button size="sm" variant="ghost" className="!text-bad" onClick={() => setManage({ tab: "remove", member: r.member_id })}>
                        {tr("Çıkar")}
                      </Button>
                    </span>
                  ),
                ]
              : []),
          ])}
        />
      </Card>
      {invites.length > 0 && (
        <Card className="p-4">
          <h3 className="font-bold text-ink">{tr("Kaydı beklenenler")}</h3>
          <p className="text-mute mb-2 text-sm">{tr("Bu öğrenciler okul e-postasıyla portala kayıt oldukları anda kadroya eklenir.")}</p>
          <ul className="divide-y divide-line">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-ink">{i.full_name ?? i.student_no}</span>
                  <span className="text-mute">
                    {" "}
                    · {[i.student_no, i.department, CLUB_ROLE_LABELS[i.role], i.committee_id && placeOf(i, committees)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {canAssign && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => api.cancelInvite(i.id), tr("Bekleyen atama kaldırıldı."))}>
                    {tr("Kaldır")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {manage && <RosterWindow clubId={club.id} roster={roster} committees={committees} start={manage} onClose={() => setManage(null)} />}
      {transfer && <TransferModal clubId={club.id} roster={roster} onClose={() => setTransfer(false)} />}
    </div>
  );
}

/** Kadro işlemleri tek pencerede. Sekme değişince yazılanlar kaybolmasın diye dördü de açık tutulur. */
function RosterWindow({
  clubId,
  roster,
  committees,
  start,
  onClose,
}: {
  clubId: number;
  roster: RosterRow[];
  committees: Committee[];
  start: { tab: RosterTab; member?: number };
  onClose: () => void;
}) {
  const [tab, setTab] = useState(start.tab);
  const [member, setMember] = useState(start.member ?? 0);
  const active = roster.filter((r) => r.status === "ACTIVE");
  const people = active.filter((r) => r.role !== "president");
  const newCommittee = () => setTab("committees");
  const pick = (
    <Field label={tr("Üye")} required>
      <select className="kb-input" value={member || ""} onChange={(e) => setMember(Number(e.target.value))} required>
        <option value="">{tr("Seçin")}</option>
        {people.map((r) => (
          <option key={r.member_id} value={r.member_id}>
            {r.full_name} ({r.student_no}) · {CLUB_ROLE_LABELS[r.role]}
            {r.committee_id && `, ${placeOf(r, committees)}`}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Üye ve komite yönetimi")}>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "add", label: tr("Üye ekle") },
          { key: "assign", label: tr("Görev ata") },
          { key: "committees", label: tr("Komiteler") },
          { key: "remove", label: tr("Üye çıkar") },
        ]}
      />
      <div className="pt-4">
        <div hidden={tab !== "add"}>
          <AddMember clubId={clubId} active={active} committees={committees} onNewCommittee={newCommittee} />
        </div>
        <div hidden={tab !== "assign"}>
          <AssignMember
            key={member}
            clubId={clubId}
            active={active}
            committees={committees}
            who={people.find((r) => r.member_id === member)}
            onNewCommittee={newCommittee}
            onClose={onClose}
          >
            {pick}
          </AssignMember>
        </div>
        <div hidden={tab !== "committees"}>
          <AddCommittee clubId={clubId} active={active} committees={committees} />
        </div>
        <div hidden={tab !== "remove"}>
          <RemoveMember memberId={member} onClose={onClose}>
            {pick}
          </RemoveMember>
        </div>
      </div>
    </Modal>
  );
}

/** Rol ve komite seçimi. Seçimin mevcut kadroya etkisi kaydetmeden önce yazılır. */
function RoleFields({
  active,
  committees,
  who,
  role,
  com,
  onRole,
  onCom,
  onNewCommittee,
}: {
  active: RosterRow[];
  committees: Committee[];
  /** Kulüpte zaten kayıtlı üye */ who?: RosterRow;
  role: string;
  com: string;
  onRole: (v: string) => void;
  onCom: (v: string) => void;
  onNewCommittee: () => void;
}) {
  const target = needsCommittee(role) ? committees.find((c) => c.id === Number(com)) : undefined;
  const others = active.filter((r) => r.member_id !== who?.member_id);
  const head = target && others.find((r) => r.role === "committee_head" && r.committee_id === target.id);
  const deputies = others.filter((r) => r.role === "vice_president").map((r) => r.full_name);
  const left = who?.role === "committee_head" && (role !== "committee_head" || who.committee_id !== target?.id) && committees.find((c) => c.id === who.committee_id);
  const effects = [
    role === "vice_president" && deputies.length > 0 && tr("Mevcut başkan yardımcısı: {x}. Görevi devam eder.", { x: deputies.join(", ") }),
    role === "committee_head" &&
      head &&
      tr("{com} başkanı şu an {name}. Yeni başkan göreve başlayınca komite üyesi olarak devam eder.", { com: target.name, name: head.full_name }),
    role === "committee_member" && target && (head ? tr("Komite başkanı: {x}", { x: head.full_name }) : tr("Bu komitenin başkanı henüz atanmadı.")),
    left && tr("{name} şu an {com} başkanı; bu değişiklikle komite başkansız kalır.", { name: who.full_name, com: left.name }),
  ].filter(Boolean);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tr("Rol")} required>
          <select className="kb-input" value={role} onChange={(e) => onRole(e.target.value)}>
            {(["member", "committee_member", "committee_head", "vice_president"] as const).map((r) => (
              <option key={r} value={r}>
                {CLUB_ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>
        {needsCommittee(role) && (
          <div>
            <Field label={tr("Komite")} required>
              <select className="kb-input" value={com} onChange={(e) => onCom(e.target.value)} required>
                <option value="">{tr("Seçin")}</option>
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <button type="button" onClick={onNewCommittee} className="kb-ring mt-1 inline-flex items-center gap-1 rounded text-xs font-medium text-link hover:underline">
              <Plus size={12} /> {tr("Komite ekle")}
            </button>
          </div>
        )}
      </div>
      <div role="status" className="space-y-1.5 empty:hidden">
        {effects.map((x) => (
          <p key={String(x)} className="rounded-lg bg-wash px-3 py-2 text-sm text-soft">
            {x}
          </p>
        ))}
      </div>
    </>
  );
}

function AddMember({ clubId, active, committees, onNewCommittee }: { clubId: number; active: RosterRow[]; committees: Committee[]; onNewCommittee: () => void }) {
  const { busy, err, submit } = useForm();
  const blank = { no: "", name: "", department: "", role: "member", com: "" };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const known = active.find((r) => r.student_no && r.student_no === f.no.trim());
  const save = () => api.setMember(clubId, f.no.trim(), f.role, needsCommittee(f.role) ? Number(f.com) : null, f.name.trim(), f.department.trim());
  return (
    <form className="space-y-3" onSubmit={submit(save, tr("Kadro güncellendi."), () => setF(blank))}>
      <ErrorBox>{err}</ErrorBox>
      <Field label={tr("Öğrenci numarası veya e-posta")} required hint={tr("Portala kayıtlı değilse numarasını yazın; kayıt olduğu anda kadroya eklenir")}>
        <input className="kb-input" value={f.no} onChange={set("no")} required />
      </Field>
      {known && <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{tr("{name} zaten kulüpte; kaydederseniz görevi değişir.", { name: known.full_name })}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tr("Ad soyad")} hint={tr("Yalnızca kayıtlı olmayan öğrenci için gerekir")}>
          <input className="kb-input" value={f.name} onChange={set("name")} />
        </Field>
        <Field label={tr("Bölüm")} hint={tr("Yalnızca kayıtlı olmayan öğrenci için gerekir")}>
          <input className="kb-input" value={f.department} onChange={set("department")} />
        </Field>
      </div>
      <RoleFields
        active={active}
        committees={committees}
        who={known}
        role={f.role}
        com={f.com}
        onRole={(role) => setF((p) => ({ ...p, role }))}
        onCom={(com) => setF((p) => ({ ...p, com }))}
        onNewCommittee={onNewCommittee}
      />
      <Button type="submit" className="w-full" disabled={busy}>
        {tr("Üye ekle")}
      </Button>
    </form>
  );
}

function AssignMember({
  clubId,
  active,
  committees,
  who,
  onNewCommittee,
  onClose,
  children,
}: {
  clubId: number;
  active: RosterRow[];
  committees: Committee[];
  who?: RosterRow;
  onNewCommittee: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const { busy, err, submit } = useForm();
  const [role, setRole] = useState<string>(who?.role ?? "member");
  const [com, setCom] = useState(String(who?.committee_id ?? ""));
  return (
    <form
      className="space-y-3"
      onSubmit={submit(() => api.setMember(clubId, who?.student_no ?? "", role, needsCommittee(role) ? Number(com) : null), tr("Kadro güncellendi."), onClose)}
    >
      <ErrorBox>{err}</ErrorBox>
      {children}
      {who && <RoleFields active={active} committees={committees} who={who} role={role} com={com} onRole={setRole} onCom={setCom} onNewCommittee={onNewCommittee} />}
      <Button type="submit" className="w-full" disabled={busy || !who}>
        {tr("Atamayı kaydet")}
      </Button>
    </form>
  );
}

function AddCommittee({ clubId, active, committees }: { clubId: number; active: RosterRow[]; committees: Committee[] }) {
  const { busy, err, submit } = useForm();
  const [n, setN] = useState("");
  const [d, setD] = useState("");
  const done = () => {
    setN("");
    setD("");
  };
  return (
    <div className="space-y-5">
      <form className="space-y-3" onSubmit={submit(() => api.saveCommittee(null, clubId, n, d), tr("Komite kaydedildi."), done)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Komite adı")} required>
          <input className="kb-input" value={n} onChange={(e) => setN(e.target.value)} required minLength={3} />
        </Field>
        <Field label={tr("Görev tanımı")}>
          <textarea className="kb-input" rows={2} value={d} onChange={(e) => setD(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Komite ekle")}
        </Button>
      </form>
      {committees.length > 0 && (
        <section>
          <h3 className="text-sm font-bold text-ink">{tr("Mevcut komiteler")}</h3>
          <ul className="mt-1 divide-y divide-line text-sm">
            {committees.map((c) => {
              const people = active.filter((r) => r.committee_id === c.id);
              return (
                <li key={c.id} className="flex flex-wrap justify-between gap-x-3 py-2">
                  <span className="font-medium text-ink">{c.name}</span>
                  <span className="text-mute">
                    {people.find((r) => r.role === "committee_head")?.full_name ?? tr("Başkan atanmadı")} · {tr("{n} kişi", { n: people.length })}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function RemoveMember({ memberId, onClose, children }: { memberId: number; onClose: () => void; children: ReactNode }) {
  const { busy, err, submit } = useForm();
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  return (
    <form className="space-y-3" onSubmit={submit(() => api.removeMember(memberId, reason, detail), tr("Üyelik sonlandırıldı ve kayda geçti."), onClose)}>
      <ErrorBox>{err}</ErrorBox>
      {children}
      <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{tr("Üyelik sona erer, açık görevleri atanmamışa döner ve kişiye bildirim gider.")}</p>
      <Field label={tr("Gerekçe")} required>
        <select className="kb-input" value={reason} onChange={(e) => setReason(e.target.value)} required>
          <option value="">{tr("Seçin")}</option>
          <Options of={REMOVAL_REASONS} />
        </select>
      </Field>
      <Field label={tr("Açıklama")} required hint={tr("Denetim kaydında saklanır")}>
        <textarea className="kb-input" rows={3} minLength={5} value={detail} onChange={(e) => setDetail(e.target.value)} required />
      </Field>
      <Button type="submit" variant="danger" className="w-full" disabled={busy || !memberId}>
        {tr("Üyelikten çıkar")}
      </Button>
    </form>
  );
}

function TransferModal({ clubId, roster, onClose }: { clubId: number; roster: RosterRow[]; onClose: () => void }) {
  const { busy, err, submit } = useForm();
  const [who, setWho] = useState("");
  const [sure, setSure] = useState(false);
  const staff = roster.filter((r) => r.status === "ACTIVE" && r.role !== "member" && r.role !== "president");
  return (
    <Modal open onClose={onClose} size="sm" title={tr("Başkanlığı devret")}>
      <form className="space-y-3" onSubmit={submit(() => api.transferPresidency(clubId, who), tr("Başkanlık devredildi."), onClose)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Yeni başkan")} required hint={tr("Yalnızca yönetim kadrosundaki üyeler")}>
          <select className="kb-input" value={who} onChange={(e) => setWho(e.target.value)} required>
            <option value="">{tr("Seçin")}</option>
            {staff.map((r) => (
              <option key={r.user_id} value={r.user_id}>
                {r.full_name} ({CLUB_ROLE_LABELS[r.role]})
              </option>
            ))}
          </select>
        </Field>
        <label className="flex gap-2 text-sm text-soft">
          <input type="checkbox" className="accent-brand" checked={sure} onChange={(e) => setSure(e.target.checked)} />{" "}
          {tr("Başkan yetkilerimin sona ereceğini ve başkan yardımcısı olacağımı onaylıyorum.")}
        </label>
        <Button type="submit" variant="danger" className="w-full" disabled={busy || !sure || !who}>
          {tr("Başkanlığı devret")}
        </Button>
      </form>
    </Modal>
  );
}
