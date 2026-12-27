"use client";

import { useState } from "react";
import { CalendarSync } from "lucide-react";
import { tr } from "../lib/i18n";
import type { Club } from "../lib/types";
import { useApp } from "../components/ctx";
import { Button, Field, Modal } from "../components/ui";

/** Takvim aboneliği: adres bir kez eklenir, sonraki etkinlikler ve iptaller kendiliğinden yansır */
export function SubscribeButton({ club }: { club?: Club }) {
  const { notify } = useApp();
  const [url, setUrl] = useState("");
  const web = url.replace(/^https?:/, "webcal:");
  const link = "kb-ring inline-flex items-center justify-center rounded-lg border border-edge bg-surface px-4 py-2 text-sm text-ink hover:bg-wash2";
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setUrl(`${window.location.origin}/api/calendar${club ? `?club=${club.slug ?? club.id}` : ""}`)}>
        <CalendarSync size={15} /> {tr("Takvime abone ol")}
      </Button>
      {url && (
        <Modal open onClose={() => setUrl("")} title={club ? tr("Takvime abone ol: {name}", { name: club.name }) : tr("Takvime abone ol")}>
          <div className="space-y-4">
            <p className="text-sm text-soft">{tr("Bu adresi takvim uygulamanıza bir kez ekleyin. Yeni, değişen ve iptal edilen etkinlikler kendiliğinden güncellenir.")}</p>
            <Field label={tr("Takvim adresi")}>
              <input className="kb-input" readOnly value={url} onFocus={(e) => e.target.select()} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  navigator.clipboard.writeText(url).then(
                    () => notify(tr("Bağlantı kopyalandı.")),
                    () => notify(url, "info"),
                  )
                }
              >
                {tr("Adresi kopyala")}
              </Button>
              <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(web)}`} target="_blank" rel="noreferrer" className={link}>
                {tr("Google Takvim")}
              </a>
              <a href={web} className={link}>
                Apple / Outlook
              </a>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
