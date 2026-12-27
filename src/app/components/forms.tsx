"use client";

import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { FileText, Loader2, Lock } from "lucide-react";
import { UPLOADS, acceptOf, api, openDocument, uploadFile, type Bucket } from "../lib/api";
import { PROGRAMS } from "../lib/kostu";
import { tr, trx } from "../lib/i18n";
import { fold } from "../lib/search";
import type { Decision, DocBucket } from "../lib/types";
import { errMsg, useAct, useApp } from "./ctx";
import { Button, ErrorBox, Field, Modal } from "./ui";

export type Ev = { target: { value: string } };

/** Form gönderimi: doğrulama hatası formun içinde gösterilir */
export function useForm() {
  const { reload, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = (fn: () => Promise<unknown>, ok: string, done: () => void) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await fn();
      await reload();
      notify(ok);
      done();
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  };
  return { busy, err, submit };
}

/** Bölüm adı serbest yazılır; seçili fakültenin resmî programları öneri olarak açılır */
export function DepartmentInput({ faculty, ...input }: { faculty: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <>
      <input className="kb-input" list={id} autoComplete="off" {...input} />
      <datalist id={id}>
        {(PROGRAMS[faculty] ?? [...new Set(Object.values(PROGRAMS).flat())]).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </>
  );
}

/** Tarayıcının kendi dosya düğmesi arayüz dilini izlemez: saydam olarak üstte durur, görünen düğmeyi biz yazarız */
export function FileButton({ name, ...input }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className="kb-input relative flex items-center gap-3 has-[:disabled]:opacity-60 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-link">
      <span className="shrink-0 rounded-md bg-wash2 px-3 py-1 font-medium text-ink">{tr("Dosya seç")}</span>
      <span className="truncate text-mute">{name || tr("Dosya seçilmedi")}</span>
      <input type="file" title="" className="absolute inset-0 w-full cursor-pointer opacity-0" {...input} />
    </span>
  );
}

export function FileInput({
  bucket,
  value,
  onChange,
  label,
  required,
}: {
  bucket: Bucket;
  value: string | null;
  onChange: (v: string) => void;
  label: string;
  required?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const lim = UPLOADS[bucket];
  return (
    <Field label={label} required={required} hint={tr("{x}, en fazla {n} MB", { x: trx(lim.label), n: lim.mb })}>
      <FileButton
        name={name}
        accept={acceptOf(bucket)}
        disabled={busy}
        onChange={async (e) => {
          const input = e.target;
          const f = input.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr("");
          setName(f.name);
          try {
            onChange(await uploadFile(f, bucket));
          } catch (x) {
            setErr(errMsg(x));
            input.value = "";
            setName("");
          } finally {
            setBusy(false);
          }
        }}
      />
      <span className="mt-1 block text-xs" aria-live="polite">
        {busy ? (
          <span className="flex items-center gap-1 text-soft">
            <Loader2 size={12} className="animate-spin" /> {tr("Yükleniyor")}
          </span>
        ) : err ? (
          <span className="text-bad">{trx(err)}</span>
        ) : value ? (
          <span className="text-ok">{tr("Dosya yüklendi")}</span>
        ) : null}
      </span>
    </Field>
  );
}

export function DocButton({ path, bucket, label = tr("Belgeyi aç") }: { path: string; bucket?: DocBucket; label?: string }) {
  const { notify } = useApp();
  return (
    <Button variant="secondary" size="sm" onClick={() => openDocument(path, bucket).catch((e) => notify(errMsg(e), "error"))}>
      <FileText size={14} /> {label}
    </Button>
  );
}

/** FG-08: tek iptal hakkı uyarısıyla kayıt iptali (etkinlik kartı ve profil aynı akışı kullanır) */
export function useCancelRsvp() {
  const { confirmAsync } = useApp();
  const { busy, run } = useAct();
  const cancel = async (eventId: number) => {
    const ok = await confirmAsync({
      title: tr("Kaydı iptal et"),
      confirmText: tr("Kaydı iptal et"),
      danger: true,
      body: tr("Kaydınızı iptal ettiğinizde yeriniz yedek katılımcıya devredilecek ve bu etkinliğe bir daha başvuramayacaksınız."),
    });
    if (ok) await run(() => api.cancelRsvp(eventId), tr("Kaydınız iptal edildi."));
  };
  return { busy, cancel };
}

/** Onay / revizyon / ret kararı. Ret ve revizyonda gerekçe zorunludur; gerekçeyi kimin okuyabildiği altında yazar. */
export function DecisionBar({
  onDecide,
  approveLabel,
  revise = true,
  reject = true,
  done,
}: {
  onDecide: (d: Decision, note: string) => Promise<unknown>;
  approveLabel: string;
  revise?: boolean;
  reject?: boolean;
  done: string;
}) {
  const { busy, run } = useAct();
  const { notify, confirmAsync } = useApp();
  const [note, setNote] = useState("");
  // SRS 3.5.3: karar iki adımda verilir
  const go = async (d: Decision) => {
    if (d !== "approve" && !note.trim()) return notify(tr("Ret ve revizyon için gerekçe yazın."), "error");
    const ask = {
      approve: { title: approveLabel, confirmText: tr("Onayla"), body: tr("Kararınız kaydedilecek ve ilgililere bildirim gidecek.") },
      revise: { title: tr("Revizyon iste"), confirmText: tr("Revizyon iste"), body: tr("Kayıt, notunuzla birlikte düzeltilmek üzere geri gönderilecek.") },
      reject: { title: tr("Talebi reddet"), confirmText: tr("Reddet"), body: tr("Talep notunuzla birlikte reddedilecek. Bu karar geri alınamaz."), danger: true },
    }[d];
    if (await confirmAsync(ask)) await run(() => onDecide(d, note.trim()), done);
  };
  return (
    <div className="mt-4 space-y-2 border-t border-line pt-4">
      <textarea
        aria-label={tr("Değerlendirme notu")}
        className="kb-input"
        rows={2}
        placeholder={reject ? tr("Değerlendirme notu (ret ve revizyonda zorunlu)") : tr("Değerlendirme notu (revizyonda zorunlu)")}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <p className="text-mute flex items-center gap-1.5 text-xs">
        <Lock size={12} className="shrink-0" /> {tr("Notu yalnızca SKS, akademik danışman, kulüp başkanı ve yardımcısı görür.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => go("approve")}>
          {approveLabel}
        </Button>
        {revise && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => go("revise")}>
            {tr("Revizyon iste")}
          </Button>
        )}
        {reject && (
          <Button size="sm" variant="danger" disabled={busy} onClick={() => go("reject")}>
            {tr("Reddet")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Geri alınamayan silme: yanlış kayda basılmasın diye kaydın adı yazılmadan düğme açılmaz. children: neyin silineceği */
export function DeleteForm({
  name,
  done,
  onDelete,
  onClose,
  onDone = onClose,
  children,
}: {
  name: string;
  done: string;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
  onDone?: () => void;
  children: ReactNode;
}) {
  const { busy, err, submit } = useForm();
  const [typed, setTyped] = useState("");
  return (
    <Modal open onClose={onClose} title={tr("Kalıcı olarak sil: {name}", { name })}>
      <form className="space-y-3" onSubmit={submit(onDelete, done, onDone)}>
        <ErrorBox>{err}</ErrorBox>
        {children}
        <Field label={tr("Onaylamak için {x} yazın", { x: name })} required>
          <input className="kb-input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} required />
        </Field>
        <Button type="submit" variant="danger" className="w-full" disabled={busy || fold(typed.trim()) !== fold(name)}>
          {tr("Kalıcı olarak sil")}
        </Button>
      </form>
    </Modal>
  );
}

// ===================== KULÜP KURULUŞ BAŞVURUSU =====================
export function AdvisorSelect({ value, onChange }: { value: string; onChange: (e: Ev) => void }) {
  const { data } = useApp();
  const advisors = Object.values(data.profiles)
    .filter((p) => p.global_role === "academic_advisor")
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
  return (
    <Field label={tr("Akademik danışman")} required hint={advisors.length ? undefined : tr("Kayıtlı danışman yok; SKS bir akademisyene danışman rolü vermelidir.")}>
      <select className="kb-input" value={value} onChange={onChange} required>
        <option value="">{tr("Seçin")}</option>
        {advisors.map((a) => (
          <option key={a.id} value={a.id}>
            {a.full_name}
          </option>
        ))}
      </select>
    </Field>
  );
}
