// Painel "Opções" (tela inicial e menu de pausa): Idioma, Som, Texto
// (normal/grande) e Modo daltônico. Cada opção troca na hora ao ser
// escolhida; as escolhas ficam guardadas no navegador (systems/preferences.ts;
// o som, em audio/engine.ts).
//
// `onChange` avisa a cena quando algo que muda a tela foi trocado (idioma ou
// tamanho do texto), para ela redesenhar os textos dela.

import type Phaser from "phaser";
import { TEXTS } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import {
  fontPx,
  getTextScale,
  getTextSize,
  isColorblindMode,
  saveLanguagePreference,
  setColorblindMode,
  setTextSize,
} from "../systems/preferences";
import { Menu, type MenuOption } from "./Menu";

/** Medidas no texto normal (crescem com o texto grande). */
const OPTION_SPACING = 46;
const OPTION_FONT = 24;
const TITLE_SPACE = 78;
const PADDING = 34;
const MIN_WIDTH = 420;

export class OptionsPanel {
  isOpen = false;

  private readonly scene: Phaser.Scene;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly rule: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly menu: Menu;
  private onClose?: () => void;
  private onChange?: () => void;
  private center = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.box = scene.add.graphics().setVisible(false);
    this.rule = scene.add.graphics().setVisible(false);

    this.title = scene.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontStyle: "bold",
        color: "#f0dfac",
        stroke: "#140d05",
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5)
      .setShadow(0, 3, "#000000", 8, true, true)
      .setVisible(false);

    // Criado depois da caixa para as opções ficarem por cima dela.
    this.menu = new Menu(scene, OPTION_SPACING, {
      align: "left",
      fontSize: OPTION_FONT,
    });
  }

  /**
   * Abre o painel. `onClose` é chamado ao fechar; `onChange`, a cada troca de
   * idioma ou de tamanho do texto.
   */
  open(onClose: () => void, onChange: () => void): void {
    this.isOpen = true;
    this.onClose = onClose;
    this.onChange = onChange;

    this.box.setVisible(true);
    this.rule.setVisible(true);
    this.title.setVisible(true);

    audio.play("tick");
    this.showOptions(0);
  }

  close(): void {
    if (!this.isOpen) {
      return;
    }

    this.isOpen = false;
    this.box.setVisible(false);
    this.rule.setVisible(false);
    this.title.setVisible(false);
    this.menu.setOptions([]);

    audio.play("tick");
    this.onClose?.();
  }

  /** Centro do painel. */
  setPosition(x: number, centerY: number): void {
    this.center = { x, y: centerY };
    this.layout();
  }

  update(): void {
    if (this.isOpen) {
      this.menu.update();
    }
  }

  // ---------------------------------------------------------------------------

  /**
   * Quanto as distâncias crescem: segue o texto grande, mas sem passar da
   * altura da tela (no celular deitado, "Voltar" ficaria fora dela).
   */
  private get sizeFactor(): number {
    const design = TITLE_SPACE + 4 * OPTION_SPACING + 34;

    return Math.min(getTextScale(), (this.scene.scale.height - 12 - PADDING) / design);
  }

  /** (Re)cria as opções: depois de trocar o tamanho do texto, a fonte muda. */
  private showOptions(selected: number): void {
    const t = <T>(text: Record<"pt" | "en", T>): T => text[progress.language];

    const options: MenuOption[] = [
      {
        label: () => t(TEXTS.title.language),
        onSelect: () => {
          progress.language = progress.language === "pt" ? "en" : "pt";
          saveLanguagePreference(progress.language);
          this.changed(0);
        },
      },
      {
        label: () => t(audio.isMuted() ? TEXTS.pause.soundOff : TEXTS.pause.soundOn),
        onSelect: () => {
          audio.toggleMute();
          audio.play("tick");
          this.menu.refresh();
        },
      },
      {
        label: () =>
          t(getTextSize() === "large" ? TEXTS.options.textLarge : TEXTS.options.textNormal),
        onSelect: () => {
          setTextSize(getTextSize() === "large" ? "normal" : "large");
          this.changed(2);
        },
      },
      {
        label: () =>
          t(isColorblindMode() ? TEXTS.options.colorblindOn : TEXTS.options.colorblindOff),
        onSelect: () => {
          setColorblindMode(!isColorblindMode());
          audio.play("tick");
          this.menu.refresh();
        },
      },
      {
        label: () => t(TEXTS.title.back),
        onSelect: () => this.close(),
      },
    ];

    this.title.setText(t(TEXTS.options.title)).setFontSize(fontPx(30));
    this.menu.setSpacing(Math.round(OPTION_SPACING * this.sizeFactor));
    this.menu.setOptions(options, selected);
    this.layout();
  }

  /** Idioma ou texto mudou: avisa a cena e redesenha com a fonte nova. */
  private changed(selected: number): void {
    audio.play("tick");
    this.onChange?.();
    this.showOptions(selected);
  }

  /** Caixa do tamanho das opções (cresce com o texto grande). */
  private layout(): void {
    const scale = this.sizeFactor;
    const count = Math.max(1, this.menu.optionCount);
    const spacing = Math.round(OPTION_SPACING * scale);
    const indent = Math.round(OPTION_FONT * 1.15);
    const width = Math.min(
      this.scene.scale.width - 24,
      Math.max(MIN_WIDTH, Math.ceil(this.menu.widestLabelWidth) + indent + PADDING * 2 + 30),
    );
    const height =
      Math.round(TITLE_SPACE * scale) + (count - 1) * spacing + Math.round(34 * scale) + PADDING;
    const left = Math.round(this.center.x - width / 2);
    const top = Math.round(this.center.y - height / 2);
    const inner = left + PADDING;

    // Caixa escura com borda dourada e cantos arredondados.
    this.box.clear();
    this.box.fillStyle(0x0c1511, 0.94);
    this.box.fillRoundedRect(left, top, width, height, 10);
    this.box.lineStyle(2, 0xb8924a, 1);
    this.box.strokeRoundedRect(left, top, width, height, 10);

    this.title.setPosition(inner, top + Math.round(PADDING + 12 * scale));

    // Linha dourada que some para a direita, embaixo do título.
    const ruleY = top + Math.round(TITLE_SPACE * scale) - 14;
    const ruleWidth = width - PADDING * 2;
    const steps = 24;

    this.rule.clear();

    for (let i = 0; i < steps; i++) {
      this.rule.fillStyle(0xd4a84e, 1 - i / steps);
      this.rule.fillRect(inner + (ruleWidth / steps) * i, ruleY, Math.ceil(ruleWidth / steps) + 1, 2);
    }

    this.menu.setSpacing(spacing);
    this.menu.setColumnWidth(width - PADDING * 2 - indent);
    this.menu.setPosition(
      inner,
      top + Math.round(TITLE_SPACE * scale) + Math.round(14 * scale),
    );
  }
}
