"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { recovery } from "../lib/supabase";
import { tr } from "../lib/i18n";
import { useApp } from "../components/ctx";
import { useForm } from "../components/forms";
import { PasswordField, changePassword } from "../components/password";
import { Button, ErrorBox } from "../components/ui";

/** E-postadaki yenileme bağlantısıyla gelen kişi yeni şifresini belirler */
export function NewPassword({ onDone }: { onDone: () => void }) {
  const { profile, ready } = useApp();
  const { busy, err, submit } = useForm();
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  if (recovery === "expired" || (ready && !profile))
    return (
      <div className="space-y-4">
        <ErrorBox>{tr("Bağlantının süresi dolmuş veya daha önce kullanılmış. Giriş yapmayı deneyin; gerekirse “Şifremi unuttum” ile yenisini isteyin.")}</ErrorBox>
        <Button onClick={onDone}>{tr("Girişe dön")}</Button>
      </div>
    );
  if (!profile)
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-mute">
        <Loader2 className="animate-spin" size={18} /> {tr("Yükleniyor…")}
      </p>
    );
  return (
    <form className="mx-auto max-w-lg space-y-3" onSubmit={submit(() => changePassword(next, repeat), tr("Şifreniz değiştirildi."), onDone)}>
      <ErrorBox>{err}</ErrorBox>
      <p className="text-sm text-soft">{tr("{x} hesabı için yeni şifre yazın. Öteki cihazlardaki oturumlarınız kapanır.", { x: profile.email })}</p>
      <PasswordField label={tr("Yeni şifre")} hint={tr("En az 8 karakter")} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      <PasswordField label={tr("Yeni şifre (yeniden)")} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      <Button type="submit" className="w-full" disabled={busy}>
        {tr("Şifreyi kaydet")}
      </Button>
    </form>
  );
}
