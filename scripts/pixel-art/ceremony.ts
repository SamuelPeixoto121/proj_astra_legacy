// Arte da cerimônia dos cinco fragmentos:
// - "ceremony-crystals": um cristal facetado por capítulo (Ruínas, Pântano,
//   Picos, Vulcão, Cemitério), cada um numa linha com 5 quadros que brilham;
// - "elder-raise": o Ancião de braço erguido, com o cristal do cajado aceso.
import { PixelCanvas } from "./canvas.ts";
import { fragmentFrame } from "./magic.ts";
import { elder } from "./characters.ts";
import { recolor, type Anim } from "./animations.ts";
import { P } from "./palette.ts";

/** Cores do cristal ouro original -> [clara, média, quina, escura, cintura clara, cintura escura, contorno]. */
const GOLD = ["#fee761", "#feae34", "#fffbe8", "#d77643", "#ead4aa", "#be4a2f", "#733e39"];

export const CRYSTAL_PALETTES: Record<string, string[]> = {
  ruins: GOLD,
  swamp: ["#8ff8e2", "#2ec4a0", "#eafff9", "#1f8a78", "#b0f0e0", "#176a5c", "#0f3f46"],
  peaks: ["#bfe6ff", "#6fb8e8", "#f4fbff", "#3f7fb5", "#d8f2ff", "#2d5e8c", "#1c3558"],
  volcano: ["#ffb347", "#ff6a2a", "#fff0a0", "#c9421a", "#ffd08a", "#8a2a14", "#4a1410"],
  graveyard: ["#d4b8ff", "#9a6adf", "#f4eaff", "#6a3fb0", "#e0ccff", "#4a2a80", "#2a1650"],
};

export function crystalAnims(): Anim[] {
  return Object.entries(CRYSTAL_PALETTES).map(([name, palette]) => {
    const map: Record<string, string> = {};
    GOLD.forEach((from, i) => { map[from] = palette[i]; });
    return {
      name: `shine-${name}`,
      fps: 6,
      frames: [0, 1, 2, 3, 4].map((f) => recolor(fragmentFrame(f), map)),
    };
  });
}

/** Ancião com a mão livre erguida; o cristal do cajado pisca e a mão brilha. */
export function elderRaiseAnims(): Anim[] {
  const W = 30, H = 30;
  const frame = (glow: boolean, lift: number): PixelCanvas => {
    const c = new PixelCanvas(W, H);
    const base = glow ? recolor(elder(), { [P.ciano]: P.branco, [P.azul]: P.ciano }) : elder();
    c.draw(base, 3, 3 - lift);
    // Braço direito erguido: manga verde subindo do ombro e a mão no alto.
    const sx = 3 + 21, sy = 3 - lift + 13;
    for (let i = 0; i <= 6; i++) {
      const x = sx + Math.round(i * 0.7), y = sy - i;
      c.set(x - 1, y, P.contorno); c.set(x, y, P.verde); c.set(x + 1, y, P.verdeEscuro); c.set(x + 2, y, P.contorno);
    }
    const hx = sx + 4, hy = sy - 8;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1], [2, 1]]) c.set(hx + dx, hy + dy, P.pele);
    for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [1, -1], [-2, 1], [3, 1], [-1, 2], [0, 2], [1, 2], [2, 2]]) if (!c.get(hx + dx, hy + dy)) c.set(hx + dx, hy + dy, P.contorno);
    // Luz na mão erguida.
    const light = glow ? "#ffffff" : "#fee761";
    for (const [dx, dy] of [[0, -3], [1, -3], [0, -4], [-2, -2], [3, -2], [-3, 0], [4, 0]]) c.set(hx + dx, hy + dy, light);
    return c;
  };
  return [{ name: "raise", fps: 4, frames: [frame(false, 0), frame(true, 1), frame(false, 1), frame(true, 0)] }];
}
