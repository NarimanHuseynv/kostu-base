"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";
import { disablePush, enablePush, pushEnabled, pushSupported } from "../lib/push";
import { exportJson } from "../lib/export";
import { supabase } from "../lib/supabase";
import { errMsg, useAct, useApp } from "../components/ctx";
import { useForm } from "../components/forms";
import { PasswordField, changePassword } from "../components/password";
import { Button, Card, ErrorBox, Field, Modal } from "../components/ui";
import { tr } from "../lib/i18n";

/** Site kapalıyken de gelen tarayıcı bildirimleri; abonelik cihaza özeldir */
export function PushCard() {
  const { notify } = useApp();
  const [state, setState] = useState<"loading" | "none" | "off" | "on">("loading");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void pushEnabled()
      .catch(() => false)
      .then((on) => setState(!pushSupported() ? "none" : on ? "on" : "off"));
  }, []);
  const act = async (fn: () => Promise<unknown>, next: "on" | "off", ok: string) => {
    setBusy(true);
    try {
      await fn();
      setState(next);
      notify(ok);
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-5">
      <h3 className="mb-1 text-lg font-bold text-ink">{tr("Tarayıcı bildirimleri")}</h3>
      <p className="text-mute mb-3 text-sm">
        {state === "none"
          ? tr("Bu tarayıcı bildirimleri desteklemiyor veya sunucuda henüz ayarlanmadı.")
          : tr("Onay, görev ve yedek liste bildirimleri site kapalıyken de bu cihaza gelir.")}
      </p>
      {state === "off" && (
        <Button disabled={busy} onClick={() => act(enablePush, "on", tr("Bu cihazda bildirimler açıldı."))}>
          {tr("Bildirimleri aç")}
        </Button>
      )}
      {state === "on" && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => act(api.testPush, "on", tr("Deneme bildirimi gönderildi."))}>
            {tr("Deneme bildirimi gönder")}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => act(disablePush, "off", tr("Bu cihazda bildirimler kapatıldı."))}>
            {tr("Kapat")}
          </Button>
        </div>
      )}
    </Card>
  );
}

/** Şifre değişikliği eski şifreyle doğrulanır; açık kalmış oturumlar tek düğmeyle kapatılır */
export function SecurityCard() {
  const { profile } = useApp();
  const { busy, err, submit } = useForm();
  const { busy: closing, run } = useAct();
  const [open, setOpen] = useState(false);
  const blank = { old: "", next: "", repeat: "" };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  async function save() {
    const { error } = await supabase.auth.signInWithPassword({ email: profile!.email, password: f.old });
    if (error) throw new Error(error.status === 400 ? "Şu anki şifreniz hatalı." : "Giriş sunucusuna ulaşılamadı. Biraz sonra yeniden deneyin.");
    await changePassword(f.next, f.repeat);
  }
  return (
    <Card className="p-5">
      <h3 className="mb-1 text-lg font-bold text-ink">{tr("Şifre ve oturumlar")}</h3>
      <p className="text-mute mb-3 text-sm">{tr("Şifreniz değişince öteki cihazlardaki oturumlarınız kapanır.")}</p>
      {open ? (
        <form
          className="space-y-3"
          onSubmit={submit(save, tr("Şifreniz değiştirildi."), () => {
            setF(blank);
            setOpen(false);
          })}
        >
          <ErrorBox>{err}</ErrorBox>
          <PasswordField label={tr("Şu anki şifre")} autoComplete="current-password" value={f.old} onChange={set("old")} />
          <PasswordField label={tr("Yeni şifre")} hint={tr("En az 8 karakter")} autoComplete="new-password" value={f.next} onChange={set("next")} />
          <PasswordField label={tr("Yeni şifre (yeniden)")} autoComplete="new-password" value={f.repeat} onChange={set("repeat")} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {tr("Şifreyi değiştir")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setF(blank);
                setOpen(false);
              }}
            >
              {tr("Vazgeç")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setOpen(true)}>
            {tr("Şifreyi değiştir")}
          </Button>
          <Button
            variant="ghost"
            disabled={closing}
            onClick={() =>
              run(async () => {
                const { error } = await supabase.auth.signOut({ scope: "others" });
                if (error) throw new Error("Oturumlar kapatılamadı. Biraz sonra yeniden deneyin.");
              }, tr("Öteki cihazlardaki oturumlarınız kapatıldı."))
            }
          >
            {tr("Öteki oturumları kapat")}
          </Button>
        </div>
      )}
    </Card>
  );
}

/** KVKK m.11: kişi, hakkında tutulan veriyi görebilir ve alabilir */
export function DataCard() {
  const { data, profile } = useApp();
  const mine = <T extends { user_id: string }>(list: T[]) => list.filter((x) => x.user_id === profile!.id);
  const title = (id: number) => data.events.find((e) => e.id === id)?.title ?? null;
  const club = (id: number) => data.clubs.find((c) => c.id === id)?.name ?? null;
  const save = () =>
    exportJson(tr("KOSTÜ Base verilerim"), {
      exported_at: new Date().toISOString(),
      profile,
      memberships: mine(data.members).map((m) => ({ ...m, club: club(m.club_id) })),
      registrations: mine(data.registrations).map((r) => ({ ...r, event: title(r.event_id) })),
      feedback: mine(data.feedback).map((f) => ({ ...f, event: title(f.event_id) })),
      comments: mine(data.comments).map((c) => ({ ...c, club: club(c.club_id) })),
      tasks: data.tasks.filter((t) => t.assignee_id === profile!.id),
      messages: data.messages.filter((m) => m.sender_id === profile!.id),
      notifications: data.notifications,
    });
  return (
    <Card className="p-5">
      <h3 className="mb-1 text-lg font-bold text-ink">{tr("Verilerim")}</h3>
      <p className="text-mute mb-3 text-sm">{tr("Profiliniz, üyelikleriniz, kayıtlarınız, yorumlarınız ve bildirimleriniz tek dosyada iner.")}</p>
      <Button variant="secondary" onClick={save}>
        {tr("Verilerimi indir (JSON)")}
      </Button>
    </Card>
  );
}

/** FG-15 / KVKK: kişisel veriler silinir; kulüp başkanı önce başkanlığı devretmelidir */
export function CloseAccount() {
  const app = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const president = app.data.members.some((m) => m.user_id === app.profile?.id && m.role === "president" && m.status === "ACTIVE");
  return (
    <Card className="p-5">
      <h3 className="mb-1 text-lg font-bold text-ink">{tr("Hesabı kapat")}</h3>
      <p className="text-mute mb-3 text-sm">
        {president
          ? tr("Kulüp başkanı olduğunuz için önce kulüp panelinden başkanlığı devretmelisiniz.")
          : tr("Adınız, numaranız ve iletişim bilgileriniz silinir; etkinlik katılım sayıları anonim kalır.")}
      </p>
      <Button variant="danger" size="sm" disabled={president} onClick={() => setOpen(true)}>
        {tr("Hesabımı kapat")}
      </Button>
      {open && (
        <Modal open onClose={() => setOpen(false)} size="sm" title={tr("Hesabı kapat")}>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr("");
              try {
                await api.closeAccount(mail);
                await disablePush().catch(() => undefined);
                await supabase.auth.signOut({ scope: "local" });
                await app.reload();
                router.push("/");
                app.notify(tr("Hesabınız kapatıldı."));
              } catch (x) {
                setErr(errMsg(x));
                setBusy(false);
              }
            }}
          >
            <ErrorBox>{err}</ErrorBox>
            <p className="text-sm text-soft">{tr("Bu işlem geri alınamaz. Kulüp üyelikleriniz ve gelecek etkinlik kayıtlarınız sona erer.")}</p>
            <Field label={tr("Onaylamak için {x} yazın", { x: app.profile?.email ?? "" })} required>
              <input className="kb-input" autoComplete="off" value={mail} onChange={(e) => setMail(e.target.value)} required />
            </Field>
            <Button type="submit" variant="danger" className="w-full" disabled={busy || mail.trim().toLowerCase() !== app.profile?.email}>
              {tr("Hesabımı kalıcı olarak kapat")}
            </Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
