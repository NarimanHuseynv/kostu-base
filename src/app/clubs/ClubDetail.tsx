"use client";

import { useState } from "react";
import Link from "next/link";
import { EyeOff, Globe, Mail } from "lucide-react";
import { api } from "../lib/api";
import { CLUB_ROLE_LABELS, CLUB_STATUS, SOCIAL_LABELS, approvedOf, eventIsOver, eventPath, fmtDate, fmtDateTime } from "../lib/constants";
import { tr, trx } from "../lib/i18n";
import type { Club, SocialKey } from "../lib/types";
import { ClubLogo } from "../components/brand";
import { useAct, useApp } from "../components/ctx";
import { Avatar, Badge, Button } from "../components/ui";
import { PhotoGrid } from "../components/media";
import { Videos, clipsOf } from "../components/video";

/** Kulübün tanıtımı: hızlı bakış penceresinde ve kulübün kendi sayfasında aynıdır */
export function ClubDetail({ club }: { club: Club }) {
  const app = useApp();
  const { busy, run } = useAct();
  const [comment, setComment] = useState("");
  const committees = app.data.committees.filter((c) => c.club_id === club.id);
  const members = app.data.members.filter((m) => m.club_id === club.id && m.status === "ACTIVE");
  const board = members.filter((m) => m.role !== "member");
  const socials = Object.entries(club.socials ?? {}).filter(([, url]) => url) as [SocialKey, string][];
  const secretary = club.secretary_id ? app.nameOf(club.secretary_id) : null;
  const comments = app.data.comments.filter((c) => c.club_id === club.id);
  const events = approvedOf(app.data.events).filter((e) => e.club_id === club.id);
  const mine = app.data.members.find((m) => m.club_id === club.id && m.user_id === app.profile?.id && m.status !== "REMOVED");
  const canModerate = app.isSks || app.myClubRole(club.id) === "president";
  const st = CLUB_STATUS[club.status];
  const intro = clipsOf(club, club.name);

  async function leave() {
    const ok = await app.confirmAsync({
      title: tr("Kulüpten ayrıl"),
      body: tr("{name} üyeliğiniz sona erecek. Yeniden katılmak için başvurmanız gerekir.", { name: club.name }),
      confirmText: tr("Ayrıl"),
      danger: true,
    });
    if (ok) await run(() => api.leaveClub(club.id), tr("Kulüpten ayrıldınız."));
  }
  async function hide(id: number) {
    const ok = await app.confirmAsync({
      title: tr("Yorumu kaldır"),
      body: tr("Yorum herkese açık görünümden çıkarılır; işlem denetim kaydına yazılır."),
      confirmText: tr("Kaldır"),
      danger: true,
    });
    if (ok) await run(() => api.hideComment(id), tr("Yorum kaldırıldı."));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <ClubLogo club={club} size={72} />
        <div className="min-w-0 flex-1 basis-52 space-y-2">
          <div className="flex flex-wrap gap-2">
            {club.status !== "ACTIVE" && <Badge tone={st.tone}>{st.label}</Badge>}
            <Badge tone="teal">{trx(club.category)}</Badge>
          </div>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
            {[
              [tr("Başkan"), club.president_id && app.nameOf(club.president_id)],
              [tr("Akademik danışman"), club.advisor_name ?? (club.president_id && tr("Atanmadı"))],
              [tr("Fakülte"), trx(club.faculty)],
              [tr("Kuruluş"), club.founded_on && fmtDate(club.founded_on)],
              [tr("Sekreter"), secretary],
              [tr("Üye sayısı"), club.president_id || members.length > 0 ? String(members.length) : null],
              [tr("Son güncelleme"), club.updated_at && fmtDate(club.updated_at)],
            ]
              .filter(([, v]) => v)
              .map(([l, v]) => (
                <div key={l} className="contents">
                  <dt className="text-mute">{l}</dt>
                  <dd className="text-ink">{v}</dd>
                </div>
              ))}
          </dl>
        </div>
        {club.status === "ACTIVE" && (!app.profile || app.profile.global_role === "student") && (
          <div>
            {!mine && (
              <Button
                disabled={busy}
                onClick={() =>
                  app.profile
                    ? run(() => api.applyMembership(club.id), club.president_id ? tr("Başvurunuz kulüp başkanına iletildi.") : tr("Başvurunuz SKS'ye iletildi."))
                    : app.requireAuth()
                }
              >
                {tr("Üyelik başvurusu yap")}
              </Button>
            )}
            {mine?.status === "PENDING" && <Badge tone="amber">{tr("Başvurunuz onay bekliyor")}</Badge>}
            {mine?.status === "ACTIVE" && mine.role !== "president" && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={leave}>
                {tr("Kulüpten ayrıl")}
              </Button>
            )}
          </div>
        )}
      </div>

      {(club.contact_email || socials.length > 0) && (
        <ul aria-label={tr("Kulüp iletişim adresleri")} className="flex flex-wrap gap-2 text-sm">
          {club.contact_email && (
            <li className="min-w-0">
              <a href={`mailto:${club.contact_email}`} className="kb-ring inline-flex max-w-full items-center gap-1.5 rounded-lg bg-wash px-3 py-1.5 text-ink hover:bg-wash2">
                <Mail size={15} className="shrink-0 text-link" /> <span className="min-w-0">{club.contact_email}</span>
              </a>
            </li>
          )}
          {socials.map(([k, url]) => (
            <li key={k} className="min-w-0">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="kb-ring inline-flex max-w-full items-center gap-1.5 rounded-lg bg-wash px-3 py-1.5 text-ink hover:bg-wash2"
              >
                <Globe size={15} className="shrink-0 text-link" /> {SOCIAL_LABELS[k]}
                {k === "instagram" && <span className="text-mute min-w-0">{url.replace(/^https:\/\/(www\.)?instagram\.com\/([^/?#]+).*$/, "@$2")}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      {club.description && <p className="text-soft">{club.description}</p>}
      {!!club.activity_areas?.length && (
        <div>
          <h3 className="mb-2 font-bold text-ink">{tr("Faaliyet alanları")}</h3>
          <div className="flex flex-wrap gap-2">
            {club.activity_areas.map((a) => (
              <Badge key={a} tone="indigo">
                {a}
              </Badge>
            ))}
          </div>
        </div>
      )}
      {club.vision && (
        <div>
          <h3 className="font-bold text-ink">{tr("Vizyon")}</h3>
          <p className="mt-1 text-soft">{club.vision}</p>
        </div>
      )}
      {intro.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold text-ink">{tr("Tanıtım videosu")}</h3>
          <Videos clips={intro} className="grid grid-cols-2 gap-3" />
        </section>
      )}

      <section>
        <h3 className="mb-2 font-bold text-ink">{tr("Yönetim kadrosu")}</h3>
        {board.length === 0 && <p className="text-mute text-sm">{tr("Görevliler henüz portala eklenmedi. Sorularınızı SKS'ye yazabilirsiniz.")}</p>}
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {board.map((m) => (
            <li key={m.id} className="flex items-center gap-2.5 rounded-lg bg-wash px-3 py-2">
              <Avatar name={app.nameOf(m.user_id)} color={app.colorOf(m.user_id)} size={32} />
              <span className="min-w-0 text-sm">
                <span className="block font-medium text-ink">{app.nameOf(m.user_id)}</span>
                <span className="text-mute text-xs">
                  {CLUB_ROLE_LABELS[m.role]}
                  {m.committee_id ? `, ${committees.find((c) => c.id === m.committee_id)?.name ?? ""}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {committees.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold text-ink">{tr("Komiteler")}</h3>
          <ul className="space-y-1.5 text-sm">
            {committees.map((c) => (
              <li key={c.id}>
                <span className="font-medium text-ink">{c.name}</span>
                {c.description && <span className="text-mute"> · {c.description}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {events.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold text-ink">{tr("Etkinlikler")}</h3>
          <ul className="divide-y divide-line text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 py-2">
                <Link href={eventPath(e.id)} className="kb-ring min-w-0 rounded text-ink hover:underline">
                  {e.title}
                </Link>
                <span className="text-mute shrink-0">{eventIsOver(e) ? tr("Tamamlandı") : fmtDateTime(e.start_time)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-3">
            <PhotoGrid events={events} />
            <Videos clips={events.flatMap((e) => clipsOf(e, e.title))} titled />
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 font-bold text-ink">{tr("Yorumlar")}</h3>
        {app.profile ? (
          <form
            className="mb-3 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run(() => api.postComment(club.id, comment), tr("Yorumunuz eklendi."))) setComment("");
            }}
          >
            <input
              aria-label={tr("Yorumunuz")}
              className="kb-input"
              maxLength={1000}
              placeholder={tr("Kulüp hakkında yorum yazın")}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button type="submit" disabled={busy || !comment.trim()}>
              {tr("Gönder")}
            </Button>
          </form>
        ) : (
          <p className="text-mute mb-3 text-sm">{tr("Yorum yazmak için giriş yapın.")}</p>
        )}
        <ul className="space-y-2">
          {comments.length === 0 && <li className="text-mute text-sm">{tr("Henüz yorum yok.")}</li>}
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 rounded-lg bg-wash px-3 py-2">
              <Avatar name={app.nameOf(c.user_id)} color={app.colorOf(c.user_id)} size={28} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold text-ink">
                  {app.nameOf(c.user_id)}
                  {c.hidden && <span className="ml-2 font-normal text-bad">{tr("Gizlendi")}</span>}
                </span>
                <span className="break-words text-soft">{c.content}</span>
              </span>
              {canModerate && !c.hidden && (
                <button
                  disabled={busy}
                  onClick={() => hide(c.id)}
                  className="kb-ring rounded p-1.5 text-mute hover:text-bad"
                  aria-label={tr("Yorumu kaldır")}
                  title={tr("Yorumu kaldır")}
                >
                  <EyeOff size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
