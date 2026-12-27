// Bağımlılıksız en küçük .xlsx yazıcı: sıkıştırmasız ZIP içinde Open XML sayfaları
export interface Sheet {
  name: string;
  rows: (string | number)[][];
}

const enc = new TextEncoder();
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (b: Uint8Array) => ~b.reduce((c, x) => CRC[(c ^ x) & 255] ^ (c >>> 8), -1) >>> 0;

function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const header = (sig: number, fields: [number, number][]) => {
    const v = new DataView(new ArrayBuffer(4 + fields.reduce((a, [, s]) => a + s, 0)));
    v.setUint32(0, sig, true);
    let at = 4;
    for (const [n, size] of fields) {
      if (size === 2) v.setUint16(at, n, true);
      else v.setUint32(at, n, true);
      at += size;
    }
    return new Uint8Array(v.buffer);
  };
  for (const [path, text] of files) {
    const name = enc.encode(path);
    const body = enc.encode(text);
    // sürüm, UTF-8 bayrağı, sıkıştırma yok, saat, tarih (1980-01-01), CRC, boyutlar, ad uzunluğu, ek alan
    const common: [number, number][] = [
      [20, 2],
      [0x800, 2],
      [0, 2],
      [0, 2],
      [33, 2],
      [crc32(body), 4],
      [body.length, 4],
      [body.length, 4],
      [name.length, 2],
      [0, 2],
    ];
    const local = header(0x04034b50, common);
    central.push(header(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), name);
    parts.push(local, name, body);
    offset += local.length + name.length + body.length;
  }
  const size = central.reduce((a, p) => a + p.length, 0);
  const all = [
    ...parts,
    ...central,
    header(0x06054b50, [
      [0, 2],
      [0, 2],
      [files.length, 2],
      [files.length, 2],
      [size, 4],
      [offset, 4],
      [0, 2],
    ]),
  ];
  const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// XML 1.0'da geçersiz denetim karakterleri dosyayı bozar, atılır

const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = "http://schemas.openxmlformats.org";

/** İlk satır kalın başlıktır; sayılar sayı, metinler metin olarak yazılır (formül çalıştırılmaz) */
export function xlsx(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const cell = (v: string | number, bold: boolean) =>
    typeof v === "number" ? `<c><v>${v}</v></c>` : `<c t="inlineStr"${bold ? ' s="1"' : ""}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const sheet = (s: Sheet) => {
    const cols = (s.rows[0] ?? [""]).map(
      (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, 3 + Math.max(...s.rows.map((r) => String(r[i] ?? "").length)))}" customWidth="1"/>`,
    );
    return `${HEAD}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><cols>${cols.join("")}</cols><sheetData>${s.rows.map((r, i) => `<row>${r.map((v) => cell(v, i === 0)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  };
  return zip([
    [
      "[Content_Types].xml",
      `${HEAD}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    ],
    [
      "_rels/.rels",
      `${HEAD}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${HEAD}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${HEAD}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `${HEAD}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}
