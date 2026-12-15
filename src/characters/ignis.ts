// Aparência de Ignis, o Dragão das Sombras, visto de cima: corpo de escamas
// carmesim escuras com espinhos dourados nas costas, pescoço e cabeça com
// chifres e olhos amarelos, cauda longa com ponta e asas (dobradas no chão,
// abertas no voo). O desenho inteiro gira para onde ele olha (0 rad = olhando
// para a direita; a cabeça fica no lado +x).

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

export interface IgnisSprite extends CharacterSprite {
  /** Desenho que gira (o container de fora fica sempre reto). */
  rig: Phaser.GameObjects.Container;
  wingsFolded: Phaser.GameObjects.Container;
  wingsSpread: Phaser.GameObjects.Container;
  /** Brilho na boca (cresce antes do sopro de fogo). */
  mouthGlow: Phaser.GameObjects.Arc;
}

const PS = PIXEL_SCALE;
const TAIL_SEGMENTS = 8;

export function createIgnis(
  scene: Phaser.Scene,
  x: number,
  y: number,
): IgnisSprite {
  const body = scene.add.rectangle(x, y, 120, 80, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const physicsBody = body.body as Phaser.Physics.Arcade.Body;
  physicsBody.setCollideWorldBounds(true);
  physicsBody.setImmovable(true);

  const container = scene.add.container(x, y);
  const rig = scene.add.container(0, 0);

  const part = (
    key: string,
    px: number,
    py: number,
    frame = 0,
  ): Phaser.GameObjects.Image =>
    scene.add.image(px, py, key, frame).setScale(PS);

  // Asas dobradas (no chão) e abertas (no voo): lado de baixo e o espelho.
  const wingsFolded = scene.add.container(0, 0);
  const wingsSpread = scene.add.container(0, 0);

  for (const side of [-1, 1]) {
    wingsFolded.add(
      part("ignis-wing-folded", -20, side * 44).setFlipY(side < 0),
    );
    // Ombro no alto da imagem: a origem fica em cima para a asa bater.
    wingsSpread.add(
      part("ignis-wing-open", -35, side * 105)
        .setFlipY(side < 0),
    );
  }

  wingsSpread.setVisible(false);

  // Cauda: segmentos que ondulam (posição calculada a cada quadro).
  const tail: Phaser.GameObjects.Image[] = [];

  for (let i = 0; i < TAIL_SEGMENTS; i++) {
    tail.push(part("ignis-tail", -70 - i * 20, 0, i));
  }

  const tailTip = part("ignis-tail", -210, 0, 8);

  const legs = [
    { img: part("ignis-leg", 34, -40), baseX: 34, phase: 0 },
    { img: part("ignis-leg", 34, 40).setFlipY(true), baseX: 34, phase: Math.PI },
    { img: part("ignis-leg", -34, -38), baseX: -34, phase: Math.PI },
    { img: part("ignis-leg", -34, 38).setFlipY(true), baseX: -34, phase: 0 },
  ];

  const bodyImage = part("ignis-body", 0, 0);
  const headImage = part("ignis-head", 104, 0, 0);
  const mouthGlow = scene.add.circle(154, 0, 12, 0xffa040, 0);

  rig.add([
    scene.add.ellipse(-10, 16, 240, 110, 0x000000, 0.35), // sombra
    wingsSpread,
    tailTip,
    ...[...tail].reverse(),
    ...legs.map((l) => l.img),
    wingsFolded,
    bodyImage,
    headImage,
    mouthGlow,
  ]);

  container.add(rig);
  container.setDepth(y + 60);

  // Animação: cauda ondulando, patas andando, respiração e mandíbula.
  let lastX = x;
  let lastY = y;
  let walk = 0;
  let speed = 0;

  const animate = (time: number, delta: number): void => {
    const moved = Math.hypot(container.x - lastX, container.y - lastY);

    lastX = container.x;
    lastY = container.y;
    speed += (Math.min(1, moved / Math.max(1, delta * 0.2)) - speed) * 0.15;
    walk += (delta / 1000) * (2 + speed * 8);

    const t = time / 1000;
    const amp = 1 + speed * 0.8;
    let px = -62;
    let py = 0;
    let angle = Math.PI;

    tail.forEach((seg, i) => {
      const bend = Math.sin(t * 2.2 - i * 0.7) * (0.12 + i * 0.012) * amp;

      angle += bend * 0.6;
      const step = 20;

      px += Math.cos(angle) * step;
      py += Math.sin(angle) * step;
      seg.setPosition(px, py).setRotation(angle - Math.PI);
    });
    tailTip.setPosition(px + Math.cos(angle) * 18, py + Math.sin(angle) * 18);
    tailTip.setRotation(angle - Math.PI);

    for (const leg of legs) {
      const stride = Math.sin(walk + leg.phase) * 5 * (0.3 + speed);

      leg.img.x = leg.baseX + stride;
    }

    bodyImage.setScale(PS * (1 + Math.sin(t * 2) * 0.012));
    headImage.y = Math.sin(t * 1.6) * 2;
    headImage.setFrame(mouthGlow.fillAlpha > 0.05 ? 1 : 0);
  };

  scene.events.on("update", animate);
  container.once("destroy", () => scene.events.off("update", animate));

  return { container, body, rig, wingsFolded, wingsSpread, mouthGlow };
}

/** Abre (voo) ou dobra (chão) as asas. */
export function setIgnisWings(sprite: IgnisSprite, spread: boolean): void {
  sprite.wingsSpread.setVisible(spread);
  sprite.wingsFolded.setVisible(!spread);
}

/** Vira o dragão para `angle` (radianos). */
export function setIgnisFacing(sprite: IgnisSprite, angle: number): void {
  sprite.rig.setRotation(angle);
}
