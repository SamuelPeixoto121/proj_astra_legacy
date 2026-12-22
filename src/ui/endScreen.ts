// Tela de derrota ("Você foi derrotado") e de vitória, por cima da área.
// No computador as escolhas são por teclas (lidas pela cena); no celular
// aparecem botões.

import Phaser from "phaser";
import { TEXTS, type Localized } from "../i18n/texts";
import { fontPx } from "../systems/preferences";
import { progress } from "../systems/progress";
import { isTouchMode } from "./touchControls";

/** O que cada escolha da tela faz. */
export interface EndScreenActions {
  keepExploring: () => void;
  returnToCheckpoint: () => void;
  startNewGame: () => void;
  goToTitle: () => void;
}

function translate(text: Localized): string {
  return text[progress.language];
}

export class EndScreen {
  private overlay?: Phaser.GameObjects.Rectangle;
  private message?: Phaser.GameObjects.Text;
  private buttons: Phaser.GameObjects.Container[] = [];
  private victory = false;
  private shownAt = 0;
  /** Quando "Novo jogo" recebeu o primeiro toque (0 = ainda não). */
  private newGameArmedAt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly actions: EndScreenActions,
  ) {}

  get isVictory(): boolean {
    return this.victory;
  }

  show(isVictory: boolean): void {
    this.victory = isVictory;
    this.shownAt = this.scene.time.now;
    this.newGameArmedAt = 0;

    this.overlay = this.scene.add
      .rectangle(
        0,
        0,
        this.scene.scale.width,
        this.scene.scale.height,
        isVictory ? 0x11120a : 0x080d0a,
        0.9,
      )
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(5000);

    this.message = this.scene.add
      .text(
        this.scene.scale.width / 2,
        this.scene.scale.height / 2,
        this.getMessage(),
        {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(24),
          color: isVictory ? "#f0dfac" : "#e9dfbf",
          align: "center",
          stroke: "#15231b",
          strokeThickness: 3,
          wordWrap: { width: this.scene.scale.width - 60 },
        },
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(5001);

    if (isTouchMode()) {
      this.createButtons();
    }
  }

  close(): void {
    this.overlay?.destroy();
    this.message?.destroy();
    this.buttons.forEach((button) => button.destroy());
    this.overlay = undefined;
    this.message = undefined;
    this.buttons = [];
    this.victory = false;
  }

  /** Acompanha o tamanho da tela. */
  place(): void {
    const { width, height } = this.scene.scale;

    this.overlay?.setSize(width, height);
    this.message?.setPosition(width / 2, height / 2);
    this.layoutButtons();
  }

  private getMessage(): string {
    return translate(this.victory ? TEXTS.endScreen.victory : TEXTS.endScreen.defeat);
  }

  /**
   * No celular não há R, N, Enter nem Esc: a tela de derrota/vitória ganha
   * botões. Eles só respondem depois de um instante (para um toque de ataque
   * na hora da morte não escolher nada) e "Novo jogo" pede confirmação.
   */
  private createButtons(): void {
    const texts = TEXTS.endScreen.buttons;
    const specs: Array<{ label: Localized; action: () => void }> = this.victory
      ? [
          { label: texts.keepExploring, action: () => this.actions.keepExploring() },
          { label: texts.title, action: () => this.actions.goToTitle() },
        ]
      : [
          { label: texts.checkpoint, action: () => this.actions.returnToCheckpoint() },
          { label: texts.newGame, action: () => this.confirmNewGame() },
          { label: texts.title, action: () => this.actions.goToTitle() },
        ];

    // O texto passa a ser só o título (as linhas com teclas somem).
    this.message?.setText(this.getMessage().split("\n\n").slice(0, this.victory ? 2 : 1).join("\n\n"));

    this.buttons = specs.map(({ label, action }) => {
      const box = this.scene.add
        .rectangle(0, 0, 300, 44, 0x111710, 0.92)
        .setStrokeStyle(2, 0xc2a76b, 0.9)
        .setScrollFactor(0)
        .setInteractive();
      const text = this.scene.add
        .text(0, 0, translate(label), {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(16),
          fontStyle: "bold",
          color: "#f0dfac",
          align: "center",
          wordWrap: { width: 280 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0);
      const button = this.scene.add
        .container(0, 0, [box, text])
        .setScrollFactor(0)
        .setDepth(5002)
        .setData("label", label)
        .setData("text", text);

      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        // Ainda "esquentando": ignora o toque.
        if (!this.overlay || this.scene.time.now - this.shownAt < 700) {
          return;
        }

        box.setFillStyle(0xc2a76b, 0.5);
        this.scene.time.delayedCall(120, () => box.active && box.setFillStyle(0x111710, 0.92));
        action();
      });

      return button;
    });

    this.layoutButtons();
  }

  /** "Novo jogo" apaga o save: pede um segundo toque em até 3 segundos. */
  private confirmNewGame(): void {
    const now = this.scene.time.now;

    if (now - this.newGameArmedAt <= 3000 && this.newGameArmedAt > 0) {
      this.actions.startNewGame();
      return;
    }

    this.newGameArmedAt = now;

    const button = this.buttons[1];
    const text = button?.getData("text") as Phaser.GameObjects.Text | undefined;

    text?.setText(translate(TEXTS.endScreen.buttons.newGameConfirm)).setColor("#ff9a8a");
    this.scene.time.delayedCall(3000, () => {
      if (text?.active) {
        text.setText(translate(TEXTS.endScreen.buttons.newGame)).setColor("#f0dfac");
      }
    });
  }

  /** Título no alto e os botões empilhados embaixo dele. */
  private layoutButtons(): void {
    if (this.buttons.length === 0) {
      return;
    }

    const { width, height } = this.scene.scale;
    const gap = 54;
    const total = (this.buttons.length - 1) * gap;
    const bottom = height - 40;

    this.message?.setPosition(width / 2, Math.max(70, bottom - total - 90));
    this.buttons.forEach((button, index) => {
      button.setPosition(width / 2, bottom - total + index * gap);
    });
  }
}
