"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { api } from "../lib/api";
import { REG_STATUS } from "../lib/constants";
import { exportCsv, exportXlsx } from "../lib/export";
import { tr } from "../lib/i18n";
import type { EventItem, EventRosterRow } from "../lib/types";
import { errMsg } from "../components/ctx";
import { Badge, Button, ErrorBox, Modal, Table } from "../components/ui";

export function EventRosterModal({ ev, onClose }: { ev: EventItem; onClose: () => void }) {
  const [rows, setRows] = useState<EventRosterRow[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api
      .eventRoster(ev.id)
      .then(setRows)
      .catch((e) => setErr(errMsg(e)));
  }, [ev.id]);
  const list = rows ?? [];
  const boarding = (name: string, pick: (r: EventRosterRow) => boolean) =>
    exportCsv(
      `${ev.title} ${name}`,
      [tr("Sıra"), tr("Ad soyad"), tr("Öğrenci no"), tr("Bölüm"), tr("İmza")],
      list.filter((r) => r.status === "CONFIRMED" && pick(r)).map((r, i) => [i + 1, r.full_name, r.student_no ?? "", r.department ?? "", ""]),
    );
  const name = tr("{title} Katılımcılar", { title: ev.title });
  const head = [tr("Ad soyad"), tr("Öğrenci no"), tr("Bölüm"), tr("Durum"), tr("Gidiş"), tr("Dönüş"), tr("Yoklama")];
  const full = list.map((r) => [
    r.full_name,
    r.student_no ?? "",
    r.department ?? "",
    REG_STATUS[r.status].label,
    r.outbound_service ? tr("Servis") : tr("Kendi imkânı"),
    r.return_service ? tr("Servis") : tr("Kendi imkânı"),
    r.attended ? tr("Geldi") : tr("Gelmedi"),
  ]);
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Katılımcılar: {title}", { title: ev.title })}>
      <ErrorBox>{err}</ErrorBox>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={!rows} onClick={() => exportXlsx(name, [{ name: tr("Katılımcılar"), rows: [head, ...full] }])}>
          <Download size={14} /> {tr("Katılımcı listesi (Excel)")}
        </Button>
        <Button size="sm" variant="secondary" disabled={!rows} onClick={() => exportCsv(name, head, full)}>
          <Download size={14} /> {tr("Katılımcı listesi (CSV)")}
        </Button>
        {ev.service_quota_out > 0 && (
          <Button size="sm" variant="secondary" disabled={!rows} onClick={() => boarding(tr("Gidiş biniş listesi"), (r) => r.outbound_service)}>
            <Download size={14} /> {tr("Gidiş biniş listesi")}
          </Button>
        )}
        {ev.service_quota_return > 0 && (
          <Button size="sm" variant="secondary" disabled={!rows} onClick={() => boarding(tr("Dönüş biniş listesi"), (r) => r.return_service)}>
            <Download size={14} /> {tr("Dönüş biniş listesi")}
          </Button>
        )}
      </div>
      <Table
        head={[tr("Ad soyad"), tr("Öğrenci no"), tr("Durum"), tr("Gidiş"), tr("Dönüş"), tr("Yoklama")]}
        empty={rows ? tr("Kayıt yok.") : tr("Yükleniyor…")}
        rows={list.map((r, i) => [
          i,
          r.full_name,
          r.student_no ?? "",
          <Badge key="s" tone={REG_STATUS[r.status].tone}>
            {REG_STATUS[r.status].label}
          </Badge>,
          r.outbound_service ? tr("Servis") : tr("Kendi"),
          r.return_service ? tr("Servis") : tr("Kendi"),
          r.attended ? tr("Geldi") : "—",
        ])}
      />
    </Modal>
  );
}
