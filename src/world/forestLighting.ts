// Luz e primeiro plano da Floresta (estilo "mata densa"):
// - noite azulada: um filtro que multiplica as cores do mapa (MULTIPLY);
// - feixes de luz entrando pelas copas e luzes pontuais (herói, cristais),
//   somadas por cima (ADD), com bordas suaves;
// - cantos da tela mais escuros (vinheta);
// - copas escuras na frente da câmera, nos quatro cantos, balançando de leve.
// Tudo fica entre o mapa (profundidade < 2600) e a interface (3000+).
// A tela inicial (ui/titleBackdrop.ts) reaproveita as texturas de brilho e
// de vinheta e a cor da noite.

import { isWorldAtPeace, peacefulTint } from "../systems/peace";
import Phaser from "phaser";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

const DEPTH = {
  tint: 2620,
  light: 2650,
  vignette: 2700,
  canopy: 2750,
};

/** Cor do filtro da noite (multiplica: quanto mais claro, menos escurece). */
export const NIGHT_TINT = 0xa3b1dd;

/** Força da vinheta com o mundo em paz. */
export const PEACE_VIGNETTE = 0.25;

export const VIGNETTE_TEXTURE = "forest-vignette";
export const GLOW_TEXTURE = "forest-glow";
const SHAFT_TEXTURE = "forest-shaft";

/** Luz que segue algo (o herói) ou fica parada num ponto do mapa. */
export interface ForestLight {
  x: number | (() => number);
  y: number | (() => number);
  color: number;
  /** Raio aproximado em pixels da tela. */
  radius: number;
  alpha: number;
  /** Pulsa devagar (cristais). */
  pulse?: boolean;
  /** Treme como fogo (tochas): varia depressa e sem ritmo certinho. */
  flicker?: boolean;
  /**
   * Força da luz agora, de 0 (apagada) a 1 (normal); pode passar de 1 num
   * clarão. Sem isto, a luz fica sempre em 1.
   */
  level?: () => number;
}

/** Feixes de luz fixos no mapa (topo do feixe). */
const SHAFTS = [
  { x: 900, y: 420 },
  { x: 760, y: 760 },
  { x: 560, y: 520 },
  { x: 1180, y: 520 },
  { x: 980, y: 900 },
  { x: 380, y: 860 },
  { x: 700, y: 140 },
];

export function makeVignetteTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(VIGNETTE_TEXTURE)) {
    return;
  }

  const size = 256;
  const texture = scene.textures.createCanvas(VIGNETTE_TEXTURE, size, size);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.3,
    size / 2,
    size / 2,
    size * 0.72,
  );

  gradient.addColorStop(0, "rgba(8, 12, 24, 0)");
  gradient.addColorStop(1, "rgba(8, 12, 24, 0.75)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  texture.refresh();
}

/** Brilho redondo suave (branco no meio sumindo na borda); a cor vem do tint. */
export function makeGlowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW_TEXTURE)) {
    return;
  }

  const size = 128;
  const texture = scene.textures.createCanvas(GLOW_TEXTURE, size, size);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);

  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.55)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  texture.refresh();
}

/**
 * Feixe de luz diagonal: uma faixa que desce da direita para a esquerda,
 * forte em cima e sumindo embaixo, com as bordas suaves.
 */
function makeShaftTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHAFT_TEXTURE)) {
    return;
  }

  const width = 200;
  const height = 360;
  const texture = scene.textures.createCanvas(SHAFT_TEXTURE, width, height);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const band = 56;

  for (let y = 0; y < height; y++) {
    const fade = 1 - y / height;
    // A faixa anda para a esquerda conforme desce (diagonal).
    const left = width - band - (y / height) * (width - band);
    const gradient = context.createLinearGradient(left, 0, left + band, 0);

    gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
    gradient.addColorStop(0.5, `rgba(255, 255, 255, ${fade})`);
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(left, y, band, 1);
  }

  texture.refresh();
}

/** Ajustes para outras áreas (as Ruínas usam o mesmo sistema de luz). */
export interface LightingOptions {
  /** Cor do filtro da noite (padrão: NIGHT_TINT). */
  tint?: number;
  /** Feixes de luz no mapa (padrão: os da Floresta; [] = nenhum). */
  shafts?: { x: number; y: number }[];
  /** Copas escuras nos cantos da tela (padrão: sim). */
  canopies?: boolean;
}

export function createForestLighting(
  scene: Phaser.Scene,
  lights: ForestLight[],
  options: LightingOptions = {},
): { tint: Phaser.GameObjects.Rectangle; vignette: Phaser.GameObjects.Image } {
  makeVignetteTexture(scene);
  makeGlowTexture(scene);
  makeShaftTexture(scene);

  const { width, height } = scene.scale.gameSize;

  // ---------- Noite azulada ----------
  const tint = scene.add
    .rectangle(0, 0, width, height, peacefulTint(options.tint ?? NIGHT_TINT))
    .setOrigin(0)
    .setScrollFactor(0)
    .setBlendMode(Phaser.BlendModes.MULTIPLY)
    .setDepth(DEPTH.tint);

  // ---------- Feixes de luz (no mapa) ----------
  const shafts = (options.shafts ?? SHAFTS).map(({ x, y }, i) =>
    scene.add
      .image(x, y, SHAFT_TEXTURE)
      .setOrigin(1, 0)
      .setTint(0xffe2a0)
      .setAlpha(0.13)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.light)
      .setData("phase", i * 1.7),
  );

  // ---------- Luzes pontuais ----------
  const glows = lights.map((light) =>
    scene.add
      .image(0, 0, GLOW_TEXTURE)
      .setScale(light.radius / 64)
      .setTint(light.color)
      .setAlpha(light.alpha)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.light),
  );

  // De dia, tochas e cristais quase não iluminam.
  const strength = isWorldAtPeace() ? 0.4 : 1;

  // ---------- Vinheta ----------
  const vignette = scene.add
    .image(0, 0, VIGNETTE_TEXTURE)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDisplaySize(width, height)
    .setDepth(DEPTH.vignette)
    // Em paz, os cantos da tela quase não escurecem.
    .setAlpha(isWorldAtPeace() ? PEACE_VIGNETTE : 1);

  // ---------- Copas na frente da câmera ----------
  const corner = (key: string, flipX: boolean, flipY: boolean) =>
    scene.add
      .image(0, 0, key)
      .setOrigin(flipX ? 1 : 0, flipY ? 1 : 0)
      .setFlip(flipX, flipY)
      .setScale(PIXEL_SCALE)
      .setScrollFactor(0)
      .setDepth(DEPTH.canopy);

  const canopies =
    options.canopies === false || isWorldAtPeace()
      ? []
      : [
          corner("forest-canopy-top", false, false),
          corner("forest-canopy-top", true, false),
          corner("forest-canopy-bottom", false, true),
          corner("forest-canopy-bottom", true, true),
        ];

  const place = (size: { width: number; height: number }): void => {
    tint.setSize(size.width, size.height);
    vignette.setDisplaySize(size.width, size.height);
    if (canopies.length === 0) return;

    canopies[0].setPosition(0, 0);
    canopies[1].setPosition(size.width, 0);
    canopies[2].setPosition(0, size.height);
    canopies[3].setPosition(size.width, size.height);
  };

  place(scene.scale.gameSize);

  const onResize = (size: Phaser.Structs.Size): void => place(size);

  scene.scale.on("resize", onResize);

  // ---------- A cada quadro ----------
  const read = (value: number | (() => number)): number =>
    typeof value === "function" ? value() : value;

  const update = (time: number): void => {
    const t = time / 1000;

    lights.forEach((light, i) => {
      const glow = glows[i];
      const phase = i * 2.37;
      // Fogo: três ondas rápidas somadas parecem aleatórias, sem ritmo.
      const fire =
        0.84 +
        0.08 * Math.sin(t * 9 + phase) +
        0.05 * Math.sin(t * 23 + phase * 1.7) +
        0.03 * Math.sin(t * 41 + phase * 0.6);
      const pulse = light.flicker
        ? fire
        : light.pulse
          ? 0.8 + 0.2 * Math.sin(t * 2.2 + i)
          : 1;
      const level = light.level ? light.level() : 1;

      glow
        .setScale((light.radius * (0.8 + 0.2 * Math.min(level, 1.3) * pulse)) / 64)
        .setVisible(level > 0.01)
        .setPosition(
          Math.round(read(light.x) / PIXEL_SCALE) * PIXEL_SCALE,
          Math.round(read(light.y) / PIXEL_SCALE) * PIXEL_SCALE,
        )
        .setAlpha(light.alpha * pulse * level * strength);
    });

    // Feixes "respiram" devagar, cada um no seu ritmo.
    for (const shaft of shafts) {
      shaft.setAlpha(0.16 + 0.06 * Math.sin(t * 0.7 + (shaft.getData("phase") as number)));
    }

    // Copas da frente balançam de leve (em passos de pixel da arte).
    if (canopies.length === 0) return;

    const sway = Math.round(Math.sin(t * 0.9)) * PIXEL_SCALE;
    const { width: w, height: h } = scene.scale.gameSize;

    canopies[0].setPosition(sway, 0);
    canopies[1].setPosition(w - sway, 0);
    canopies[2].setPosition(-sway, h);
    canopies[3].setPosition(w + sway, h);
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    scene.scale.off("resize", onResize);
  });

  return { tint, vignette };
}
