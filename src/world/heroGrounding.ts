// "Colar" o herói no cenário: ele passa a fazer parte da luz e da cor da área.
// - sombra suave embaixo dos pés, com a cor do chão escurecida, que se afasta
//   da luz mais próxima;
// - tom de cor da área (azulado nos Picos, quente no vulcão...), aplicado por
//   cima das cores dele;
// - perto de tocha, janela acesa ou lava, o herói clareia e ganha um brilho
//   no lado virado para a luz; longe delas, fica no tom escuro da área.

import Phaser from "phaser";
import { GLOW_TEXTURE, makeGlowTexture } from "./forestLighting";
import type { PlayerSprite } from "../characters/player";

/** Uma luz que ilumina o herói (tocha, janela, lava, cristal). */
export interface HeroLight {
  x: number;
  y: number;
  color: number;
  /** Alcance em pixels do mapa. */
  radius: number;
  /** Força de 0 a 1 (padrão 1). */
  strength?: number;
}

export interface HeroAmbience {
  /**
   * Tom que multiplica as cores do herói (0xffffff = nenhum). Use null nas
   * áreas que já escurecem tudo com um filtro por cima (Floresta, Pântano,
   * Ruínas): ali o filtro já cuida do tom.
   */
  tint: number | null;
  /** Luzes ativas agora (chamada a cada quadro; devolva uma lista curta). */
  lights?: () => HeroLight[];
  /** Cor [r, g, b] do chão sob (x, y), para a sombra combinar com ele. */
  groundColor?: (x: number, y: number) => [number, number, number] | null;
}

/** Pés do herói em relação ao centro do container. */
const FOOT_Y = 13;
const DEFAULT_SHADOW = 0x101810;
/** Quanto a sombra escurece a cor do chão (0 = preto, 1 = igual ao chão). */
const SHADOW_DARKEN = 0.38;
const MAX_SHADOW_SHIFT = 5;

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function mixColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;

  return (
    (lerpChannel(ar, br, t) << 16) |
    (lerpChannel(ag, bg, t) << 8) |
    lerpChannel(ab, bb, t)
  );
}

/**
 * Liga a sombra, o tom e a luz no herói. Devolve a função que desliga tudo
 * (chamada sozinha quando a cena fecha).
 */
export function createHeroGrounding(
  scene: Phaser.Scene,
  player: PlayerSprite,
  ambience: HeroAmbience,
): () => void {
  makeGlowTexture(scene);

  // A sombra antiga (chapada) do container dá lugar à nova.
  const oldShadow = player.container.getAt(0) as Phaser.GameObjects.Ellipse | undefined;

  if (oldShadow && oldShadow.type === "Ellipse") {
    oldShadow.setVisible(false);
  }

  // Três elipses uma dentro da outra: borda macia sem precisar de textura.
  const layers = [
    { w: 38, h: 13, alpha: 0.1 },
    { w: 30, h: 10, alpha: 0.14 },
    { w: 21, h: 7, alpha: 0.2 },
  ].map((layer) =>
    scene.add.ellipse(0, 0, layer.w, layer.h, DEFAULT_SHADOW, layer.alpha),
  );

  const rim = scene.add
    .image(0, 0, GLOW_TEXTURE)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setVisible(false);

  const shadowColor = { r: 16, g: 24, b: 16 };
  let frame = 0;

  const update = (): void => {
    const { container, sprite } = player;

    if (!container.active) {
      return;
    }

    const x = container.x;
    const feetY = container.y + FOOT_Y;
    const depth = container.depth;

    // --- cor do chão (a cada alguns quadros, suavizada) ---
    if (ambience.groundColor && frame % 5 === 0) {
      const ground = ambience.groundColor(x, feetY);

      if (ground) {
        const target = {
          r: ground[0] * SHADOW_DARKEN * 0.9,
          g: ground[1] * SHADOW_DARKEN * 0.95,
          b: ground[2] * SHADOW_DARKEN + 10,
        };

        shadowColor.r += (target.r - shadowColor.r) * 0.35;
        shadowColor.g += (target.g - shadowColor.g) * 0.35;
        shadowColor.b += (target.b - shadowColor.b) * 0.35;
      }
    }

    frame += 1;

    const colorValue =
      (Math.min(255, Math.round(shadowColor.r)) << 16) |
      (Math.min(255, Math.round(shadowColor.g)) << 8) |
      Math.min(255, Math.round(shadowColor.b));

    // --- luz mais forte sobre o herói ---
    let lightPull = 0;
    let lightColor = 0xffffff;
    let shiftX = 0;
    let shiftY = 0;
    let towardX = 0;
    let towardY = 0;

    for (const light of ambience.lights?.() ?? []) {
      const dx = light.x - x;
      const dy = light.y - (container.y);
      const distance = Math.hypot(dx, dy);

      if (distance >= light.radius) {
        continue;
      }

      const reach = 1 - distance / light.radius;
      const pull = reach * reach * (light.strength ?? 1);

      if (pull > lightPull) {
        lightPull = pull;
        lightColor = light.color;
        const length = Math.max(1, distance);

        towardX = dx / length;
        towardY = dy / length;
        // A sombra cai para o lado oposto da luz, mais comprida quando perto.
        shiftX = -towardX * MAX_SHADOW_SHIFT * Math.min(1, pull * 1.6);
        shiftY = -towardY * (MAX_SHADOW_SHIFT * 0.4) * Math.min(1, pull * 1.6);
      }
    }

    // --- sombra ---
    const visible = container.visible;
    const alphaScale = container.alpha;
    const stretch = 1 + lightPull * 0.25;

    layers.forEach((shadow) => {
      shadow
        .setPosition(x + shiftX, feetY + shiftY)
        .setFillStyle(colorValue, shadow.fillAlpha)
        .setScale(stretch, 1)
        .setDepth(depth - 20)
        .setVisible(visible)
        .setAlpha(alphaScale);
    });

    // --- tom da área + luz por cima ---
    if (ambience.tint !== null) {
      // Perto de luz, o tom escuro cede lugar à cor da luz clareada.
      const lit = mixColor(0xffffff, lightColor, 0.35);
      const tint = mixColor(ambience.tint, lit, Math.min(1, lightPull * 1.2));

      sprite.setTint(tint);
    }

    if (lightPull > 0.04) {
      rim
        .setVisible(visible)
        .setTint(lightColor)
        .setAlpha(Math.min(0.4, lightPull * 0.5))
        // O brilho fica um pouco para o lado da luz: clareia o lado virado a ela.
        .setPosition(x + towardX * 6, container.y + 2 + towardY * 4)
        .setDisplaySize(46, 46)
        .setDepth(depth + 1);
    } else {
      rim.setVisible(false);
    }
  };

  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, update);

  const stop = (): void => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, update);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
  };

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);

  return stop;
}
