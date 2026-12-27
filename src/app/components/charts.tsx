"use client";

import { useState } from "react";
import { pct, tr } from "../lib/i18n";
import { scroller } from "./ui";

/** full: eksene sığmayan uzun ad; ipucunda, tabloda ve cümlede yazılır */
export type Datum = { label: string; value: number; full?: string };

// Sıra sabittir; değerler globals.css'te temaya göre tanımlıdır
const SERIES = ["var(--kb-c1)", "var(--kb-c2)", "var(--kb-c3)", "var(--kb-c4)", "var(--kb-c5)"];
const OTHER = "var(--kb-other)";

/** Bütünün payları. En çok 5 dilim, kalanı "Diğer"; değerler açıklamada yazılı olduğundan bilgi yalnız renge kalmaz. */
export function Donut({ rows, unit = "" }: { rows: Datum[]; unit?: string }) {
  const [on, setOn] = useState<number | null>(null);
  const sorted = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const rest = sorted.slice(5).reduce((a, r) => a + r.value, 0);
  const parts = [...sorted.slice(0, 5).map((r, i) => ({ ...r, color: SERIES[i] })), ...(rest ? [{ label: tr("Diğer"), value: rest, color: OTHER }] : [])];
  const total = parts.reduce((a, r) => a + r.value, 0);
  if (!total) return <p className="text-mute text-sm">{tr("Henüz veri yok.")}</p>;
  const R = 42,
    C = 2 * Math.PI * R,
    gap = parts.length > 1 ? 2 : 0;
  const before = (i: number) => parts.slice(0, i).reduce((a, r) => a + r.value, 0) / total;
  const share = (v: number) => pct(Math.round((v / total) * 100));
  const shown = on === null ? null : parts[on];
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 120 120" className="-rotate-90" aria-hidden>
          {parts.map((p, i) => (
            <circle
              key={p.label}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth={on === i ? 20 : 16}
              strokeDasharray={`${Math.max(1, (p.value / total) * C - gap)} ${C}`}
              strokeDashoffset={-before(i) * C}
              onMouseEnter={() => setOn(i)}
              onMouseLeave={() => setOn(null)}
            />
          ))}
        </svg>
        <p className="pointer-events-none absolute inset-0 grid place-content-center text-center" aria-hidden>
          <span className="text-xl font-bold text-ink">{shown ? share(shown.value) : total}</span>
          <span className="text-mute max-w-20 truncate text-xs">{shown ? shown.label : unit || tr("toplam")}</span>
        </p>
      </div>
      <ul className="min-w-44 flex-1 space-y-1.5 text-sm">
        {parts.map((p, i) => (
          <li key={p.label} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: p.color }} aria-hidden />
            <span className="min-w-0 flex-1 text-soft">{p.label}</span>
            <span className="tabular-nums text-ink">{p.value}</span>
            <span className="text-mute w-10 text-right tabular-nums">{share(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Zaman içindeki değişim, tek seri. Her noktanın değeri üzerine gelince ve tabloda görünür. */
export function LineChart({ rows, unit = "" }: { rows: Datum[]; unit?: string }) {
  const [on, setOn] = useState<number | null>(null);
  if (rows.length < 2) return <p className="text-mute text-sm">{tr("Henüz veri yok.")}</p>;
  const W = 440,
    H = 190,
    L = 28,
    B = 24,
    T = 14,
    P = 26; // ilk ve son ay adının yarısı kadar boşluk
  const step = Math.max(1, Math.ceil(Math.max(...rows.map((r) => r.value)) / 4));
  const top = step * 4;
  const x = (i: number) => L + P + (i * (W - L - 2 * P)) / (rows.length - 1);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const slot = (W - L - 2 * P) / (rows.length - 1);
  const every = Math.ceil(rows.length / 8);
  const a = on === null ? null : rows[on];
  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={rows.map((r) => `${r.label}: ${r.value}${unit}`).join(", ")}>
          {[0, 1, 2, 3, 4].map((k) => (
            <g key={k}>
              <line x1={L} x2={W} y1={y(k * step)} y2={y(k * step)} stroke="var(--kb-line)" />
              <text x={L - 6} y={y(k * step) + 4} textAnchor="end" fontSize="11" fill="var(--kb-mute)">
                {k * step}
              </text>
            </g>
          ))}
          {rows.map(
            (r, i) =>
              (i % every === 0 || i === on) && (
                <text key={r.label} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--kb-mute)">
                  {r.label}
                </text>
              ),
          )}
          {on !== null && <line x1={x(on)} x2={x(on)} y1={T} y2={H - B} stroke="var(--kb-edge)" />}
          <polyline points={rows.map((r, i) => `${x(i)},${y(r.value)}`).join(" ")} fill="none" stroke={SERIES[0]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {rows.map((r, i) => (
            <circle key={r.label} cx={x(i)} cy={y(r.value)} r={on === i ? 5.5 : 4} fill={SERIES[0]} stroke="var(--kb-surface)" strokeWidth="2" />
          ))}
          {rows.map((r, i) => (
            <rect key={r.label} x={x(i) - slot / 2} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} />
          ))}
        </svg>
        {a && on !== null && (
          <p
            className="kb-raised pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs text-ink"
            style={{ left: `${Math.min(88, Math.max(14, (x(on) / W) * 100))}%` }}
          >
            {a.full ?? a.label}:{" "}
            <strong>
              {a.value}
              {unit}
            </strong>
          </p>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="kb-ring w-fit rounded text-soft">{tr("Tablo olarak göster")}</summary>
        <table className="mt-2 text-left">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className="text-mute py-0.5 pr-6 font-normal">
                  {r.full ?? r.label}
                </th>
                <td className="tabular-nums text-ink">
                  {r.value}
                  {unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export interface OrgNode {
  id: string | number;
  title: string;
  sub: string;
}

/** Kulüp yönetim şeması: başkan → yardımcılar → komiteler. Dar ekranda yana kaydırılır. */
export function OrgChart({ head, deputies, committees }: { head: OrgNode; deputies: OrgNode[]; committees: OrgNode[] }) {
  const BW = 176,
    BH = 52,
    GX = 18,
    GY = 40;
  const levels = [[head], deputies, committees].filter((l) => l.length > 0);
  const W = Math.max(...levels.map((l) => l.length * (BW + GX) - GX)) + 4;
  const H = levels.length * (BH + GY) - GY + 4;
  const cx = (n: number, i: number) => W / 2 + (i - (n - 1) / 2) * (BW + GX);
  const top = (k: number) => 2 + k * (BH + GY);
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  return (
    <div ref={scroller} className="kb-ring overflow-x-auto rounded-lg pb-2" role="group" aria-label={tr("Organizasyon şeması")}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="mx-auto block"
        role="img"
        aria-label={levels
          .flat()
          .map((n) => `${n.title}: ${n.sub}`)
          .join("; ")}
      >
        {levels.slice(1).map((l, k) => {
          const up = levels[k].length;
          const bar = top(k) + BH + GY / 2;
          const xs = [...levels[k].map((_, i) => cx(up, i)), ...l.map((_, i) => cx(l.length, i))];
          return (
            <g key={k} stroke="var(--kb-edge)" strokeWidth="1.5">
              {levels[k].map((n, i) => (
                <line key={n.id} x1={cx(up, i)} x2={cx(up, i)} y1={top(k) + BH} y2={bar} />
              ))}
              <line x1={Math.min(...xs)} x2={Math.max(...xs)} y1={bar} y2={bar} strokeLinecap="square" />
              {l.map((n, i) => (
                <line key={n.id} x1={cx(l.length, i)} x2={cx(l.length, i)} y1={bar} y2={top(k + 1)} />
              ))}
            </g>
          );
        })}
        {levels.map((l, k) =>
          l.map((n, i) => (
            <g key={`${k}-${n.id}`}>
              <title>{`${n.title}: ${n.sub}`}</title>
              <rect
                x={cx(l.length, i) - BW / 2}
                y={top(k)}
                width={BW}
                height={BH}
                rx="10"
                fill={k === 0 ? "var(--kb-brand)" : "var(--kb-wash)"}
                stroke={k === 0 ? "var(--kb-brand)" : "var(--kb-edge)"}
                strokeWidth="1.5"
              />
              <text x={cx(l.length, i)} y={top(k) + 22} textAnchor="middle" fontSize="13" fontWeight="700" fill={k === 0 ? "#fff" : "var(--kb-ink)"}>
                {cut(n.title, 23)}
              </text>
              <text x={cx(l.length, i)} y={top(k) + 39} textAnchor="middle" fontSize="11.5" fill={k === 0 ? "#fff" : "var(--kb-mute)"}>
                {cut(n.sub, 28)}
              </text>
            </g>
          )),
        )}
      </svg>
    </div>
  );
}
