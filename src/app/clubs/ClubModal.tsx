"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { clubPath } from "../lib/constants";
import { tr } from "../lib/i18n";
import { useApp } from "../components/ctx";
import { ShareButton } from "../components/share";
import { Modal } from "../components/ui";
import { ClubDetail } from "./ClubDetail";

/** Hızlı bakış: listeden ayrılmadan kulübü gösterir */
export function ClubModal({ clubId, onClose }: { clubId: number; onClose: () => void }) {
  const club = useApp().data.clubs.find((c) => c.id === clubId);
  if (!club) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={club.name}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ShareButton path={clubPath(club)} title={club.name} />
          <Link href={clubPath(club)} className="kb-ring inline-flex items-center gap-1.5 rounded text-sm font-semibold text-link hover:underline">
            {tr("Kulüp sayfasını aç")} <ArrowRight size={15} />
          </Link>
        </div>
      }
    >
      <ClubDetail club={club} />
    </Modal>
  );
}
