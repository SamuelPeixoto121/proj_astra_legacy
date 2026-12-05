// Fundo da tela inicial: a mesma floresta em pixel art do jogo, vista de cima
// à noite, só que sem jogador: chão escuro, trilha de pedras, lago, árvores
// e mata baixa, o Ancião ao lado do caminho, luz azulada, feixes de luz,
// névoa, folhas caindo, vaga-lumes e copas escuras nos cantos.
//
// Tudo que é "mundo" fica num container centrado na tela (as peças são
// espalhadas ao redor do centro, então a cena cobre qualquer tamanho de
// janela). O resto (filtro da noite, luzes, vinheta, copas) é da tela.
// Profundidades negativas: o título e o menu (profundidade 0) ficam por cima.

import Phaser from "phaser";
import { PIXEL_SCALE, playPixelAnim } from "../sprites/pixelSprites";
import {
  GLOW_TEXTURE,
  NIGHT_TINT,
  VIGNETTE_TEXTURE,
  makeGlowTexture,
  makeVignetteTexture,
} from "../world/forestLighting";

export interface TitleBackdrop {
  /**
   * Reposiciona tudo para o tamanho da tela. `shadeEnd` é o x (px) onde
   * termina o bloco do título e do menu: até ali o fundo escurece, para o
   * texto ficar legível. `menuRight` é onde termina a lista de opções: o
   * Ancião fica à direita dela.
   */
  layout(width: number, height: number, shadeEnd: number, menuRight: number): void;
}

const DEPTH = {
  world: -100,
  tint: -90,
  shafts: -88,
  mist: -87,
  glow: -86,
  leaves: -84,
  fireflies: -83,
  shade: -80,
  vignette: -70,
  canopy: -60,
} as const;

// Texturas pintadas uma vez só (ficam guardadas ao voltar para a tela).
const GROUND_TEXTURE = "title-ground";
const POND_TEXTURE = "title-pond";
const SHAFT_TEXTURE = "title-shaft";
const SHADE_TEXTURE = "title-shade";

/** O chão é pintado em 1/3 da resolução e ampliado (cada pixel = 3x3). */
const GROUND = { width: 900, height: 520 } as const;
/** Lago: tamanho e posição (px da tela, a partir do centro). */
const POND = { rx: 56, ry: 40, x: 470, y: -30 } as const;
/** Onde o Ancião fica, a partir do centro (px da tela). */
const ELDER = { x: -205, y: 280 } as const;
/** Altura da imagem do cristal do altar, usada no brilho do cajado. */
const STAFF_OFFSET = { x: -27, y: -72 } as const;

/** Sorteio rápido com semente (mulberry32): cada partida tem o mesmo fundo. */
function makeRandom(seed: number): () => number {
  let state = seed | 0;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** Posição x (px da tela, a partir do centro) da trilha na altura y. */
function trailOffset(y: number): number {
  const logicalY = GROUND.height / 2 + y / PIXEL_SCALE;

  return Math.sin(logicalY * 0.035) * 7 * PIXEL_SCALE;
}

// ---------------------------------------------------------------------------
// Texturas
// ---------------------------------------------------------------------------

function paintGround(scene: Phaser.Scene): void {
  if (scene.textures.exists(GROUND_TEXTURE)) {
    return;
  }

  const random = makeRandom(7);
  const texture = scene.textures.createCanvas(
    GROUND_TEXTURE,
    GROUND.width,
    GROUND.height,
  );

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const image = context.createImageData(GROUND.width, GROUND.height);
  const grass = ["#1c4533", "#215038", "#265c42", "#2b6b4a", "#1a3f2e"].map(rgb);
  const dirt = ["#a85f45", "#b86f50", "#c28569", "#8e4f3b"].map(rgb);
  const middle = GROUND.width / 2;

  for (let y = 0; y < GROUND.height; y++) {
    const trailX = middle + Math.sin(y * 0.035) * 7;

    for (let x = 0; x < GROUND.width; x++) {
      // Manchas de grama mais clara e mais escura.
      const noise =
        Math.sin(x * 0.09 + Math.sin(y * 0.05) * 2) +
        Math.sin(y * 0.07 + x * 0.03) +
        Math.sin((x + y) * 0.04);
      const index = Phaser.Math.Clamp(
        Math.floor(((noise + 3) / 6) * grass.length + random() * 0.9),
        0,
        grass.length - 1,
      );
      let color = grass[index];

      // Trilha de terra, com a beira irregular.
      const edge = 17 + Math.sin(y * 1.3 + x * 0.7) * 1.6 - Math.abs(x - trailX);

      if (edge >= 0) {
        color = edge < 1.5 ? dirt[3] : dirt[Math.floor(random() * 3)];
      } else if (edge > -3 && random() < 0.35) {
        color = grass[0];
      }

      const k = (y * GROUND.width + x) * 4;

      image.data[k] = color[0];
      image.data[k + 1] = color[1];
      image.data[k + 2] = color[2];
      image.data[k + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);

  // Pedras da trilha: cada uma com uma sombrinha embaixo.
  const stones = ["#7a8ba6", "#9aa8c0", "#d9b48a", "#c28569", "#6a7894"];

  for (let i = 0; i < 520; i++) {
    const y = random() * GROUND.height;
    const x = Math.floor(middle + Math.sin(y * 0.035) * 7 + (random() - 0.5) * 28);
    const w = 2 + Math.floor(random() * 3);
    const h = 2 + Math.floor(random() * 2);

    context.fillStyle = "#5b3a30";
    context.fillRect(x, Math.floor(y) + h, w, 1);
    context.fillStyle = stones[Math.floor(random() * stones.length)];
    context.fillRect(x, Math.floor(y), w, h);
  }

  // Florezinhas e pontinhos coloridos pelo chão.
  const specks = ["#e4cf6a", "#c28569", "#8fd46b", "#d9e6ff", "#f08a9a"];

  for (let i = 0; i < 900; i++) {
    const x = Math.floor(random() * GROUND.width);
    const y = Math.floor(random() * GROUND.height);

    if (Math.abs(x - (middle + Math.sin(y * 0.035) * 7)) < 19) {
      continue;
    }

    context.fillStyle = specks[Math.floor(random() * specks.length)];
    context.fillRect(x, y, 1, 1);
  }

  texture.refresh();
}

/** O lago: borda de lama e areia, água em degraus pontilhados, brilhos. */
function paintPond(scene: Phaser.Scene): void {
  if (scene.textures.exists(POND_TEXTURE)) {
    return;
  }

  const random = makeRandom(21);
  const width = POND.rx * 2 + 16;
  const height = POND.ry * 2 + 16;
  const texture = scene.textures.createCanvas(POND_TEXTURE, width, height);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const cx = width / 2;
  const cy = height / 2;
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const pixel = (x: number, y: number, color: string): void => {
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d =
        Math.hypot((x - cx) / POND.rx, (y - cy) / POND.ry) +
        Math.sin(x * 0.6 + y * 0.4) * 0.025;

      if (d > 1.22) {
        continue;
      }

      if (d > 1.12) {
        pixel(x, y, "#3a5a3a");
      } else if (d > 1) {
        pixel(x, y, random() < 0.5 ? "#c9b27c" : "#a8936a");
      } else {
        const dither = bayer[y & 3][x & 3] / 16;
        let water = d > 0.8 ? "#2d6e8e" : d > 0.5 ? "#1f4f78" : "#143056";

        if (d > 0.5 && d < 0.62 && dither < 0.5) water = "#1f4f78";
        if (d < 0.5 && dither < 0.35) water = "#102a4a";

        pixel(x, y, water);
      }
    }
  }

  // Brilhos na água e vitórias-régias (algumas com flor).
  for (let i = 0; i < 40; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 0.78;

    pixel(
      Math.floor(cx + Math.cos(angle) * r * POND.rx),
      Math.floor(cy + Math.sin(angle) * r * POND.ry),
      random() < 0.6 ? "#5ae6f5" : "#d9f4ff",
    );
  }

  for (let i = 0; i < 9; i++) {
    const angle = random() * Math.PI * 2;
    const r = 0.25 + random() * 0.5;
    const px = Math.floor(cx + Math.cos(angle) * r * POND.rx);
    const py = Math.floor(cy + Math.sin(angle) * r * POND.ry);

    context.fillStyle = "#193c3e";
    context.fillRect(px - 3, py - 1, 7, 3);
    context.fillStyle = "#3e8948";
    context.fillRect(px - 2, py - 1, 5, 2);
    pixel(px - 1, py - 1, "#63c74d");
    pixel(px, py - 1, "#63c74d");

    if (i % 3 === 0) {
      pixel(px, py - 2, "#f08a9a");
    }
  }

  texture.refresh();
}

/** Faixa de luz diagonal que some conforme desce (a cor vem do tom do canvas). */
function paintShaft(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHAFT_TEXTURE)) {
    return;
  }

  const texture = scene.textures.createCanvas(SHAFT_TEXTURE, 420, 560);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const gradient = context.createLinearGradient(350, 0, 120, 520);

  gradient.addColorStop(0, "rgba(255, 226, 160, 0.16)");
  gradient.addColorStop(1, "rgba(255, 226, 160, 0)");
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(300, 0);
  context.lineTo(420, 0);
  context.lineTo(200, 560);
  context.lineTo(0, 560);
  context.fill();
  texture.refresh();
}

/** Escurece a esquerda (onde ficam o título e o menu) e some para a direita. */
function paintShade(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADE_TEXTURE)) {
    return;
  }

  const texture = scene.textures.createCanvas(SHADE_TEXTURE, 512, 2);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const gradient = context.createLinearGradient(0, 0, 512, 0);

  gradient.addColorStop(0, "rgba(3, 8, 9, 0.9)");
  gradient.addColorStop(0.45, "rgba(3, 8, 9, 0.78)");
  gradient.addColorStop(0.75, "rgba(3, 8, 9, 0.35)");
  gradient.addColorStop(1, "rgba(3, 8, 9, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 2);
  texture.refresh();
}

// ---------------------------------------------------------------------------
// Peças do mundo
// ---------------------------------------------------------------------------

// Quadros de forest-trees (32x40): 0-1 redondas grandes, 2-3 pequenas,
// 4-5 pinheiros; cada tipo tem 3 quadros de inclinação (usamos o reto).
const TREE_BIG = [0, 3];
const TREE_SMALL = [6, 9];
const TREE_PINE = [12, 15];
// Quadros de forest-decor (20x16).
const DECOR = {
  bush: [0, 1, 2, 3],
  fern: [4, 5, 6],
  rock: [7, 8],
  stump: [9],
  mushrooms: [10],
  reeds: [11, 12],
} as const;

const CELL = 125;
const SPREAD = { x: 12, y: 7 } as const;

function pick<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)];
}

/** Espalha árvores e mata baixa em volta do centro, desviando da trilha e do lago. */
function addScenery(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
): void {
  const random = makeRandom(99);
  const add = (
    sheet: "forest-trees" | "forest-decor",
    frame: number,
    x: number,
    y: number,
    originY: number,
  ): void => {
    const image = scene.add
      .image(Math.round(x), Math.round(y), sheet, frame)
      .setScale(PIXEL_SCALE)
      .setOrigin(0.5, originY)
      .setDepth(y);

    world.add(image);
  };

  const blocked = (x: number, y: number): boolean => {
    const onTrail = Math.abs(x - trailOffset(y)) < 92;
    const inPond =
      ((x - POND.x) / (POND.rx * PIXEL_SCALE * 1.28)) ** 2 +
        ((y - POND.y) / (POND.ry * PIXEL_SCALE * 1.4)) ** 2 <
      1;
    const atElder = x > ELDER.x - 70 && x < ELDER.x + 70 && y > 130 && y < 340;

    return onTrail || inPond || atElder;
  };

  for (let gy = -SPREAD.y; gy <= SPREAD.y; gy++) {
    for (let gx = -SPREAD.x; gx <= SPREAD.x; gx++) {
      const x = gx * CELL + (random() - 0.5) * CELL * 0.85;
      const y = gy * CELL + (random() - 0.5) * CELL * 0.85;
      const kind = random();
      const detail = random();

      if (blocked(x, y)) {
        continue;
      }

      if (kind < 0.55) {
        // Árvore: 28% pinheiros, o resto redondas (grandes ou pequenas).
        const frame =
          detail < 0.28
            ? pick(random, TREE_PINE)
            : detail < 0.7
              ? pick(random, TREE_BIG)
              : pick(random, TREE_SMALL);

        // Linha 37 do desenho = base do tronco (no chão).
        add("forest-trees", frame, x, y, 37 / 40);
      } else if (kind < 0.9) {
        const group =
          detail < 0.4
            ? DECOR.bush
            : detail < 0.7
              ? DECOR.fern
              : detail < 0.82
                ? DECOR.mushrooms
                : detail < 0.92
                  ? DECOR.stump
                  : DECOR.rock;

        add("forest-decor", pick(random, group), x, y, 15 / 16);
      }
    }
  }

  // Juncos e pedras na beira do lago.
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + random() * 0.3;
    const x = POND.x + Math.cos(angle) * POND.rx * PIXEL_SCALE * 0.98;
    const y = POND.y + Math.sin(angle) * POND.ry * PIXEL_SCALE * 0.98 + 10;
    const frames = i % 4 === 0 ? DECOR.rock : DECOR.reeds;

    add("forest-decor", pick(random, frames), x, y, 15 / 16);
  }
}

export function createTitleBackdrop(scene: Phaser.Scene): TitleBackdrop {
  paintGround(scene);
  paintPond(scene);
  paintShaft(scene);
  paintShade(scene);
  makeGlowTexture(scene);
  makeVignetteTexture(scene);

  // ---------- Mundo (centrado na tela) ----------
  const world = scene.add.container(0, 0).setDepth(DEPTH.world);

  world.add(
    scene.add
      .image(0, 0, GROUND_TEXTURE)
      .setScale(PIXEL_SCALE)
      .setDepth(-100000),
  );
  world.add(
    scene.add
      .image(POND.x, POND.y, POND_TEXTURE)
      .setScale(PIXEL_SCALE)
      .setDepth(-90000),
  );

  addScenery(scene, world);

  // O Ancião respira (animação de parado), ao lado do caminho.
  const elder = scene.add
    .sprite(ELDER.x - 2 * PIXEL_SCALE, ELDER.y, "elder", 0)
    .setScale(PIXEL_SCALE)
    .setOrigin(0.5, 26 / 27);

  playPixelAnim(elder, "idle");
  world.add(elder);
  world.sort("depth");

  // ---------- Noite azulada ----------
  const tint = scene.add
    .rectangle(0, 0, 10, 10, NIGHT_TINT)
    .setOrigin(0)
    .setBlendMode(Phaser.BlendModes.MULTIPLY)
    .setDepth(DEPTH.tint);

  // ---------- Feixes de luz ----------
  const SHAFT_X = [0.65, 0.53, 0.36, 0.84, 0.23, 0.74];
  const shafts = SHAFT_X.map((_, i) =>
    scene.add
      .image(0, 0, SHAFT_TEXTURE)
      .setOrigin(350 / 420, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.shafts)
      .setData("phase", i * 1.7),
  );

  // ---------- Névoa ----------
  const MIST = [
    { x: 0.23, y: 0.86, rx: 420, ry: 50, alpha: 0.07 },
    { x: 0.75, y: 0.93, rx: 420, ry: 45, alpha: 0.07 },
    { x: 0.5, y: 0.57, rx: 500, ry: 36, alpha: 0.045 },
    { x: 0.15, y: 0.51, rx: 300, ry: 30, alpha: 0.05 },
    { x: 0.83, y: 0.14, rx: 340, ry: 30, alpha: 0.05 },
  ];
  const mist = MIST.map((m, i) =>
    scene.add
      .image(0, 0, GLOW_TEXTURE)
      .setScale(m.rx / 64, m.ry / 64)
      .setTint(0xbee6dc)
      .setAlpha(m.alpha)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.mist)
      .setData("phase", i * 2.1),
  );

  // ---------- Luzes pontuais ----------
  const staffGlow = scene.add
    .image(0, 0, GLOW_TEXTURE)
    .setScale(1.1)
    .setTint(0x5ae6f5)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.glow);
  const pondGlow = scene.add
    .image(0, 0, GLOW_TEXTURE)
    .setScale(3)
    .setTint(0x5ac8ff)
    .setAlpha(0.1)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.glow);

  // ---------- Esquerda mais escura, vinheta e copas ----------
  const shade = scene.add
    .image(0, 0, SHADE_TEXTURE)
    .setOrigin(0)
    .setDepth(DEPTH.shade);
  const vignette = scene.add
    .image(0, 0, VIGNETTE_TEXTURE)
    .setOrigin(0)
    .setDepth(DEPTH.vignette);

  const corner = (key: string, flipX: boolean, flipY: boolean) =>
    scene.add
      .image(0, 0, key)
      .setOrigin(flipX ? 1 : 0, flipY ? 1 : 0)
      .setFlip(flipX, flipY)
      .setScale(PIXEL_SCALE)
      .setDepth(DEPTH.canopy);
  const canopies = [
    corner("forest-canopy-top", false, false),
    corner("forest-canopy-top", true, false),
    corner("forest-canopy-bottom", false, true),
    corner("forest-canopy-bottom", true, true),
  ];

  // ---------- Folhas caindo e vaga-lumes ----------
  const random = makeRandom(5);
  const leaves = Array.from({ length: 16 }, (_, i) => ({
    rect: scene.add
      .rectangle(
        0,
        0,
        PIXEL_SCALE * 2,
        PIXEL_SCALE,
        [0x63c74d, 0x8fd46b, 0xe4cf6a, 0x3e8948][i % 4],
      )
      .setDepth(DEPTH.leaves),
    x: random(),
    y: random(),
    speed: 14 + random() * 18,
    drift: 10 + random() * 16,
    phase: random() * 6.28,
  }));
  const fireflies = Array.from({ length: 12 }, () => ({
    glow: scene.add
      .image(0, 0, GLOW_TEXTURE)
      .setScale(0.28)
      .setTint(0xf2f09a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.fireflies),
    x: 0.05 + random() * 0.9,
    y: 0.1 + random() * 0.85,
    radius: 14 + random() * 26,
    speed: 0.25 + random() * 0.35,
    phase: random() * 6.28,
  }));

  let size = { width: 0, height: 0 };
  let staff = { x: 0, y: 0 };

  const update = (time: number, delta: number): void => {
    const { width, height } = size;
    const t = time / 1000;
    const dt = delta / 1000;

    if (width === 0) {
      return;
    }

    for (const shaft of shafts) {
      shaft.setAlpha(0.65 + 0.35 * Math.sin(t * 0.7 + (shaft.getData("phase") as number)));
    }

    // A névoa passeia devagar de um lado para o outro.
    mist.forEach((m, i) => {
      const base = MIST[i];

      m.setPosition(
        base.x * width + Math.sin(t * 0.08 + (m.getData("phase") as number)) * 70,
        base.y * height,
      );
    });

    staffGlow
      .setPosition(staff.x, staff.y)
      .setAlpha(0.4 + 0.1 * Math.sin(t * 2.2));

    // Folhas: descem balançando; ao sair da tela voltam por cima.
    for (const leaf of leaves) {
      leaf.y += (leaf.speed * dt) / height;
      leaf.x += ((leaf.speed * 0.45 * dt) / width) * (1 + Math.sin(t + leaf.phase));

      if (leaf.y > 1.04) {
        leaf.y = -0.04;
        leaf.x = random();
      }

      leaf.x = (leaf.x + 1) % 1;

      const sway = Math.sin(t * 0.9 + leaf.phase) * leaf.drift;

      leaf.rect.setPosition(
        Math.round((leaf.x * width + sway) / PIXEL_SCALE) * PIXEL_SCALE,
        Math.round((leaf.y * height) / PIXEL_SCALE) * PIXEL_SCALE,
      );
    }

    // Vaga-lumes: voltinhas lentas, piscando.
    for (const fly of fireflies) {
      const a = t * fly.speed + fly.phase;

      fly.glow
        .setPosition(
          fly.x * width + Math.cos(a) * fly.radius,
          fly.y * height + Math.sin(a * 1.3) * fly.radius * 0.6,
        )
        .setAlpha(0.35 + 0.45 * Math.max(0, Math.sin(t * 1.6 + fly.phase * 3)));
    }

    // Copas escuras dos cantos balançam de leve, em passos de pixel da arte.
    const sway = Math.round(Math.sin(t * 0.9)) * PIXEL_SCALE;

    canopies[0].setPosition(sway, 0);
    canopies[1].setPosition(width - sway, 0);
    canopies[2].setPosition(-sway, height);
    canopies[3].setPosition(width + sway, height);
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });

  return {
    layout(width, height, shadeEnd, menuRight) {
      size = { width, height };

      const cx = width / 2;
      const cy = height / 2;
      // Telas muito grandes: o chão (2700x1560) é ampliado para cobrir.
      const cover = Math.max(1, width / 2700, height / 1560);

      world.setPosition(cx, cy).setScale(cover);

      // O Ancião fica sempre à vista, perto de baixo (em telas baixas sobe).
      const elderY = Math.min(ELDER.y, height / 2 / cover - 80);
      const elderX = Math.max(ELDER.x, (menuRight + 110 - cx) / cover);

      elder.setPosition(elderX - 2 * PIXEL_SCALE, elderY);
      elder.setDepth(elderY);
      world.sort("depth");

      staff = {
        x: cx + (elderX + STAFF_OFFSET.x) * cover,
        y: cy + (elderY + STAFF_OFFSET.y) * cover,
      };

      pondGlow.setPosition(cx + POND.x * cover, cy + POND.y * cover);

      tint.setSize(width, height);
      vignette.setDisplaySize(width, height);
      shade.setDisplaySize(Math.max(shadeEnd + 120, width * 0.3), height);

      const shaftScale = height / 560;

      shafts.forEach((shaft, i) => {
        shaft.setPosition(SHAFT_X[i] * width, 0).setScale(shaftScale);
      });
    },
  };
}
