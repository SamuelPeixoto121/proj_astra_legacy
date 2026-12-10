// Geometria das Terras Vulcânicas, sem Phaser: a arte do chão (scripts/pixel-art)
// e o jogo usam as MESMAS contas, então a lava que se vê é a lava que queima
// e a ponte que se vê é a ponte em que se pode pisar.

import {
  VOLCANO_CRATER,
  VOLCANO_LAVA_POOLS,
  VOLCANO_LAVA_RIVERS,
  VOLCANO_PATH,
} from "../config.ts";

type Point = { readonly x: number; readonly y: number };

/** Distância de (px, py) até uma linha de pontos, e onde (0..1 por trecho) ela encosta. */
export function nearestOnLine(
  px: number,
  py: number,
  points: readonly Point[],
): { distance: number; segment: number; dirX: number; dirY: number; along: number } {
  let best = { distance: Infinity, segment: 0, dirX: 1, dirY: 0, along: 0 };
  let travelled = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (length * length)));
    const distance = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));

    if (distance < best.distance) {
      best = { distance, segment: i, dirX: dx / length, dirY: dy / length, along: travelled + t * length };
    }

    travelled += length;
  }

  return best;
}

/** Meia largura da trilha em x (um pouco irregular, como a estrada desenhada). */
export function trailHalfWidth(wx: number): number {
  return 30 + 6 * Math.sin(wx / 37) + 3 * Math.sin(wx / 13);
}

/** Distância até o centro da trilha e se (x, y) está sobre ela. */
export function trailAt(wx: number, wy: number): { onTrail: boolean; onEdge: boolean; distance: number; dirX: number; dirY: number; along: number; half: number } {
  const near = nearestOnLine(wx, wy, VOLCANO_PATH);
  const half = trailHalfWidth(wx);

  return { onTrail: near.distance <= half, onEdge: near.distance > half && near.distance <= half + 6, ...near, half };
}

/** Lava de rio ou poça, com as margens tortas do desenho (sem contar pontes). */
export function rawLavaAt(wx: number, wy: number): boolean {
  for (let k = 0; k < VOLCANO_LAVA_RIVERS.length; k++) {
    const river = VOLCANO_LAVA_RIVERS[k];
    const wobble = 8 * Math.sin(wy / 53 + k * 2) + 4 * Math.sin(wy / 21 + k);

    if (nearestOnLine(wx, wy, river.points).distance - (river.width / 2 + wobble) <= 0) return true;
  }

  for (const pool of VOLCANO_LAVA_POOLS) {
    const angle = Math.atan2(wy - pool.y, wx - pool.x);
    const d = Math.hypot((wx - pool.x) / pool.rx, (wy - pool.y) / pool.ry);

    if (d <= 1 + 0.1 * Math.sin(angle * 4 + pool.x) + 0.06 * Math.sin(angle * 9)) return true;
  }

  return false;
}

/** Dentro da cratera do chefe (ali não há lava)? */
export function inCrater(wx: number, wy: number, margin = 1): boolean {
  return Math.hypot((wx - VOLCANO_CRATER.x) / VOLCANO_CRATER.rx, (wy - VOLCANO_CRATER.y) / VOLCANO_CRATER.ry) <= margin;
}

/** Ponte: o trecho da trilha que passa por cima da lava, com a largura da estrada. */
export function onBridge(wx: number, wy: number): boolean {
  return rawLavaAt(wx, wy) && trailAt(wx, wy).onTrail;
}

/** true se (x, y) é lava que queima (rio ou poça, fora das pontes e da cratera). */
export function lavaAt(wx: number, wy: number): boolean {
  return rawLavaAt(wx, wy) && !inCrater(wx, wy, 1.07) && !trailAt(wx, wy).onTrail;
}
