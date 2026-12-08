// Torre em ruínas dos Picos (arte de referência: torre redonda de pedra,
// ameias no topo, bandeira, janela azul acesa, lanterna, cristais de gelo e uma
// porta de madeira na base: a escada fica por dentro, ver peaksTowerInside.ts).
import { PixelCanvas, seededRandom, outline } from "./canvas.ts";

export const TOWER_SIZE = { width: 120, height: 172 } as const;
/** Porta de entrada, em pixels da arte (pés do herói). */
export const TOWER_DOOR = { x: 60, y: 168 } as const;

const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number): string => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const rect = (c: PixelCanvas, x: number, y: number, w: number, h: number, col: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(Math.round(x + i), Math.round(y + j), col); };
const disc = (c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, col: string): void => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.set(x, y, col); };
const poly = (c: PixelCanvas, pts: [number, number][], col: string): void => {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) c.set(x, y, col);
  }
};
const hash = (x: number, y: number): number => { let h = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263 + 977) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ST = { deep: "#232b40", dark: "#3a4660", mid: "#56668a", light: "#7a8cb2", hi: "#a3b6d8" };
const SN = { sh: "#a9bdd6", mid: "#d3e0ef", hi: "#f2f7fc" };
const OUT = "#161024";

/** Pedra de cor variada (fiadas desencontradas). */
function stoneAt(x: number, y: number, bw: number, bh: number, light: number): string {
  const course = Math.floor(y / bh), u = x + (course % 2) * (bw / 2);
  const joint = y % bh === 0 || Math.floor(u) % bw === 0;
  const base = mix(ST.mid, ST.hi, hash(Math.floor(u / bw), course) * 0.5 + light);
  return joint ? mix(ST.dark, ST.deep, 0.3) : base;
}

export function tower(): PixelCanvas {
  const W = TOWER_SIZE.width, H = TOWER_SIZE.height, c = new PixelCanvas(W, H);
  const rnd = seededRandom(9001);
  const cx = 60, rx = 31, top = 46, bottom = 164;
  // sombra no chão
  disc(c, cx + 8, 166, rx + 24, 6, "#5a6f8e"); disc(c, cx + 6, 165, rx + 18, 5, "#7088aa");
  // corpo cilíndrico: pedra em fiadas, luz da esquerda, curvatura nas bordas
  for (let y = top; y < bottom; y++) {
    const cur = y > bottom - 8 ? Math.sqrt(Math.max(0, 1 - ((y - (bottom - 8)) / 8) ** 2)) * 0.12 + 0.88 : 1;
    const half = rx * cur;
    for (let x = Math.ceil(cx - half); x < cx + half; x++) {
      const e = (x - cx) / rx;
      let col = stoneAt(x, y, 10, 6, 0.16 - (e + 1) * 0.28);
      if (e > 0.78) col = mix(col, ST.deep, 0.55); else if (e > 0.5) col = mix(col, ST.deep, 0.25);
      c.set(x, y, col);
    }
  }
  // pedras soltas, rachaduras e musgo de gelo
  for (let k = 0; k < 16; k++) { const x = cx - 24 + rnd() * 48, y = top + 8 + rnd() * 100; rect(c, x, y, 3 + rnd() * 4, 2, ST.deep); c.set(Math.round(x + 1), Math.round(y - 1), ST.hi); }
  // faixas de pedra mais clara (cintas) a cada ~30 px
  for (const by of [74, 108, 140]) { for (let x = cx - rx; x < cx + rx; x++) { const e = (x - cx) / rx; c.set(x, by, e > 0.7 ? ST.deep : ST.light); c.set(x, by + 1, ST.dark); } }
  // bandeira azul com brasão (pende de uma barra)
  rect(c, 29, 54, 18, 2, "#6a4a38"); poly(c, [[31, 56], [45, 56], [45, 82], [38, 90], [31, 82]], "#2a3a78"); poly(c, [[31, 56], [38, 56], [38, 90], [31, 82]], "#3a52a0");
  rect(c, 37, 62, 2, 14, "#b8c8f0"); rect(c, 33, 67, 10, 2, "#b8c8f0"); rect(c, 35, 63, 6, 1, "#8aa0d8");
  // janela em arco, acesa de azul
  rect(c, 55, 88, 14, 18, "#161024"); poly(c, [[55, 91], [62, 85], [69, 91]], "#161024"); rect(c, 57, 90, 10, 14, "#4a8ae8"); poly(c, [[57, 92], [62, 87], [67, 92]], "#4a8ae8"); rect(c, 59, 91, 6, 12, "#9ad0ff"); rect(c, 61, 88, 2, 16, "#161024"); rect(c, 57, 96, 10, 1, "#161024");
  rect(c, 54, 105, 16, 2, ST.hi); rect(c, 54, 107, 16, 1, ST.dark);
  // topo: parapeito de ameias (frente) e deck oval
  const D = { x: 60, y: 40 };
  disc(c, D.x, D.y + 8, 36, 12, ST.dark);              // base do coroamento
  for (let y = 40; y < 56; y++) for (let x = 24; x < 97; x++) { const e = (x - 60) / 36, f = Math.sqrt(Math.max(0, 1 - e * e)); if (y > D.y + 8 + 12 * f * 0.0 && y < D.y + 12 + 12 * f) c.set(x, y, stoneAt(x, y, 9, 5, 0.1 - (e + 1) * 0.2)); }
  disc(c, D.x, D.y, 34, 11, mix(ST.dark, ST.mid, 0.4)); // anel superior
  disc(c, D.x, D.y + 1, 28, 8.5, mix(ST.light, ST.hi, 0.45)); // deck
  for (let y = 33; y < 48; y++) for (let x = 34; x < 87; x++) if (c.get(x, y) && (y + (x >> 3)) % 5 === 0 && ((x - 60) / 27) ** 2 + ((y - 41) / 8.5) ** 2 < 1) c.set(x, y, mix(ST.light, ST.mid, 0.5));
  // ameias: costas (acima do deck) e frente (cobrem a borda)
  for (let i = 0; i < 20; i++) { const a = Math.PI + (i / 19) * Math.PI, mx = Math.round(D.x + Math.cos(a) * 34), my = Math.round(D.y + Math.sin(a) * 11); if (i % 2 === 0) { rect(c, mx - 3, my - 7, 6, 8, mix(ST.mid, ST.light, 0.4)); rect(c, mx - 3, my - 7, 6, 2, ST.hi); rect(c, mx + 2, my - 6, 1, 7, ST.dark); } }
  for (let i = 0; i < 20; i++) { const a = (i / 19) * Math.PI, mx = Math.round(D.x + Math.cos(a) * 34), my = Math.round(D.y + 2 + Math.sin(a) * 11); if (i % 2 === 1 && !(i >= 13 && i <= 15)) { rect(c, mx - 3, my - 3, 7, 9, ST.mid); rect(c, mx - 3, my - 3, 7, 2, ST.hi); rect(c, mx - 3, my - 1, 1, 7, ST.light); rect(c, mx + 3, my - 3, 1, 9, ST.dark); } }
  // cristais de gelo no deck e no pé da torre
  const crystal = (x: number, y: number, h: number): void => { poly(c, [[x - 3, y], [x, y - h], [x + 3, y]], "#8ec8ee"); poly(c, [[x, y - h], [x + 3, y], [x, y]], "#4a90d8"); poly(c, [[x - 3, y], [x, y - h], [x - 1, y]], "#cfe8f8"); };
  crystal(86, 34, 16); crystal(92, 38, 10); crystal(98, 150, 18); crystal(106, 156, 11); crystal(8, 160, 12);
  // gelo pendurado sob as ameias e janelas
  for (let i = 0; i < 26; i++) { const x = 28 + i * 2.8, e = (x - 60) / 36, y = Math.round(D.y + 14 + 12 * Math.sqrt(Math.max(0, 1 - e * e))) - 3; if (i % 2 === 0 && rnd() < 0.8) { const h = 3 + Math.floor(rnd() * 6); for (let k = 0; k < h; k++) { c.set(Math.round(x), y + k, k < h - 2 ? "#cfe8f8" : "#8ec8ee"); } } }
  // porta de madeira em arco na base, com degrau de pedra e lanternas
  const dx = 60;
  rect(c, dx - 13, 138, 26, 28, "#161024"); poly(c, [[dx - 13, 142], [dx, 130], [dx + 13, 142]], "#161024");
  rect(c, dx - 11, 141, 22, 25, "#6a4a30"); poly(c, [[dx - 11, 142], [dx, 133], [dx + 11, 142]], "#6a4a30");
  for (let x = dx - 11; x < dx + 11; x += 4) { rect(c, x, 134 + Math.abs(x - dx) / 3, 1, 32, "#4a3220"); rect(c, x + 1, 134 + Math.abs(x - dx) / 3, 1, 32, "#8a6a48"); }
  rect(c, dx - 11, 148, 22, 2, "#2a2a3a"); rect(c, dx - 11, 158, 22, 2, "#2a2a3a"); rect(c, dx + 5, 152, 3, 3, "#ffd36b"); rect(c, dx - 1, 140, 2, 25, "#2a1f18");
  rect(c, dx - 16, 164, 32, 3, ST.hi); rect(c, dx - 16, 167, 32, 1, ST.dark); rect(c, dx - 20, 167, 40, 3, ST.mid); rect(c, dx - 20, 167, 40, 1, ST.hi);
  rect(c, dx - 14, 130, 28, 2, ST.hi);
  for (const lx of [dx - 22, dx + 18]) { rect(c, lx, 142, 4, 10, OUT); rect(c, lx + 1, 143, 2, 8, "#ffc875"); rect(c, lx + 1, 145, 2, 3, "#fff0a0"); rect(c, lx, 141, 4, 1, ST.light); }
  // barril e pedras caídas na base
  rect(c, 22, 152, 11, 12, "#6a4e38"); rect(c, 22, 152, 3, 12, "#8a6a4c"); rect(c, 22, 156, 11, 1, "#2a1f18"); rect(c, 22, 161, 11, 1, "#2a1f18"); disc(c, 27, 152, 5, 2, "#a88860");
  for (const [x, y, r] of [[88, 163, 4], [95, 165, 3], [30, 166, 3]] as const) disc(c, x, y, r, r * 0.6, ST.mid);
  // neve: no topo das ameias, nos degraus e no pé da torre
  for (let k = 0; k < 90; k++) { const x = 8 + rnd() * 104, y = 24 + rnd() * 140; const cur = c.get(Math.round(x), Math.round(y)); if (cur && rnd() < 0.2) { disc(c, x, y, 1.8, 1, SN.mid); c.set(Math.round(x), Math.round(y - 1), SN.hi); } }
  for (const [x, y, r] of [[40, 166, 9], [78, 167, 11], [102, 165, 8], [14, 166, 8]] as const) { disc(c, x, y, r, 2.6, SN.sh); disc(c, x, y - 1, r - 1, 2.2, SN.mid); }
  outline(c, OUT);
  return c;
}
