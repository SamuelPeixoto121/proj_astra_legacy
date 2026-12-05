// Portal de luz em pixel art: uma espiral girando dentro de um anel, sobre um
// círculo de runas (folhas "portal-light/fire/astral", gerador em
// scripts/pixel-art/magic.ts), com um brilho pulsando por trás.
// Começa escondido (ou já aberto); abre com uma animação de crescer.

import Phaser from "phaser";
import { PIXEL_SCALE, playPixelAnim } from "../sprites/pixelSprites";

export interface AstralPortal {
  container: Phaser.GameObjects.Container;
  open: boolean;
}

/** Cores de um portal: anel de fora (e brilho), anel do meio e centro. */
export interface PortalColors {
  outer: number;
  middle: number;
  core: number;
}

/** Portal de luz (padrão) e portal de fogo (para as Terras Vulcânicas). */
export const PORTAL_COLORS = {
  light: { outer: 0xfff0b0, middle: 0xb9a2ff, core: 0xfffbe8 },
  fire: { outer: 0xffa04a, middle: 0xff4a2a, core: 0xffe2b0 },
  astral: { outer: 0xffd76a, middle: 0xffffff, core: 0xfff6d0 },
} as const satisfies Record<string, PortalColors>;

/** Qual folha de arte usar: "light", "fire" ou "astral" (padrão: "light"). */
function portalKind(colors: PortalColors): keyof typeof PORTAL_COLORS {
  const entry = Object.entries(PORTAL_COLORS).find(([, value]) => value === colors);

  return (entry?.[0] ?? "light") as keyof typeof PORTAL_COLORS;
}

export function createPortal(
  scene: Phaser.Scene,
  x: number,
  y: number,
  colors: PortalColors = PORTAL_COLORS.light,
): AstralPortal {
  const container = scene.add.container(x, y);

  const glow = scene.add
    .ellipse(0, 0, 130, 170, colors.outer, 0.16)
    .setBlendMode(Phaser.BlendModes.ADD);
  // O centro da espiral (linha 19 da arte) fica na posição do portal.
  const sprite = scene.add
    .sprite(0, 0, `portal-${portalKind(colors)}`, 0)
    .setScale(PIXEL_SCALE)
    .setOrigin(0.5, 19 / 44);

  playPixelAnim(sprite, "spin");

  container.add([glow, sprite]);

  container.setDepth(y + 60);
  container.setVisible(false);

  // Brilho de trás pulsando.
  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.1, to: 0.3 },
    scale: { from: 0.95, to: 1.1 },
    duration: 1100,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  return { container, open: false };
}

/** Abre o portal. Com animate = true, ele surge crescendo. */
export function openPortal(
  scene: Phaser.Scene,
  portal: AstralPortal,
  animate: boolean,
): void {
  if (portal.open) {
    return;
  }

  portal.open = true;
  portal.container.setVisible(true);

  if (!animate) {
    return;
  }

  portal.container.setScale(0);

  scene.tweens.add({
    targets: portal.container,
    scale: 1,
    duration: 900,
    ease: "Back.Out",
  });
}
