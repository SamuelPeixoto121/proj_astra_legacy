// Vila abandonada dos Picos: as casas por fora (com porta e luz nas janelas),
// os objetos da praça e as salas por dentro. As salas ficam numa faixa do
// mundo abaixo do mapa (ninguém chega lá a pé: há uma parede invisível);
// ao entrar, o herói é levado para a sala e a câmera passa a mostrar só ela.

import Phaser from "phaser";
import { PEAKS_HEIGHT, PEAKS_WIDTH, POTION_STATS } from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { progress } from "../systems/progress";
import { TEXTS, type Localized } from "../i18n/texts";
import { GLOW_TEXTURE, makeGlowTexture } from "./forestLighting";
import { registerOccluder } from "./seeThrough";
import type { HeroLight } from "./heroGrounding";
import {
  PEAKS_SCALE,
  PEAKS_SECRET_CABIN,
  isIce,
} from "./peaksLayout";
import {
  ROOMS,
  ROOM_EXIT,
  ROOM_SIZE,
  ROOM_SPAWN,
  roomById,
  roomSolids,
  type RoomDef,
} from "./peaksRoomData";

const ROOM_W = ROOM_SIZE.width * PIXEL_SCALE;
const ROOM_H = ROOM_SIZE.height * PIXEL_SCALE;
// Cada sala fica numa "célula" enorme e escura: telas largas não mostram a vizinha.
const CELL_W = 2400;
const CELL_H = 1400;
const ROOMS_TOP = PEAKS_HEIGHT + 80;

/** O mundo da cena inclui a faixa das salas, abaixo do mapa. */
export const PEAKS_WORLD_WIDTH = Math.max(PEAKS_WIDTH, 3 * CELL_W);
export const PEAKS_WORLD_HEIGHT = ROOMS_TOP + 3 * CELL_H;

type HouseKind = "smith" | "tavern" | "healer" | "store" | "captain" | "hunter" | "guardian" | "secret";
const HOUSE_FRAME: Record<HouseKind, number> = { smith: 0, tavern: 1, healer: 2, store: 3, captain: 4, hunter: 5, guardian: 6, secret: 7 };
const HOUSE_DOOR_X = 37;
const HOUSE_ART = { width: 80, height: 74 };

/** Casas: posição da base (pés) em coordenadas da planta original (x PEAKS_SCALE). */
const HOUSES: readonly { kind: HouseKind; x: number; y: number; room: string }[] = [
  { kind: "smith", x: 690, y: 650, room: "" },
  { kind: "tavern", x: 910, y: 650, room: "" },
  { kind: "store", x: 655, y: 800, room: "" },
  { kind: "healer", x: 945, y: 800, room: "healer" },
  { kind: "captain", x: 1010, y: 405, room: "captain" },
  { kind: "hunter", x: 1320, y: 1115, room: "" },
  { kind: "guardian", x: 310, y: 350, room: "guardian" },
];

/** Objetos da praça: [quadro, x, y] na planta original. */
const PROPS: readonly [number, number, number, boolean?][] = [
  [0, 800, 715], // poço
  [5, 760, 760], [5, 840, 680], // estandartes
  [3, 770, 690], [3, 835, 770], [3, 700, 700], [3, 905, 710], // lanternas
  [1, 600, 800], [2, 618, 806], [7, 590, 835], // armazém: barris, caixote e carroça
  [1, 988, 810], [2, 1002, 818],
  [4, 700, 668, true], [4, 880, 668, true], // cercas
  [6, 760, 650], // placa caída
  [1, 1270, 1120], [2, 1284, 1128], [3, 1360, 1100], // acampamento
  [2, 975, 410], [5, 1050, 415], // posto
  [3, 340, 345], // guardião
];

/** Casas da vila (quadro e posição no mundo), para a vista do alto da torre. */
export const HOUSE_MINIS: readonly { frame: number; x: number; y: number }[] = [
  ...HOUSES.map((h) => ({ frame: HOUSE_FRAME[h.kind], x: h.x * PEAKS_SCALE, y: h.y * PEAKS_SCALE })),
  { frame: HOUSE_FRAME.secret, x: PEAKS_SECRET_CABIN.x, y: PEAKS_SECRET_CABIN.y + 20 },
];

const OPENED_KEY = "astra-legacy:peaks-opened";

/** Canto da sala (célula) de número `index`, em pixels do mundo. */
export function roomCellOrigin(index: number): { x: number; y: number } {
  return {
    x: (index % 3) * CELL_W + (CELL_W - ROOM_W) / 2,
    y: ROOMS_TOP + Math.floor(index / 3) * CELL_H + (CELL_H - ROOM_H) / 2,
  };
}

export const ROOM_CELL = { width: CELL_W, height: CELL_H, roomWidth: ROOM_W, roomHeight: ROOM_H } as const;

export function loadOpened(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(OPENED_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function saveOpened(set: Set<string>): void {
  try {
    localStorage.setItem(OPENED_KEY, JSON.stringify([...set]));
  } catch {
    // sem armazenamento: o baú só fica aberto nesta visita
  }
}

/** Ligações com a cena (diálogo, dica de interação, XP, texto de status). */
export interface VillageHooks {
  t: <T>(text: Localized<T>) => T;
  language: () => "pt" | "en";
  showHint: (text: string, x: number, y: number) => void;
  hideHint: () => void;
  pressedInteract: () => boolean;
  openDialogue: (source: () => { name: string; lines: string[] }) => void;
  setStatus: (text: string) => void;
  giveXp: (amount: number, x: number, y: number) => void;
  /** Muda a nevasca da tela (desligada dentro das casas). */
  setWeather: (visible: boolean) => void;
  /** Leva o herói para o ponto indicado. */
  teleport: (x: number, y: number) => void;
  /** Congela os controles do herói (cena automática). */
  freeze: (frozen: boolean) => void;
  /** Anima o herói andando na direção indicada. */
  walk: (dx: number, dy: number) => void;
  /** Herói parado (animação de descanso) durante uma cena. */
  stand: () => void;
  /** Direção das teclas apertadas (-1 a 1 em cada eixo). */
  input: () => { x: number; y: number };
  /** Muda o tamanho do herói (a escada da torre dá a ilusão de altura). */
  scaleHero: (scale: number) => void;
}

interface HouseSpot {
  kind: HouseKind;
  roomIndex: number;
  /** Onde o herói fica ao sair. */
  exitX: number;
  exitY: number;
  /** Ponto da porta. */
  doorX: number;
  doorY: number;
}

export interface PeaksVillage {
  /** Colisões (casas, salas, paredes). */
  obstacles: Phaser.GameObjects.Rectangle[];
  /** Roda a cada quadro. */
  update: (hooks: VillageHooks, player: { x: number; y: number }) => void;
  /** O herói está dentro de uma casa? */
  isInside: () => boolean;
  /** Luzes que clareiam o herói (janelas acesas, lareiras). */
  lights: () => HeroLight[];
  /** Índice da sala em que o herói está (-1 = fora). */
  insideRoom: () => number;
  /** Luzes de todas as salas: a cena acende só as da sala atual. */
  roomLights: readonly { room: number; x: number; y: number; radius: number; color: number; alpha: number; flicker: boolean }[];
}

const REWARDS: Record<string, { xp: number; potion: boolean }> = {
  captain: { xp: 60, potion: false },
  secret: { xp: 250, potion: true },
};

export function createVillage(scene: Phaser.Scene, camera: () => Phaser.Cameras.Scene2D.Camera): PeaksVillage {
  makeGlowTexture(scene);

  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const spots: HouseSpot[] = [];
  const glows: Phaser.GameObjects.Image[] = [];
  const windowLights: HeroLight[] = [];
  const opened = loadOpened();
  const roomOrigin = (index: number): { x: number; y: number } => ({
    x: (index % 3) * CELL_W + (CELL_W - ROOM_W) / 2,
    y: ROOMS_TOP + Math.floor(index / 3) * CELL_H + (CELL_H - ROOM_H) / 2,
  });
  const toWorld = (index: number, ax: number, ay: number): { x: number; y: number } => {
    const o = roomOrigin(index);

    return { x: o.x + ax * PIXEL_SCALE, y: o.y + ay * PIXEL_SCALE };
  };

  const addSolid = (x: number, y: number, w: number, h: number): void => {
    const r = scene.add.rectangle(x, y, w, h, 0xffffff);

    r.setVisible(false);
    scene.physics.add.existing(r, true);
    obstacles.push(r);
  };

  // Parede invisível entre o mapa e a faixa das salas.
  addSolid(PEAKS_WIDTH / 2, PEAKS_HEIGHT + 30, PEAKS_WIDTH, 60);
  addSolid(PEAKS_WIDTH + 30, PEAKS_HEIGHT / 2, 60, PEAKS_HEIGHT);

  // --- Casas por fora ---
  const placeHouse = (kind: HouseKind, bx: number, by: number, room: string): void => {
    const image = scene.add
      .image(bx, by, "peaks-houses", HOUSE_FRAME[kind])
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(by + FEET_DEPTH_OFFSET);

    scene.add.ellipse(bx + 6, by - 4, 230, 40, 0x5a6f8e, 0.32).setDepth(1);
    registerOccluder(scene, image);
    addSolid(bx, by - 42, 188, 56);

    const doorX = bx + (HOUSE_DOOR_X - HOUSE_ART.width / 2) * PIXEL_SCALE;

    spots.push({
      kind,
      roomIndex: ROOMS.findIndex((r) => r.id === room),
      doorX,
      doorY: by + 6,
      exitX: doorX,
      exitY: by + 56,
    });

    // Luz quente nas janelas (menos na cabana esquecida e na janela quebrada).
    if (kind !== "secret") {
      const windows = kind === "tavern" ? [19] : [19, 61];

      for (const ax of windows) {
        const wx = bx + (ax - HOUSE_ART.width / 2) * PIXEL_SCALE;
        const wy = by + (52 - HOUSE_ART.height) * PIXEL_SCALE;
        const glow = scene.add
          .image(wx, wy, GLOW_TEXTURE)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffb25a)
          .setDisplaySize(130, 130)
          .setAlpha(0.32)
          .setDepth(by + FEET_DEPTH_OFFSET + 1);

        glows.push(glow);
        windowLights.push({ x: wx, y: wy + 40, color: 0xffb25a, radius: 150, strength: 0.55 });
      }
    }
  };

  for (const h of HOUSES) placeHouse(h.kind, h.x * PEAKS_SCALE, h.y * PEAKS_SCALE, h.room);
  placeHouse("secret", PEAKS_SECRET_CABIN.x, PEAKS_SECRET_CABIN.y + 20, "secret");

  // Luz das janelas tremendo de leve.
  scene.tweens.add({ targets: glows, alpha: { from: 0.22, to: 0.38 }, duration: 1700, yoyo: true, repeat: -1, ease: "Sine.InOut" });

  // --- Objetos da praça ---
  for (const [frame, px, py, wide] of PROPS) {
    const x = px * PEAKS_SCALE;
    const y = py * PEAKS_SCALE;
    const image = scene.add
      .image(x, y, "peaks-props", frame)
      .setOrigin(0.5, 1)
      .setScale(PIXEL_SCALE)
      .setDepth(y + FEET_DEPTH_OFFSET);

    scene.add.ellipse(x + 3, y - 2, frame === 0 ? 70 : 34, 10, 0x5a6f8e, 0.3).setDepth(1);

    if (frame === 3) {
      glows.push(
        scene.add
          .image(x, y - 66, GLOW_TEXTURE)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffc875)
          .setDisplaySize(110, 110)
          .setAlpha(0.3)
          .setDepth(y + FEET_DEPTH_OFFSET + 1),
      );
      windowLights.push({ x, y: y - 40, color: 0xffc875, radius: 120, strength: 0.5 });
    }

    if (frame === 0) addSolid(x, y - 14, 50, 30);
    else if (frame === 1 || frame === 2) addSolid(x, y - 8, 28, 16);
    else if (frame === 7) addSolid(x, y - 10, 76, 22);
    else if (wide) addSolid(x, y - 8, 110, 14);

    if (frame === 0 || frame === 4) registerOccluder(scene, image);
  }

  // --- Salas por dentro ---
  ROOMS.forEach((def, index) => {
    const o = roomOrigin(index);

    // fundo preto da célula inteira (nada além da sala aparece)
    scene.add
      .rectangle(o.x + ROOM_W / 2, o.y + ROOM_H / 2, CELL_W, CELL_H, 0x000000)
      .setDepth(-950);

    scene.add
      .image(o.x, o.y, "peaks-rooms", index)
      .setOrigin(0)
      .setScale(PIXEL_SCALE)
      .setDepth(-900);

    for (const [sx, sy, sw, sh] of roomSolids(def)) {
      addSolid(o.x + (sx + sw / 2) * PIXEL_SCALE, o.y + (sy + sh / 2) * PIXEL_SCALE, sw * PIXEL_SCALE, sh * PIXEL_SCALE);
    }

    // Os móveis altos passam na frente do herói: reaproveita a sala como fundo e
    // desenha o baú aberto/fechado como brilho (ver update).
  });

  // --- Vida das salas: brilho que treme, fumaça, faíscas e poeira nos raios de luar ---
  const COOL = new Set(["#9ab8ff", "#7fe6ff", "#a58cff", "#7be08a"]);

  interface RoomLight {
    room: number;
    x: number;
    y: number;
    radius: number;
    color: number;
    alpha: number;
    flicker: boolean;
  }

  /** Luzes de todas as salas, para a cena acender só as da sala onde o herói está (com o mesmo fogo trêmulo do prólogo). */
  const roomLights: RoomLight[] = [];

  ROOMS.forEach((def, index) => {
    for (const [lx, ly, r, col] of def.lights) {
      const p = toWorld(index, lx, ly);
      const cool = COOL.has(col);

      roomLights.push({ room: index, x: p.x, y: p.y, radius: r * PIXEL_SCALE * 2.2, color: parseInt(col.slice(1), 16), alpha: cool ? 0.2 : 0.3, flicker: !cool });
    }

    for (const [fx, fy] of def.flames) {
      const p = toWorld(index, fx, fy);

      roomLights.push({ room: index, x: p.x, y: p.y, radius: 80, color: 0xffc060, alpha: 0.4, flicker: true });
    }

    // Poeira flutuando nos raios de luar das janelas.
    for (const item of def.furn) {
      if (item.type !== "window") continue;

      for (let n = 0; n < 7; n++) {
        const start = toWorld(index, item.x - 14 + Math.random() * 28, 66 + Math.random() * 30);
        const mote = scene.add
          .rectangle(start.x, start.y, 3, 3, 0xdfe9ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.15)
          .setDepth(-870);

        scene.tweens.add({
          targets: mote,
          x: start.x + (Math.random() - 0.5) * 60,
          y: start.y + 20 + Math.random() * 40,
          alpha: { from: 0.1, to: 0.55 },
          duration: 3200 + Math.random() * 2600,
          delay: Math.random() * 2400,
          yoyo: true,
          repeat: -1,
          ease: "Sine.InOut",
        });
      }
    }
  });

  const puff = (x: number, y: number, color: number, size: number, rise: number, drift: number, life: number, additive: boolean): void => {
    const dot = scene.add.rectangle(x, y, size, size, color).setDepth(-860).setAlpha(additive ? 0.9 : 0.45);

    if (additive) dot.setBlendMode(Phaser.BlendModes.ADD);

    scene.tweens.add({
      targets: dot,
      x: x + drift,
      y: y - rise,
      alpha: 0,
      scale: additive ? 0.4 : 1.8,
      duration: life,
      ease: "Sine.Out",
      onComplete: () => dot.destroy(),
    });
  };

  // Um relógio só: faz as chamas tremerem e solta fumaça/faíscas da sala em que o herói está.
  scene.time.addEvent({
    delay: 100,
    loop: true,
    callback: () => {
      if (!inside) return;

      for (const item of inside.def.furn) {
        if (item.type === "cauldron" && Math.random() < 0.45) {
          const p = toWorld(inside.index, item.x + (Math.random() - 0.5) * 8, item.y - 13);

          puff(p.x, p.y, Math.random() < 0.5 ? 0x9bffb0 : 0xe8fff0, 3, 22 + Math.random() * 16, (Math.random() - 0.5) * 12, 700, true);
        }

        if ((item.type === "hearth" || item.type === "forge") && Math.random() < 0.5) {
          const p = toWorld(inside.index, item.x + (Math.random() - 0.5) * 14, item.y - 12);

          puff(p.x, p.y, Math.random() < 0.5 ? 0xff9a3c : 0xffd870, 3, 26 + Math.random() * 24, (Math.random() - 0.5) * 18, 650, true);
        }
      }
    },
  });

  const chestGlows = new Map<string, Phaser.GameObjects.Image>();

  for (const def of ROOMS) {
    if (!def.chest) continue;

    const index = ROOMS.indexOf(def);
    const p = toWorld(index, def.chest.x, def.chest.y - 8);
    const glow = scene.add
      .image(p.x, p.y, GLOW_TEXTURE)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffe08a)
      .setDisplaySize(90, 90)
      .setAlpha(opened.has(def.chest.id) ? 0 : 0.35)
      .setDepth(-800);

    chestGlows.set(def.chest.id, glow);
  }

  let inside: { index: number; def: RoomDef; spot: HouseSpot } | undefined;
  let busy = false;
  let hintShown = false;
  let outsideColor = 0x000000;

  const lightsInside = (): HeroLight[] => {
    if (!inside) return [];

    return inside.def.lights.map(([lx, ly, r, col]) => {
      const p = toWorld(inside!.index, lx, ly);

      const warm = !COOL.has(col);
      // As luzes quentes tremem de leve: a luz em volta do herói respira junto com o fogo.
      const flicker = warm ? 0.82 + 0.18 * Math.sin(scene.time.now / 95 + lx) * Math.sin(scene.time.now / 230 + ly) : 0.9;

      return { x: p.x, y: p.y, color: parseInt(col.slice(1), 16), radius: r * PIXEL_SCALE * 1.4, strength: flicker };
    });
  };

  const travel = (hooks: VillageHooks, to: { x: number; y: number }, after: () => void): void => {
    busy = true;

    const cam = camera();

    cam.fadeOut(180, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      after();
      hooks.teleport(to.x, to.y);
      cam.fadeIn(220, 0, 0, 0);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        busy = false;
      });
    });
  };

  const showNote = (hooks: VillageHooks, key: string): void => {
    const note = TEXTS.peaksStory.notes[key as keyof typeof TEXTS.peaksStory.notes];

    hooks.openDialogue(() => ({ name: hooks.t(TEXTS.peaksStory.noteName), lines: hooks.t(note) }));
  };

  const openChest = (hooks: VillageHooks, id: string, x: number, y: number): void => {
    if (opened.has(id)) {
      hooks.setStatus(hooks.t(TEXTS.peaksStory.chestEmpty));
      return;
    }

    opened.add(id);
    saveOpened(opened);
    chestGlows.get(id)?.setAlpha(0);

    const reward = REWARDS[id] ?? { xp: 20, potion: false };

    if (reward.potion && progress.potions < POTION_STATS.max) {
      progress.potions += 1;
    }

    hooks.giveXp(reward.xp, x, y);
    hooks.setStatus(TEXTS.peaksStory.chestXp(reward.xp, hooks.language()));
  };

  const update = (hooks: VillageHooks, playerBody: { x: number; y: number }): void => {
    if (busy) {
      hooks.hideHint();
      return;
    }

    const dist = (x: number, y: number): number => Phaser.Math.Distance.Between(playerBody.x, playerBody.y, x, y);
    let hint: { text: string; x: number; y: number; act: () => void } | undefined;

    if (!inside) {
      for (const spot of spots) {
        if (dist(spot.doorX, spot.doorY) < 62) {
          if (spot.roomIndex < 0) {
            hint = {
              text: hooks.t(TEXTS.peaksStory.locked),
              x: spot.doorX,
              y: spot.doorY - 130,
              act: () => hooks.setStatus(hooks.t(TEXTS.peaksStory.lockedDoor)),
            };
            break;
          }

          hint = {
            text: hooks.t(TEXTS.peaksStory.enter),
            x: spot.doorX,
            y: spot.doorY - 130,
            act: () => {
              const def = ROOMS[spot.roomIndex];
              const start = toWorld(spot.roomIndex, ROOM_SPAWN.x, ROOM_SPAWN.y);

              travel(hooks, start, () => {
                inside = { index: spot.roomIndex, def, spot };
                const o = roomOrigin(spot.roomIndex);

                // Telas maiores que a sala: os limites crescem em volta dela, para
                // a sala ficar centrada (o resto é o fundo preto da célula).
                const cam = camera();
                const bw = Math.max(ROOM_W, cam.width / cam.zoom);
                const bh = Math.max(ROOM_H, cam.height / cam.zoom);

                cam.setBounds(o.x + ROOM_W / 2 - bw / 2, o.y + ROOM_H / 2 - bh / 2, bw, bh);
                outsideColor = camera().backgroundColor.color;
                camera().setBackgroundColor(0x000000);
                hooks.setWeather(false);
                hooks.setStatus(hooks.t(TEXTS.peaksStory.houses[spot.kind]));
              });
            },
          };
          break;
        }
      }
    } else {
      const { index, def, spot } = inside;
      const mat = toWorld(index, ROOM_EXIT.x, ROOM_EXIT.y + 8);
      const options: { d: number; text: string; x: number; y: number; act: () => void }[] = [];

      options.push({
        d: dist(mat.x, mat.y),
        text: hooks.t(TEXTS.peaksStory.leave),
        x: mat.x,
        y: mat.y - 40,
        act: () => {
          travel(hooks, { x: spot.exitX, y: spot.exitY }, () => {
            inside = undefined;
            camera().setBounds(0, 0, PEAKS_WIDTH, PEAKS_HEIGHT);
            camera().setBackgroundColor(outsideColor);
            hooks.setWeather(true);
          });
        },
      });

      for (const note of def.notes) {
        const p = toWorld(index, note.x, note.y);

        options.push({ d: dist(p.x, p.y + 16), text: hooks.t(TEXTS.peaksStory.read), x: p.x, y: p.y - 50, act: () => showNote(hooks, note.text) });
      }

      if (def.chest) {
        const p = toWorld(index, def.chest.x, def.chest.y);
        const id = def.chest.id;

        options.push({ d: dist(p.x, p.y + 10), text: hooks.t(TEXTS.peaksStory.open), x: p.x, y: p.y - 46, act: () => openChest(hooks, id, p.x, p.y) });
      }

      if (def.refill) {
        const p = toWorld(index, def.refill.x, def.refill.y);

        options.push({
          d: dist(p.x, p.y + 10),
          text: hooks.t(TEXTS.peaksStory.brew),
          x: p.x,
          y: p.y - 50,
          act: () => {
            if (progress.potions >= POTION_STATS.max) {
              hooks.setStatus(hooks.t(TEXTS.peaksStory.potionsFull));
            } else {
              progress.potions = POTION_STATS.max;
              hooks.setStatus(hooks.t(TEXTS.peaksStory.refilled));
            }
          },
        });
      }

      const nearest = options.filter((o) => o.d < 56).sort((a, b) => a.d - b.d)[0];

      if (nearest) hint = nearest;
    }

    if (hint) {
      hooks.showHint(hint.text, hint.x, hint.y);
      hintShown = true;

      if (hooks.pressedInteract()) {
        hooks.hideHint();
        hint.act();
      }
    } else if (hintShown) {
      hooks.hideHint();
      hintShown = false;
    }
  };

  void roomById;

  return {
    obstacles,
    update,
    isInside: () => inside !== undefined,
    insideRoom: () => inside?.index ?? -1,
    roomLights,
    lights: () => (inside ? lightsInside() : windowLights),
  };
}
