"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { parse, passwordSchema } from "../lib/schemas";
import { supabase } from "../lib/supabase";
import { tr } from "../lib/i18n";

/** Yazılanı gösterip gizleyebilen şifre alanı */
export function PasswordField({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [show, setShow] = useState(false);
  const action = show ? tr("Şifreyi gizle") : tr("Şifreyi göster");
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-center gap-1 text-xs font-medium text-soft">
        {label} <span className="text-accent">*</span>
      </label>
      <div className="relative">
        <input {...input} id={id} type={show ? "text" : "password"} required aria-describedby={hint && `${id}-h`} className="kb-input !pr-11" />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={action}
          title={action}
          className="kb-ring absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-mute hover:text-ink"
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint && (
        <span id={`${id}-h`} className="text-mute mt-1 block text-[11px]">
          {hint}
        </span>
      )}
    </div>
  );
}

/** Yeni şifreyi kaydeder ve öteki cihazlardaki oturumları kapatır */
export async function changePassword(next: string, repeat: string) {
  const password = parse(passwordSchema, next);
  if (password !== repeat) throw new Error("Yazdığınız iki şifre aynı değil.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    throw new Error(
      error.code === "same_password"
        ? "Yeni şifre eskisinden farklı olmalıdır."
        : error.code === "weak_password"
          ? "Bu şifre kolay tahmin edilir. Daha uzun veya karışık bir şifre seçin."
          : "Şifre değiştirilemedi. Çıkış yapıp yeniden giriş yaptıktan sonra deneyin.",
    );
  }
  await supabase.auth.signOut({ scope: "others" });
}
