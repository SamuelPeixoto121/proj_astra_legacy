// Dados dos interiores dos Picos (sem Phaser): usados pelo gerador de arte
// (scripts/pixel-art/peaksVillage.ts) e pelo jogo (world/peaksInterior.ts),
// para a mobília desenhada e a colisão serem sempre as mesmas.
// Todas as medidas estão em pixels da arte (cada um vale PIXEL_SCALE no jogo).

export const ROOM_SIZE = { width: 300, height: 170 } as const;
/** Onde o herói aparece ao entrar, e a esteira da porta (E • Sair). */
export const ROOM_SPAWN = { x: 150, y: 146 } as const;
export const ROOM_EXIT = { x: 150, y: 150 } as const;
/** Fundo da sala (a parede de cima): o herói não anda aí. */
export const ROOM_WALL_HEIGHT = 62;

export type FurnType =
  | "table" | "bed" | "bookcase" | "hearth" | "anvil" | "forge" | "barrel" | "crate"
  | "chest" | "rug" | "maptable" | "rack" | "cauldron" | "altar" | "counter" | "stool"
  | "pelts" | "banner" | "stack" | "window" | "herbs" | "weaponwall"
  | "nightstand" | "wardrobe" | "armchair";

export interface Furn {
  readonly type: FurnType;
  /** Centro e base (pés) do móvel. */
  readonly x: number;
  readonly y: number;
}

/** Tamanho do bloqueio no chão, centrado em x e terminando em y (null = não bloqueia). */
export const FURN_SOLID: Record<FurnType, readonly [number, number] | null> = {
  table: [34, 12], bed: [26, 16], bookcase: null, hearth: null, anvil: [14, 8], forge: null,
  barrel: [10, 8], crate: [12, 8], chest: [16, 10], rug: null, maptable: [40, 12], rack: null,
  cauldron: [16, 10], altar: [32, 12], counter: [64, 12], stool: [6, 5], pelts: null, banner: null,
  stack: [26, 10], window: null, herbs: null, weaponwall: null,
  nightstand: [14, 8], wardrobe: [28, 10], armchair: [18, 10],
};

/**
 * Quanto cada móvel é reduzido ao desenhar a sala. Os móveis foram feitos
 * grandes demais perto do herói (32 px de altura): assim ficam na escala dele.
 */
export const FURN_SCALE: Record<FurnType, number> = {
  table: 0.72, bed: 0.72, bookcase: 0.78, hearth: 0.76, anvil: 0.72, forge: 0.76, barrel: 0.72, crate: 0.72,
  chest: 0.72, rug: 0.8, maptable: 0.72, rack: 0.72, cauldron: 0.72, altar: 0.74, counter: 0.72, stool: 0.75,
  pelts: 0.85, banner: 0.8, stack: 0.72, window: 0.9, herbs: 0.85, weaponwall: 0.85,
  nightstand: 0.72, wardrobe: 0.7, armchair: 0.72,
};

/** Bloqueio no chão já na escala nova (null = não bloqueia). */
export function furnSolid(type: FurnType): [number, number] | null {
  const size = FURN_SOLID[type];

  if (!size) return null;

  const k = FURN_SCALE[type];

  return [Math.max(4, Math.round(size[0] * k)), Math.max(4, Math.round(size[1] * k))];
}

export interface RoomNote {
  readonly x: number;
  readonly y: number;
  /** Chave do texto em TEXTS.peaksStory.notes. */
  readonly text: string;
}

export interface RoomDef {
  readonly id: string;
  readonly floor: "wood" | "stone";
  readonly furn: readonly Furn[];
  readonly notes: readonly RoomNote[];
  /** Baú com recompensa (o id guarda se já foi aberto). */
  readonly chest?: { readonly x: number; readonly y: number; readonly id: string };
  /** Panela da curandeira: enche as poções. */
  readonly refill?: { readonly x: number; readonly y: number };
  /** Luzes quentes/frias: [x, y, raio, cor]. */
  readonly lights: readonly (readonly [number, number, number, string])[];
  /** Chamas vivas (velas, tochas, lanternas): [x, y] do fogo. Tremem e soltam brilho. */
  readonly flames: readonly (readonly [number, number])[];
}

const f = (type: FurnType, x: number, y: number): Furn => ({ type, x, y });

/** Só as casas que fazem parte da história têm interior; as outras ficam trancadas. */
export const ROOMS: readonly RoomDef[] = [
  {
    id: "healer", floor: "wood",
    furn: [f("window", 68, 56), f("window", 232, 56), f("herbs", 106, 62), f("bookcase", 150, 62), f("herbs", 194, 62), f("rug", 150, 126), f("cauldron", 88, 116), f("table", 44, 134), f("stool", 70, 138), f("bed", 238, 118), f("nightstand", 270, 112), f("wardrobe", 22, 96)],
    notes: [{ x: 44, y: 134, text: "healerDiary" }],
    refill: { x: 88, y: 116 },
    lights: [[88, 118, 56, "#7be08a"], [68, 70, 40, "#9ab8ff"], [232, 70, 40, "#9ab8ff"], [270, 96, 30, "#ffb25a"], [150, 24, 44, "#ffb25a"]],
    flames: [[14, 40], [150, 14], [270, 91]],
  },
  {
    id: "captain", floor: "stone",
    furn: [f("banner", 46, 62), f("weaponwall", 100, 62), f("window", 150, 56), f("banner", 254, 62), f("rug", 150, 128), f("maptable", 150, 110), f("stool", 114, 126), f("stool", 186, 126), f("bed", 246, 126), f("nightstand", 216, 128), f("chest", 40, 142), f("armchair", 48, 108)],
    notes: [{ x: 150, y: 110, text: "captainOrders" }],
    chest: { x: 40, y: 142, id: "captain" },
    lights: [[150, 104, 66, "#ffb25a"], [150, 70, 40, "#9ab8ff"], [216, 108, 30, "#ffb25a"], [100, 42, 36, "#ffb25a"], [200, 42, 36, "#ffb25a"]],
    flames: [[100, 40], [200, 40], [160, 89], [216, 105]],
  },
  {
    id: "guardian", floor: "stone",
    furn: [f("bookcase", 56, 62), f("bookcase", 244, 62), f("window", 150, 56), f("altar", 150, 102), f("rug", 150, 126), f("stool", 106, 118), f("stool", 194, 118), f("armchair", 40, 128), f("crate", 262, 134)],
    notes: [{ x: 150, y: 102, text: "guardianNote" }, { x: 56, y: 70, text: "guardianBook" }],
    lights: [[150, 92, 90, "#7fe6ff"], [150, 70, 40, "#a58cff"]],
    flames: [[100, 24], [200, 24]],
  },
  {
    id: "secret", floor: "wood",
    furn: [f("pelts", 54, 60), f("hearth", 150, 64), f("pelts", 246, 60), f("rug", 150, 124), f("bed", 246, 118), f("nightstand", 216, 122), f("table", 56, 128), f("stool", 90, 132), f("chest", 262, 146), f("barrel", 34, 96), f("wardrobe", 270, 92)],
    notes: [{ x: 56, y: 128, text: "secretNote" }],
    chest: { x: 262, y: 146, id: "secret" },
    lights: [[150, 80, 84, "#ff9a3c"], [262, 140, 36, "#7fe6ff"], [216, 102, 30, "#ffb25a"], [70, 108, 26, "#ffb25a"]],
    flames: [[150, 74], [70, 107], [216, 99], [104, 26]],
  },
];

export function roomById(id: string): RoomDef {
  const room = ROOMS.find((r) => r.id === id);

  if (!room) throw new Error(`Sala desconhecida: ${id}`);

  return room;
}

/** Retângulos que bloqueiam o herói numa sala (paredes + móveis), em pixels da arte. */
export function roomSolids(room: RoomDef): [number, number, number, number][] {
  const { width, height } = ROOM_SIZE;
  const solids: [number, number, number, number][] = [
    [0, 0, width, ROOM_WALL_HEIGHT],
    [0, 0, 10, height],
    [width - 10, 0, 10, height],
    [0, height - 6, width, 6],
  ];

  for (const item of room.furn) {
    const size = furnSolid(item.type);

    if (size) solids.push([item.x - size[0] / 2, item.y - size[1], size[0], size[1]]);
  }

  return solids;
}
