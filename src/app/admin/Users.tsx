"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "../lib/api";
import { CLASS_LEVELS, CLUB_ROLE_LABELS, GLOBAL_ROLE_LABELS, classLabel, fmtDate, isSksRole, withCurrent } from "../lib/constants";
import { accountSchema, parse, passwordSchema, personSchema } from "../lib/schemas";
import { tr } from "../lib/i18n";
import type { GlobalRole, UserRow } from "../lib/types";
import { errMsg, useApp } from "../components/ctx";
import { DeleteForm, DepartmentInput, useForm, type Ev } from "../components/forms";
import { PasswordField } from "../components/password";
import { Badge, Button, Card, ErrorBox, Field, Modal, Options, Table } from "../components/ui";

const PAGE = 25;
const MAX = 500; // sks_users tek seferde en fazla bu kadar satır verir
const duty = (role: UserRow["clubs"][number]["role"]) => (role === "advisor" ? tr("Akademik danışman") : CLUB_ROLE_LABELS[role]);

/**
 * Kayıtlı kişiler: arama, sistem rolü, hesap kapatma. Süper admin ayrıca hesap açar, bilgi düzeltir, şifre verir ve siler.
 * Arama sunucudadır; numara ve e-postayı bu listede yalnızca SKS görür.
 */
export function Users() {
  const { profile, isSuper, openClub } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [size, setSize] = useState(PAGE);
  const [round, setRound] = useState(0); // değişiklikten sonra liste yeniden okunur
  const [found, setFound] = useState<{ key: string; total: number; rows: UserRow[] } | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<{ user: UserRow; what: keyof typeof FORMS } | null>(null);
  const [adding, setAdding] = useState(false);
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

  const close = () => {
    setEdit(null);
    setAdding(false);
  };
  const done = () => {
    close();
    setRound((n) => n + 1);
  };
  const EditForm = edit && FORMS[edit.what];
  const button = (user: UserRow, what: keyof typeof FORMS, label: string, className = "", variant: "secondary" | "ghost" = "ghost") => (
    <Button size="sm" variant={variant} className={className} onClick={() => setEdit({ user, what })}>
      {label}
    </Button>
  );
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
    ) : u.global_role === "super_admin" && !isSuper ? (
      <span key="a" className="text-mute text-xs">
        {tr("Yalnızca süper admin değiştirebilir")}
      </span>
    ) : (
      <span key="a" className={`flex gap-1 ${isSuper ? "min-w-72 flex-wrap" : ""}`}>
        {button(u, "role", tr("Rolü değiştir"), "", "secondary")}
        {isSuper && button(u, "password", tr("Yeni şifre"), "", "secondary")}
        {isSuper && button(u, "person", tr("Düzenle"))}
        {button(u, "account", u.closed_at ? tr("Hesabı aç") : tr("Hesabı kapat"), u.closed_at ? "" : "!text-bad")}
        {isSuper && button(u, "remove", tr("Sil"), "!text-bad")}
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
          {isSuper && <option value="super_admin">{GLOBAL_ROLE_LABELS.super_admin}</option>}
          <option value="closed">{tr("Kapalı hesaplar")}</option>
        </select>
        {isSuper && (
          <Button onClick={() => setAdding(true)}>
            <Plus size={15} /> {tr("Yeni hesap")}
          </Button>
        )}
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
      {EditForm && <EditForm user={edit.user} onClose={close} onDone={done} />}
      {adding && <NewAccount onClose={close} onDone={done} />}
    </div>
  );
}

type FormProps = { user: UserRow; onClose: () => void; onDone: () => void };

function RoleSelect({ value, onChange }: { value: GlobalRole; onChange: (v: GlobalRole) => void }) {
  const { isSuper } = useApp();
  return (
    <select className="kb-input" value={value} onChange={(e) => onChange(e.target.value as GlobalRole)}>
      {Object.entries(GLOBAL_ROLE_LABELS)
        .filter(([k]) => isSuper || k !== "super_admin")
        .map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
    </select>
  );
}

/** Kişi kayıt formu doldurmadan hesap: personel ve yeni SKS yetkilisi için öğrenci bilgisi istenmez */
function NewAccount({ onClose, onDone }: Omit<FormProps, "user">) {
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({ full_name: "", email: "", password: "" });
  const [role, setRole] = useState<GlobalRole>("student");
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal open onClose={onClose} title={tr("Yeni hesap")}>
      <form className="space-y-3" autoComplete="off" onSubmit={submit(() => api.superCreateUser(parse(accountSchema, { ...f, role })), tr("Hesap açıldı."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Ad soyad")} required>
          <input className="kb-input" autoComplete="off" value={f.full_name} onChange={set("full_name")} required />
        </Field>
        <Field label={tr("Kurumsal e-posta")} required hint={tr("@ogrenci.kocaelisaglik.edu.tr veya @kocaelisaglik.edu.tr")}>
          <input className="kb-input" type="email" autoComplete="off" value={f.email} onChange={set("email")} required />
        </Field>
        <PasswordField label={tr("Şifre")} hint={tr("En az 8 karakter")} autoComplete="new-password" value={f.password} onChange={set("password")} />
        <Field label={tr("Rol")} required>
          <RoleSelect value={role} onChange={setRole} />
        </Field>
        <p className="text-sm text-soft">{tr("Kişi hemen giriş yapabilir. Şifreyi ona siz iletirsiniz, e-posta gönderilmez.")}</p>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Hesabı oluştur")}
        </Button>
      </form>
    </Modal>
  );
}

function PersonForm({ user, onClose, onDone }: FormProps) {
  const { site } = useApp();
  const { busy, err, submit } = useForm();
  const [f, setF] = useState({
    full_name: user.full_name,
    student_no: user.student_no ?? "",
    faculty: user.faculty ?? "",
    department: user.department ?? "",
    class_level: user.class_level ?? "",
  });
  const set = (k: keyof typeof f) => (e: Ev) => setF((p) => ({ ...p, [k]: e.target.value }));
  const fixed = /^[0-9]{9}@/.test(user.email);
  return (
    <Modal open onClose={onClose} title={tr("Bilgileri düzenle: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.superSaveUser(user.id, parse(personSchema, f)), tr("Bilgiler güncellendi."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Ad soyad")} required hint={tr("Katılım belgelerinde de bu ad yazar")}>
          <input className="kb-input" value={f.full_name} onChange={set("full_name")} required />
        </Field>
        <Field label={tr("Öğrenci numarası")} hint={fixed ? tr("Numara e-postadan gelir, değişmez") : tr("Personelde boş kalır")}>
          <input className="kb-input" inputMode="numeric" value={f.student_no} onChange={set("student_no")} disabled={fixed} />
        </Field>
        <Field label={tr("Fakülte")}>
          <select className="kb-input" value={f.faculty} onChange={set("faculty")}>
            <option value="">{tr("Seçin")}</option>
            <Options of={withCurrent(site.list_faculties, user.faculty)} />
          </select>
        </Field>
        <Field label={tr("Bölüm")}>
          <DepartmentInput faculty={f.faculty} value={f.department} onChange={set("department")} />
        </Field>
        <Field label={tr("Sınıf")}>
          <select className="kb-input" value={f.class_level} onChange={set("class_level")}>
            <option value="">{tr("Seçin")}</option>
            <Options of={withCurrent(CLASS_LEVELS, user.class_level)} text={classLabel} />
          </select>
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Kaydet")}
        </Button>
      </form>
    </Modal>
  );
}

function PasswordForm({ user, onClose, onDone }: FormProps) {
  const { busy, err, submit } = useForm();
  const [password, setPassword] = useState("");
  return (
    <Modal open onClose={onClose} size="sm" title={tr("Yeni şifre: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.superSetPassword(user.id, parse(passwordSchema, password)), tr("Yeni şifre kaydedildi."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="text-sm text-soft">{tr("Eski şifre geçersiz olur ve kişinin açık oturumları kapanır. Yeni şifreyi ona siz iletirsiniz, e-posta gönderilmez.")}</p>
        <PasswordField label={tr("Yeni şifre")} hint={tr("En az 8 karakter")} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" className="w-full" disabled={busy}>
          {tr("Şifreyi değiştir")}
        </Button>
      </form>
    </Modal>
  );
}

/** Kulüp başkanı ve danışman ancak yerine başkası atandıktan sonra kapatılabilir veya silinebilir */
function Duties({ user }: { user: UserRow }) {
  const duties = user.clubs.filter((c) => c.role === "president" || c.role === "advisor").map((c) => `${c.name} (${duty(c.role)})`);
  if (duties.length === 0) return null;
  return <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{tr("Bu görevlere önce başkasını atayın (Kulüpler > Görevliler): {x}", { x: duties.join(", ") })}</p>;
}

function RemoveForm({ user, onClose, onDone }: FormProps) {
  return (
    <DeleteForm name={user.full_name} done={tr("Hesap silindi.")} onDelete={() => api.superDeleteUser(user.id)} onClose={onClose} onDone={onDone}>
      <p className="text-sm text-soft">
        {tr(
          "Kişinin hesabı, üyelikleri, etkinlik kayıtları, yorumları ve katılım belgeleri silinir. Bu işlem geri alınamaz. Kayıtlar kalsın istiyorsanız silmek yerine hesabı kapatın.",
        )}
      </p>
      <Duties user={user} />
    </DeleteForm>
  );
}

function RoleForm({ user, onClose, onDone }: FormProps) {
  const { busy, err, submit } = useForm();
  const [role, setRole] = useState(user.global_role);
  return (
    <Modal open onClose={onClose} size="sm" title={tr("Rolü değiştir: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetRole(user.email, role), tr("Rol güncellendi."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <Field label={tr("Rol")} required hint={tr("Kulüp içi görevler buradan değil, kulübün üye ekranından verilir")}>
          <RoleSelect value={role} onChange={setRole} />
        </Field>
        <p className="text-sm text-soft">{tr("Yetkileri hemen değişir ve işlem denetim kaydına yazılır.")}</p>
        <Button type="submit" variant={isSksRole(role) ? "danger" : "primary"} className="w-full" disabled={busy || role === user.global_role}>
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
  return (
    <Modal open onClose={onClose} size="sm" title={open ? tr("Hesabı aç: {name}", { name: user.full_name }) : tr("Hesabı kapat: {name}", { name: user.full_name })}>
      <form className="space-y-3" onSubmit={submit(() => api.sksSetAccount(user.id, open, reason), open ? tr("Hesap yeniden açıldı.") : tr("Hesap kapatıldı."), onDone)}>
        <ErrorBox>{err}</ErrorBox>
        <p className="text-sm text-soft">
          {open
            ? tr("Kişi yeniden giriş yapabilecek; rolü ve üyelikleri kaldığı yerden sürer.")
            : tr("Kişinin açık oturumları kapanır ve yeniden giriş yapamaz. Üyelikleri ile kayıtları silinmez, hesabı istediğinizde geri açabilirsiniz.")}
        </p>
        {!open && <Duties user={user} />}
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

const FORMS = { role: RoleForm, password: PasswordForm, person: PersonForm, account: AccountForm, remove: RemoveForm };
