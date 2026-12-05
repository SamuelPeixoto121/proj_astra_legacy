// Efeito de passos: a cada passo do herói, um pouquinho do chão reage.
// - Trilha (terra): uma nuvem de poeira bem leve que sobe e some.
// - Grama: duas ou três folhinhas que pulam e caem de volta.
// Cada passo também toca um som baixinho, diferente na terra e na grama.
// No rolamento (passo bem mais rápido) sai um pouco mais.
// As partículas são quadradinhos do tamanho de 1 pixel da arte, para
// combinar com a pixel art, e nascem logo atrás do passo.

import Phaser from "phaser";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { audio } from "../audio/engine";

export type GroundSurface = "grass" | "dirt";

/**
 * Distância (px) andada entre dois passos. Combina com a animação de andar
 * (4 quadros a 8 por segundo = 4 passos por segundo, a 220 px/s).
 */
const STEP_DISTANCE = 55;
/** Acima disso (px por quadro) é rolamento: solta mais partículas. */
const ROLL_SPEED = 5;
/** Os pés ficam um pouco abaixo do centro do corpo do herói. */
const FEET_BELOW_BODY = 14;

// Poeira mais clara que a terra, para aparecer por cima da trilha.
const DUST_COLORS = [0xead4aa, 0xe4a672, 0xd9b48a];
// Folhinhas mais claras que a grama, para aparecer no escuro.
const GRASS_COLORS = [0x63c74d, 0x8fd46b, 0x3e8948];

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

  const dust = (x: number, y: number, depth: number, amount: number): void => {
    for (let i = 0; i < amount; i++) {
      const color = Phaser.Utils.Array.GetRandom(DUST_COLORS);
      const puff = pixel(x + Phaser.Math.Between(-5, 5), y + Phaser.Math.Between(-2, 2), color, depth).setAlpha(0.8);

      scene.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-9, 9),
        y: puff.y - Phaser.Math.Between(4, 10),
        alpha: 0,
        scale: 2,
        duration: Phaser.Math.Between(450, 650),
        ease: "Sine.Out",
        onComplete: () => puff.destroy(),
      });
    }
  };

  const grass = (x: number, y: number, depth: number, amount: number): void => {
    for (let i = 0; i < amount; i++) {
      const color = Phaser.Utils.Array.GetRandom(GRASS_COLORS);
      const blade = pixel(x + Phaser.Math.Between(-5, 5), y - 2, color, depth).setAlpha(0.95);
      const side = Phaser.Math.Between(-8, 8);

      // Pula um pouquinho e cai de volta no chão, sumindo.
      scene.tweens.add({
        targets: blade,
        x: blade.x + side,
        duration: 420,
        ease: "Linear",
      });
      scene.tweens.add({
        targets: blade,
        y: blade.y - Phaser.Math.Between(5, 9),
        duration: 160,
        ease: "Quad.Out",
        yoyo: true,
      });
      scene.tweens.add({
        targets: blade,
        alpha: 0,
        delay: 220,
        duration: 220,
        onComplete: () => blade.destroy(),
      });
    }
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

    if (surfaceAt(x, y) === "dirt") {
      dust(x, y, depth, rolling ? 6 : 3);
      audio.play("stepDirt");
    } else {
      grass(x, y, depth, rolling ? 5 : Phaser.Math.Between(2, 3));
      audio.play("stepGrass");
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
