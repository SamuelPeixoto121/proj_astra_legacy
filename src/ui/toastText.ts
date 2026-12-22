// Aviso curto no topo da tela: aparece quando o texto muda e some sozinho
// depois de alguns segundos. Substitui a linha de status fixa do HUD (a tela
// fica limpa; o jogador só vê o aviso na hora em que ele importa).
//
// É um Text normal: as áreas continuam usando statusText.setText(...).
// Repetir o mesmo texto enquanto ele está na tela só renova o tempo.

import Phaser from "phaser";

/** Quanto tempo (ms) o aviso fica na tela antes de sumir. */
const VISIBLE_TIME = 2800;
const FADE_TIME = 350;
/** Até onde (px) vão a barra de vida e as poções, no canto da tela. */
const HUD_RIGHT = 332;
/** Altura do aviso: no topo ou, se for encostar no HUD, logo abaixo dele. */
const TOP_Y = 18;
const BELOW_HUD_Y = 52;

export class ToastText extends Phaser.GameObjects.Text {
  /** Só vira aviso depois de pronto (o construtor da Phaser já chama setText). */
  private toastReady = false;
  private hideTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, x: number, style: Phaser.Types.GameObjects.Text.TextStyle) {
    super(scene, x, TOP_Y, "", style);
    scene.add.existing(this);
    this.setVisible(false);
    this.toastReady = true;
  }

  /** Aviso comprido ou tela estreita: desce para não ficar atrás das poções. */
  avoidHud(): this {
    return this.setY(this.getTopLeft().x < HUD_RIGHT ? BELOW_HUD_Y : TOP_Y);
  }

  override setText(value: string | string[]): this {
    const previous = this.text;

    super.setText(value);

    if (!this.toastReady || !this.scene) {
      return this;
    }

    if (this.text === "") {
      this.hideNow();
      return this;
    }

    this.avoidHud();

    const alreadyShowing = this.visible && this.text === previous;

    if (!alreadyShowing) {
      this.scene.tweens.killTweensOf(this);
      this.setVisible(true).setAlpha(0);
      this.scene.tweens.add({ targets: this, alpha: 1, duration: 150 });
    }

    // (Re)começa a contagem para sumir.
    this.hideTimer?.remove();
    this.hideTimer = this.scene.time.delayedCall(VISIBLE_TIME, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: FADE_TIME,
        onComplete: () => this.setVisible(false),
      });
    });

    return this;
  }

  private hideNow(): void {
    this.hideTimer?.remove();
    this.scene.tweens.killTweensOf(this);
    this.setVisible(false);
  }
}
