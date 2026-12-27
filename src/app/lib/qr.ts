// PDF belgelerindeki karekod. qrcode.react yalnızca tarayıcıda çalışır; sunucuda çizilen belge için SVG yolu burada üretilir.
// ISO/IEC 18004: bayt kipi, M düzeyi, sürüm 1-6 (en fazla 106 bayt).

/** Sürüm başına [veri kod sözcüğü, blok sayısı, blok başına hata düzeltme sözcüğü] */
const VERSIONS = [
  [16, 1, 10],
  [28, 1, 16],
  [44, 1, 26],
  [64, 2, 18],
  [86, 2, 24],
  [108, 4, 16],
];
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function mul(a: number, b: number): number {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >> 7) * 0x11d);
    if ((b >> i) & 1) r ^= a;
  }
  return r;
}

/** Reed-Solomon hata düzeltme sözcükleri */
function ecc(data: number[], degree: number): number[] {
  const gen = Array<number>(degree).fill(0);
  gen[degree - 1] = 1;
  for (let i = 0, root = 1; i < degree; i++, root = mul(root, 2))
    for (let j = 0; j < degree; j++) {
      gen[j] = mul(gen[j], root);
      if (j + 1 < degree) gen[j] ^= gen[j + 1];
    }
  const rem = Array<number>(degree).fill(0);
  for (const b of data) {
    const factor = b ^ rem.shift()!;
    rem.push(0);
    gen.forEach((g, i) => (rem[i] ^= mul(g, factor)));
  }
  return rem;
}

/** Okunabilirlik cezası: uzun tek renk diziler, 2×2 bloklar, köşe işaretine benzeyen desenler ve siyah-beyaz dengesi */
function penalty(grid: number[][]): number {
  const rows = grid.map((r) => r.join(""));
  const cols = grid.map((_, x) => grid.map((r) => r[x]).join(""));
  let p = 0;
  for (const line of [...rows, ...cols]) {
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) p += run.length - 2;
    p += 40 * [...line.matchAll(/(?=00001011101|10111010000)/g)].length;
  }
  for (let y = 1; y < grid.length; y++)
    for (let x = 1; x < grid.length; x++) if (grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) p += 3;
  const dark = rows.join("").replaceAll("0", "").length / grid.length ** 2;
  return p + 10 * Math.floor(Math.abs(dark - 0.5) * 20);
}

/** Karekodun kenar uzunluğu ve SVG yolu; metin sığmazsa null */
export function qrPath(text: string): { size: number; d: string } | null {
  const bytes = [...new TextEncoder().encode(text)];
  const version = VERSIONS.findIndex(([cap]) => bytes.length <= cap - 2) + 1;
  if (!version) return null;
  const [cap, blocks, degree] = VERSIONS[version - 1];

  // Başlık (4 bit kip, 8 bit uzunluk), veri, sonlandırıcı ve dolgu
  const nibbles = [0x4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0];
  const data = Array.from({ length: nibbles.length >> 1 }, (_, i) => (nibbles[2 * i] << 4) | nibbles[2 * i + 1]);
  for (let pad = 0xec; data.length < cap; pad ^= 0xec ^ 0x11) data.push(pad);
  const per = cap / blocks;
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * per, (i + 1) * per));
  const checks = parts.map((p) => ecc(p, degree));
  const words = [per, degree].flatMap((n, k) => Array.from({ length: n * blocks }, (_, i) => (k ? checks : parts)[i % blocks][Math.floor(i / blocks)]));

  const size = 17 + 4 * version;
  const draw = (mask: number): number[][] => {
    const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
    const set = (x: number, y: number, on: boolean | number) => {
      if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = Number(on);
    };
    const square = (cx: number, cy: number, r: number, off: number[]) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) set(cx + dx, cy + dy, !off.includes(Math.max(Math.abs(dx), Math.abs(dy))));
    };
    for (let i = 0; i < size; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    [
      [3, 3],
      [size - 4, 3],
      [3, size - 4],
    ].forEach(([x, y]) => square(x, y, 4, [2, 4]));
    if (version > 1) square(size - 7, size - 7, 2, [1]);
    // Biçim bilgisi: M düzeyi (00) ve maske numarası, BCH denetimiyle iki yere yazılır
    let rem = mask;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    const format = ((mask << 10) | rem) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const on = (format >> i) & 1;
      if (i < 8) {
        set(8, i < 6 ? i : i + 1, on);
        set(size - 1 - i, 8, on);
      } else {
        set(i === 8 ? 7 : 14 - i, 8, on);
        set(8, size - 15 + i, on);
      }
    }
    set(8, size - 8, 1);
    // Veri sağ alttan başlayıp ikişer sütun hâlinde yukarı ve aşağı dolanır
    let n = 0;
    for (let right = size - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < size; v++)
        for (const x of [right, right - 1]) {
          const y = (right + 1) & 2 ? v : size - 1 - v;
          if (grid[y][x] >= 0) continue;
          grid[y][x] = (((words[n >> 3] ?? 0) >> (7 - (n & 7))) & 1) ^ Number(MASKS[mask](x, y));
          n++;
        }
    }
    return grid;
  };
  const best = MASKS.map((_, m) => draw(m))
    .map((grid) => ({ grid, p: penalty(grid) }))
    .sort((a, b) => a.p - b.p)[0].grid;
  return { size, d: best.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("") };
}
