"use client";

import { useEffect, useRef, useState } from "react";
import { tr } from "../lib/i18n";
import { Modal } from "./ui";

const KEY = "kb-keys";
/** Tek tuşla çalışan kısayollar kapatılabilir (WCAG 2.1.4) */
const singleKeys = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

export function useShortcuts(on: { search: () => void; help: () => void; inbox: () => void }) {
  const latest = useRef(on);
  useEffect(() => {
    latest.current = on;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const command = e.ctrlKey || e.metaKey;
      const act =
        command && !e.altKey && !e.shiftKey && (e.code === "KeyK" || e.key.toLowerCase() === "k") // Rusça klavyede harf farklıdır, tuşun yeri aynıdır
          ? latest.current.search
          : command || e.altKey || !singleKeys() || (e.target as HTMLElement).closest?.("input,textarea,select,[contenteditable]")
            ? undefined
            : e.key === "/"
              ? latest.current.search
              : e.key === "?"
                ? latest.current.help
                : e.code === "KeyB"
                  ? latest.current.inbox
                  : undefined;
      if (!act) return;
      e.preventDefault(); // tarayıcının kendi araması açılmasın
      if (!document.querySelector('[role="dialog"]')) act();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const [single, setSingle] = useState(singleKeys);
  const rows: [string[], string, boolean][] = [
    [["Ctrl", "K"], tr("Portalda ara"), false],
    [["/"], tr("Portalda ara"), true],
    [["B"], tr("Bildirimleri göster"), true],
    [["?"], tr("Bu listeyi göster"), true],
    [["Esc"], tr("Açık pencereyi kapat"), false],
  ];
  return (
    <Modal open onClose={onClose} title={tr("Klavye kısayolları")}>
      <ul className="divide-y divide-line">
        {rows.map(([keys, label, one]) => (
          <li key={keys.join()} className={`flex items-center justify-between gap-4 py-2.5 text-sm text-ink ${one && !single ? "opacity-60" : ""}`}>
            {label}
            <span className="flex shrink-0 gap-1">
              {keys.map((k) => (
                <kbd key={k} className="min-w-7 rounded-md border border-edge bg-wash px-2 py-0.5 text-center font-sans text-xs font-semibold">
                  {k}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <label className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-sm text-soft">
        <input
          type="checkbox"
          className="mt-0.5 accent-brand"
          checked={single}
          onChange={(e) => {
            setSingle(e.target.checked);
            try {
              localStorage.setItem(KEY, e.target.checked ? "on" : "off");
            } catch {
              /* depolama kapalı: seçim bu pencereyle sınırlı kalır */
            }
          }}
        />
        {tr("Tek tuşla çalışan kısayolları kullan. Ekran okuyucu veya sesle yazma kullanıyorsanız kapatabilirsiniz.")}
      </label>
    </Modal>
  );
}
