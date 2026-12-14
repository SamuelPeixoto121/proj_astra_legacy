// Espectro em pixel art: um fantasma encapuzado de manto pálido, sem pernas,
// com a barra do manto rasgada em pontas, rosto escuro e olhos acesos.
// Animações: idle e walk (flutua), charge (ergue as garras e os olhos ficam
// vermelhos), attack (investida: garras esticadas, boca aberta) e hurt.
import { PixelCanvas } from "./canvas.ts";
import type { Anim } from "./animations.ts";

const W = 26;
const H = 32;
const OUT = "#14102a";
const ROBE = ["#3f3a6e", "#655c9a", "#9a90c4", "#c9c2e6", "#ece8ff"]; // do escuro ao claro
const FACE = "#0c0816";
const EYE = { calm: "#9ffcff", mad: "#ff6a5a", hot: "#ffe0c0" };

function disc(c: PixelCanvas, cx: number, cy: number, rx: number, ry: number, shade: (nx: number, ny: number) => string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) c.set(x, y, shade(nx, ny));
    }
  }
}

function outline(c: PixelCanvas): void {
  const copy = c.data.slice();
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (copy[y * c.width + x]) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.inside(x + dx, y + dy) && copy[(y + dy) * c.width + x + dx]);
    if (near) c.set(x, y, OUT);
  }
}

const light = (nx: number, ny: number): string => {
  const l = -nx * 0.6 - ny * 0.7;
  return l > 0.6 ? ROBE[4] : l > 0.2 ? ROBE[3] : l > -0.3 ? ROBE[2] : l > -0.7 ? ROBE[1] : ROBE[0];
};

type Mood = "calm" | "windup" | "attack";

/** bob: sobe o corpo (0-2); sway: balanço da barra (0-3); mood: expressão e braços. */
function pose(bob: number, sway: number, mood: Mood, hurt = false): PixelCanvas {
  const c = new PixelCanvas(W, H);
  const cx = 13;
  const top = 3 - bob; // topo do capuz
  const hemBase = 27 - bob;

  // Garras atrás do manto (por baixo do corpo).
  const reach = mood === "attack" ? 3 : mood === "windup" ? 2 : 0;
  for (const side of [-1, 1]) {
    const shoulderX = cx + side * 8;
    const handY = mood === "calm" ? top + 17 : mood === "windup" ? top + 7 : top + 19;
    const handX = cx + side * (mood === "attack" ? 12 : mood === "windup" ? 11 : 10);
    // manga: do ombro até a mão
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(shoulderX + (handX - shoulderX) * (i / steps));
      const y = Math.round(top + 12 + (handY - (top + 12)) * (i / steps));
      c.set(x, y, ROBE[2]); c.set(x - side, y, ROBE[1]); c.set(x + side, y, ROBE[3]);
    }
    // garra: três dedos finos
    for (let f = -1; f <= 1; f++) {
      const dir = mood === "windup" ? -1 : 1;
      for (let k = 1; k <= 2 + reach / 2; k++) c.set(handX + f * 2 + side * (k > 2 ? 1 : 0), handY + dir * k, mood === "attack" ? ROBE[4] : ROBE[3]);
    }
    c.set(handX, handY, ROBE[2]);
  }

  // Manto: alarga para baixo; a barra termina em pontas que balançam.
  for (let y = top + 10; y <= hemBase + 4; y++) {
    const t = (y - (top + 10)) / (hemBase - top - 6);
    const half = Math.round(5 + t * 6);
    for (let x = cx - half; x <= cx + half; x++) {
      const jag = ((x + sway * 2) % 5 + 5) % 5; // 0..4
      const bottom = hemBase + (jag === 0 ? 4 : jag === 1 ? 2 : jag === 2 ? 0 : jag === 3 ? 3 : 1);
      if (y > bottom) continue;
      const nx = (x - cx) / (half + 0.01);
      const l = -nx * 0.7 - t * 0.15;
      c.set(x, y, l > 0.45 ? ROBE[3] : l > 0 ? ROBE[2] : l > -0.5 ? ROBE[1] : ROBE[0]);
    }
  }
  // Dobras do manto.
  for (let y = top + 16; y < hemBase; y += 1) {
    if ((y + sway) % 3 !== 0) { c.set(cx - 2, y, ROBE[1]); c.set(cx + 3, y, ROBE[0]); }
  }

  // Capuz.
  disc(c, cx, top + 8, 8.5, 8, light);
  disc(c, cx, top + 3, 4, 3, (nx, ny) => (ny < 0 ? ROBE[4] : ROBE[3])); // ponta do capuz
  c.set(cx, top - 1, ROBE[2]);

  // Rosto escuro e olhos.
  disc(c, cx, top + 9, 5.4, 5, () => FACE);
  const eyeColor = hurt ? "#ffffff" : mood === "calm" ? EYE.calm : mood === "windup" ? EYE.mad : EYE.hot;
  const eyeY = top + 8;
  for (const ex of [cx - 4, cx + 2]) {
    c.set(ex, eyeY, eyeColor); c.set(ex + 1, eyeY, eyeColor); c.set(ex + 2, eyeY, eyeColor);
    if (mood !== "calm") c.set(ex + 1, eyeY + 1, eyeColor);
    if (mood === "calm") c.set(ex + 1, eyeY - 1, EYE.calm);
  }
  if (mood === "attack") { // boca aberta
    for (let x = cx - 2; x <= cx + 2; x++) c.set(x, top + 12, "#2a1c3a");
    c.set(cx, top + 13, "#2a1c3a");
  }

  outline(c);
  return c;
}

function flashWhite(src: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(src.width, src.height);
  src.data.forEach((col, i) => { c.data[i] = col && col !== OUT ? "#ffffff" : col; });
  return c;
}

export function spectreAnims(): Anim[] {
  const idle = [pose(0, 0, "calm"), pose(1, 1, "calm"), pose(2, 2, "calm"), pose(1, 3, "calm")];
  return [
    { name: "idle", fps: 5, frames: idle },
    { name: "walk", fps: 7, frames: [pose(0, 0, "calm"), pose(1, 2, "calm"), pose(2, 0, "calm"), pose(1, 2, "calm")] },
    { name: "charge", fps: 8, frames: [pose(0, 0, "windup"), pose(1, 1, "windup"), pose(0, 2, "windup"), pose(1, 3, "windup")] },
    { name: "attack", fps: 10, frames: [pose(0, 0, "attack"), pose(0, 2, "attack")] },
    { name: "hurt", fps: 10, frames: [flashWhite(pose(0, 0, "calm")), pose(1, 1, "calm", true)] },
  ];
}
