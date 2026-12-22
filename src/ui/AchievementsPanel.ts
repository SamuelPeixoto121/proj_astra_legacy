// Painel "Conquistas" (usado na tela inicial e no menu de pausa): a lista
// de todas as conquistas, com as desbloqueadas em dourado (◆) e as que
// faltam em cinza (◇). "Espelho" mostra quantos projéteis faltam.
// Em telas pequenas o painel diminui para caber. O jogo usa pixelArt (sem
// suavização), então o texto NÃO é encolhido com setScale (as letras
// ficariam quebradas): o tamanho da fonte e as posições é que diminuem.

import type Phaser from "phaser";
import { ACHIEVEMENT_GOALS } from "../config";
import { TEXTS } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import { getTextScale } from "../systems/preferences";
import {
  ACHIEVEMENT_IDS,
  countUnlockedAchievements,
  getDeflectCount,
  isAchievementUnlocked,
  type AchievementId,
} from "../systems/achievements";
import { Menu } from "./Menu";

// Medidas no tamanho normal (fator 1); layout() multiplica pelo fator.
const WIDTH = 700;
const ROW_HEIGHT = 34;
const ROWS_TOP = 94;
const HEIGHT = ROWS_TOP + ACHIEVEMENT_IDS.length * ROW_HEIGHT + 70;
const TITLE_Y = 36;
const LEFT = -WIDTH / 2 + 34;
const NAME_X = LEFT + 22;
const DESCRIPTION_X = LEFT + 210;
const FONT = { title: 24, icon: 18, row: 16 } as const;

const COLOR_UNLOCKED = "#ffd36b";
const COLOR_LOCKED = "#7f897a";
const COLOR_DESCRIPTION = "#e9dfbf";

interface Row {
  id: AchievementId;
  icon: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  description: Phaser.GameObjects.Text;
}

export class AchievementsPanel {
  isOpen = false;

  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly rows: Row[];
  private readonly menu: Menu;
  private onClose?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // Caixa e linha dourada são desenhadas em layout() (dependem do tamanho).
    this.box = scene.add.graphics();

    this.title = scene.add
      .text(LEFT, TITLE_Y, "", {
        fontFamily: "Georgia, serif",
        fontSize: `${FONT.title}px`,
        fontStyle: "bold",
        color: "#f0dfac",
        stroke: "#140d05",
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5)
      .setShadow(0, 3, "#000000", 8, true, true);

    // Posições e tamanhos de fonte são definidos em layout().
    this.rows = ACHIEVEMENT_IDS.map((id) => {
      const style = { fontFamily: "Georgia, serif" };

      return {
        id,
        icon: scene.add.text(0, 0, "", style).setOrigin(0.5),
        name: scene.add
          .text(0, 0, "", { ...style, fontStyle: "bold" })
          .setOrigin(0, 0.5),
        description: scene.add.text(0, 0, "", style).setOrigin(0, 0.5),
      };
    });

    this.container = scene.add
      .container(0, 0, [
        this.box,
        this.title,
        ...this.rows.flatMap((row) => [row.icon, row.name, row.description]),
      ])
      .setVisible(false);

    // Criado depois da caixa para a opção "Voltar" ficar por cima dela.
    this.menu = new Menu(scene, 40, { align: "left", fontSize: 22 });
  }

  /** Abre o painel. `onClose` é chamado ao fechar. */
  open(onClose: () => void): void {
    this.isOpen = true;
    this.onClose = onClose;

    this.refresh();
    this.container.setVisible(true);

    audio.play("tick");

    this.menu.setOptions([
      {
        label: () => TEXTS.title.back[progress.language],
        onSelect: () => this.close(),
      },
    ]);

    this.layout();
  }

  close(): void {
    if (!this.isOpen) {
      return;
    }

    this.isOpen = false;
    this.container.setVisible(false);
    this.menu.setOptions([]);

    audio.play("tick");
    this.onClose?.();
  }

  /** Centraliza na tela (e diminui se a tela for pequena). */
  layout(): void {
    const { width, height } = this.scene.scale;
    // "Texto: grande" aumenta o painel todo; a tela é o limite.
    const factor = Math.min(
      getTextScale(),
      (width - 32) / WIDTH,
      (height - 70) / HEIGHT,
    );
    const at = (value: number) => Math.round(value * factor);
    // Tela baixa e larga (celular deitado): as letras param em 11 px, então a
    // largura encolhe menos que a altura, para o texto não vazar da caixa.
    const factorX = Math.max(factor, Math.min(1, (width - 32) / WIDTH));
    const atX = (value: number) => Math.round(value * factorX);
    const font = (size: number) => `${Math.max(11, at(size))}px`;
    const top = Math.max(10, Math.round((height - HEIGHT * factor) / 2 - 20));

    this.container.setPosition(Math.round(width / 2), top);
    this.title
      .setPosition(atX(LEFT), at(TITLE_Y))
      .setFontSize(font(FONT.title + 4));

    // Caixa escura, borda dourada arredondada e uma linha que some para a direita.
    this.box.clear();
    this.box.fillStyle(0x0c1511, 0.95);
    this.box.fillRoundedRect(-atX(WIDTH) / 2, 0, atX(WIDTH), at(HEIGHT), 10);
    this.box.lineStyle(2, 0xb8924a, 1);
    this.box.strokeRoundedRect(-atX(WIDTH) / 2, 0, atX(WIDTH), at(HEIGHT), 10);

    const ruleWidth = atX(WIDTH - 68);
    const steps = 24;

    for (let i = 0; i < steps; i++) {
      this.box.fillStyle(0xd4a84e, 1 - i / steps);
      this.box.fillRect(
        atX(LEFT) + (ruleWidth / steps) * i,
        at(TITLE_Y + 24),
        Math.ceil(ruleWidth / steps) + 1,
        2,
      );
    }

    this.rows.forEach((row, index) => {
      const y = at(ROWS_TOP + index * ROW_HEIGHT);

      row.icon.setPosition(atX(LEFT), y).setFontSize(font(FONT.icon));
      row.name.setPosition(atX(NAME_X), y).setFontSize(font(FONT.row));
      row.description.setPosition(atX(DESCRIPTION_X), y).setFontSize(font(FONT.row));
    });

    this.menu.setFontSize(Math.max(14, at(22)));
    this.menu.setSpacing(at(40));
    this.menu.setPosition(Math.round(width / 2) + atX(LEFT) - 12, top + at(HEIGHT - 34));
  }

  update(): void {
    if (this.isOpen) {
      this.menu.update();
    }
  }

  /** Atualiza textos e cores (idioma atual e o que já foi desbloqueado). */
  private refresh(): void {
    const language = progress.language;
    const list = TEXTS.achievements.list;

    this.title.setText(
      TEXTS.achievements.title(
        countUnlockedAchievements(),
        ACHIEVEMENT_IDS.length,
      )[language],
    );

    for (const row of this.rows) {
      const unlocked = isAchievementUnlocked(row.id);
      let description = list[row.id].description[language];

      if (row.id === "mirror" && !unlocked) {
        description += `  ${TEXTS.achievements.progress(getDeflectCount(), ACHIEVEMENT_GOALS.deflects)}`;
      }

      row.icon
        .setText(unlocked ? "◆" : "◇")
        .setColor(unlocked ? COLOR_UNLOCKED : COLOR_LOCKED);
      row.name
        .setText(list[row.id].name[language])
        .setColor(unlocked ? COLOR_UNLOCKED : COLOR_LOCKED);
      row.description
        .setText(description)
        .setColor(unlocked ? COLOR_DESCRIPTION : COLOR_LOCKED);
    }
  }
}
