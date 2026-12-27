"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { tr } from "../lib/i18n";
import { useAct, useApp } from "../components/ctx";
import { Button, Field, Modal, StarRating } from "../components/ui";

export function FeedbackModal({ eventId, onClose }: { eventId: number; onClose: () => void }) {
  const { data, profile } = useApp();
  const { busy, run } = useAct();
  const ev = data.events.find((e) => e.id === eventId);
  const mine = data.feedback.find((f) => f.event_id === eventId && f.user_id === profile?.id);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? "");

  return (
    <Modal open onClose={onClose} title={tr("Etkinliği değerlendir")} size="sm">
      <p className="mb-3 font-semibold text-ink">{ev?.title}</p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run(() => api.submitFeedback(eventId, rating, comment), tr("Değerlendirmeniz kaydedildi."))) onClose();
        }}
      >
        <div className="flex flex-col items-center gap-1 rounded-xl bg-wash py-4">
          <StarRating value={rating} onChange={setRating} size={32} />
          <span className="text-mute text-sm">{rating ? `${rating} / 5` : tr("Puan seçin")}</span>
        </div>
        <Field label={tr("Yorum")}>
          <textarea className="kb-input min-h-24" maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy || rating === 0}>
          {mine ? tr("Değerlendirmeyi güncelle") : tr("Değerlendirmeyi gönder")}
        </Button>
      </form>
    </Modal>
  );
}
