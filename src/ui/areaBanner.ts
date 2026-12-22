// Nome da área grande no centro da tela, aparecendo e sumindo devagar.

import type Phaser from "phaser";
import { AREA_BANNER } from "../config";
import { fontPx } from "../systems/preferences";

export class AreaBanner {
  private text?: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene, title: string) {
    const text = scene.add
      .text(scene.scale.width / 2, scene.scale.height * 0.3, title, {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(34),
        color: "#f0dfac",
        stroke: "#0d140f",
        strokeThickness: 6,
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(4000)
      .setAlpha(0);

    this.text = text;

    scene.tweens.add({
      targets: text,
      alpha: 1,
      duration: AREA_BANNER.fade,
      hold: AREA_BANNER.hold,
      yoyo: true,
      ease: "Sine.InOut",
      onComplete: () => {
        text.destroy();
        this.text = undefined;
      },
    });
  }

  setTitle(title: string): void {
    this.text?.setText(title);
  }

  /** Acompanha o tamanho da tela. */
  place(): void {
    const { width, height } = this.scene.scale;

    this.text?.setPosition(width / 2, height * 0.3);
  }
}
