// Efeitos do chefe dos Picos Congelados (Colosso de Gelo / Espírito do Inverno):
// estalactites caindo, onda gélida, armadura se partindo e o sumiço do espírito.
// Só desenho; quem decide o dano é a cena (PeaksScene).

import Phaser from "phaser";
import { PIXEL_SCALE } from "../sprites/pixelSprites";
import { createIceChips, createSlamWarning } from "./combatEffects";

const ICE = 0xbfe6ff;
const CYAN = 0x7fffff;
const STEEL = [0x4a5568, 0x6b7a90, 0x2f3a4d, 0x8fa0b8];

/**
 * Uma estalactite que cai do céu: o círculo no chão "enche" durante `delay`
 * e a ponta desce, batendo no chão quando o aviso termina.
 */
export function icicleFall(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  delay: number,
  onLand: () => void,
): void {
  createSlamWarning(scene, x, y, radius, delay, true);

  const icicle = scene.add
    .sprite(x, y - 300, "frost-shard", 0)
    .setScale(PIXEL_SCALE * 1.4)
    .setRotation(Math.PI / 2)
    .setTint(ICE)
    .setDepth(y + 200);

  scene.tweens.add({
    targets: icicle,
    y: y - 6,
    duration: delay,
    ease: "Quad.In",
    onComplete: () => {
      icicle.destroy();
      createIceChips(scene, x, y, 9, radius * 1.3);
      impactRing(scene, x, y, radius, 0xe8f7ff);
      onLand();
    },
  });
}

/** Anel que abre rápido no chão (pequeno impacto). */
export function impactRing(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  color = ICE,
): void {
  const ring = scene.add
    .circle(x, y, radius)
    .setStrokeStyle(3, color, 0.9)
    .setScale(0.3)
    .setDepth(y + 10);

  scene.tweens.add({
    targets: ring,
    scale: 1.2,
    alpha: 0,
    duration: 320,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });
}

/**
 * Onda gélida: um anel que cresce a partir do centro. Chama `onRadius` a cada
 * quadro com o raio atual (a cena confere se o herói está na faixa do anel).
 */
export function frostNovaRing(
  scene: Phaser.Scene,
  x: number,
  y: number,
  maxRadius: number,
  time: number,
  onRadius: (radius: number) => void,
  onEnd: () => void,
): void {
  const ring = scene.add.circle(x, y, 1).setStrokeStyle(9, 0xe8fbff, 0.95).setDepth(y + 150);
  const inner = scene.add.circle(x, y, 1).setStrokeStyle(4, CYAN, 0.7).setDepth(y + 149);
  const state = { r: 8 };

  scene.tweens.add({
    targets: state,
    r: maxRadius,
    duration: time,
    ease: "Sine.Out",
    onUpdate: () => {
      ring.setRadius(state.r);
      inner.setRadius(Math.max(1, state.r - 14));
      ring.setAlpha(1 - (state.r / maxRadius) * 0.6);
      inner.setAlpha(1 - state.r / maxRadius);
      onRadius(state.r);

      // Cristaizinhos soltos pela borda.
      if (Math.random() < 0.55) {
        const angle = Math.random() * Math.PI * 2;
        const cx = x + Math.cos(angle) * state.r;
        const cy = y + Math.sin(angle) * state.r * 0.9;
        const chip = scene.add.rectangle(cx, cy, 4, 4, 0xffffff).setDepth(cy + 160);

        scene.tweens.add({
          targets: chip,
          y: cy - 22,
          alpha: 0,
          duration: 420,
          onComplete: () => chip.destroy(),
        });
      }
    },
    onComplete: () => {
      ring.destroy();
      inner.destroy();
      onEnd();
    },
  });
}

/** A armadura estoura: pedaços de aço e gelo voam e giram antes de cair. */
export function armorShatter(scene: Phaser.Scene, x: number, y: number): void {
  for (let i = 0; i < 26; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = 70 + Math.random() * 150;
    const size = 5 + Math.floor(Math.random() * 3) * 3;
    const color = i % 4 === 0 ? ICE : STEEL[i % STEEL.length];
    const piece = scene.add.rectangle(x, y, size, size, color).setDepth(y + 300);
    const endX = x + Math.cos(angle) * power;
    const rise = 40 + Math.random() * 90;

    scene.tweens.add({ targets: piece, x: endX, duration: 900, ease: "Sine.Out" });
    scene.tweens.add({
      targets: piece,
      y: { value: y - rise, duration: 380, ease: "Quad.Out" },
    });
    scene.tweens.add({
      targets: piece,
      y: { value: y + 40 + Math.random() * 30, duration: 520, delay: 380, ease: "Quad.In" },
      angle: Math.random() * 540 - 270,
      alpha: { value: 0, delay: 650, duration: 250 },
      onComplete: () => piece.destroy(),
    });
  }

  const flash = scene.add.circle(x, y, 20, 0xffffff, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 310);

  scene.tweens.add({
    targets: flash,
    scale: 7,
    alpha: 0,
    duration: 520,
    ease: "Cubic.Out",
    onComplete: () => flash.destroy(),
  });
}

/** Floquinhos de neve girando (o espírito some ou aparece no meio deles). */
export function snowPuff(scene: Phaser.Scene, x: number, y: number): void {
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16;
    const dot = scene.add
      .circle(x, y, 3 + (i % 3), i % 2 === 0 ? 0xffffff : ICE, 0.95)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(y + 200);

    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * 70,
      y: y + Math.sin(angle) * 50 - 14,
      alpha: 0,
      duration: 520,
      ease: "Cubic.Out",
      onComplete: () => dot.destroy(),
    });
  }

  impactRing(scene, x, y + 10, 40, CYAN);
}

/** Rastro luminoso (cópia que esmaece) deixado pelo espírito ao correr. */
export function iceAfterimage(scene: Phaser.Scene, x: number, y: number): void {
  const ghost = scene.add
    .circle(x, y - 18, 20, CYAN, 0.35)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(y + 10);

  scene.tweens.add({
    targets: ghost,
    scale: 0.4,
    alpha: 0,
    duration: 380,
    onComplete: () => ghost.destroy(),
  });
}
