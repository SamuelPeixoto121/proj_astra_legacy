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
import { isTouchMode } from "../ui/touchControls";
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
  PIXEL_SCALE,
  createPixelAnimations,
  preloadPixelSprites,
} from "../sprites/pixelSprites";
import { GLOW_TEXTURE } from "../world/forestLighting";

const COLOR_WARNING = "#ff9aa8";

/**
 * Medidas do bloco título + menu, à esquerda da tela (o resto é a floresta).
 * Em telas normais tudo cresce junto com a altura; o compacto vale para
 * telas baixas (celular deitado tem ~360 px) e não tem cristal nem subtítulo.
 * - logo: tamanho da fonte do título (ele tem 2 linhas);
 * - option / optionSpacing: fonte e distância entre as opções do menu;
 * - gap: espaço entre o título e o menu;
 * - footer: espaço reservado para as dicas no rodapé;
 * - details: mostra o cristal, a linha e o subtítulo.
 */
interface TitleLayout {
  logo: number;
  option: number;
  optionSpacing: number;
  gap: number;
  footer: number;
  details: boolean;
}

/** Abaixo desta altura (px), a tela inicial usa o layout compacto. */
const COMPACT_HEIGHT = 480;

function getMetrics(height: number): TitleLayout {
  if (height < COMPACT_HEIGHT) {
    return { logo: 40, option: 20, optionSpacing: 34, gap: 12, footer: 34, details: false };
  }

  // 740 px de altura é o tamanho "de referência" do desenho.
  const scale = Phaser.Math.Clamp(height / 740, 0.7, 1.15);

  return {
    logo: Math.round(108 * scale),
    option: Math.round(30 * scale),
    optionSpacing: Math.round(50 * scale),
    gap: Math.round(44 * scale),
    footer: 56,
    details: true,
  };
}

/** Margem à esquerda do título e do menu (cresce com a largura da tela). */
function getLeftMargin(width: number): number {
  return Phaser.Math.Clamp(Math.round(width * 0.065), 24, 110);
}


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
  private crystal!: Phaser.GameObjects.Image;
  private crystalGlow!: Phaser.GameObjects.Image;
  private logoTop!: Phaser.GameObjects.Text;
  private logoBottom!: Phaser.GameObjects.Text;
  private rule!: Phaser.GameObjects.Graphics;
  private subtitle!: Phaser.GameObjects.Text;
  /** Medidas em uso (normal ou compacto, escolhido em layout). */
  private metrics: TitleLayout = getMetrics(740);
  /** Opções do menu principal (o menu fica vazio com um painel aberto). */
  private mainOptionCount = 1;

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

    const metrics = getMetrics(this.scale.height);

    this.menu = new Menu(this, metrics.optionSpacing, {
      align: "left",
      fontSize: metrics.option,
    });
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
    // Cristal do altar em cima do título (só a parte de cima do desenho),
    // com um brilho azul atrás.
    this.crystalGlow = this.add
      .image(0, 0, GLOW_TEXTURE)
      .setScale(1.1)
      .setTint(0x5ae6f5)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.crystal = this.add
      .image(0, 0, "shrine", 1)
      .setOrigin(0, 0)
      .setScale(PIXEL_SCALE)
      .setCrop(0, 0, 20, 17);

    const logoStyle = {
      fontFamily: "Georgia, serif",
      fontSize: "108px",
      fontStyle: "bold",
      color: "#f0dfac",
      stroke: "#140d05",
      strokeThickness: 8,
    };

    this.logoTop = this.add
      .text(0, 0, "ASTRA", logoStyle)
      .setOrigin(0, 0)
      .setShadow(0, 6, "#000000", 14, true, true);
    this.logoBottom = this.add
      .text(0, 0, "LEGACY", logoStyle)
      .setOrigin(0, 0)
      .setShadow(0, 6, "#000000", 14, true, true);

    // Linha dourada curta antes do subtítulo.
    this.rule = this.add.graphics();
    this.rule.fillStyle(0xd4a84e, 1);
    this.rule.fillRect(0, -1, 44, 2);

    this.subtitle = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "20px",
        fontStyle: "italic",
        color: "#e9dca8",
      })
      .setOrigin(0, 0.5)
      .setShadow(0, 2, "#000000", 6, false, true);

  }

  /**
   * Tamanho do título. O jogo usa pixelArt (sem suavização): diminuir com
   * setScale deixaria as letras quebradas, então muda a fonte e refaz o
   * degradê dourado (claro em cima, mais quente embaixo) na altura nova.
   */
  private setLogoSize(fontSize: number): void {
    for (const logo of [this.logoTop, this.logoBottom]) {
      logo.setFontSize(`${fontSize}px`);
      logo.setStroke("#140d05", Math.max(4, Math.round(fontSize * 0.075)));

      const gradient = logo.context.createLinearGradient(0, 0, 0, logo.height);

      gradient.addColorStop(0, "#fff6d2");
      gradient.addColorStop(0.55, "#f0d28a");
      gradient.addColorStop(1, "#c98f3c");
      logo.setFill(gradient);
    }
  }

  /**
   * Posiciona tudo conforme o tamanho da tela e o número de opções: o bloco
   * (cristal, título, subtítulo e menu) fica na esquerda, centralizado na
   * altura, e nunca invade o rodapé.
   */
  private layout(): void {
    const { width, height } = this.scale;
    const metrics = getMetrics(height);
    const left = getLeftMargin(width);
    const textScale = getTextScale();

    this.metrics = metrics;
    this.setLogoSize(metrics.logo);

    const spacing = Math.round(metrics.optionSpacing * textScale);
    const optionLine = Math.round(metrics.option * 1.3 * textScale);
    const indent = Math.round(metrics.option * 1.15);
    const lineHeight = Math.round(metrics.logo * 0.92);
    const crystalHeight = metrics.details ? 17 * PIXEL_SCALE + 6 : 0;
    const subtitleHeight = metrics.details ? 14 + Math.round(34 * textScale) : 0;
    const menuHeight = (this.mainOptionCount - 1) * spacing + optionLine;
    const blockHeight =
      crystalHeight + lineHeight * 2 + subtitleHeight + metrics.gap + menuHeight;

    let y = Math.max(12, Math.round((height - metrics.footer - blockHeight) / 2));

    this.crystal.setPosition(left, y);
    this.crystalGlow.setPosition(left + 10 * PIXEL_SCALE, y + 8 * PIXEL_SCALE);
    y += crystalHeight;

    this.logoTop.setPosition(left, y);
    this.logoBottom.setPosition(left, y + lineHeight);
    y += lineHeight * 2;

    if (metrics.details) {
      y += 14;
      this.rule.setPosition(left, y + 12);
      this.subtitle.setPosition(left + 56, y + 12);
      y += Math.round(34 * textScale);
    }

    this.setHeaderVisible(!this.achievementsPanel.isOpen && !this.optionsPanel.isOpen);

    // O menu fica logo abaixo; textos longos (confirmações) quebram a linha
    // antes de sair da tela.
    this.menu.setFontSize(metrics.option);
    this.menu.setSpacing(spacing);
    this.menu.setColumnWidth(Math.max(180, width - left - indent - 24));
    this.menu.setPosition(left, y + metrics.gap + Math.round(optionLine / 2));

    this.optionsPanel.setPosition(width / 2, height / 2);
    this.achievementsPanel.layout();

    const titleRight = left + Math.max(this.logoTop.width, this.logoBottom.width);
    const menuRight = left + indent + Math.max(200, this.menu.widestLabelWidth);

    this.backdrop.layout(width, height, titleRight, menuRight);
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  private refreshTexts(): void {
    this.subtitle.setText(this.t(TEXTS.page.subtitle)).setFontSize(fontPx(20));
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
              ? (isTouchMode() ? TEXTS.touch : TEXTS.title).confirmNewGamePlus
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
              ? (isTouchMode() ? TEXTS.touch : TEXTS.title).confirmNewGame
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

  /** Mostra ou esconde o cristal, o título e o subtítulo. */
  private setHeaderVisible(visible: boolean): void {
    // No layout compacto não há espaço para o cristal e o subtítulo.
    const details = visible && this.metrics.details;

    this.crystal.setVisible(details);
    this.crystalGlow.setVisible(details);
    this.logoTop.setVisible(visible);
    this.logoBottom.setVisible(visible);
    this.rule.setVisible(details);
    this.subtitle.setVisible(details);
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
