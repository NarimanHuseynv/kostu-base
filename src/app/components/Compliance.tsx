"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { compliance } from "../lib/compliance";
import { SKS } from "../lib/kostu";
import { tr } from "../lib/i18n";
import type { Club } from "../lib/types";
import { useApp } from "./ctx";
import { Badge, Card, Modal } from "./ui";

const toneOf = (ok: number, all: number) => (ok === all ? "emerald" : ok >= all - 3 ? "amber" : "rose");

/** Yönergedeki koşulların kaçı sağlanıyor */
export function ComplianceBadge({ club }: { club: Club }) {
  const list = compliance(club, useApp().data);
  const ok = list.filter((c) => c.ok).length;
  return (
    <Badge tone={toneOf(ok, list.length)}>
      {ok}/{list.length}
    </Badge>
  );
}

export function ComplianceList({ club }: { club: Club }) {
  return (
    <>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {compliance(club, useApp().data).map((c) => (
          <li key={c.label} className="flex items-start gap-2 text-sm">
            {c.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" /> : <AlertCircle size={18} className="mt-0.5 shrink-0 text-warn" />}
            <span className="min-w-0">
              <span className="block font-medium text-ink">
                {c.label}
                <span className="sr-only">: {c.ok ? tr("sağlanıyor") : tr("eksik")}</span>
              </span>
              <span className="text-mute">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm">
        <a href={SKS.directive} target="_blank" rel="noreferrer" className="kb-ring rounded text-link hover:underline">
          {tr("Öğrenci kulüpleri yönergesi (kocaelisaglik.edu.tr)")}
        </a>
      </p>
    </>
  );
}

export function ComplianceCard({ club }: { club: Club }) {
  return (
    <Card className="p-5">
      <h3 className="mb-3 flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
        {tr("Yönerge uyumu")} <ComplianceBadge club={club} />
      </h3>
      <ComplianceList club={club} />
    </Card>
  );
}

export function ComplianceModal({ club, onClose }: { club: Club; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} size="lg" title={tr("Yönerge uyumu: {name}", { name: club.name })}>
      <ComplianceList club={club} />
    </Modal>
  );
}
