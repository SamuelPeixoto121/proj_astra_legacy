// Aviso de conquista desbloqueada: uma caixa no canto de cima, à direita,
// que entra deslizando, fica alguns segundos e some. Se outra conquista
// sair junto, os avisos ficam um embaixo do outro.
// announceAchievement() desbloqueia e já mostra o aviso com som.

import type Phaser from "phaser";
import { TEXTS } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import {
  unlockAchievementId,
  type AchievementId,
} from "../systems/achievements";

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

/**
 * Desbloqueia uma conquista e, só na primeira vez, toca o som e mostra o
 * aviso na cena indicada (a cena que está visível por cima).
 */
export function announceAchievement(
  scene: Phaser.Scene,
  id: AchievementId,
): void {
  if (!unlockAchievementId(id)) {
    return;
  }

  const language = progress.language;

  audio.play("achievement");
  showAchievementToast(
    scene,
    TEXTS.achievements.toast[language],
    TEXTS.achievements.list[id].name[language],
  );
}
