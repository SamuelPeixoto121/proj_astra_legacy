// Tela de pixels simples: guarda cores RGBA e salva em PNG.
import fs from "node:fs";
import { PNG } from "pngjs";

export type Color = string | null; // "#rrggbb" ou null (transparente)

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class PixelCanvas {
  readonly data: Color[];
  readonly width: number;
  readonly height: number;
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Array(width * height).fill(null);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): Color {
    return this.inside(x, y) ? this.data[y * this.width + x] : null;
  }

  set(x: number, y: number, color: Color): void {
    if (color && this.inside(x, y)) this.data[y * this.width + x] = color;
  }

  // Desenha outra tela por cima desta (pixels transparentes são ignorados).
  draw(src: PixelCanvas, dx: number, dy: number, flipX = false): void {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const sx = flipX ? src.width - 1 - x : x;
        this.set(dx + x, dy + y, src.get(sx, y));
      }
    }
  }

  // Cria uma tela a partir de linhas de texto: cada letra é uma cor da legenda.
  static fromRows(rows: string[], legend: Record<string, string>): PixelCanvas {
    const width = rows[0].length;
    const canvas = new PixelCanvas(width, rows.length);
    rows.forEach((row, y) => {
      if (row.length !== width) {
        throw new Error(`Linha ${y} tem ${row.length} pixels (esperado ${width}): "${row}"`);
      }
      [...row].forEach((ch, x) => {
        if (ch === ".") return;
        const color = legend[ch];
        if (!color) throw new Error(`Letra "${ch}" sem cor na legenda`);
        canvas.set(x, y, color);
      });
    });
    return canvas;
  }

  savePng(file: string, scale = 1): void {
    const png = new PNG({ width: this.width * scale, height: this.height * scale });
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        const color = this.get(Math.floor(x / scale), Math.floor(y / scale));
        const i = (y * png.width + x) * 4;
        if (color) {
          const [r, g, b] = hexToRgb(color);
          png.data[i] = r;
          png.data[i + 1] = g;
          png.data[i + 2] = b;
          png.data[i + 3] = 255;
        } else {
          png.data[i + 3] = 0;
        }
      }
    }
    fs.writeFileSync(file, PNG.sync.write(png));
  }
}

// Gerador de números aleatórios com semente: o mesmo número gera sempre a
// mesma arte, então os PNGs não mudam a cada execução.
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Contorna tudo o que foi desenhado com uma cor (padrão de pixel art).
export function outline(c: PixelCanvas, color: string, diagonal = false): void {
  const copy = c.data.slice();
  const dirs = diagonal
    ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
    : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (copy[y * c.width + x]) continue;
      const near = dirs.some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return c.inside(nx, ny) && copy[ny * c.width + nx];
      });
      if (near) c.set(x, y, color);
    }
  }
}

// Linha de pixels entre dois pontos.
export function line(c: PixelCanvas, x0: number, y0: number, x1: number, y1: number, color: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    c.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color);
  }
}
