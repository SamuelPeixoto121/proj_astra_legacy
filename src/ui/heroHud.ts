// HUD enxuto: só a barra de vida e as poções, no canto de cima. Nível e
// experiência ficam na tela de equipamento (Tab); a missão, na pausa (Esc).

import type Phaser from "phaser";
import { POTION_STATS } from "../config";
import { progress } from "../systems/progress";
import { drawPotionIcon } from "../world/potion";

const TOP = 20;
const BAR_WIDTH = 216;

/** @param healthRatio vida atual ÷ vida máxima (0 a 1) */
export function drawHeroHud(graphics: Phaser.GameObjects.Graphics, healthRatio: number): void {
  graphics.clear();

  graphics.fillStyle(0x111710, 0.9);
  graphics.fillRoundedRect(20, TOP, 224, 24, 5);

  graphics.fillStyle(0x592e31, 1);
  graphics.fillRect(24, TOP + 4, BAR_WIDTH, 16);

  const healthWidth = BAR_WIDTH * healthRatio;

  if (healthWidth > 0) {
    graphics.fillStyle(0xb83e48, 1);
    graphics.fillRect(24, TOP + 4, healthWidth, 16);
  }

  // Poções ao lado da barra de vida (cheias e vazias).
  graphics.fillStyle(0x111710, 0.9);
  graphics.fillRoundedRect(250, TOP, POTION_STATS.max * 22 + 6, 24, 5);

  for (let i = 0; i < POTION_STATS.max; i++) {
    drawPotionIcon(graphics, 264 + i * 22, TOP + 12, i < progress.potions);
  }
}
