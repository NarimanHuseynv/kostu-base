"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { istDay } from "../lib/constants";
import { tr } from "../lib/i18n";
import type { Announcement } from "../lib/types";
import { Button, Card, ErrorBox, Field } from "../components/ui";
import { FileInput, useForm } from "../components/forms";

/** Yeni duyuru yayımlar */
export function AnnouncementForm({ clubId }: { clubId: number | null }) {
  return (
    <Card className="p-5">
      <h3 className="mb-3 text-lg font-bold text-ink">{clubId ? tr("Kulüp duyurusu") : tr("Genel duyuru")}</h3>
      <AnnouncementFields clubId={clubId} />
    </Card>
  );
}

/** item: yayındaki duyuru düzenlenir (yalnızca süper admin) */
export function AnnouncementFields({ clubId, item, onDone }: { clubId: number | null; item?: Announcement; onDone?: () => void }) {
  const [t, setT] = useState(item?.title ?? "");
  const [b, setB] = useState(item?.body ?? "");
  const [pin, setPin] = useState(item?.pinned ?? false);
  const [until, setUntil] = useState(item?.expires_at ?? "");
  const [image, setImage] = useState(item?.image_url ?? null);
  const [round, setRound] = useState(0); // dosya alanı yayımdan veya kaldırmadan sonra boş başlar
  const clearImage = () => {
    setImage(null);
    setRound((n) => n + 1);
  };
  const { busy, err, submit } = useForm();
  const reset = () => {
    setT("");
    setB("");
    setPin(false);
    setUntil("");
    clearImage();
  };
  return (
    <form
      className="space-y-3"
      onSubmit={
        item
          ? submit(() => api.superSaveAnnouncement(item.id, t, b, pin, until, image), tr("Duyuru güncellendi."), onDone ?? reset)
          : submit(() => api.postAnnouncement(t, b, clubId, pin, until, image), tr("Duyuru yayımlandı."), reset)
      }
    >
      <ErrorBox>{err}</ErrorBox>
      <Field label={tr("Başlık")} required>
        <input className="kb-input" value={t} onChange={(e) => setT(e.target.value)} required />
      </Field>
      <Field label={tr("Metin")}>
        <textarea className="kb-input" rows={item ? 6 : 3} value={b} onChange={(e) => setB(e.target.value)} />
      </Field>
      <FileInput key={round} bucket="club-media" label={tr("Afiş veya görsel")} value={image === item?.image_url ? null : image} onChange={setImage} />
      {image && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- depolama adresi */}
          <img src={image} alt="" className="h-20 w-20 rounded-lg bg-wash object-contain" />
          <span className="min-w-0 text-sm">
            <span className="block text-soft">{tr("Görseldeki tarih ve yeri metne de yazın; ekran okuyucu görseli okuyamaz.")}</span>
            <button type="button" onClick={clearImage} className="kb-ring rounded font-medium text-link hover:underline">
              {tr("Görseli kaldır")}
            </button>
          </span>
        </div>
      )}
      <Field label={tr("Bitiş tarihi")} hint={tr("Boş bırakılırsa süresiz yayında kalır")}>
        <input type="date" className="kb-input" min={item ? undefined : istDay(new Date())} value={until} onChange={(e) => setUntil(e.target.value)} />
      </Field>
      {!clubId && (
        <label className="flex items-center gap-2 text-sm text-soft">
          <input type="checkbox" className="accent-brand" checked={pin} onChange={(e) => setPin(e.target.checked)} /> {tr("Ana sayfada en üstte sabitle")}
        </label>
      )}
      <Button type="submit" className={item ? "w-full" : ""} disabled={busy}>
        {item ? tr("Kaydet") : tr("Yayımla")}
      </Button>
    </form>
  );
}
