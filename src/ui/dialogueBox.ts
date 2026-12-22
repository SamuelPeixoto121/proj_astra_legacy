// Caixa de diálogo no pé da tela: nome de quem fala, texto e a dica para
// continuar. A cena só abre, avança e pergunta se está aberta.

import type Phaser from "phaser";
import { audio } from "../audio/engine";
import { TEXTS } from "../i18n/texts";
import { fontPx, getTextScale } from "../systems/preferences";
import { progress } from "../systems/progress";
import { isTouchMode } from "./touchControls";

/** Conteúdo de um diálogo. É uma função para poder ser traduzido na hora. */
export type DialogueSource = () => { name: string; lines: string[] };

/** Toques logo depois de abrir não contam (ms): o dedo ainda pode estar lutando. */
const TAP_DELAY = 300;

export class DialogueBox {
  private readonly panel: Phaser.GameObjects.Rectangle;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly bodyText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;

  private source?: DialogueSource;
  private onClose?: () => void;
  private lines: string[] = [];
  private index = 0;
  private openedAt = 0;
  private tapped = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = scene.add
      .rectangle(
        20,
        scene.scale.height - 155,
        scene.scale.width - 40,
        135,
        0x111710,
        0.96,
      )
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setStrokeStyle(2, 0xc2a76b, 0.95)
      .setDepth(6000)
      .setVisible(false);

    this.nameText = scene.add
      .text(40, scene.scale.height - 140, "", {
        fontFamily: "Georgia, serif",
        fontSize: "17px",
        color: "#f0dfac",
        fontStyle: "bold",
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);

    this.bodyText = scene.add
      .text(40, scene.scale.height - 108, "", {
        fontFamily: "Georgia, serif",
        fontSize: "16px",
        color: "#e9dfbf",
        wordWrap: {
          width: Math.max(300, scene.scale.width - 100),
        },
        lineSpacing: 5,
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);

    this.hintText = scene.add
      .text(scene.scale.width - 245, scene.scale.height - 43, "", {
        fontFamily: "Georgia, serif",
        fontSize: "12px",
        color: "#c2a76b",
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);
  }

  get isOpen(): boolean {
    return this.source !== undefined;
  }

  open(source: DialogueSource, onClose?: () => void): void {
    const { name, lines } = source();

    this.source = source;
    this.onClose = onClose;
    this.lines = lines;
    this.index = 0;
    this.tapped = false;
    this.openedAt = this.scene.time.now;

    audio.play("tick");

    this.nameText.setText(name);
    this.setVisible(true);
    this.showCurrentLine();
  }

  /** Próxima fala; depois da última, fecha. */
  advance(): void {
    this.index += 1;
    audio.play("tick");

    if (this.index < this.lines.length) {
      this.showCurrentLine();
      return;
    }

    this.close();
  }

  /** Toque na tela com o diálogo aberto (vale como a tecla E). */
  tap(): void {
    if (this.isOpen && isTouchMode() && this.scene.time.now - this.openedAt > TAP_DELAY) {
      this.tapped = true;
    }
  }

  /** true se houve um toque desde a última pergunta. */
  consumeTap(): boolean {
    const { tapped } = this;

    this.tapped = false;

    return tapped;
  }

  /** O idioma mudou: refaz o texto que está na tela. */
  refreshLanguage(): void {
    if (!this.source) {
      return;
    }

    const { name, lines } = this.source();

    this.nameText.setText(name);
    this.lines = lines;
    this.index = Math.min(this.index, lines.length - 1);
    this.showCurrentLine();
  }

  /** Aplica o tamanho do texto escolhido no painel Opções. */
  applyTextSize(): void {
    this.nameText.setFontSize(fontPx(17));
    this.bodyText.setFontSize(fontPx(16));
    this.hintText.setFontSize(fontPx(12));
  }

  /** Posição no pé da tela (o painel fica mais alto com o texto grande). */
  place(): void {
    const { width, height } = this.scene.scale;
    const scale = getTextScale();
    const panelHeight = Math.round(135 * scale);
    const top = height - 20 - panelHeight;

    this.panel.setPosition(20, top).setSize(width - 40, panelHeight);
    this.nameText.setPosition(40, top + Math.round(15 * scale));
    this.bodyText
      .setPosition(40, top + Math.round(47 * scale))
      .setWordWrapWidth(Math.max(300, width - 100));
    this.hintText
      .setOrigin(1, 0)
      .setPosition(width - 40, top + panelHeight - Math.round(23 * scale));
  }

  private showCurrentLine(): void {
    const hint = isTouchMode() ? TEXTS.touch.tapToContinue : TEXTS.hints.continue;

    this.bodyText.setText(this.lines[this.index] ?? "");
    this.hintText.setText(hint[progress.language]);
  }

  private close(): void {
    const { onClose } = this;

    this.source = undefined;
    this.onClose = undefined;
    this.setVisible(false);

    onClose?.();
  }

  private setVisible(visible: boolean): void {
    this.panel.setVisible(visible);
    this.nameText.setVisible(visible);
    this.bodyText.setVisible(visible);
    this.hintText.setVisible(visible);
  }
}
