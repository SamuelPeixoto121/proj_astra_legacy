// Efeito de passos: a cada passo do herói, o chão onde ele pisa reage.
//   grama  → folhinhas que pulam e caem de volta
//   terra  → nuvem de poeira leve
//   pedra  → lascas e um fiapo de pó
//   lama   → respingos escuros e uma pegada que some devagar
//   água   → anel de ondas e gotas que pulam
//   neve   → bufadas brancas e uma pegada afundada
//   gelo   → brilhinhos que piscam
//   cinza  → fumaça cinza e, às vezes, uma brasa
//   ouro   → faíscas douradas
// Cada passo também toca um som próprio da superfície. No rolamento (passo
// bem mais rápido) sai um pouco mais. As partículas são quadradinhos do
// tamanho de 1 pixel da arte, para combinar com a pixel art, e nascem logo
// atrás do passo.
//
// Quem decide o chão é a cena: AreaScene.surfaceAt(x, y).

import Phaser from "phaser";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { audio } from "../audio/engine";
import type { SfxName } from "../audio/sfx";

export type GroundSurface = "grass" | "dirt" | "stone" | "mud" | "water" | "snow" | "ice" | "ash" | "gold";

/**
 * Distância (px) andada entre dois passos. Combina com a animação de andar
 * (4 quadros a 8 por segundo = 4 passos por segundo, a 220 px/s).
 */
const STEP_DISTANCE = 55;
/** Acima disso (px por quadro) é rolamento: solta mais partículas (correr, a ~340 px/s, fica abaixo). */
const ROLL_SPEED = 7.5;
/** Os pés ficam um pouco abaixo do centro do corpo do herói. */
const FEET_BELOW_BODY = 14;

const SOUNDS: Record<GroundSurface, SfxName> = {
  grass: "stepGrass",
  dirt: "stepDirt",
  stone: "stepStone",
  mud: "stepMud",
  water: "stepWater",
  snow: "stepSnow",
  ice: "stepIce",
  ash: "stepDirt",
  gold: "stepGold",
};

// Cores mais claras que o chão, para aparecerem no escuro.
const COLORS = {
  dust: [0xead4aa, 0xe4a672, 0xd9b48a],
  grass: [0x63c74d, 0x8fd46b, 0x3e8948],
  stone: [0xa9bbc4, 0x7d929d, 0xc8d6dc],
  mud: [0x7c6144, 0x5c4731, 0x3c2d1f],
  water: [0xbfe9ee, 0x7fc9d0, 0xffffff],
  snow: [0xffffff, 0xdfeaf2, 0xb8c8d6],
  ice: [0xe0f8ff, 0x9fe8ff, 0xffffff],
  ash: [0x9a8f88, 0x6e645e, 0xb8aca2],
  gold: [0xfee761, 0xfeae34, 0xfff2a8],
};

export function createFootsteps(
  scene: Phaser.Scene,
  getFeet: () => { x: number; y: number } | undefined,
  surfaceAt: (x: number, y: number) => GroundSurface,
): void {
  let last: { x: number; y: number } | undefined;
  let travelled = 0;
  let leftFoot = true;

  const pixel = (x: number, y: number, color: number, depth: number) =>
    scene.add
      .rectangle(
        Math.round(x / PIXEL_SCALE) * PIXEL_SCALE,
        Math.round(y / PIXEL_SCALE) * PIXEL_SCALE,
        PIXEL_SCALE,
        PIXEL_SCALE,
        color,
      )
      .setDepth(depth);

  const pick = (colors: number[]): number => Phaser.Utils.Array.GetRandom(colors);

  /** Bufadas que sobem e somem (poeira, neve, cinza). */
  const puffs = (
    x: number,
    y: number,
    depth: number,
    colors: number[],
    amount: number,
    options: { alpha?: number; rise?: [number, number]; spread?: number; scale?: number; time?: [number, number] } = {},
  ): void => {
    const { alpha = 0.8, rise = [4, 10], spread = 9, scale = 2, time = [450, 650] } = options;

    for (let i = 0; i < amount; i++) {
      const puff = pixel(x + Phaser.Math.Between(-5, 5), y + Phaser.Math.Between(-2, 2), pick(colors), depth).setAlpha(
        alpha,
      );

      scene.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-spread, spread),
        y: puff.y - Phaser.Math.Between(rise[0], rise[1]),
        alpha: 0,
        scale,
        duration: Phaser.Math.Between(time[0], time[1]),
        ease: "Sine.Out",
        onComplete: () => puff.destroy(),
      });
    }
  };

  /** Pedacinhos que pulam e caem de volta no chão (folhas, lascas, gotas). */
  const hops = (
    x: number,
    y: number,
    depth: number,
    colors: number[],
    amount: number,
    options: { side?: number; height?: [number, number]; fade?: number } = {},
  ): void => {
    const { side = 8, height = [5, 9], fade = 220 } = options;

    for (let i = 0; i < amount; i++) {
      const bit = pixel(x + Phaser.Math.Between(-5, 5), y - 2, pick(colors), depth).setAlpha(0.95);

      scene.tweens.add({ targets: bit, x: bit.x + Phaser.Math.Between(-side, side), duration: 420, ease: "Linear" });
      scene.tweens.add({
        targets: bit,
        y: bit.y - Phaser.Math.Between(height[0], height[1]),
        duration: 160,
        ease: "Quad.Out",
        yoyo: true,
      });
      scene.tweens.add({
        targets: bit,
        alpha: 0,
        delay: 220,
        duration: fade,
        onComplete: () => bit.destroy(),
      });
    }
  };

  /** Marca no chão (pegada) que some devagar. */
  const print = (x: number, y: number, depth: number, color: number, alpha: number, time: number): void => {
    const mark = scene.add
      .rectangle(
        Math.round(x / PIXEL_SCALE) * PIXEL_SCALE,
        Math.round(y / PIXEL_SCALE) * PIXEL_SCALE,
        PIXEL_SCALE * 3,
        PIXEL_SCALE * 2,
        color,
        alpha,
      )
      // Logo acima do chão e abaixo de tudo que anda: os pés cobrem a pegada.
      .setDepth(depth - 2);

    scene.tweens.add({ targets: mark, alpha: 0, delay: time * 0.3, duration: time * 0.7, onComplete: () => mark.destroy() });
  };

  /** Anel achatado que abre sobre a água. */
  const ring = (x: number, y: number, depth: number, grow: number, alpha: number): void => {
    const circle = scene.add.ellipse(x, y, 10, 4).setStrokeStyle(2, 0xbfe9ee, alpha).setDepth(depth);

    scene.tweens.add({
      targets: circle,
      scaleX: grow,
      scaleY: grow,
      alpha: 0,
      duration: 700,
      ease: "Sine.Out",
      onComplete: () => circle.destroy(),
    });
  };

  const effects: Record<GroundSurface, (x: number, y: number, depth: number, rolling: boolean) => void> = {
    dirt: (x, y, depth, rolling) => puffs(x, y, depth, COLORS.dust, rolling ? 6 : 3),

    grass: (x, y, depth, rolling) => hops(x, y, depth, COLORS.grass, rolling ? 5 : Phaser.Math.Between(2, 3)),

    stone: (x, y, depth, rolling) => {
      hops(x, y, depth, COLORS.stone, rolling ? 4 : 2, { side: 7, height: [4, 7], fade: 160 });
      puffs(x, y, depth, COLORS.stone, rolling ? 3 : 1, { alpha: 0.45, rise: [3, 6], spread: 6 });
    },

    mud: (x, y, depth, rolling) => {
      hops(x, y, depth, COLORS.mud, rolling ? 6 : 3, { side: 10, height: [6, 11], fade: 300 });
      print(x, y, depth, 0x241a12, 0.7, 2200);
    },

    water: (x, y, depth, rolling) => {
      ring(x, y, depth, rolling ? 4.6 : 3.4, 0.8);
      scene.time.delayedCall(140, () => ring(x, y, depth, rolling ? 3.4 : 2.4, 0.5));
      hops(x, y, depth, COLORS.water, rolling ? 7 : 4, { side: 11, height: [8, 14], fade: 160 });
    },

    snow: (x, y, depth, rolling) => {
      puffs(x, y, depth, COLORS.snow, rolling ? 7 : 4, { alpha: 0.9, rise: [3, 8], spread: 10, scale: 2.4, time: [500, 800] });
      print(x, y, depth, 0x8fa3b8, 0.5, 3200);
    },

    ice: (x, y, depth, rolling) => {
      const count = rolling ? 4 : 2;

      for (let i = 0; i < count; i++) {
        const glint = pixel(x + Phaser.Math.Between(-8, 8), y + Phaser.Math.Between(-4, 2), pick(COLORS.ice), depth);

        // Pisca duas vezes e some, como um brilho no gelo.
        scene.tweens.add({
          targets: glint,
          alpha: { from: 1, to: 0.15 },
          duration: 90,
          yoyo: true,
          repeat: 2,
          delay: i * 50,
          onComplete: () => glint.destroy(),
        });
      }
    },

    ash: (x, y, depth, rolling) => {
      puffs(x, y, depth, COLORS.ash, rolling ? 6 : 3, { alpha: 0.7, rise: [6, 14], spread: 8, scale: 2.2, time: [600, 900] });

      // De vez em quando uma brasa solta pelo passo.
      if (Math.random() < (rolling ? 0.6 : 0.3)) {
        const ember = pixel(x + Phaser.Math.Between(-4, 4), y - 2, 0xff9a3c, depth);

        scene.tweens.add({
          targets: ember,
          y: ember.y - Phaser.Math.Between(14, 26),
          x: ember.x + Phaser.Math.Between(-8, 8),
          alpha: 0,
          duration: 700,
          ease: "Sine.Out",
          onComplete: () => ember.destroy(),
        });
      }
    },

    gold: (x, y, depth, rolling) => {
      hops(x, y, depth, COLORS.gold, rolling ? 5 : 3, { side: 9, height: [6, 12], fade: 200 });
      hops(x, y, depth, COLORS.stone, 1, { side: 6, height: [3, 6], fade: 140 });
    },
  };

  const update = (): void => {
    const feet = getFeet();

    if (!feet) {
      return;
    }

    if (!last) {
      last = { ...feet };
      return;
    }

    const moved = Phaser.Math.Distance.Between(last.x, last.y, feet.x, feet.y);
    const prev = last;

    last = { ...feet };

    // Teleporte (troca de área, volta ao portal): não conta como passo.
    if (moved > 40) {
      travelled = 0;
      return;
    }

    travelled += moved;

    if (travelled < STEP_DISTANCE) {
      return;
    }

    travelled = 0;
    leftFoot = !leftFoot;

    const rolling = moved > ROLL_SPEED;
    // Um pouco para trás do passo (o pé que acabou de sair do chão), para
    // o herói não cobrir o efeito ao seguir andando.
    const backX = moved > 0 ? ((last.x - prev.x) / moved) * -6 : 0;
    const backY = moved > 0 ? ((last.y - prev.y) / moved) * -6 : 0;
    const x = feet.x + backX + (leftFoot ? -4 : 4);
    const y = feet.y + FEET_BELOW_BODY + backY;
    // Pela profundidade dos pés, um tiquinho na frente: aparece sobre o chão
    // e sobre os pés, mas atrás de quem estiver mais embaixo na tela.
    const depth = y + FEET_DEPTH_OFFSET + 1;
    const surface = surfaceAt(x, y);

    effects[surface](x, y, depth, rolling);
    audio.play(SOUNDS[surface]);
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
