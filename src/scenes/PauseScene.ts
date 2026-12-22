// Menu de pausa: abre por cima da área com Esc. A área fica pausada pelo
// próprio Phaser (física, animações e ataques agendados congelam).
// Mostra a missão atual num quadro embaixo do título (ela não fica na tela
// durante o jogo).
// Opções: Continuar / Opções (idioma, som, texto, daltônico) / Conquistas /
// Tela inicial.
// Esc também continua.

import Phaser from "phaser";
import { AREA_FADE_TIME } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import { LANGUAGE_CHANGED_EVENT } from "../i18n/page";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import { isArenaActive } from "../systems/arena";
import { Menu } from "../ui/Menu";
import { isTouchMode } from "../ui/touchControls";
import { OptionsPanel } from "../ui/OptionsPanel";
import { fontPx } from "../systems/preferences";
import { AchievementsPanel } from "../ui/AchievementsPanel";
import { PAUSE_SCENE_KEY, TITLE_SCENE_KEY } from "./areas";

export interface PauseSceneData {
  /** Chave da cena da área que foi pausada. */
  areaKey: string;
  /** Missão atual ("MISSÃO: ...\nobjetivo"), mostrada no menu. */
  quest?: string;
}

/** Posição de "Opções" no menu (para voltar a ela ao fechar o painel). */
const OPTIONS_OPTION_INDEX = 1;
/** Posição de "Conquistas" no menu. */
const ACHIEVEMENTS_OPTION_INDEX = 2;

export class PauseScene extends Phaser.Scene {
  private areaKey = "";
  private leaving = false;

  private overlay!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private questBox!: Phaser.GameObjects.Rectangle;
  private questText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private menu!: Menu;
  private optionsPanel!: OptionsPanel;
  private achievementsPanel!: AchievementsPanel;
  private backKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super(PAUSE_SCENE_KEY);
  }

  create(data: PauseSceneData): void {
    this.areaKey = data.areaKey;
    this.leaving = false;

    this.overlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x05080a, 0.72)
      .setOrigin(0, 0);

    this.title = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "40px",
        fontStyle: "bold",
        color: "#f0dfac",
        stroke: "#0d140f",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.questBox = this.add
      .rectangle(0, 0, 10, 10, 0x111710, 0.92)
      .setStrokeStyle(2, 0xc2a76b, 0.9);

    this.questText = this.add
      .text(0, 0, data.quest ?? "", {
        fontFamily: "Georgia, serif",
        fontSize: "15px",
        color: "#e9dfbf",
        align: "center",
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    this.hint = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "14px",
        color: "#7d8a74",
      })
      .setOrigin(0.5);

    this.menu = new Menu(this);
    this.optionsPanel = new OptionsPanel(this);
    this.achievementsPanel = new AchievementsPanel(this);

    if (!this.input.keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    this.backKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC,
    );

    this.showMainMenu(0);
    this.setQuestVisible(true);
    this.refreshTexts();
    this.layout();

    this.scale.on("resize", this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.layout, this);
    });

    audio.play("tick");
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  private layout(): void {
    const { width, height } = this.scale;
    const centerX = width / 2;
    const boxWidth = Math.min(520, width - 40);

    this.overlay.setSize(width, height);
    this.questText.setWordWrapWidth(boxWidth - 40);

    const boxHeight = this.questText.height + 24;

    if (height >= 460) {
      // Tela alta: título, missão embaixo dele e o menu embaixo da missão.
      const titleY = height * 0.17;
      const questY = titleY + 40 + boxHeight / 2;

      this.title.setPosition(centerX, titleY);
      this.placeQuest(centerX, questY, boxWidth, boxHeight);
      this.menu.setPosition(centerX, Math.max(height * 0.42, questY + boxHeight / 2 + 40));
    } else {
      // Tela baixa (celular deitado): missão à esquerda, menu à direita.
      const columnWidth = Math.min(boxWidth, width / 2 - 40);

      this.questText.setWordWrapWidth(columnWidth - 30);

      this.title.setPosition(centerX, height * 0.13);
      this.placeQuest(width * 0.27, height * 0.52, columnWidth, this.questText.height + 24);
      this.menu.setPosition(width * 0.72, height * 0.3);
    }

    this.optionsPanel.setPosition(centerX, height / 2);
    this.achievementsPanel.layout();
    this.hint.setPosition(centerX, height - 30);
  }

  private refreshTexts(): void {
    this.title.setText(this.t(TEXTS.pause.title)).setFontSize(fontPx(40));
    this.questText.setFontSize(fontPx(15));

    // Fora da Arena, a missão segue o idioma atual (pode mudar em Opções).
    if (!isArenaActive() && this.questText.text !== "") {
      this.questText.setText(this.t(TEXTS.quests[progress.questStage]));
    }
    this.hint.setFontSize(fontPx(14));

    this.hint.setText(
      this.t(
        this.isPanelOpen() ? TEXTS.title.panelHint : TEXTS.pause.hint,
      ),
    );
    // No celular não há teclas para explicar.
    this.hint.setVisible(!isTouchMode());

    this.menu.refresh();

    // A página HTML ao redor do jogo acompanha o idioma.
    this.game.events.emit(LANGUAGE_CHANGED_EVENT, progress.language);
  }

  private showMainMenu(selected: number): void {
    this.menu.setOptions(
      [
        {
          label: () => this.t(TEXTS.pause.resume),
          onSelect: () => this.resumeGame(),
        },
        {
          label: () => this.t(TEXTS.options.menu),
          onSelect: () => this.openOptionsPanel(),
        },
        {
          label: () => this.t(TEXTS.achievements.menu),
          onSelect: () => this.openAchievementsPanel(),
        },
        {
          label: () => this.t(TEXTS.pause.toTitle),
          onSelect: () => this.goToTitle(),
        },
      ],
      selected,
    );
  }

  private openOptionsPanel(): void {
    this.menu.setOptions([]);
    this.title.setVisible(false);
    this.setQuestVisible(false);

    this.optionsPanel.open(
      () => {
        this.title.setVisible(true);
        this.setQuestVisible(true);
        this.showMainMenu(OPTIONS_OPTION_INDEX);
        this.refreshTexts();
        this.layout();
      },
      // Idioma ou tamanho do texto mudou: atualiza esta tela também.
      () => this.refreshTexts(),
    );

    this.refreshTexts();
  }

  private openAchievementsPanel(): void {
    this.menu.setOptions([]);
    this.title.setVisible(false);
    this.setQuestVisible(false);

    this.achievementsPanel.open(() => {
      this.title.setVisible(true);
      this.setQuestVisible(true);
      this.showMainMenu(ACHIEVEMENTS_OPTION_INDEX);
      this.refreshTexts();
    });

    this.refreshTexts();
  }

  private placeQuest(x: number, y: number, boxWidth: number, boxHeight: number): void {
    this.questText.setPosition(x, y);
    this.questBox.setPosition(x, y).setSize(boxWidth, boxHeight).setOrigin(0.5);
  }

  /** O quadro da missão some enquanto Opções ou Conquistas estão abertos. */
  private setQuestVisible(visible: boolean): void {
    const hasQuest = this.questText.text !== "";

    this.questBox.setVisible(visible && hasQuest);
    this.questText.setVisible(visible && hasQuest);
  }

  private isPanelOpen(): boolean {
    return this.optionsPanel.isOpen || this.achievementsPanel.isOpen;
  }

  /** Fecha a pausa e continua o jogo de onde parou. */
  private resumeGame(): void {
    if (this.leaving) {
      return;
    }

    this.leaving = true;
    audio.play("tick");

    this.scene.resume(this.areaKey);
    this.scene.stop();
  }

  /** Encerra a área e abre a tela inicial (o progresso salvo continua lá). */
  private goToTitle(): void {
    if (this.leaving) {
      return;
    }

    this.leaving = true;
    this.menu.enabled = false;
    audio.play("shrine");

    this.cameras.main.fadeOut(AREA_FADE_TIME, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => {
        this.scene.stop(this.areaKey);
        this.scene.start(TITLE_SCENE_KEY);
      },
    );
  }

  update(): void {
    if (this.leaving) {
      return;
    }

    // Esc: fecha o painel aberto ou, no menu, continua o jogo.
    if (Phaser.Input.Keyboard.JustDown(this.backKey)) {
      if (this.optionsPanel.isOpen) {
        this.optionsPanel.close();
      } else if (this.achievementsPanel.isOpen) {
        this.achievementsPanel.close();
      } else {
        this.resumeGame();
      }
      return;
    }

    if (this.optionsPanel.isOpen) {
      this.optionsPanel.update();
    } else if (this.achievementsPanel.isOpen) {
      this.achievementsPanel.update();
    } else {
      this.menu.update();
    }
  }
}
