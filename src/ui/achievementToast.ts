// Aviso de conquista desbloqueada: uma caixa no canto de cima, à direita,
// que entra deslizando, fica alguns segundos e some. Se outra conquista
// sair junto, os avisos ficam um embaixo do outro.

import type Phaser from "phaser";

const WIDTH = 300;
const HEIGHT = 58;
const MARGIN = 18;
const GAP = 10;
const HOLD = 3200;

/** Quantos avisos estão na tela em cada cena (para empilhar). */
const activeToasts = new WeakMap<Phaser.Scene, number>();

export function showAchievementToast(
  scene: Phaser.Scene,
  header: string,
  name: string,
): void {
  if (!activeToasts.has(scene)) {
    // A cena fechou (troca de área, derrota): os avisos somem com ela.
    scene.events.once("shutdown", () => activeToasts.delete(scene));
  }

  const index = activeToasts.get(scene) ?? 0;
  activeToasts.set(scene, index + 1);

  const x = scene.scale.width - MARGIN - WIDTH;
  const y = MARGIN + index * (HEIGHT + GAP);

  const box = scene.add
    .rectangle(0, 0, WIDTH, HEIGHT, 0x111710, 0.95)
    .setOrigin(0, 0)
    .setStrokeStyle(2, 0xffd36b, 0.95);

  const icon = scene.add
    .text(26, HEIGHT / 2, "◆", {
      fontFamily: "Georgia, serif",
      fontSize: "26px",
      color: "#ffd36b",
    })
    .setOrigin(0.5);

  const headerText = scene.add.text(50, 10, header, {
    fontFamily: "Georgia, serif",
    fontSize: "12px",
    color: "#c2a76b",
  });

  const nameText = scene.add.text(50, 27, name, {
    fontFamily: "Georgia, serif",
    fontSize: "18px",
    fontStyle: "bold",
    color: "#ffe08a",
  });

  const toast = scene.add
    .container(x + WIDTH + MARGIN, y, [box, icon, headerText, nameText])
    .setScrollFactor(0)
    .setDepth(7000);

  scene.tweens.add({
    targets: toast,
    x,
    duration: 350,
    ease: "Back.Out",
  });

  scene.tweens.add({
    targets: toast,
    alpha: 0,
    delay: HOLD,
    duration: 500,
    onComplete: () => {
      toast.destroy();
      activeToasts.set(scene, Math.max(0, (activeToasts.get(scene) ?? 1) - 1));
    },
  });
}
