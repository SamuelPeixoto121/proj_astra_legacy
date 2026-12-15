// Aparência de Ignis, o Dragão das Sombras, visto de cima: corpo de escamas
// carmesim escuras com espinhos dourados nas costas, pescoço e cabeça com
// chifres e olhos amarelos, cauda longa com ponta e asas (dobradas no chão,
// abertas no voo). O desenho inteiro gira para onde ele olha (0 rad = olhando
// para a direita; a cabeça fica no lado +x).

import Phaser from "phaser";
import type { CharacterSprite } from "./types";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

export interface IgnisSprite extends CharacterSprite {
  /** Desenho que gira (o container de fora fica sempre reto). */
  rig: Phaser.GameObjects.Container;
  wingsFolded: Phaser.GameObjects.Container;
  wingsSpread: Phaser.GameObjects.Container;
  /** Brilho na boca (cresce antes do sopro de fogo). */
  mouthGlow: Phaser.GameObjects.Arc;
  /**
   * Efeitos de movimento que os ataques animam (tweens): curvatura da cauda
   * (-1 a 1), encolher/esticar o corpo (1 agacha, -1 estica) e abrir as asas.
   */
  fx: { tailBend: number; coil: number; flare: number };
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

  const fx = { tailBend: 0, coil: 0, flare: 0 };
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
    tailTip,
    ...[...tail].reverse(),
    ...legs.map((l) => l.img),
    bodyImage,
    wingsFolded,
    wingsSpread,
    headImage,
    mouthGlow,
  ]);

  container.add(rig);
  container.setDepth(y + 60);

  // Animação: tudo reage ao movimento (inércia na cabeça e na cauda, passos
  // com balanço, respiração e asas dobradas que se mexem).
  let lastX = x;
  let lastY = y;
  let lastRot = rig.rotation;
  let walk = 0;
  let speed = 0;
  let turn = 0; // velocidade de giro suavizada (rad por quadro)
  let headLag = 0; // a cabeça demora para acompanhar o giro
  let tailLag = 0; // a cauda balança para o lado oposto ao giro
  let bodyLag = 0; // o torso demora para acompanhar a cabeça
  let turning = 0; // 0 a 1: quanto ele está girando

  const animate = (time: number, delta: number): void => {
    const dt = Math.min(delta, 50) / 1000;
    const moved = Math.hypot(container.x - lastX, container.y - lastY);

    lastX = container.x;
    lastY = container.y;
    speed += (Math.min(1, moved / Math.max(1, delta * 0.25)) - speed) * 0.12;
    walk += dt * (1.6 + speed * 7);

    const dRot = Phaser.Math.Angle.Wrap(rig.rotation - lastRot);

    lastRot = rig.rotation;
    turn += (dRot - turn) * 0.2;
    // A cabeça vai na frente do giro, o corpo vem atrás e a cauda chicoteia.
    headLag += (turn * 22 - headLag) * 0.12;
    headLag = Phaser.Math.Clamp(headLag, -0.7, 0.7);
    bodyLag += (-turn * 16 - bodyLag) * 0.1;
    bodyLag = Phaser.Math.Clamp(bodyLag, -0.35, 0.35);
    tailLag += (turn * 16 - tailLag) * 0.08;
    tailLag = Phaser.Math.Clamp(tailLag, -1.2, 1.2);
    // Girar também é andar: as patas dão passinhos para virar o corpo.
    turning += (Math.min(1, Math.abs(dRot) * 40) - turning) * 0.15;
    walk += Math.abs(dRot) * 14;

    const t = time / 1000;
    const amp = 1 + speed * 0.9 + turning * 0.6;

    // Cauda: onda contínua + balanço de inércia que cresce até a ponta.
    let px = -62;
    let py = 0;
    let angle = Math.PI;

    tail.forEach((seg, i) => {
      const wave = Math.sin(t * 2.2 - i * 0.7) * (0.1 + i * 0.012) * amp;
      const swing = tailLag * (0.05 + i * 0.03) + fx.tailBend * (0.04 + i * 0.025);

      angle += wave * 0.6 + swing;
      px += Math.cos(angle) * 20;
      py += Math.sin(angle) * 20;
      seg.setPosition(px, py).setRotation(angle - Math.PI);
    });
    tailTip
      .setPosition(px + Math.cos(angle) * 18, py + Math.sin(angle) * 18)
      .setRotation(angle - Math.PI);

    // Patas: passo para frente e para trás, levantando o pé (cresce um pouco).
    for (const leg of legs) {
      const cycle = Math.sin(walk + leg.phase);
      const move = Math.max(speed, turning);
      const lift = Math.max(0, Math.cos(walk + leg.phase));

      leg.img.x = leg.baseX + cycle * (3 + move * 9);
      leg.img.setScale(PS * (1 + lift * 0.12 * (0.4 + move)));
      leg.img.setRotation(cycle * 0.12 * (0.3 + move) * (leg.img.flipY ? -1 : 1));
    }

    // Corpo: respira, balança de um lado ao outro e quica a cada passo.
    const bob = Math.abs(Math.sin(walk * 1)) * speed * 0.025;

    const grow = 1 + Math.sin(t * 2) * 0.014 + bob;

    bodyImage.setScale(
      PS * grow * (1 - fx.coil * 0.1 + turning * 0.02),
      PS * grow * (1 + fx.coil * 0.08 - turning * 0.02),
    );
    bodyImage.setRotation(
      Math.sin(walk) * 0.04 * Math.max(speed, turning * 0.8) +
        Math.sin(t * 0.9) * 0.012 +
        bodyLag,
    );

    // Cabeça e pescoço: giram em volta do ombro, com atraso no giro.
    const headAngle =
      headLag - fx.coil * 0.12 + Math.sin(t * 1.3) * 0.05 + Math.sin(walk) * 0.04 * speed;

    headImage
      .setPosition(44 + Math.cos(headAngle) * 60, Math.sin(headAngle) * 60)
      .setRotation(headAngle)
      .setFrame(mouthGlow.fillAlpha > 0.05 ? 1 : 0);

    // Asas dobradas mexem de leve (respirando); as abertas ganham um balanço.
    wingsFolded.each((w: Phaser.GameObjects.Image, i: number) => {
      const sign = i === 0 ? -1 : 1;

      w.setRotation(
        sign * Math.sin(t * 1.7 + i) * 0.03 + sign * (speed * 0.04 + fx.flare * 0.25 + turning * 0.06),
      );
    });
    wingsSpread.each((w: Phaser.GameObjects.Image, i: number) => {
      const sign = i === 0 ? -1 : 1;

      w.setRotation(sign * Math.sin(t * 3) * 0.05);
    });
  };

  scene.events.on("update", animate);
  container.once("destroy", () => scene.events.off("update", animate));

  return { container, body, rig, wingsFolded, wingsSpread, mouthGlow, fx };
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
