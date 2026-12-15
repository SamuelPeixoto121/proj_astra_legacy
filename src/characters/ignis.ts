// Aparência de Ignis, o Dragão das Sombras, visto de cima, em pixel art. Ele é
// uma corrente de partes que se curvam como uma coluna de verdade: cabeça,
// pescoço (3 partes), peito, barriga, quadril e cauda (8 partes + lâmina).
// As pernas têm coxa e canela com passada de verdade, e as asas batem em
// quadros. O desenho inteiro gira para onde ele olha (0 rad = olhando para a
// direita; a cabeça fica no lado +x).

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
const WING_FRAMES = 8;
const THIGH = 30; // comprimento da coxa (px)
const SHIN = 30; // da canela até o pé (px)

type Vec = { x: number; y: number };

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
    frame = 0,
    originX = 0.5,
    originY = 0.5,
  ): Phaser.GameObjects.Image =>
    scene.add.image(0, 0, key, frame).setScale(PS).setOrigin(originX, originY);

  // --- Partes ---------------------------------------------------------------
  const hips = part("ignis-trunk", 2);
  const belly = part("ignis-trunk", 1);
  const chest = part("ignis-trunk", 0);
  const neck = [0, 1, 2].map((i) => part("ignis-tail", i));
  // A cabeça gira em volta da junta com o pescoço (14 de 40 pixels).
  const head = part("ignis-head", 0, 14 / 40, 0.5);
  const mouthGlow = scene.add.circle(0, 0, 12, 0xffa040, 0);
  const tail = Array.from({ length: TAIL_SEGMENTS }, (_, i) => part("ignis-tail", i));
  const tailTip = part("ignis-tail", 8);

  // Pernas: coxa + canela, presas ao peito (frente) e ao quadril (trás).
  const legs = [
    { side: -1, front: true, phase: 0 },
    { side: 1, front: true, phase: Math.PI },
    { side: -1, front: false, phase: Math.PI },
    { side: 1, front: false, phase: 0 },
  ].map((l) => ({
    ...l,
    thigh: part("ignis-thigh", 0, 0, 0.5),
    shin: part("ignis-shin", 0, 0, 0.5),
    foot: { x: 0, y: 0 },
  }));

  // Asas presas à barriga; as abertas batem em quadros.
  const wingsFolded = scene.add.container(0, 0);
  const wingsSpread = scene.add.container(0, 0);
  const foldedImages = [-1, 1].map((side) => {
    const img = part("ignis-wing-folded").setFlipY(side < 0);

    img.setPosition(-20, side * 44);
    wingsFolded.add(img);

    return img;
  });
  const openImages = [-1, 1].map((side) => {
    // O ombro fica a (52,2) de 64x60 no desenho.
    const img = part("ignis-wing-open", 0, 52 / 64, side > 0 ? 2 / 60 : 58 / 60);

    img.setFlipY(side < 0);
    img.setPosition(8, side * 21);
    wingsSpread.add(img);

    return img;
  });

  wingsSpread.setVisible(false);

  const shadow = scene.add.ellipse(-10, 16, 240, 110, 0x000000, 0.35);

  rig.add([
    shadow,
    tailTip,
    ...[...tail].reverse(),
    hips,
    ...legs.filter((l) => !l.front).flatMap((l) => [l.thigh, l.shin]),
    belly,
    ...legs.filter((l) => l.front).flatMap((l) => [l.thigh, l.shin]),
    wingsFolded,
    chest,
    ...[...neck].reverse(),
    wingsSpread,
    head,
    mouthGlow,
  ]);

  container.add(rig);
  container.setDepth(y + 60);

  // --- Animação ---------------------------------------------------------------
  let lastX = x;
  let lastY = y;
  let lastRot = rig.rotation;
  let walk = 0;
  let speed = 0;
  let turn = 0; // velocidade de giro suavizada (rad por quadro)
  let headLag = 0; // a cabeça vai na frente do giro
  let bodyLag = 0; // o torso demora para acompanhar
  let tailLag = 0; // a cauda chicoteia para o lado oposto
  let turning = 0; // 0 a 1: quanto ele está girando
  let wingPhase = 0;

  const rot = (v: Vec, a: number): Vec => ({
    x: v.x * Math.cos(a) - v.y * Math.sin(a),
    y: v.x * Math.sin(a) + v.y * Math.cos(a),
  });

  /** Posiciona uma perna (coxa + canela) com cinemática de 2 ossos. */
  const placeLeg = (
    leg: (typeof legs)[number],
    origin: Vec,
    angle: number,
    move: number,
    t: number,
  ): void => {
    const hipOffset = rot({ x: leg.front ? 2 : -2, y: leg.side * 22 }, angle);
    const hip = { x: origin.x + hipOffset.x, y: origin.y + hipOffset.y };

    const ph = walk + leg.phase;
    const stride = 5 + move * 20;
    const u = Math.cos(ph) * stride + Math.sin(t * 0.6 + leg.phase) * 1.5;
    const lift = Math.max(0, -Math.sin(ph)) * (0.3 + move);
    const reach = 34 + lift * 8;
    const footLocal = { x: (leg.front ? 8 : -6) + u, y: leg.side * (24 + reach) };
    const fw = rot(footLocal, angle);
    const foot = { x: origin.x + fw.x, y: origin.y + fw.y };

    // Cinemática inversa: acha o joelho entre o quadril e o pé.
    const dx = foot.x - hip.x;
    const dy = foot.y - hip.y;
    const d = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 1);
    const a = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, THIGH * THIGH - a * a));
    const ux = dx / Math.max(1, Math.hypot(dx, dy));
    const uy = dy / Math.max(1, Math.hypot(dx, dy));
    const out = rot({ x: 0, y: leg.side }, angle);
    const k1 = { x: hip.x + ux * a - uy * h, y: hip.y + uy * a + ux * h };
    const k2 = { x: hip.x + ux * a + uy * h, y: hip.y + uy * a - ux * h };
    const score = (k: Vec): number => (k.x - origin.x) * out.x + (k.y - origin.y) * out.y;
    const knee = score(k1) > score(k2) ? k1 : k2;

    leg.thigh
      .setPosition(hip.x, hip.y)
      .setRotation(Math.atan2(knee.y - hip.y, knee.x - hip.x));
    leg.shin
      .setPosition(knee.x, knee.y)
      .setRotation(Math.atan2(foot.y - knee.y, foot.x - knee.x))
      .setScale(PS * (1 + lift * 0.12));
    leg.thigh.setFlipY(leg.side > 0);
    leg.shin.setFlipY(leg.side > 0);
  };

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
    headLag += (turn * 34 - headLag) * 0.14;
    headLag = Phaser.Math.Clamp(headLag, -0.95, 0.95);
    bodyLag += (-turn * 26 - bodyLag) * 0.12;
    bodyLag = Phaser.Math.Clamp(bodyLag, -0.5, 0.5);
    tailLag += (turn * 26 - tailLag) * 0.09;
    tailLag = Phaser.Math.Clamp(tailLag, -1.8, 1.8);
    turning += (Math.min(1, Math.abs(dRot) * 40) - turning) * 0.15;
    walk += Math.abs(dRot) * 20;

    const t = time / 1000;
    const move = Math.max(speed, turning);
    const wave = (k: number, amount: number): number =>
      Math.sin(walk - k * 0.9) * amount * (0.25 + move);
    const breathe = 1 + Math.sin(t * 2) * 0.03;
    const idle = Math.sin(t * 0.8) * 0.5 + Math.sin(t * 1.9) * 0.3;

    // ---- Corrente da frente: barriga -> peito -> pescoço -> cabeça.
    const origin: Vec = { x: Math.sin(walk * 2) * 2 * move, y: Math.sin(walk) * 3 * move };
    let pos = { ...origin };
    let ang = bodyLag * 0.5 + wave(0, 0.07) + Math.sin(t * 0.9) * 0.02 - fx.coil * 0.03;

    belly.setPosition(pos.x, pos.y).setRotation(ang).setScale(PS * breathe, PS * breathe);
    // Os efeitos de agachar/esticar mexem no comprimento do tronco.
    const link = (len: number): void => {
      pos = { x: pos.x + Math.cos(ang) * len, y: pos.y + Math.sin(ang) * len };
    };

    link(23 - fx.coil * 3);
    ang += wave(1, 0.08) - bodyLag * 0.3;
    chest.setPosition(pos.x, pos.y).setRotation(ang).setScale(PS * breathe * (1 - fx.coil * 0.08), PS * (1 + fx.coil * 0.06));
    const chestPos = { ...pos };
    const chestAng = ang;

    const look = (Math.sin(t * 0.55) * 0.22 + Math.sin(t * 1.4) * 0.08) * (1 - move);
    const neckBend = headLag - fx.coil * 0.12 + look + Math.sin(t * 1.3) * 0.05;
    const weights = [0.2, 0.3, 0.3, 0.2];

    neck.forEach((seg, i) => {
      link(i === 0 ? 25 : 22);
      ang += neckBend * weights[i] + wave(2 + i, 0.07) + Math.sin(walk * 2) * 0.03 * move;
      seg.setPosition(pos.x, pos.y).setRotation(ang);
    });
    link(22);
    ang += neckBend * weights[3] + Math.sin(walk) * 0.05 * move;
    head
      .setPosition(pos.x, pos.y)
      .setRotation(ang)
      .setFrame(mouthGlow.fillAlpha > 0.05 ? 1 : 0);
    mouthGlow.setPosition(pos.x + Math.cos(ang) * 70, pos.y + Math.sin(ang) * 70);

    // ---- Corrente de trás: barriga -> quadril -> cauda.
    pos = { ...origin };
    ang = Math.PI + bodyLag * 0.2 + wave(0, 0.07) + Math.sin(t * 0.9) * 0.02;
    link(25 + fx.coil * 2);
    ang += wave(-1, 0.1) + tailLag * 0.05 + idle * 0.02;
    hips.setPosition(pos.x, pos.y).setRotation(ang - Math.PI).setScale(PS * breathe);
    const hipsPos = { ...pos };
    const hipsAng = ang - Math.PI;

    const amp = 1.6 + speed * 1.2 + turning * 0.9;

    tail.forEach((seg, i) => {
      const w = Math.sin(t * 2.4 - i * 0.7) * (0.1 + i * 0.016) * amp + idle * (0.01 + i * 0.012);
      const swing = tailLag * (0.05 + i * 0.03) + fx.tailBend * (0.04 + i * 0.025);

      ang += w * 0.6 + swing + wave(i - 1, 0.05);
      link(i === 0 ? 18 : 20);
      seg.setPosition(pos.x, pos.y).setRotation(ang - Math.PI);
    });
    link(18);
    tailTip.setPosition(pos.x, pos.y).setRotation(ang - Math.PI);

    // ---- Pernas e asas seguem o peito e o quadril.
    legs.forEach((leg) =>
      leg.front
        ? placeLeg(leg, chestPos, chestAng, move, t)
        : placeLeg(leg, hipsPos, hipsAng, move, t),
    );

    wingsFolded.setPosition(origin.x, origin.y).setRotation(chestAng * 0.5);
    wingsSpread.setPosition(origin.x, origin.y).setRotation(chestAng * 0.5);

    foldedImages.forEach((img, i) => {
      const sign = i === 0 ? -1 : 1;

      img.setRotation(
        sign * Math.sin(t * 1.7 + i) * 0.07 +
          sign * (speed * 0.04 + fx.flare * 0.25 + turning * 0.06),
      );
    });

    // Asas abertas: batem de verdade (quadros) e acompanham a curva do corpo.
    if (wingsSpread.visible) {
      wingPhase += dt * 3.6;

      const frame = Math.floor(wingPhase * WING_FRAMES) % WING_FRAMES;

      openImages.forEach((img) => img.setFrame(frame));
    }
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
