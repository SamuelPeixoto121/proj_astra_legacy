// Cinemática da chegada de Ignis (HoardScene): barras de cinema, falas,
// título do chefe e pedaços do teto caindo. Tudo fica na tela (scrollFactor 0)
// e some sozinho quando a cena acaba.

import Phaser from "phaser";
import { fontPx } from "../systems/preferences";

const BAR_HEIGHT = 64;
const UI_DEPTH = 3500;

export interface Cinematic {
  barsIn(): void;
  barsOut(): void;
  /** Fala com nome de quem fala; some depois de `ms`. */
  say(speaker: string, line: string, color: string, ms: number): void;
  /** Título grande do chefe. */
  title(text: string, ms: number): void;
  /** Pedaços do teto caindo ao redor do ponto (x, y) por `ms`. */
  fallingDebris(x: number, y: number, ms: number): void;
  /** Já houve alguma fala (cena completa)? */
  hasSpoken(): boolean;
}

export function createCinematic(scene: Phaser.Scene): Cinematic {
  const width = (): number => scene.scale.width;
  const height = (): number => scene.scale.height;
  let spoken = false;
  let current: Phaser.GameObjects.Text | undefined;

  const top = scene.add
    .rectangle(0, -BAR_HEIGHT, 4000, BAR_HEIGHT, 0x000000)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(UI_DEPTH);
  const bottom = scene.add
    .rectangle(0, height(), 4000, BAR_HEIGHT, 0x000000)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(UI_DEPTH);

  const fadeAway = (
    target: Phaser.GameObjects.GameObject,
    delay: number,
  ): void => {
    scene.tweens.add({
      targets: target,
      alpha: 0,
      delay,
      duration: 400,
      onComplete: () => target.destroy(),
    });
  };

  return {
    barsIn() {
      scene.tweens.add({ targets: top, y: 0, duration: 500, ease: "Sine.Out" });
      scene.tweens.add({
        targets: bottom,
        y: height() - BAR_HEIGHT,
        duration: 500,
        ease: "Sine.Out",
      });
    },

    barsOut() {
      scene.tweens.add({
        targets: top,
        y: -BAR_HEIGHT,
        duration: 500,
        onComplete: () => top.destroy(),
      });
      scene.tweens.add({
        targets: bottom,
        y: height(),
        duration: 500,
        onComplete: () => bottom.destroy(),
      });
    },

    say(speaker, line, color, ms) {
      spoken = true;
      current?.destroy();

      const text = scene.add
        .text(width() / 2, height() - BAR_HEIGHT - 26, `${speaker}\n${line}`, {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(17),
          color: "#f3ead0",
          align: "center",
          stroke: "#000000",
          strokeThickness: 4,
          wordWrap: { width: Math.min(760, width() - 80) },
        })
        .setOrigin(0.5, 1)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 1)
        .setAlpha(0);

      // A primeira linha (nome) ganha a cor de quem fala.
      text.setText(`${speaker}\n${line}`);
      text.setColor(color);
      current = text;

      scene.tweens.add({ targets: text, alpha: 1, duration: 300 });
      fadeAway(text, Math.max(300, ms - 400));
    },

    title(textValue, ms) {
      const title = scene.add
        .text(width() / 2, height() * 0.3, textValue, {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(38),
          color: "#ffb070",
          stroke: "#2a0a04",
          strokeThickness: 7,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 1)
        .setAlpha(0)
        .setScale(1.25);

      scene.tweens.add({
        targets: title,
        alpha: 1,
        scale: 1,
        duration: 500,
        ease: "Cubic.Out",
      });
      fadeAway(title, Math.max(300, ms - 400));
    },

    fallingDebris(x, y, ms) {
      const count = Math.round(ms / 90);

      for (let i = 0; i < count; i += 1) {
        scene.time.delayedCall(i * 90, () => {
          const dx = Phaser.Math.Between(-330, 330);
          const dy = Phaser.Math.Between(-210, 210);
          const size = Phaser.Math.Between(4, 9);
          const piece = scene.add
            .rectangle(x + dx, y + dy - 380, size, size, 0x4a3a30)
            .setDepth(y + dy + 40);

          scene.tweens.add({
            targets: piece,
            y: y + dy,
            angle: Phaser.Math.Between(-180, 180),
            duration: 480,
            ease: "Quad.In",
            onComplete: () => {
              // Poeira no impacto.
              scene.tweens.add({
                targets: piece,
                alpha: 0,
                scaleX: 2,
                scaleY: 0.5,
                duration: 350,
                onComplete: () => piece.destroy(),
              });
            },
          });
        });
      }
    },

    hasSpoken() {
      return spoken;
    },
  };
}
