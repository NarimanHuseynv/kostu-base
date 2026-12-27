"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { ADVISOR_SCOPES, CLUB_ROLE_LABELS, CUSTODY_STATUS, DECISION_LABELS, GLOBAL_ROLE_LABELS, fmtDateTime } from "../lib/constants";
import { exportXlsx } from "../lib/export";
import { tr, trx, type Key } from "../lib/i18n";
import { matches } from "../lib/search";
import { SITE_LABELS } from "../lib/site";
import type { AuditEntry } from "../lib/types";
import { useApp } from "../components/ctx";
import { Button, Card, Table } from "../components/ui";

type Group = "club" | "member" | "event" | "reservation" | "other";
/** İşlem kodunun ":" öncesi → bölümü ve okunur adı */
const ACTIONS: Record<string, [Group, Key]> = {
  club_apply: ["club", "Kulüp başvurusu"],
  advisor_review_club: ["club", "Kulüp başvurusu: danışman kararı"],
  sks_review_club: ["club", "Kulüp başvurusu: SKS kararı"],
  sks_create_club: ["club", "Kulüp açıldı"],
  club_activate: ["club", "Kulüp aktifleştirildi"],
  club_close: ["club", "Kulüp pasife alındı"],
  club_update: ["club", "Kulüp bilgileri güncellendi"],
  club_rename: ["club", "Kulübün adı değişti"],
  club_delete: ["club", "Kulüp silindi"],
  club_private_info: ["club", "Kulüp notu ve kurucu numaraları gizlendi"],
  advisor_change: ["club", "Kulüp danışmanı değişti"],
  committee_save: ["club", "Komite kaydedildi"],
  committee_delete: ["club", "Komite silindi"],
  meeting_save: ["club", "Karar defterine yazıldı"],
  meeting_delete: ["club", "Karar defterinden silindi"],
  presidency_change: ["member", "Kulüp başkanını SKS değiştirdi"],
  presidency_transfer: ["member", "Başkanlık devredildi"],
  member_apply: ["member", "Üyelik başvurusu"],
  member_approve: ["member", "Üyelik onaylandı"],
  member_reject: ["member", "Üyelik başvurusu reddedildi"],
  member_invite: ["member", "Kaydı beklenen öğrenci eklendi"],
  member_invite_cancel: ["member", "Bekleyen atama kaldırıldı"],
  member_set: ["member", "Kadro görevi verildi"],
  member_remove: ["member", "Üyelikten çıkarıldı"],
  member_leave: ["member", "Kulüpten ayrıldı"],
  event_create: ["event", "Etkinlik talebi açıldı"],
  event_resubmit: ["event", "Etkinlik düzeltilip yeniden gönderildi"],
  event_cancel: ["event", "Etkinlik talebi geri çekildi"],
  event_cancel_approved: ["event", "Yayındaki etkinlik iptal edildi"],
  advisor_review_event: ["event", "Etkinlik: danışman kararı"],
  sks_review_event: ["event", "Etkinlik: SKS kararı"],
  event_edit: ["event", "Etkinliği süper admin düzenledi"],
  event_delete: ["event", "Etkinlik silindi"],
  event_gallery: ["event", "Etkinlik fotoğraf ve videosu güncellendi"],
  video_edit: ["event", "Video bağlantısı değişti"],
  certificate_issue: ["event", "Katılım belgesi verildi"],
  certificate_revoke: ["event", "Katılım belgesi geri alındı"],
  report_submit: ["event", "Sonuç bildirimi verildi"],
  report_review: ["event", "Sonuç bildirimi: SKS kararı"],
  rsvp_cancel: ["event", "Etkinlik kaydı iptal edildi"],
  waitlist_promote: ["event", "Yedek listeden asil listeye geçti"],
  feedback_hide: ["event", "Değerlendirme kaldırıldı"],
  task_delete: ["event", "Görev silindi"],
  reservation_request: ["reservation", "Salon veya ekipman talebi"],
  reservation_review: ["reservation", "Salon veya ekipman: SKS kararı"],
  custody: ["reservation", "Zimmet işlemi"],
  venue_save: ["reservation", "Mekân kaydedildi"],
  venue_delete: ["reservation", "Mekân silindi"],
  equipment_save: ["reservation", "Ekipman kaydedildi"],
  equipment_delete: ["reservation", "Ekipman silindi"],
  reservation_delete: ["reservation", "Rezervasyon silindi"],
  announcement: ["other", "Duyuru yayımlandı"],
  announcement_edit: ["other", "Duyuru düzenlendi"],
  announcement_delete: ["other", "Duyuru silindi"],
  comment_hide: ["other", "Yorum kaldırıldı"],
  site_edit: ["other", "Site görünümü değişti"],
  advisor_notify: ["other", "Danışman bildirimi gönderildi"],
  account_create: ["other", "Süper admin hesap açtı"],
  account_edit: ["other", "Kişi bilgileri düzeltildi"],
  password_set: ["other", "Süper admin yeni şifre verdi"],
  account_delete: ["other", "Hesap silindi"],
  role_set: ["other", "Sistem rolü değişti"],
  account_block: ["other", "Hesabı SKS kapattı"],
  account_open: ["other", "Hesabı SKS yeniden açtı"],
  account_close: ["other", "Kişi hesabını kapattı"],
};

function nameOf(action: string): string {
  const [code, ...rest] = action.split(":");
  const known = ACTIONS[code];
  if (!known) return action;
  const end = rest.join(":");
  const extra: Record<string, string> = { ...DECISION_LABELS, ...CLUB_ROLE_LABELS, ...GLOBAL_ROLE_LABELS, ...ADVISOR_SCOPES };
  const label = extra[end] ?? (end in CUSTODY_STATUS ? CUSTODY_STATUS[end as keyof typeof CUSTODY_STATUS].label : trx(end));
  return label ? `${trx(known[1])} · ${label}` : trx(known[1]);
}

/** Site ayarı kodla kaydedilir ("image_home"); ekranda adı yazar */
const detailOf = (a: AuditEntry) =>
  a.action === "site_edit"
    ? (a.detail ?? "").replace(/\b[a-z]+(_[a-z]+)*\b/g, (k) => (Object.hasOwn(SITE_LABELS, k) ? trx(SITE_LABELS[k as keyof typeof SITE_LABELS]) : k))
    : (a.detail ?? "");

/** Kim, ne zaman, ne yaptı: kayıtlar silinemez ve değiştirilemez (SRS 3.8) */
export function AuditLog() {
  const { data } = useApp();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Group | "">("");
  const [size, setSize] = useState(50);
  const list = data.audit.filter((a) => (!group || ACTIONS[a.action.split(":")[0]]?.[0] === group) && matches(q, a.actor_name, nameOf(a.action), detailOf(a)));
  const row = (a: AuditEntry) => [fmtDateTime(a.created_at), a.actor_name ?? tr("Sistem"), nameOf(a.action), detailOf(a)];
  const head = [tr("Tarih"), tr("Kişi"), tr("İşlem"), tr("Ayrıntı")];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={tr("Denetim kaydında ara")}
          className="kb-input min-w-52 flex-1"
          placeholder={tr("Kişi, işlem veya ayrıntı ara")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label={tr("Bölüm")} className="kb-input !w-auto max-w-full" value={group} onChange={(e) => setGroup(e.target.value as Group | "")}>
          <option value="">{tr("Tüm işlemler")}</option>
          <option value="club">{tr("Kulüpler")}</option>
          <option value="member">{tr("Üyelik ve kadro")}</option>
          <option value="event">{tr("Etkinlikler")}</option>
          <option value="reservation">{tr("Salon ve ekipman")}</option>
          <option value="other">{tr("Diğer")}</option>
        </select>
        <Button variant="secondary" onClick={() => exportXlsx(tr("Denetim kaydı"), [{ name: tr("Denetim kaydı"), rows: [head, ...list.map(row)] }])}>
          <Download size={15} /> Excel
        </Button>
      </div>
      <Card className="p-2">
        <Table head={head} empty={tr("Kayıt yok.")} rows={list.slice(0, size).map((a) => [a.id, ...row(a)])} />
      </Card>
      {list.length > size && (
        <p className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + 100)}>
            {tr("Daha fazla göster ({n})", { n: list.length - size })}
          </Button>
        </p>
      )}
    </div>
  );
}
