"use client";

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { CLUB_ROLE_LABELS, GLOBAL_ROLE_LABELS, classLabel, fmtDate } from "../lib/constants";
import { tr } from "../lib/i18n";
import type { GlobalRole, UserRow } from "../lib/types";
import { errMsg, useApp } from "../components/ctx";
import { useForm } from "../components/forms";
import { Badge, Button, Card, ErrorBox, Field, Modal, Table } from "../components/ui";

const PAGE = 25;
const MAX = 500; // sks_users tek seferde en fazla bu kadar satır verir
const duty = (role: UserRow["clubs"][number]["role"]) => (role === "advisor" ? tr("Akademik danışman") : CLUB_ROLE_LABELS[role]);

/** Kayıtlı kişiler: arama, sistem rolü, hesap kapatma. Arama sunucudadır; numara ve e-postayı bu listede yalnızca SKS görür. */
export function Users() {
  const { profile, openClub } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [size, setSize] = useState(PAGE);
  const [round, setRound] = useState(0); // değişiklikten sonra liste yeniden okunur
  const [found, setFound] = useState<{ key: string; total: number; rows: UserRow[] } | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<{ user: UserRow; what: "role" | "account" } | null>(null);
  const key = `${filter} ${q}`;
  const stale = found?.key !== key; // yeni aramanın sonucu gelmeden eski satırdaki kişiye işlem yapılamasın

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(
      () =>
        api
          .sksUsers(q, filter, size)
          .then((r) => {
            if (!alive) return;
            setFound({ ...r, key });
            setErr("");
          })
          .catch((e) => alive && setErr(errMsg(e))),
      q ? 300 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, filter, key, size, round]);

  const close = () => setEdit(null);
  const done = () => {
    close();
    setRound((n) => n + 1);
  };
  const row = (u: UserRow) => [
    u.id,
    <span key="n">
      <span className="block font-medium text-ink">{u.full_name}</span>
      <span className="text-mute block text-xs">{u.student_no ?? u.email}</span>
    </span>,
    [u.department, u.class_level && classLabel(u.class_level)].filter(Boolean).join(", ") || "—",
    <span key="r">
      {GLOBAL_ROLE_LABELS[u.global_role]}
      {u.clubs.map((c) => (
        <span key={`${c.id}${c.role}`} className="block text-xs">
          <button onClick={() => openClub(c.id)} className="kb-ring rounded text-left text-link !whitespace-normal hover:underline">
            {c.name}
          </button>{" "}
          ({duty(c.role)})
        </span>
      ))}
    </span>,
    <span key="d" className="whitespace-nowrap">
      {fmtDate(u.created_at)}
    </span>,
    u.closed_at ? (
      <span key="s">
        <Badge tone="rose">{tr("Kapalı")}</Badge>
        <span className="text-mute mt-1 block max-w-52 text-xs">
          {fmtDate(u.closed_at)}: {u.closed_reason}
        </span>
      </span>
    ) : (
      <Badge key="s" tone="emerald">
        {tr("Aktif")}
      </Badge>
    ),
    u.id === profile?.id ? (
      <span key="a" className="text-mute text-xs">
        {tr("Sizin hesabınız")}
      </span>
    ) : (
      <span key="a" className="flex gap-1">
        <Button size="sm" variant="secondary" onClick={() => setEdit({ user: u, what: "role" })}>
          {tr("Rolü değiştir")}
        </Button>
        <Button size="sm" variant="ghost" className={u.closed_at ? "" : "!text-bad"} onClick={() => setEdit({ user: u, what: "account" })}>
          {u.closed_at ? tr("Hesabı aç") : tr("Hesabı kapat")}
        </Button>
      </span>
    ),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={tr("Kullanıcı ara")}
          className="kb-input min-w-52 flex-1"
          placeholder={tr("Ad, öğrenci numarası, e-posta veya bölüm")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSize(PAGE);
          }}
        />
        <select
          aria-label={tr("Rol")}
          className="kb-input !w-auto max-w-full"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setSize(PAGE);
          }}
        >
          <option value="">{tr("Tüm kullanıcılar")}</option>
          <option value="student">{GLOBAL_ROLE_LABELS.student}</option>
          <option value="lead">{tr("Kulüp yönetimi")}</option>
          <option value="academic_advisor">{GLOBAL_ROLE_LABELS.academic_advisor}</option>
          <option value="sks_admin">{GLOBAL_ROLE_LABELS.sks_admin}</option>
          <option value="closed">{tr("Kapalı hesaplar")}</option>
        </select>
      </div>
      <ErrorBox>{err}</ErrorBox>
      <p role="status" className="text-mute text-sm">
        {found && !stale ? tr("{n} kullanıcı", { n: found.total }) : !err && tr("Yükleniyor…")}
      </p>
      {found && (
        <div inert={stale} className={`transition-opacity ${stale ? "opacity-50" : ""}`}>
          <Card className="p-2">
            <Table
              head={[tr("Ad soyad"), tr("Bölüm"), tr("Rol ve kulüpleri"), tr("Kayıt tarihi"), tr("Hesap"), ""]}
              empty={tr("Eşleşen kullanıcı yok.")}
              rows={found.rows.map(row)}
            />
          </Card>
        </div>
      )}
      {found && found.total > found.rows.length && size < MAX && (
        <p className="text-center">
          <Button variant="secondary" onClick={() => setSize(Math.min(size + 75, MAX))}>
            {tr("Daha fazla göster ({n})", { n: found.total - found.rows.length })}
          </Button>
        </p>
      )}
      {edit?.what === "role" && <RoleForm user={edit.user} onClose={close} onDone={done} />}
      {edit?.what === "account" && <AccountForm user={edit.user} onClose={close} onDone={done} />}
    </div>
  );
}

type FormProps = { user: UserRow; onClose: () => void; onDone: () => void };

function RoleForm({ user, onClose, onDone }: FormProps) {
  const { busy, err, submit } = useForm();
  const [role, setRole] = useState(user.global_role);
  return (
    <Modal open onClose={onClose} size="sm" title={tr("Rolü değiştir: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetRole(user.email, role), tr("Rol güncellendi."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Rol")} required hint={tr("Kulüp içi görevler buradan değil, kulübün üye ekranından verilir")}>
          <select className="kb-input" value={role} onChange={(e) => setRole(e.target.value as GlobalRole)}>
            {Object.entries(GLOBAL_ROLE_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <p className="text-sm text-soft">{tr("Yetkileri hemen değişir ve işlem denetim kaydına yazılır.")}</p>
        <Button type="submit" variant={role === "sks_admin" ? "danger" : "primary"} className="w-full" disabled={busy || role === user.global_role}>
          {tr("Rolü kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

function AccountForm({ user, onClose, onDone }: FormProps) {
  const { busy, err, submit } = useForm();
  const [reason, setReason] = useState("");
  const open = !!user.closed_at; // kapalı hesap açılıyor
  const duties = user.clubs.filter((c) => c.role === "president" || c.role === "advisor").map((c) => `${c.name} (${duty(c.role)})`);
  return (
    <Modal open onClose={onClose} size="sm" title={open ? tr("Hesabı aç: {name}", { name: user.full_name }) : tr("Hesabı kapat: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetAccount(user.id, open, reason), open ? tr("Hesap yeniden açıldı.") : tr("Hesap kapatıldı."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="text-sm text-soft">
          {open
            ? tr("Kişi yeniden giriş yapabilecek; rolü ve üyelikleri kaldığı yerden sürer.")
            : tr("Kişinin açık oturumları kapanır ve yeniden giriş yapamaz. Üyelikleri ile kayıtları silinmez, hesabı istediğinizde geri açabilirsiniz.")}
        </p>
        {!open && duties.length > 0 && (
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{tr("Bu görevlere önce başkasını atayın (Kulüpler > Görevliler): {x}", { x: duties.join(", ") })}</p>
        )}
        {!open && (
          <Field label={tr("Kapatma nedeni")} required hint={tr("Yalnızca SKS görür")}>
            <textarea className="kb-input" rows={2} minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} required />
          </Field>
        )}
        <Button type="submit" variant={open ? "primary" : "danger"} className="w-full" disabled={busy}>
          {open ? tr("Hesabı aç") : tr("Hesabı kapat")}
        </Button>
      </form>
    </Modal>
  );
}
