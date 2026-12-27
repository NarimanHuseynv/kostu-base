// Arayüz çevirisi (TR, AZ, EN, RU). Kaynak dil Türkçedir: anahtar, Türkçe metnin kendisidir.
// Sözlük (dict.ts) yalnızca başka bir dil seçilince indirilir. Sunucuda dil her zaman Türkçedir (ilk HTML, PDF).
import type { DICT } from "./dict";

export type Key = keyof typeof DICT;
/** "{n} üye" anahtarı için "n" */
type Vars<K extends string> = K extends `${string}{${infer V}}${infer R}` ? V | Vars<R> : never;

export const LANGS = { tr: "Türkçe", az: "Azərbaycan dili", en: "English", ru: "Русский" };
export type Lang = keyof typeof LANGS;
const COLUMN = { az: 0, en: 1, ru: 2 };

let lang: Lang = "tr";
let wanted: Lang = "tr";
let dict: Record<string, readonly string[]> = {};
let azDates: Record<string, string> = {};
let patterns: { key: string; re: RegExp; names: string[] }[] = [];
const listeners = new Set<() => void>();

export const getLang = () => lang;
export function onLang(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

export async function setLang(next: Lang) {
  wanted = next;
  if (next !== "tr" && patterns.length === 0) {
    const m = await import("./dict");
    dict = m.DICT;
    azDates = m.AZ_DATES;
    // "{x} zorunludur." gibi mesajlar, değeri içine yazılmış hazır metni de tanır (veritabanı ve form hataları)
    patterns = Object.keys(m.MESSAGES)
      .filter((k) => k.includes("{"))
      .sort((a, b) => b.length - a.length)
      .map((key) => ({
        key,
        re: new RegExp(`^${key.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, "(.+?)")}$`, "s"),
        names: [...key.matchAll(/\{(\w+)\}/g)].map((x) => x[1]),
      }));
  }
  if (wanted !== next) return; // indirme sürerken başka dil seçildi
  lang = next;
  document.documentElement.lang = next;
  listeners.forEach((f) => f());
}

let texts: Record<string, Partial<Record<Lang, string>>> = {};
/** Süper adminin değiştirdiği metinler (lib/site.ts); sözlükten önce bakılır */
export const setTexts = (next: typeof texts) => void (texts = next);

const find = (s: string) => texts[s]?.[lang] ?? (lang !== "tr" && Object.hasOwn(dict, s) ? dict[s][COLUMN[lang]] : s);
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

/** Arayüz metni: tr("Kulüpler"), tr("{n} üye", { n: 5 }). Sözlükte olmayan metin derlenmez. */
export function tr<K extends Key>(key: K, ...[vars]: [Vars<K>] extends [never] ? [] : [vars: Record<Vars<K>, string | number>]): string {
  const s = find(key);
  return vars ? fill(s, vars) : s;
}

/** Çalışma anında gelen metin (hata, bildirim başlığı, kategori). Sözlükte yoksa olduğu gibi döner. */
export function trx(text: string | null | undefined): string {
  if (!text || lang === "tr" || texts[text]?.[lang] || Object.hasOwn(dict, text)) return find(text ?? "");
  for (const p of patterns) {
    const m = text.match(p.re);
    if (m) return fill(find(p.key), Object.fromEntries(p.names.map((n, i) => [n, find(m[i + 1])])));
  }
  return text;
}

// ---- tarih ve sayı ----
const LOCALE: Record<Lang, string> = { tr: "tr-TR", az: "tr-TR", en: "en-GB", ru: "ru-RU" };
const formats = new Map<string, Intl.DateTimeFormat>();

/** Azerbaycanca ay ve gün adları tarayıcıların çoğunda yoktur; Türkçe biçimin adları sözlükten değiştirilir */
export function fmtWith(d: Date | number, options: Intl.DateTimeFormatOptions): string {
  const id = LOCALE[lang] + JSON.stringify(options);
  const f = formats.get(id) ?? new Intl.DateTimeFormat(LOCALE[lang], options);
  formats.set(id, f);
  if (lang !== "az") return f.format(d);
  return f
    .formatToParts(d)
    .map((p) => azDates[p.value] ?? p.value)
    .join("");
}
export const fmtNum = (n: number, digits = 1, min = 0) => n.toLocaleString(LOCALE[lang], { minimumFractionDigits: min, maximumFractionDigits: digits });
export const pct = (n: number) => (lang === "tr" ? `%${n}` : `${n}%`);
