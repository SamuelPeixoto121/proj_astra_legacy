// Tela inicial: título, menu (Continuar / Novo Jogo+ / Arena / Novo jogo /
// Idioma / Conquistas) e fundo animado. "Novo Jogo+" só aparece com o save
// zerado (Ignis derrotado); "Arena", depois de zerar o jogo uma vez. É a primeira cena do jogo. "Idioma" e "Conquistas"
// abrem painéis por cima.
//
// Teclado: ↑ ↓ (ou W S) escolhem, Enter (ou E, J, Espaço) confirma,
// Esc fecha o painel aberto, L abre o painel de idioma, M liga/desliga o som.
// Mouse também funciona (ver ui/Menu.ts).

import Phaser from "phaser";
import { AREA_FADE_TIME } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import { LANGUAGE_CHANGED_EVENT } from "../i18n/page";
import { audio } from "../audio/engine";
import { clearSave, loadGame } from "../systems/saveGame";
import {
  loadProgress,
  progress,
  resetProgress,
  startNewGamePlus,
} from "../systems/progress";
import { Menu, type MenuOption } from "../ui/Menu";
import { createTitleBackdrop, type TitleBackdrop } from "../ui/titleBackdrop";
import { OptionsPanel } from "../ui/OptionsPanel";
import {
  fontPx,
  getTextScale,
  saveLanguagePreference,
} from "../systems/preferences";
import { AchievementsPanel } from "../ui/AchievementsPanel";
import {
  AREA_SCENE_KEYS,
  TITLE_SCENE_KEY,
  startArena,
  startFromSave,
} from "./areas";
import { isAchievementUnlocked } from "../systems/achievements";
import { endArenaRun } from "../systems/arena";
import { isShortcut } from "../utils/keys";
import {
  createPixelAnimations,
  preloadPixelSprites,
} from "../sprites/pixelSprites";

const COLOR_WARNING = "#ff9aa8";

/**
 * Medidas do bloco título + menu (o conjunto é centralizado na tela).
 * - optionSpacing: distância entre as opções do menu;
 * - headerHeight: altura do título (+ ornamento e subtítulo no normal);
 * - gap: espaço entre o título e o painel do menu;
 * - panelPadding: margem interna do painel do menu;
 * - footer: espaço reservado para a dica no rodapé;
 * - logoSize: tamanho da fonte do título;
 * - details: mostra o ornamento e o subtítulo.
 * O compacto vale para telas baixas (celular deitado tem ~360 px).
 */
const LAYOUTS = {
  normal: {
    optionSpacing: 42,
    headerHeight: 150,
    gap: 26,
    panelPadding: 22,
    footer: 56,
    logoSize: 68,
    details: true,
  },
  compact: {
    optionSpacing: 34,
    headerHeight: 60,
    gap: 10,
    panelPadding: 12,
    footer: 34,
    logoSize: 40,
    details: false,
  },
} as const;

/** Abaixo desta altura (px), a tela inicial usa o layout compacto. */
const COMPACT_HEIGHT = 480;

type TitleLayout = (typeof LAYOUTS)[keyof typeof LAYOUTS];

export class TitleScene extends Phaser.Scene {
  private menu!: Menu;
  private optionsPanel!: OptionsPanel;
  private achievementsPanel!: AchievementsPanel;
  private hasSave = false;
  /**
   * Opção esperando o segundo Enter (confirmação), ou null. "Novo jogo" pede
   * confirmação com um save existente; "Novo Jogo+" sempre pede.
   */
  private confirming: "newGame" | "newGamePlus" | null = null;
  /** Volta do Novo Jogo+ que pode começar (0 = jogo ainda não zerado). */
  private nextNewGamePlus = 0;
  /** true = o jogo já foi zerado uma vez (libera a Arena). */
  private arenaUnlocked = false;
  /** Posição de "Opções" no menu (para voltar a ela). */
  private optionsIndex = 0;
  /** Posição de "Conquistas" no menu. */
  private achievementsIndex = 0;
  private leaving = false;

  private backdrop!: TitleBackdrop;
  private logo!: Phaser.GameObjects.Text;
  private ornament!: Phaser.GameObjects.Graphics;
  private subtitle!: Phaser.GameObjects.Text;
  private menuPanel!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  /** Medidas em uso (normal ou compacto, escolhido em layout). */
  private metrics: TitleLayout = LAYOUTS.normal;
  /** Topo do painel do menu (calculado em layout). */
  private panelTop = 0;
  /** Opções do menu principal (o menu fica vazio com um painel aberto). */
  private mainOptionCount = 1;
  /** O que o painel desenhou por último (redesenha só quando muda). */
  private panelState = "";

  private keys!: {
    back: Phaser.Input.Keyboard.Key;
    language: Phaser.Input.Keyboard.Key;
    mute: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super(TITLE_SCENE_KEY);
  }

  /** Carrega os sprites em pixel art (a tela inicial é a primeira cena). */
  preload(): void {
    preloadPixelSprites(this);
  }

  create(): void {
    // As animações valem para o jogo todo; só são criadas na primeira vez.
    createPixelAnimations(this);

    this.confirming = null;
    this.leaving = false;

    // Voltando da Arena: o progresso volta a ser o do save.
    endArenaRun();

    const save = loadGame();

    this.hasSave = save !== null;
    this.nextNewGamePlus =
      save?.questStage === "complete" ? save.newGamePlus + 1 : 0;
    this.arenaUnlocked =
      save?.questStage === "complete" || isAchievementUnlocked("legend");

    // A música da floresta já toca no menu e continua no jogo novo.
    audio.setDrums(false);
    audio.setMusic("forest");

    this.cameras.main.setBackgroundColor("#05070f");

    this.backdrop = createTitleBackdrop(this);
    this.createTexts();
    this.createInput();

    // O painel vem antes do menu, para as opções ficarem por cima dele.
    this.menuPanel = this.add.graphics();
    this.menu = new Menu(this, LAYOUTS.normal.optionSpacing);
    this.menu.onSelectionChange = () => {
      this.confirming = null;
    };
    this.optionsPanel = new OptionsPanel(this);
    this.achievementsPanel = new AchievementsPanel(this);

    this.showMainMenu(0);
    this.layout();
    this.refreshTexts();

    this.scale.on("resize", this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.layout, this);
    });

    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Visual
  // ---------------------------------------------------------------------------

  private createTexts(): void {
    this.logo = this.add
      .text(0, 0, "ASTRA LEGACY", {
        fontFamily: "Georgia, serif",
        fontSize: "68px",
        fontStyle: "bold",
        color: "#f0dfac",
        stroke: "#140d05",
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, "#000000", 14, true, true);

    // Linha dourada com um losango no meio, entre o título e o subtítulo.
    this.ornament = this.add.graphics();
    this.ornament.lineStyle(1, 0xc2a76b, 0.8);
    this.ornament.lineBetween(-150, 0, -14, 0);
    this.ornament.lineBetween(14, 0, 150, 0);
    this.ornament.fillStyle(0xf0d28a, 1);
    this.ornament.fillPoints(
      [
        new Phaser.Math.Vector2(0, -6),
        new Phaser.Math.Vector2(7, 0),
        new Phaser.Math.Vector2(0, 6),
        new Phaser.Math.Vector2(-7, 0),
      ],
      true,
    );

    this.subtitle = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "18px",
        fontStyle: "italic",
        color: "#c8d6b0",
      })
      .setOrigin(0.5)
      .setShadow(0, 2, "#000000", 6, false, true);

    this.hint = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "14px",
        color: "#8f9a86",
      })
      .setOrigin(0.5)
      .setShadow(0, 1, "#000000", 4, false, true);
  }

  /**
   * Tamanho do título. O jogo usa pixelArt (sem suavização): diminuir com
   * setScale deixaria as letras quebradas, então muda a fonte e refaz o
   * degradê dourado (claro em cima, mais quente embaixo) na altura nova.
   */
  private setLogoSize(fontSize: number): void {
    this.logo.setFontSize(`${fontSize}px`);

    const gradient = this.logo.context.createLinearGradient(0, 0, 0, this.logo.height);
    gradient.addColorStop(0, "#fff6d2");
    gradient.addColorStop(0.55, "#f0d28a");
    gradient.addColorStop(1, "#c98f3c");
    this.logo.setFill(gradient);
  }

  /**
   * Posiciona tudo conforme o tamanho da tela e o número de opções: o bloco
   * título + menu fica centralizado e nunca invade o rodapé.
   */
  private layout(): void {
    const { width, height } = this.scale;
    const centerX = width / 2;
    const compact = height < COMPACT_HEIGHT;
    const metrics = compact ? LAYOUTS.compact : LAYOUTS.normal;

    this.metrics = metrics;
    this.menu.setSpacing(this.getOptionSpacing());

    // No layout normal, o título ainda diminui um pouco em telas médias.
    const logoScale = compact ? 1 : Phaser.Math.Clamp(height / 720, 0.7, 1);
    const headerHeight = Math.round(metrics.headerHeight * logoScale);
    const panelHeight = this.getPanelHeight();
    const blockHeight = headerHeight + metrics.gap + panelHeight;
    const top = Math.max(8, (height - metrics.footer - blockHeight) / 2);
    const logoY = Math.round(top + (compact ? headerHeight / 2 : 48 * logoScale));

    this.setLogoSize(Math.round(metrics.logoSize * logoScale));
    this.logo.setPosition(Math.round(centerX), logoY);
    this.ornament.setPosition(Math.round(centerX), Math.round(logoY + 58 * logoScale));
    this.subtitle.setPosition(Math.round(centerX), Math.round(logoY + 86 * logoScale));
    this.setHeaderVisible(!this.achievementsPanel.isOpen && !this.optionsPanel.isOpen);

    this.panelTop = Math.round(top + headerHeight + metrics.gap);
    this.menu.setPosition(
      centerX,
      this.panelTop + metrics.panelPadding + Math.round(15 * getTextScale()),
    );
    this.panelState = "";
    this.drawMenuPanel();

    this.optionsPanel.setPosition(centerX, height / 2);
    this.achievementsPanel.layout();

    this.hint.setPosition(centerX, height - Math.round(metrics.footer / 2));
    this.backdrop.layout(width, height, logoY);
  }

  /** Painel escuro com borda dourada atrás das opções (acompanha a maior). */
  private drawMenuPanel(): void {
    const panelOpen = this.optionsPanel.isOpen || this.achievementsPanel.isOpen;
    const options = this.menu.optionCount;
    const width = Math.min(
      this.scale.width - 32,
      Math.max(340, Math.ceil(this.menu.widestLabelWidth) + 70),
    );

    // Chamado a cada quadro: só redesenha se algo mudou (a opção escolhida
    // ganha ◆ ◆ e as confirmações são mais longas).
    const state = `${panelOpen}|${options}|${width}`;

    if (state === this.panelState) {
      return;
    }

    this.panelState = state;
    this.menuPanel.clear();

    if (panelOpen || options === 0) {
      return;
    }

    const height = this.getPanelHeight();
    const x = (this.scale.width - width) / 2;
    const y = this.panelTop;

    this.menuPanel.fillStyle(0x070c09, 0.72);
    this.menuPanel.fillRoundedRect(x, y, width, height, 14);
    this.menuPanel.lineStyle(1.5, 0xc2a76b, 0.55);
    this.menuPanel.strokeRoundedRect(x, y, width, height, 14);

    // Losangos dourados no meio das bordas de cima e de baixo.
    for (const edgeY of [y, y + height]) {
      this.menuPanel.fillStyle(0xf0d28a, 0.9);
      this.menuPanel.fillPoints(
        [
          new Phaser.Math.Vector2(this.scale.width / 2, edgeY - 6),
          new Phaser.Math.Vector2(this.scale.width / 2 + 6, edgeY),
          new Phaser.Math.Vector2(this.scale.width / 2, edgeY + 6),
          new Phaser.Math.Vector2(this.scale.width / 2 - 6, edgeY),
        ],
        true,
      );
    }
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  private refreshTexts(): void {
    this.subtitle.setText(this.t(TEXTS.page.subtitle)).setFontSize(fontPx(18));
    this.hint.setFontSize(fontPx(14));

    const hint =
      this.optionsPanel.isOpen || this.achievementsPanel.isOpen
      ? TEXTS.title.panelHint
      : TEXTS.title.hint;
    const sound = audio.isMuted() ? TEXTS.title.soundOff : TEXTS.title.soundOn;

    this.hint.setText(`${this.t(hint)}   •   ${this.t(sound)}`);
    this.menu.refresh();

    // A página HTML ao redor do jogo acompanha o idioma.
    this.game.events.emit(LANGUAGE_CHANGED_EVENT, progress.language);
  }

  // ---------------------------------------------------------------------------
  // Menu
  // ---------------------------------------------------------------------------

  private showMainMenu(selected: number): void {
    const options: MenuOption[] = [];

    if (this.hasSave) {
      options.push({
        label: () => this.t(TEXTS.title.continue),
        onSelect: () => this.leave(() => startFromSave(this)),
      });
    }

    if (this.nextNewGamePlus > 0) {
      options.push({
        label: () =>
          this.t(
            this.confirming === "newGamePlus"
              ? TEXTS.title.confirmNewGamePlus
              : TEXTS.title.newGamePlus(this.nextNewGamePlus),
          ),
        color: () =>
          this.confirming === "newGamePlus" ? COLOR_WARNING : "#ffd36b",
        onSelect: () => this.selectNewGamePlus(),
      });
    }

    if (this.arenaUnlocked) {
      options.push({
        label: () => this.t(TEXTS.arena.menu),
        color: () => "#ffb37a",
        onSelect: () => this.leave(() => startArena(this)),
      });
    }

    options.push(
      {
        label: () =>
          this.t(
            this.confirming === "newGame"
              ? TEXTS.title.confirmNewGame
              : TEXTS.title.newGame,
          ),
        color: () =>
          this.confirming === "newGame" ? COLOR_WARNING : undefined,
        onSelect: () => this.selectNewGame(),
      },
      {
        label: () => this.t(TEXTS.options.menu),
        onSelect: () => this.openOptionsPanel(),
      },
      {
        label: () => this.t(TEXTS.achievements.menu),
        onSelect: () => this.openAchievementsPanel(),
      },
    );

    this.mainOptionCount = options.length;
    this.optionsIndex = options.length - 2;
    this.achievementsIndex = options.length - 1;
    this.confirming = null;
    this.menu.setOptions(options, selected);
  }

  /** Novo Jogo+: confirma, carrega o save zerado e recomeça mais forte. */
  private selectNewGamePlus(): void {
    if (this.confirming !== "newGamePlus") {
      this.confirming = "newGamePlus";
      audio.play("warning");
      this.menu.refresh();
      return;
    }

    this.leave(() => {
      if (loadProgress()) {
        startNewGamePlus();
      }

      this.scene.start(AREA_SCENE_KEYS.forest);
    });
  }

  private selectNewGame(): void {
    // Com um save existente, pede confirmação antes de apagar.
    if (this.hasSave && this.confirming !== "newGame") {
      this.confirming = "newGame";
      audio.play("warning");
      this.menu.refresh();
      return;
    }

    this.leave(() => {
      clearSave();
      resetProgress();
      this.scene.start(AREA_SCENE_KEYS.forest);
    });
  }

  private openOptionsPanel(): void {
    this.menu.setOptions([]);
    // O painel fica no meio da tela: o título sai da frente.
    this.setHeaderVisible(false);

    this.optionsPanel.open(
      () => {
        // Volta ao menu com "Opções" selecionado (e a fonte nova, se mudou).
        this.setHeaderVisible(true);
        this.showMainMenu(this.optionsIndex);
        this.refreshTexts();
        this.layout();
      },
      () => this.refreshTexts(),
    );

    this.refreshTexts();
  }

  /** L: troca o idioma na hora (como dentro do jogo). */
  private toggleLanguage(): void {
    progress.language = progress.language === "pt" ? "en" : "pt";
    saveLanguagePreference(progress.language);
    audio.play("tick");
    this.refreshTexts();
  }

  private openAchievementsPanel(): void {
    this.menu.setOptions([]);
    // O painel é grande: o título sai da frente enquanto ele está aberto.
    this.setHeaderVisible(false);

    this.achievementsPanel.open(() => {
      this.setHeaderVisible(true);
      this.showMainMenu(this.achievementsIndex);
      this.refreshTexts();
    });

    this.refreshTexts();
  }

  /** Mostra ou esconde o título, o ornamento e o subtítulo. */
  private setHeaderVisible(visible: boolean): void {
    // No layout compacto não há espaço para o ornamento e o subtítulo.
    const details = visible && this.metrics.details;

    this.logo.setVisible(visible);
    this.ornament.setVisible(details);
    this.subtitle.setVisible(details);
  }

  /** Altura do painel do menu principal (opções + margens). */
  private getPanelHeight(): number {
    const lineHeight = Math.round(30 * getTextScale());

    return (
      (this.mainOptionCount - 1) * this.getOptionSpacing() +
      lineHeight +
      this.metrics.panelPadding * 2
    );
  }

  /** Distância entre as opções (cresce com "Texto: grande"). */
  private getOptionSpacing(): number {
    return Math.round(this.metrics.optionSpacing * getTextScale());
  }

  /** Escurece a tela e então executa `next` (abrir o jogo). */
  private leave(next: () => void): void {
    this.leaving = true;
    this.menu.enabled = false;
    audio.play("shrine");

    this.cameras.main.fadeOut(AREA_FADE_TIME * 2, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      next,
    );
  }

  // ---------------------------------------------------------------------------
  // Teclado
  // ---------------------------------------------------------------------------

  private createInput(): void {
    if (!this.input.keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    const { KeyCodes } = Phaser.Input.Keyboard;

    this.keys = {
      back: this.input.keyboard.addKey(KeyCodes.ESC),
      language: this.input.keyboard.addKey(KeyCodes.L),
      mute: this.input.keyboard.addKey(KeyCodes.M),
    };
  }

  update(): void {
    if (this.leaving) {
      return;
    }

    this.drawMenuPanel();

    const { JustDown } = Phaser.Input.Keyboard;

    if (this.optionsPanel.isOpen) {
      if (JustDown(this.keys.back)) {
        this.optionsPanel.close();
      } else {
        this.optionsPanel.update();
      }
    } else if (this.achievementsPanel.isOpen) {
      if (JustDown(this.keys.back)) {
        this.achievementsPanel.close();
      } else {
        this.achievementsPanel.update();
      }
    } else {
      if (JustDown(this.keys.language) && !isShortcut(this.keys.language)) {
        this.toggleLanguage();
      } else {
        this.menu.update();
      }
    }

    if (JustDown(this.keys.mute) && !isShortcut(this.keys.mute)) {
      audio.toggleMute();
      this.refreshTexts();
    }
  }
}
