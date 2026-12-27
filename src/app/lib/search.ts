/** Büyük/küçük harf ve Türkçe karakter farkı gözetilmez: "saglik", "Sağlık" kaydını bulur */
export const fold = (s: string | null | undefined) =>
  (s ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replaceAll("ı", "i");

/** Sorgudaki her kelime alanlardan birinde geçmelidir */
export function matches(q: string, ...fields: (string | null | undefined)[]): boolean {
  const text = fold(fields.join(" "));
  return fold(q)
    .split(/\s+/)
    .every((w) => text.includes(w));
}
