// Planta dos Picos Congelados: trilhas curvas, rio congelado, lagos de formato
// irregular, pontes e lugares reservados (vila, torre, cabana secreta...).
// É só geometria (sem Phaser) para servir ao gerador de arte
// (scripts/pixel-art/peaks.ts) e ao jogo (world/peaks.ts) com os mesmos números.

export type XY = { readonly x: number; readonly y: number };

/** Quanto a planta original (1600x1400) foi esticada: o mapa tem 2880x2520. */
export const PEAKS_SCALE = 1.8;

const up = (list: readonly XY[]): XY[] => list.map((p) => ({ x: p.x * PEAKS_SCALE, y: p.y * PEAKS_SCALE }));

/** Curva suave (Catmull-Rom) passando por todos os pontos. */
export function smoothLine(points: readonly XY[], steps = 12): XY[] {
  const p = [points[0], ...points, points[points.length - 1]];
  const out: XY[] = [];

  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const [a, b, c, d] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
      const f = (k: "x" | "y"): number =>
        0.5 *
        (2 * b[k] +
          (-a[k] + c[k]) * u +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u +
          (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u * u * u);

      out.push({ x: f("x"), y: f("y") });
    }
  }

  out.push(points[points.length - 1]);

  return out;
}

export interface Trail {
  readonly id: string;
  readonly width: number;
  readonly points: readonly XY[];
}

/** Trilhas pisadas (de baixo para cima). A principal vai do portal ao platô do chefe. */
const TRAILS_BASE: readonly Trail[] = [
  {
    id: "main",
    width: 50,
    points: [
      { x: 800, y: 1360 }, { x: 745, y: 1270 }, { x: 690, y: 1190 }, { x: 740, y: 1110 },
      { x: 850, y: 1050 }, { x: 905, y: 1030 }, { x: 915, y: 985 }, { x: 915, y: 940 }, { x: 915, y: 895 }, { x: 890, y: 850 },
      { x: 780, y: 800 }, { x: 800, y: 720 }, { x: 840, y: 640 }, { x: 850, y: 560 },
      { x: 800, y: 500 }, { x: 800, y: 400 }, { x: 800, y: 300 },
    ],
  },
  {
    id: "west",
    width: 40,
    points: [
      { x: 690, y: 1190 }, { x: 560, y: 1160 }, { x: 430, y: 1190 }, { x: 310, y: 1130 },
      { x: 250, y: 1040 }, { x: 237, y: 1000 }, { x: 235, y: 955 }, { x: 235, y: 910 }, { x: 215, y: 860 }, { x: 235, y: 760 },
      { x: 270, y: 640 }, { x: 250, y: 540 }, { x: 230, y: 480 },
    ],
  },
  {
    id: "east",
    width: 40,
    points: [
      { x: 930, y: 1000 }, { x: 1040, y: 1080 }, { x: 1180, y: 1130 }, { x: 1310, y: 1095 },
      { x: 1395, y: 1010 }, { x: 1400, y: 960 }, { x: 1400, y: 900 }, { x: 1400, y: 840 }, { x: 1408, y: 790 }, { x: 1350, y: 670 },
      { x: 1290, y: 580 },
    ],
  },
  {
    id: "ridge",
    width: 30,
    points: [
      { x: 1290, y: 420 }, { x: 1200, y: 400 }, { x: 1100, y: 430 }, { x: 1000, y: 440 },
      { x: 920, y: 400 }, { x: 880, y: 360 },
    ],
  },
  { id: "lookout", width: 28, points: [{ x: 230, y: 480 }, { x: 290, y: 430 }, { x: 320, y: 360 }] },
  { id: "village-w", width: 26, points: [{ x: 800, y: 720 }, { x: 700, y: 700 }, { x: 640, y: 650 }] },
  { id: "village-e", width: 26, points: [{ x: 800, y: 720 }, { x: 900, y: 700 }, { x: 940, y: 640 }] },
  { id: "village-sw", width: 26, points: [{ x: 800, y: 720 }, { x: 720, y: 780 }, { x: 670, y: 770 }] },
  { id: "village-se", width: 26, points: [{ x: 800, y: 720 }, { x: 880, y: 790 }, { x: 940, y: 770 }] },
];

export const PEAKS_TRAILS: readonly Trail[] = TRAILS_BASE.map((t) => ({ ...t, points: up(t.points) }));

/** Rio congelado que corta o mapa de oeste a leste (o herói escorrega nele). */
export const PEAKS_RIVER = {
  width: 78,
  points: up([
    { x: -40, y: 990 }, { x: 200, y: 950 }, { x: 420, y: 985 }, { x: 640, y: 935 },
    { x: 880, y: 945 }, { x: 1100, y: 960 }, { x: 1340, y: 905 }, { x: 1650, y: 870 },
  ]),
};

/** Pontes de madeira onde as trilhas cruzam o rio (retângulos no mundo). */
export const PEAKS_BRIDGES = [
  { x: 915 * PEAKS_SCALE, y: 952 * PEAKS_SCALE, width: 64, height: 124 },
  { x: 1400 * PEAKS_SCALE, y: 900 * PEAKS_SCALE, width: 56, height: 124 },
  { x: 235 * PEAKS_SCALE, y: 955 * PEAKS_SCALE, width: 56, height: 124 },
] as const;

export interface Lake {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  readonly rot: number;
  readonly seed: number;
}

/** Lagos congelados: o contorno é irregular (ver lakePolygon), nunca uma elipse. */
const LAKES_BASE: readonly Lake[] = [
  { x: 600, y: 1055, rx: 100, ry: 42, rot: -0.35, seed: 1 },
  { x: 465, y: 690, rx: 92, ry: 40, rot: 0.25, seed: 2 },
  { x: 440, y: 860, rx: 125, ry: 52, rot: -0.15, seed: 3 },
  { x: 1170, y: 700, rx: 150, ry: 62, rot: 0.3, seed: 4 },
  { x: 1030, y: 1255, rx: 100, ry: 40, rot: -0.2, seed: 5 },
  { x: 620, y: 480, rx: 92, ry: 36, rot: -0.3, seed: 6 },
];

export const PEAKS_LAKES: readonly Lake[] = LAKES_BASE.map((l) => ({
  ...l,
  x: l.x * PEAKS_SCALE,
  y: l.y * PEAKS_SCALE,
  rx: l.rx * 1.5,
  ry: l.ry * 1.5,
}));

function mulberry(seed: number): () => number {
  let s = seed >>> 0;

  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Contorno irregular do lago (várias ondas somadas + enseada em lagos de semente par). */
export function lakePolygon(lake: Lake, scale = 1, count = 72): XY[] {
  const rnd = mulberry(lake.seed * 977);
  const p = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const out: XY[] = [];

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    let f =
      1 +
      0.2 * Math.sin(2 * a + p[0]) +
      0.13 * Math.sin(3 * a + p[1]) +
      0.08 * Math.sin(5 * a + p[2]) +
      0.05 * Math.sin(9 * a + p[3]);

    if (lake.seed % 2 === 0) {
      const d = (((a - p[0]) % 6.28) + 6.28) % 6.28;

      f += 0.3 * Math.exp(-((d - 3.14) ** 2) / 0.15);
    }

    const x = Math.cos(a) * lake.rx * f * scale;
    const y = Math.sin(a) * lake.ry * f * scale;
    const cos = Math.cos(lake.rot);
    const sin = Math.sin(lake.rot);

    out.push({ x: lake.x + x * cos - y * sin, y: lake.y + x * sin + y * cos });
  }

  return out;
}

const LAKE_POLYGONS = PEAKS_LAKES.map((lake) => lakePolygon(lake));

function insidePolygon(x: number, y: number, poly: readonly XY[]): boolean {
  let inside = false;

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];

    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }

  return inside;
}

/** Distância de um ponto até uma linha de vários segmentos. */
export function distanceToPolyline(x: number, y: number, points: readonly XY[]): number {
  let best = Infinity;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));

    best = Math.min(best, Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)));
  }

  return best;
}

const SMOOTH_TRAILS = PEAKS_TRAILS.map((trail) => ({ ...trail, line: smoothLine(trail.points) }));
const SMOOTH_RIVER = smoothLine(PEAKS_RIVER.points);

/** Linha suavizada de uma trilha (para desenhar o chão). */
export function trailLine(id: string): XY[] {
  return SMOOTH_TRAILS.find((trail) => trail.id === id)?.line.slice() ?? [];
}

export function riverLine(): XY[] {
  return SMOOTH_RIVER.slice();
}

export function isOnBridge(x: number, y: number): boolean {
  return PEAKS_BRIDGES.some(
    (b) => Math.abs(x - b.x) <= b.width / 2 && Math.abs(y - b.y) <= b.height / 2,
  );
}

export function isInLake(x: number, y: number): boolean {
  return LAKE_POLYGONS.some((poly) => insidePolygon(x, y, poly));
}

export function isInRiver(x: number, y: number): boolean {
  return distanceToPolyline(x, y, SMOOTH_RIVER) <= PEAKS_RIVER.width / 2;
}

/** true se o ponto está sobre gelo (lago ou rio), fora das pontes. */
export function isIce(x: number, y: number): boolean {
  return !isOnBridge(x, y) && (isInLake(x, y) || isInRiver(x, y));
}

/** Distância até a trilha pisada mais próxima. */
export function distanceToTrails(x: number, y: number): number {
  let best = Infinity;

  for (const trail of SMOOTH_TRAILS) {
    best = Math.min(best, distanceToPolyline(x, y, trail.line) - trail.width / 2);
  }

  return best;
}

/** Platô do chefe (arena do topo). */
export const PEAKS_SUMMIT_AREA = { x: 800 * PEAKS_SCALE, y: 240 * PEAKS_SCALE, rx: 300, ry: 170 } as const;

/** Lugares reservados (futuras construções): sem árvores nem pedras em volta. */
const KEEP_CLEAR_BASE: readonly { id: string; x: number; y: number; r: number }[] = [
  { id: "portal", x: 800, y: 1340, r: 120 },
  { id: "shrine", x: 690, y: 790, r: 90 },
  { id: "village", x: 800, y: 710, r: 220 },
  { id: "tower", x: 1280, y: 500, r: 165 },
  { id: "lookout", x: 310, y: 300, r: 110 },
  { id: "camp", x: 1320, y: 1090, r: 110 },
  { id: "camp-ruin", x: 1225, y: 1160, r: 70 },
  { id: "cave", x: 225, y: 470, r: 80 },
  { id: "ridge", x: 1000, y: 430, r: 80 },
];

export const PEAKS_KEEP_CLEAR = KEEP_CLEAR_BASE.map((k) => ({
  ...k,
  x: k.x * PEAKS_SCALE,
  y: k.y * PEAKS_SCALE,
  r: k.r * 1.45,
}));

/** Cabana secreta: sem trilha, cercada de pinheiros. */
export const PEAKS_SECRET_CABIN = { x: 1495 * PEAKS_SCALE, y: 1255 * PEAKS_SCALE } as const;
