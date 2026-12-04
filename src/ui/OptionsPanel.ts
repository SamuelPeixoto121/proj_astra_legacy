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
const OPTION_SPACING = 44;
const TITLE_SPACE = 66;
const PADDING = 26;
const MIN_WIDTH = 380;

export class OptionsPanel {
  isOpen = false;

  private readonly scene: Phaser.Scene;
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly menu: Menu;
  private onClose?: () => void;
  private onChange?: () => void;
  private center = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.box = scene.add
      .rectangle(0, 0, MIN_WIDTH, 300, 0x111710, 0.96)
      .setStrokeStyle(2, 0xc2a76b, 0.95)
      .setVisible(false);

    this.title = scene.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontStyle: "bold",
        color: "#f0dfac",
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Criado depois da caixa para as opções ficarem por cima dela.
    this.menu = new Menu(scene);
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

    this.title.setText(t(TEXTS.options.title)).setFontSize(fontPx(22));
    this.menu.setSpacing(Math.round(OPTION_SPACING * getTextScale()));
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
    const scale = getTextScale();
    const count = Math.max(1, this.menu.optionCount);
    const spacing = Math.round(OPTION_SPACING * scale);
    const width = Math.min(
      this.scene.scale.width - 24,
      Math.max(MIN_WIDTH, Math.ceil(this.menu.widestLabelWidth) + 80),
    );
    const height = Math.round(TITLE_SPACE * scale) + (count - 1) * spacing + PADDING * 2;
    const top = Math.round(this.center.y - height / 2);

    this.box.setPosition(this.center.x, this.center.y).setSize(width, height);
    this.title.setPosition(this.center.x, top + Math.round(PADDING + 8 * scale));
    this.menu.setPosition(this.center.x, top + Math.round(TITLE_SPACE * scale) + PADDING);
  }
}
