"use client";

import { useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { landingPath } from "../lib/api";
import { CLASS_LEVELS, FACULTIES, classLabel, isStudentNo } from "../lib/constants";
import { SKS } from "../lib/kostu";
import { campusEmail, parse, registerSchema } from "../lib/schemas";
import { supabase } from "../lib/supabase";
import { BrandWide } from "./brand";
import { errMsg, useApp } from "./ctx";
import { DepartmentInput } from "./forms";
import { PasswordField } from "./password";
import { Button, ErrorBox, Field, Modal, Options } from "./ui";
import { tr } from "../lib/i18n";

const BLANK = { full_name: "", student_no: "", faculty: FACULTIES[0], department: "", class_level: "1", email: "", password: "" };

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={tr("Portala giriş")}>
      <div className="mb-5 flex justify-center">
        <BrandWide width={190} />
      </div>
      <AuthForm onDone={onClose} />
    </Modal>
  );
}

/** Giriş, kayıt ve şifre yenileme isteği: hem pencerede hem /login sayfasında kullanılır */
export function AuthForm({ onDone }: { onDone: () => void }) {
  const { notify, reload } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [sent, setSent] = useState(""); // gönderilen e-postanın açıklaması
  const [unconfirmed, setUnconfirmed] = useState("");
  const [by, setBy] = useState<"student" | "staff">("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  // Öğrenci numarası iki kurumsal alan adında denenir; numaradan e-posta
  // döndüren herkese açık bir uç bilinçli olarak yoktur (KVKK).
  async function signIn(id: string): Promise<boolean> {
    const emails = by === "student" ? [`${id}@ogrenci.kocaelisaglik.edu.tr`, `${id}@kocaelisaglik.edu.tr`] : [parse(campusEmail, id)];
    for (const email of emails) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return true;
      if (error.code === "email_not_confirmed") {
        setUnconfirmed(email);
        throw new Error("E-posta adresinizi henüz onaylamadınız. Gelen kutunuzdaki bağlantıya tıklayın.");
      }
      if (error.code === "user_banned") throw new Error("Bu hesap kapatılmış. Bilgi için sks@kocaelisaglik.edu.tr adresine yazın.");
      if (error.status !== 400) throw new Error("Giriş sunucusuna ulaşılamadı. Biraz sonra yeniden deneyin.");
    }
    return false;
  }

  /** E-posta gönderen istekler; hesabın var olup olmadığı yanıttan anlaşılmaz */
  async function mail(send: () => Promise<{ error: { status?: number } | null }>, ok: string) {
    const { error } = await send();
    if (error)
      throw new Error(
        error.status === 429 ? "Kısa sürede çok fazla istek gönderildi. Birkaç dakika sonra yeniden deneyin." : "E-posta gönderilemedi. Biraz sonra yeniden deneyin.",
      );
    setSent(ok);
  }
  const resend = () => {
    setErr("");
    setUnconfirmed("");
    void mail(() => supabase.auth.resend({ type: "signup", email: unconfirmed }), tr("Onay e-postası yeniden gönderildi.")).catch((x) => setErr(errMsg(x)));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setSent("");
    setUnconfirmed("");
    setBusy(true);
    try {
      if (mode === "forgot") {
        const email = parse(campusEmail, f.email);
        await mail(
          () => supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` }),
          tr("Bu adresle kayıtlı bir hesap varsa yenileme bağlantısı birkaç dakika içinde gelir. Gelmezse istenmeyen e-posta klasörüne bakın."),
        );
        return;
      }
      if (mode === "login") {
        const id = identifier.trim();
        if (by === "student" && !isStudentNo(id)) throw new Error("Öğrenci numarası 9 haneli olmalıdır.");
        if (!(await signIn(id))) {
          throw new Error(
            by === "student"
              ? "Öğrenci numarası veya şifre hatalı. Ad-soyad biçimli e-postayla kayıt olduysanız Kurumsal e-posta sekmesini kullanın."
              : "E-posta veya şifre hatalı.",
          );
        }
        await reload();
        notify(tr("Giriş yapıldı."));
        // FG-02: rol paneline geç. Kulüp kadrosu, giriş penceresini bir etkinlikten açtıysa orada kalır.
        const path = await landingPath();
        if (path && (path !== "/panel" || pathname === "/")) router.push(path);
      } else {
        const { email, password: pw, ...meta } = parse(registerSchema, f);
        // Profil, veritabanındaki kayıt tetikleyicisi tarafından bu bilgilerle oluşturulur
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { data: meta } });
        if (error) {
          throw new Error(
            /already registered/i.test(error.message)
              ? "Bu e-postayla zaten bir hesap var."
              : /database error/i.test(error.message)
                ? "Kayıt kabul edilmedi. E-posta alan adını ve öğrenci numarasının daha önce kullanılmadığını kontrol edin."
                : error.message,
          );
        }
        if (data.session) await reload();
        notify(data.session ? tr("Hesabınız oluşturuldu.") : tr("Hesabınız oluşturuldu. E-postanıza gelen onay bağlantısına tıklayın."), data.session ? "success" : "info");
      }
      setPassword("");
      setF(BLANK);
      onDone();
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  }

  const go = (next: typeof mode) => {
    // Öğrenci numarasını yazmış kişi adresini yeniden yazmasın
    if (next === "forgot") setF((p) => ({ ...p, email: isStudentNo(identifier) ? `${identifier.trim()}@ogrenci.kocaelisaglik.edu.tr` : by === "staff" ? identifier : p.email }));
    setMode(next);
    setErr("");
    setSent("");
    setUnconfirmed("");
  };
  const link = "kb-ring rounded text-sm font-medium text-link hover:underline";
  const seg = (on: boolean) =>
    `kb-ring flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${on ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-soft hover:text-ink"}`;

  return (
    <div className="mx-auto max-w-lg">
      <ErrorBox>{err}</ErrorBox>
      <div role="status">
        {sent && <p className="mb-3 rounded-lg border border-ok-line bg-ok-bg px-3 py-2 text-sm text-ok">{sent}</p>}
        {unconfirmed && (
          <button type="button" onClick={resend} className={`mb-3 ${link}`}>
            {tr("Onay e-postasını yeniden gönder")}
          </button>
        )}
      </div>
      <form onSubmit={submit} className="space-y-3">
        {mode === "forgot" ? (
          <>
            <h3 className="font-bold text-ink">{tr("Şifremi unuttum")}</h3>
            <p className="text-sm text-soft">{tr("Kurumsal e-postanızı yazın; yeni şifre belirleyeceğiniz bağlantıyı gönderelim.")}</p>
            <Field label={tr("Kurumsal e-posta")} required hint={tr("Öğrenciler: numaranız@ogrenci.kocaelisaglik.edu.tr")}>
              <input className="kb-input" type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
            </Field>
          </>
        ) : mode === "login" ? (
          <>
            <div className="flex gap-1 rounded-xl bg-wash p-1">
              <button type="button" aria-pressed={by === "student"} className={seg(by === "student")} onClick={() => setBy("student")}>
                {tr("Öğrenci girişi")}
              </button>
              <button type="button" aria-pressed={by === "staff"} className={seg(by === "staff")} onClick={() => setBy("staff")}>
                {tr("Kurumsal e-posta")}
              </button>
            </div>
            <Field
              label={by === "student" ? tr("Öğrenci numarası") : tr("Kurumsal e-posta")}
              required
              hint={by === "staff" ? tr("SKS ve akademik danışman hesapları da buradan girer.") : undefined}
            >
              <input
                className="kb-input"
                name="identifier"
                autoComplete="username"
                inputMode={by === "student" ? "numeric" : "email"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </Field>
            <PasswordField label={tr("Şifre")} name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => go("forgot")} className={link}>
              {tr("Şifremi unuttum")}
            </button>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={tr("Ad soyad")} required>
              <input className="kb-input" autoComplete="name" value={f.full_name} onChange={set("full_name")} required />
            </Field>
            <Field label={tr("Öğrenci numarası")} required hint={tr("9 haneli")}>
              <input className="kb-input" inputMode="numeric" value={f.student_no} onChange={set("student_no")} required />
            </Field>
            <Field label={tr("Fakülte")} required>
              <select className="kb-input" value={f.faculty} onChange={set("faculty")}>
                <Options of={FACULTIES} />
              </select>
            </Field>
            <Field label={tr("Bölüm")} required>
              <DepartmentInput faculty={f.faculty} value={f.department} onChange={set("department")} required />
            </Field>
            <Field label={tr("Sınıf")} required>
              <select className="kb-input" value={f.class_level} onChange={set("class_level")}>
                <Options of={CLASS_LEVELS} text={classLabel} />
              </select>
            </Field>
            <Field label={tr("Kurumsal e-posta")} required hint={tr("@ogrenci.kocaelisaglik.edu.tr veya @kocaelisaglik.edu.tr")}>
              <input className="kb-input" type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
            </Field>
            <PasswordField label={tr("Şifre")} hint={tr("En az 8 karakter")} autoComplete="new-password" value={f.password} onChange={set("password")} />
          </div>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" size={16} />} {{ login: tr("Giriş yap"), register: tr("Kayıt ol"), forgot: tr("Bağlantıyı gönder") }[mode]}
        </Button>
      </form>
      <button className={`mx-auto mt-4 block ${link}`} onClick={() => go(mode === "login" ? "register" : "login")}>
        {{ login: tr("Hesabınız yok mu? Kayıt olun"), register: tr("Hesabınız var mı? Giriş yapın"), forgot: tr("Girişe dön") }[mode]}
      </button>
      <p className="text-mute mt-4 border-t border-line pt-4 text-center text-xs">
        {tr("Hesabınıza giremiyorsanız SKS’ye yazın:")}{" "}
        <a href={`mailto:${SKS.email}`} className="kb-ring rounded text-link underline">
          {SKS.email}
        </a>
      </p>
    </div>
  );
}
