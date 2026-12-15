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
  fx: { tailBend: number; coil: number; flare: number; glow: number };
}

const PS = PIXEL_SCALE;
const TAIL_SEGMENTS = 8;
const WING_FRAMES = 16;
const THIGH = 30; // comprimento da coxa (px)
const SHIN = 30; // da canela até o pé (px)

type Vec = { x: number; y: number };

/** Uma peça do corpo: a imagem + a silhueta escura que faz o contorno único. */
class Piece {
  constructor(
    readonly fill: Phaser.GameObjects.Image,
    readonly out: Phaser.GameObjects.Image,
    /** Cópia dourada e aditiva por cima: o brilho de dentro do corpo (fx.glow). */
    readonly lit: Phaser.GameObjects.Image,
  ) {}

  setPosition(x: number, y: number): this {
    this.fill.setPosition(x, y);
    this.out.setPosition(x, y);
    this.lit.setPosition(x, y);

    return this;
  }

  setRotation(angle: number): this {
    this.fill.setRotation(angle);
    this.out.setRotation(angle);
    this.lit.setRotation(angle);

    return this;
  }

  setScale(x: number, y = x): this {
    this.fill.setScale(x, y);
    this.out.setScale(x, y);
    this.lit.setScale(x, y);

    return this;
  }

  setFrame(frame: number): this {
    this.fill.setFrame(frame);
    this.out.setFrame(frame);
    this.lit.setFrame(frame);

    return this;
  }

  setFlipY(flip: boolean): this {
    this.fill.setFlipY(flip);
    this.out.setFlipY(flip);
    this.lit.setFlipY(flip);

    return this;
  }
}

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

  const fx = { tailBend: 0, coil: 0, flare: 0, glow: 0 };
  const container = scene.add.container(x, y);
  const rig = scene.add.container(0, 0);

  const plain = (
    key: string,
    frame = 0,
    originX = 0.5,
    originY = 0.5,
  ): Phaser.GameObjects.Image =>
    scene.add.image(0, 0, key, frame).setScale(PS).setOrigin(originX, originY);

  /** Peça do corpo; `size` é a largura/altura da arte (a silhueta tem +2). */
  const part = (
    key: string,
    frame = 0,
    originX = 0.5,
    originY = 0.5,
    size: [number, number] = [0, 0],
  ): Piece => {
    const fill = plain(key, frame, originX, originY);
    const ox = size[0] ? (originX * size[0] + 1) / (size[0] + 2) : originX;
    const oy = size[1] ? (originY * size[1] + 1) / (size[1] + 2) : originY;
    const out = plain(`${key}-out`, frame, ox, oy);

    const lit = plain(key, frame, originX, originY)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffc860)
      .setAlpha(0);

    return new Piece(fill, out, lit);
  };

  // --- Partes ---------------------------------------------------------------
  const hips = part("ignis-trunk", 2);
  const belly = part("ignis-trunk", 1);
  const chest = part("ignis-trunk", 0);
  const neck = [0, 1, 2].map((i) => part("ignis-tail", i));
  // A cabeça gira em volta da junta com o pescoço (14 de 40 pixels).
  const head = part("ignis-head", 0, 14 / 40, 0.5, [40, 27]);
  // A boca aberta (fillAlpha) só serve para abrir a mandíbula; a bola
  // laranja em si não é desenhada (as chamas saem da boca no lugar dela).
  const mouthGlow = scene.add.circle(0, 0, 12, 0xffa040, 0).setAlpha(0);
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
    thigh: part("ignis-thigh", 0, 0, 0.5, [10, 8]),
    shin: part("ignis-shin", 0, 0, 0.5, [14, 8]),
    foot: { x: 0, y: 0 },
  }));

  // Asas presas à barriga; as abertas batem em quadros.
  const wingsFolded = scene.add.container(0, 0);
  const wingsSpread = scene.add.container(0, 0);
  const foldedImages = [-1, 1].map((side) => {
    const img = plain("ignis-wing-folded").setFlipY(side < 0);

    img.setPosition(-20, side * 44);
    wingsFolded.add(img);

    return img;
  });
  const openImages = [-1, 1].map((side) => {
    // O ombro fica a (52,2) de 64x60 no desenho.
    const img = plain("ignis-wing-open", 0, 52 / 64, side > 0 ? 2 / 60 : 58 / 60);

    img.setFlipY(side < 0);
    img.setPosition(8, side * 21);
    wingsSpread.add(img);

    return img;
  });

  wingsSpread.setVisible(false);

  const shadow = scene.add.ellipse(-10, 16, 240, 110, 0x000000, 0.35);

  const allPieces: Piece[] = [
    hips,
    belly,
    chest,
    ...neck,
    head,
    ...tail,
    tailTip,
    ...legs.flatMap((l) => [l.thigh, l.shin]),
  ];
  const rearLegs = legs.filter((l) => !l.front);
  const frontLegs = legs.filter((l) => l.front);
  const fills: Phaser.GameObjects.GameObject[] = [
    tailTip.fill,
    ...[...tail].reverse().map((p) => p.fill),
    hips.fill,
    ...rearLegs.flatMap((l) => [l.thigh.fill, l.shin.fill]),
    belly.fill,
    ...frontLegs.flatMap((l) => [l.thigh.fill, l.shin.fill]),
  ];
  // Contorno único: todas as silhuetas escuras ficam por baixo das cores.
  const outs: Phaser.GameObjects.GameObject[] = [
    tailTip.out,
    ...[...tail].reverse().map((p) => p.out),
    hips.out,
    ...legs.flatMap((l) => [l.thigh.out, l.shin.out]),
    belly.out,
    chest.out,
    ...neck.map((p) => p.out),
    head.out,
  ];

  rig.add([
    shadow,
    ...outs,
    ...fills,
    wingsFolded,
    chest.fill,
    ...[...neck].reverse().map((p) => p.fill),
    wingsSpread,
    head.fill,
    ...allPieces.map((p) => p.lit),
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
  const tailWorld: Vec[] = [];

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
    const glowAlpha = fx.glow > 0.001 ? Math.min(1, fx.glow) * (0.65 + 0.2 * Math.sin(time / 90)) : 0;

    for (const piece of allPieces) {
      piece.lit.setAlpha(glowAlpha);
    }

    const moved = Math.hypot(container.x - lastX, container.y - lastY);

    if (moved > 150) tailWorld.length = 0; // teleporte: a cauda não estica
    lastX = container.x;
    lastY = container.y;
    speed += (Math.min(1, moved / Math.max(1, delta * 0.25)) - speed) * 0.12;
    walk += dt * (1.3 + speed * 3.2);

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
    walk += Math.min(Math.abs(dRot) * 5, dt * 2.2);

    const t = time / 1000;
    const flying = wingsSpread.visible;
    const move = flying ? 0.12 : Math.max(speed, turning * 0.7);
    const wave = (k: number, amount: number): number =>
      Math.sin(walk - k * 0.9) * amount * (0.25 + move);
    const breathe = 1 + Math.sin(t * 2) * 0.03;
    const idle = Math.sin(t * 0.8) * 0.5 + Math.sin(t * 1.9) * 0.3;

    // ---- Corrente da frente: barriga -> peito -> pescoço -> cabeça.
    const origin: Vec = { x: Math.sin(walk * 2) * 2 * move, y: Math.sin(walk) * 3 * move };
    let pos = { ...origin };
    let ang = bodyLag * 0.5 + wave(0, 0.07) + Math.sin(t * 0.9) * 0.02 - fx.coil * 0.03;

    belly.setPosition(pos.x, pos.y).setRotation(ang).setScale(PS * 1.05 * breathe, PS * 1.3 * breathe);
    // Os efeitos de agachar/esticar mexem no comprimento do tronco.
    const link = (len: number): void => {
      pos = { x: pos.x + Math.cos(ang) * len, y: pos.y + Math.sin(ang) * len };
    };

    link(23 - fx.coil * 3);
    ang += wave(1, 0.08) - bodyLag * 0.3;
    chest.setPosition(pos.x, pos.y).setRotation(ang).setScale(PS * 1.05 * breathe * (1 - fx.coil * 0.08), PS * 1.28 * (1 + fx.coil * 0.06));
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
    hips.setPosition(pos.x, pos.y).setRotation(ang - Math.PI).setScale(PS * 1.05 * breathe, PS * 1.22 * breathe);
    const hipsPos = { ...pos };
    const hipsAng = ang - Math.PI;

    const amp = 1.2 + speed * 0.8 + turning * 0.6;
    const cosR = Math.cos(rig.rotation);
    const sinR = Math.sin(rig.rotation);
    const toWorld = (v: Vec): Vec => ({
      x: container.x + rig.x + v.x * cosR - v.y * sinR,
      y: container.y + rig.y + v.x * sinR + v.y * cosR,
    });
    const toLocal = (w: Vec): Vec => {
      const dx = w.x - container.x - rig.x;
      const dy = w.y - container.y - rig.y;

      return { x: dx * cosR + dy * sinR, y: -dx * sinR + dy * cosR };
    };

    // Posição "de descanso" de cada parte da cauda (onda lenta + balanço).
    const rest: Vec[] = [];
    const restAngles: number[] = [];

    tail.forEach((_, i) => {
      const w = Math.sin(t * 1.5 - i * 0.6) * (0.08 + i * 0.012) * amp + idle * (0.008 + i * 0.01);
      const swing = fx.tailBend * (0.04 + i * 0.025);

      ang += w * 0.6 + swing + wave(i - 1, 0.04);
      link(i === 0 ? 18 : 20);
      rest.push({ ...pos });
      restAngles.push(ang);
    });
    link(18);
    rest.push({ ...pos });

    // A cauda de verdade vem arrastada: cada parte persegue a de antes e
    // fica para trás quando o corpo gira ou anda (seguir o líder).
    let prev = toWorld(hipsPos);
    const all = [...tail, tailTip];

    all.forEach((seg, i) => {
      const target = toWorld(rest[i]);
      const follow = Math.max(0.1, 0.5 - i * 0.045);

      if (!tailWorld[i]) tailWorld[i] = { ...target };
      const cur = tailWorld[i];

      cur.x += (target.x - cur.x) * follow;
      cur.y += (target.y - cur.y) * follow;

      // Mantém o tamanho do segmento em relação ao anterior.
      const len = i === 0 ? 18 : i === all.length - 1 ? 18 : 20;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));

      cur.x = prev.x + (dx / dist) * len;
      cur.y = prev.y + (dy / dist) * len;
      prev = cur;

      const local = toLocal(cur);
      const before = i === 0 ? hipsPos : toLocal(tailWorld[i - 1]);

      seg
        .setPosition(local.x, local.y)
        .setRotation(Math.atan2(local.y - before.y, local.x - before.x) - Math.PI);
    });
    void restAngles;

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
      // Batida pesada: a descida é rápida e a subida é lenta.
      wingPhase += dt * 1.5;

      const p = wingPhase % 1;
      const warped = p - 0.13 * Math.sin(p * Math.PI * 2);
      const frame = Math.floor(warped * WING_FRAMES + WING_FRAMES) % WING_FRAMES;
      const lift = Math.cos(warped * Math.PI * 2); // 1 asas abertas, -1 recolhidas

      openImages.forEach((img) => img.setFrame(frame));
      // O corpo sobe um pouco a cada batida e a sombra encolhe.
      const rise = 1 + lift * 0.025;

      belly.setScale(PS * 1.05 * breathe * rise, PS * 1.3 * breathe * rise);
      chest.setScale(PS * 1.05 * breathe * rise, PS * 1.28 * breathe * rise);
      hips.setScale(PS * 1.05 * breathe * rise, PS * 1.22 * breathe * rise);
      shadow.setScale(1 - lift * 0.07, 1 - lift * 0.07);
      wingsSpread.setRotation(chestAng * 0.5 + Math.sin(warped * Math.PI * 2) * 0.03);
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
