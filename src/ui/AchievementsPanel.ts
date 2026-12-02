// Painel "Conquistas" (usado na tela inicial e no menu de pausa): a lista
// de todas as conquistas, com as desbloqueadas em dourado (◆) e as que
// faltam em cinza (◇). "Espelho" mostra quantos projéteis faltam.
// Em telas pequenas o painel inteiro diminui para caber.

import type Phaser from "phaser";
import { ACHIEVEMENT_GOALS } from "../config";
import { TEXTS } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import {
  ACHIEVEMENT_IDS,
  countUnlockedAchievements,
  getDeflectCount,
  isAchievementUnlocked,
  type AchievementId,
} from "../systems/achievements";
import { Menu } from "./Menu";

const WIDTH = 700;
const ROW_HEIGHT = 34;
const ROWS_TOP = 78;
const HEIGHT = ROWS_TOP + ACHIEVEMENT_IDS.length * ROW_HEIGHT + 70;

const COLOR_UNLOCKED = "#ffd36b";
const COLOR_LOCKED = "#6f7868";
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
  private readonly title: Phaser.GameObjects.Text;
  private readonly rows: Row[];
  private readonly menu: Menu;
  private onClose?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    const box = scene.add
      .rectangle(0, 0, WIDTH, HEIGHT, 0x111710, 0.97)
      .setOrigin(0.5, 0)
      .setStrokeStyle(2, 0xc2a76b, 0.95);

    this.title = scene.add
      .text(0, 36, "", {
        fontFamily: "Georgia, serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#f0dfac",
      })
      .setOrigin(0.5);

    const left = -WIDTH / 2 + 34;

    this.rows = ACHIEVEMENT_IDS.map((id, index) => {
      const y = ROWS_TOP + index * ROW_HEIGHT;
      const style = { fontFamily: "Georgia, serif", fontSize: "16px" };

      return {
        id,
        icon: scene.add.text(left, y, "", { ...style, fontSize: "18px" }).setOrigin(0.5),
        name: scene.add
          .text(left + 22, y, "", { ...style, fontStyle: "bold" })
          .setOrigin(0, 0.5),
        description: scene.add.text(left + 210, y, "", style).setOrigin(0, 0.5),
      };
    });

    this.container = scene.add
      .container(0, 0, [
        box,
        this.title,
        ...this.rows.flatMap((row) => [row.icon, row.name, row.description]),
      ])
      .setVisible(false);

    // Criado depois da caixa para a opção "Voltar" ficar por cima dela.
    this.menu = new Menu(scene);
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
    const scale = Math.min(1, (width - 32) / WIDTH, (height - 70) / HEIGHT);
    const top = Math.max(10, (height - HEIGHT * scale) / 2 - 20);

    this.container.setPosition(width / 2, top).setScale(scale);
    this.menu.setPosition(width / 2, top + (HEIGHT - 36) * scale);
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
