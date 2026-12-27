"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { tr } from "../lib/i18n";
import { matches } from "../lib/search";
import { Button, Card, Table } from "../components/ui";

/**
 * Aranabilir kayıt listesi: ilk 25 satır, gerisi istendikçe gelir. text: aramanın baktığı alanlar, filter: aramanın yanındaki seçim.
 * Kaydın kendi sayfasındaki "Düzenle" bağlantısından gelindiyse arama adresteki adla açılır.
 */
export function Records<T>({
  items,
  text,
  label,
  filter,
  ...table
}: {
  items: T[];
  text: (x: T) => (string | null | undefined)[];
  label: string;
  filter?: ReactNode;
  head: string[];
  empty: string;
  row: (x: T) => ReactNode[];
}) {
  const [q, setQ] = useState(useSearchParams().get("q") ?? "");
  const [size, setSize] = useState(25);
  const list = items.filter((x) => matches(q, ...text(x)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <input type="search" aria-label={label} placeholder={label} className="kb-input min-w-52 flex-1" value={q} onChange={(e) => setQ(e.target.value)} />
        {filter}
      </div>
      <Card className="p-2">
        <Table head={table.head} empty={table.empty} rows={list.slice(0, size).map(table.row)} />
      </Card>
      {list.length > size && (
        <p className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + 75)}>
            {tr("Daha fazla göster ({n})", { n: list.length - size })}
          </Button>
        </p>
      )}
    </div>
  );
}

/** Satırın düğmeleri; ekran okuyucu hangi kaydın düzenleneceğini de okur */
export function Actions({ name, onEdit, onDelete, children }: { name: string; onEdit: () => void; onDelete?: () => void; children?: ReactNode }) {
  return (
    <span className="flex gap-1">
      <Button size="sm" variant="secondary" aria-label={tr("{x} düzenle", { x: name })} onClick={onEdit}>
        <Pencil size={14} /> {tr("Düzenle")}
      </Button>
      {children}
      {onDelete && (
        <Button size="sm" variant="ghost" className="!text-bad" aria-label={tr("{name} sil", { name })} onClick={onDelete}>
          <Trash2 size={14} /> {tr("Sil")}
        </Button>
      )}
    </span>
  );
}

/** Kaydın adı ve altında bir satır açıklaması */
export const Name = ({ title, sub }: { title: string; sub?: ReactNode }) => (
  <span className="block min-w-40 font-medium text-ink">
    {title}
    {sub && <span className="text-mute block text-xs font-normal">{sub}</span>}
  </span>
);
