// Final do jogo: abre por cima do Salão do Tesouro depois que o Fragmento
// Central se reconstrói (a área fica pausada, como no menu de pausa).
// 1) A tela escurece e o desfecho aparece um parágrafo de cada vez;
// 2) os créditos sobem, com a música da floresta (o tema do começo);
// 3) "FIM" e as opções: Enter continua explorando (o mundo em paz),
//    Esc volta para a tela inicial.
// Enter (ou Espaço, ou um toque na tela) pula o parágrafo ou os créditos.

import Phaser from "phaser";
import { AREA_FADE_TIME } from "../config";
import { Menu } from "../ui/Menu";
import { isTouchMode } from "../ui/touchControls";
import { TEXTS, type Localized } from "../i18n/texts";
import { audio } from "../audio/engine";
import type { MusicTrackId } from "../audio/music";
import { progress } from "../systems/progress";
import { fontPx } from "../systems/preferences";
import {
  HEALING_PLATES,
  playRegionHealing,
  type HealingRegion,
  type RegionHealing,
} from "../world/regionHealing";
import { createVillageNight, type VillageNight } from "../world/villageNight";
import { playVillageReturn, type VillageReturn } from "../world/villageReturn";
import { ENDING_SCENE_KEY, TITLE_SCENE_KEY } from "./areas";

/**
 * Os passos do desfecho: textos sobre fundo escuro (os números são as
 * posições em TEXTS.ending.epilogue), as cenas de cura de cada região e a
 * volta para a Vila da Alvorada.
 */
type Step = { text: number } | { region: HealingRegion } | { village: true };

const STEPS: Step[] = [
  { text: 0 },
  { text: 1 },
  { region: "forest" },
  { region: "swamp" },
  { region: "peaks" },
  { region: "graveyard" },
  { region: "volcano" },
  { village: true },
];

export interface EndingSceneData {
  /** Chave da cena da área que foi pausada. */
  areaKey: string;
  /** Música da área, para voltar a tocar ao continuar explorando. */
  musicTrack: MusicTrackId;
}

/** Tempos (ms) de cada parágrafo do desfecho e dos créditos. */
const PARAGRAPH = { fade: 900, hold: 4200 } as const;
const CREDIT_LINE_HEIGHT = 46;
/** Largura (px) da linha mais comprida; em tela estreita, tudo encolhe. */
const CREDIT_WIDTH = 440;
/** Quanto tempo (ms) cada linha leva para subir a altura de uma linha. */
const CREDIT_SPEED = 900;

type EndingPhase = "epilogue" | "credits" | "final";

export class EndingScene extends Phaser.Scene {
  private areaKey = "";
  private musicTrack: MusicTrackId = "forest";
  private phase: EndingPhase = "epilogue";
  private leaving = false;

  private overlay!: Phaser.GameObjects.Rectangle;
  private paragraph!: Phaser.GameObjects.Text;
  private credits!: Phaser.GameObjects.Container;
  private finalTitle!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  /** Opções do fim no celular (undefined no teclado). */
  private finalMenu?: Menu;
  private paragraphIndex = 0;
  private healing?: RegionHealing;
  private village?: VillageReturn;
  /** Fundo dos créditos e do "FIM". */
  private night?: VillageNight;
  /** Toque/clique na tela desde o último quadro (vale como Enter). */
  private tapped = false;
  private paragraphTimer?: Phaser.Time.TimerEvent;
  private creditsTween?: Phaser.Tweens.Tween;

  private keys!: {
    advance: Phaser.Input.Keyboard.Key[];
    title: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super(ENDING_SCENE_KEY);
  }

  preload(): void {
    for (const [region, file] of Object.entries(HEALING_PLATES)) {
      const key = `ending-plate-${region}`;

      if (!this.textures.exists(key)) {
        this.load.image(key, `${import.meta.env.BASE_URL}${file}`);
      }
    }
  }

  create(data: EndingSceneData): void {
    this.areaKey = data.areaKey;
    this.musicTrack = data.musicTrack;
    this.phase = "epilogue";
    this.leaving = false;
    this.paragraphIndex = 0;
    this.healing = undefined;
    this.village = undefined;
    this.night = undefined;

    const { width, height } = this.scale;

    this.overlay = this.add
      .rectangle(0, 0, width, height, 0x07060a, 1)
      .setOrigin(0, 0)
      .setDepth(-2)
      .setAlpha(0);

    this.paragraph = this.add
      .text(width / 2, height / 2, "", {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(24),
        color: "#f0dfac",
        align: "center",
        lineSpacing: 10,
        wordWrap: { width: Math.min(760, width - 80) },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.credits = this.add.container(width / 2, height + 40).setDepth(4);

    this.finalTitle = this.add
      .text(width / 2, height / 2 - 30, this.t(TEXTS.ending.thanks), {
        fontFamily: "Georgia, serif",
        fontSize: "56px",
        fontStyle: "bold",
        color: "#ffe08a",
        stroke: "#2a1a08",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(4);

    // A dica fica no topo enquanto os créditos sobem (para não ficar por
    // baixo deles); no fim, as opções vão para baixo.
    this.hint = this.add
      .text(width / 2, 30, this.t(isTouchMode() ? TEXTS.touch.tapToSkip : TEXTS.ending.skip), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(16),
        color: "#8a7c60",
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(20);

    this.setupKeys();
    this.tapped = false;
    this.finalMenu = undefined;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.tapped = true;
    });

    // A música do começo do jogo volta, calma, para o final.
    audio.setDrums(false);
    audio.setMusic("forest");

    // Escurece a tela e começa o desfecho.
    this.tweens.add({
      targets: [this.overlay, this.hint],
      alpha: 1,
      duration: 1500,
      onComplete: () => this.showParagraph(),
    });

    this.scale.on("resize", this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.layout, this);
    });
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  private setupKeys(): void {
    const keyboard = this.input.keyboard;

    if (!keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    const { KeyCodes } = Phaser.Input.Keyboard;

    this.keys = {
      advance: [keyboard.addKey(KeyCodes.ENTER), keyboard.addKey(KeyCodes.SPACE)],
      title: keyboard.addKey(KeyCodes.ESC),
    };
  }

  /** Altura do "FIM": no céu estrelado, acima dos telhados. */
  private get finalTitleY(): number {
    return Math.round(this.scale.height * 0.28);
  }

  /** Os créditos sobem na coluna da direita, ao lado da fogueira. */
  private layoutCredits(): void {
    const column = this.night?.creditsColumn();

    if (!column) {
      return;
    }

    this.credits.setX(column.x).setScale(Math.min(1, column.width / CREDIT_WIDTH));
  }

  private layout(): void {
    const { width, height } = this.scale;

    this.overlay.setSize(width, height);
    this.paragraph
      .setPosition(width / 2, height / 2)
      .setWordWrapWidth(Math.min(760, width - 80));
    this.night?.layout();
    this.layoutCredits();
    this.finalTitle.setPosition(width / 2, this.finalTitleY);
    this.hint.setPosition(width / 2, this.phase === "final" ? height - 36 : 30);
    this.finalMenu?.setPosition(width / 2, height - 84);
    this.village?.layout();
  }

  // ---------------------------------------------------------------------------
  // 1) Desfecho
  // ---------------------------------------------------------------------------

  /** Mostra o parágrafo atual: aparece, fica um tempo e some. */
  private showParagraph(): void {
    const paragraphs = this.t(TEXTS.ending.epilogue);
    const step = STEPS[this.paragraphIndex];

    if (!step) {
      this.startCredits();
      return;
    }

    if ("region" in step) {
      this.showRegion(step.region);
      return;
    }

    if ("village" in step) {
      this.showVillage();
      return;
    }

    this.paragraph.setText(paragraphs[step.text]).setAlpha(0);

    this.tweens.add({
      targets: this.paragraph,
      alpha: 1,
      duration: PARAGRAPH.fade,
    });

    this.paragraphTimer = this.time.delayedCall(
      PARAGRAPH.fade + PARAGRAPH.hold,
      () => this.nextParagraph(),
    );
  }

  /** Uma cena de cura: a luz chega à região e ela volta à vida. */
  private showRegion(region: HealingRegion): void {
    const info = TEXTS.ending.regions[region];

    this.paragraph.setAlpha(0);
    this.healing = playRegionHealing(this, region, {
      title: this.t(info.title),
      caption: this.t(info.caption),
      fontPx,
      onDone: () => {
        this.healing = undefined;
        this.paragraphIndex += 1;
        this.showParagraph();
      },
    });
  }

  /** O herói volta para casa: última cena antes dos créditos. */
  private showVillage(): void {
    this.paragraph.setAlpha(0);
    this.setHintOverSky(true);
    this.village = playVillageReturn(this, {
      t: (text) => this.t(text),
      onDone: () => {
        this.village = undefined;
        this.setHintOverSky(false);
        this.paragraphIndex += 1;
        this.showParagraph();
      },
    });
  }

  /** A dica precisa de contorno para ser lida sobre o céu claro da vila. */
  private setHintOverSky(sky: boolean): void {
    this.hint
      .setColor(sky ? "#f3ead0" : "#8a7c60")
      .setStroke("#17243f", sky ? 4 : 0);
  }

  /** Esc no desfecho: pula direto para os créditos. */
  private skipToCredits(): void {
    this.paragraphTimer?.remove();
    this.paragraphTimer = undefined;
    this.healing?.destroy();
    this.healing = undefined;
    this.village?.destroy();
    this.village = undefined;
    this.setHintOverSky(false);
    this.tweens.killTweensOf(this.paragraph);
    this.paragraph.setAlpha(0);
    this.startCredits();
  }

  /** Some com o parágrafo atual e passa para o próximo. */
  private nextParagraph(): void {
    this.paragraphTimer?.remove();
    // Sem timer = nenhum parágrafo na tela (evita pular dois de uma vez).
    this.paragraphTimer = undefined;
    this.tweens.killTweensOf(this.paragraph);

    this.tweens.add({
      targets: this.paragraph,
      alpha: 0,
      duration: PARAGRAPH.fade / 2,
      onComplete: () => {
        this.paragraphIndex += 1;
        this.showParagraph();
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 2) Créditos
  // ---------------------------------------------------------------------------

  private startCredits(): void {
    this.phase = "credits";
    this.night = createVillageNight(this);
    this.setHintOverSky(true);
    this.layoutCredits();

    const lines = this.t(TEXTS.ending.credits);

    lines.forEach((line, index) => {
      // A primeira linha é o título; as outras alternam papel e nome.
      const isTitle = index === 0;

      this.credits.add(
        this.add
          .text(0, index * CREDIT_LINE_HEIGHT, line, {
            fontFamily: "Georgia, serif",
            fontSize: fontPx(isTitle ? 40 : 22),
            fontStyle: isTitle ? "bold" : "normal",
            color: isTitle ? "#ffe08a" : "#e9dfbf",
            stroke: "#120c08",
            strokeThickness: isTitle ? 5 : 3,
          })
          .setOrigin(0.5),
      );
    });

    const { height } = this.scale;
    const totalHeight = lines.length * CREDIT_LINE_HEIGHT;
    const distance = height + 40 + totalHeight;

    this.credits.setY(height + 40);

    this.creditsTween = this.tweens.add({
      targets: this.credits,
      y: -totalHeight,
      duration: (distance / CREDIT_LINE_HEIGHT) * CREDIT_SPEED,
      onComplete: () => this.showFinal(),
    });
  }

  // ---------------------------------------------------------------------------
  // 3) Fim e opções
  // ---------------------------------------------------------------------------

  private showFinal(): void {
    if (this.phase === "final") {
      return;
    }

    this.phase = "final";
    this.creditsTween?.stop();
    this.credits.setVisible(false);
    this.night?.showSky();

    audio.play("victory");

    this.hint
      .setText(this.t(TEXTS.ending.options))
      .setColor("#f0dfac")
      .setStroke("#0c0a18", 5)
      .setY(this.scale.height - 36);

    if (isTouchMode()) {
      this.createFinalMenu();
    }

    this.finalTitle.setScale(0.6).setY(this.finalTitleY);
    this.tweens.add({
      targets: this.finalTitle,
      alpha: 1,
      scale: 1,
      delay: 900,
      duration: 900,
      ease: "Back.Out",
    });

    // Aviso do Novo Jogo+ embaixo do "FIM".
    const unlocked = this.add
      .text(
        this.scale.width / 2,
        this.finalTitleY + 70,
        this.t(TEXTS.ending.newGamePlusUnlocked),
        {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(18),
          color: "#f0dfac",
          stroke: "#2a1a08",
          strokeThickness: 4,
        },
      )
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(4);

    this.tweens.add({
      targets: unlocked,
      alpha: 1,
      delay: 1700,
      duration: 800,
    });
  }

  /**
   * No celular, "Continuar explorando" e "Tela inicial" são opções de tocar.
   * Só valem depois de um instante: o toque que pulou os créditos não conta.
   */
  private createFinalMenu(): void {
    const menu = new Menu(this, 44);
    const options = TEXTS.endScreen.buttons;

    menu.enabled = false;
    menu.setOptions([
      { label: () => this.t(options.keepExploring), onSelect: () => this.continueExploring() },
      { label: () => this.t(options.title), onSelect: () => this.goToTitle() },
    ]);
    this.finalMenu = menu;
    this.hint.setVisible(false);
    this.layout();
    this.time.delayedCall(700, () => {
      menu.enabled = true;
    });
  }

  /** Enter no fim: fecha o final e o jogo continua, em paz. */
  private continueExploring(): void {
    this.leaving = true;
    audio.play("tick");
    audio.setMusic(this.musicTrack);

    this.scene.resume(this.areaKey);
    this.scene.stop();
  }

  /** Esc no fim: volta para a tela inicial. */
  private goToTitle(): void {
    if (this.leaving) {
      return;
    }

    this.leaving = true;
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

    // Com os botões do fim na tela, tocar fora deles não faz nada.
    const tapped = this.tapped && !this.finalMenu;
    const advance =
      this.keys.advance.some((key) => Phaser.Input.Keyboard.JustDown(key)) || tapped;

    this.tapped = false;

    if (this.phase === "final") {
      if (advance) {
        this.continueExploring();
      } else if (Phaser.Input.Keyboard.JustDown(this.keys.title)) {
        this.goToTitle();
      }
      return;
    }

    if (
      this.phase === "epilogue" &&
      Phaser.Input.Keyboard.JustDown(this.keys.title)
    ) {
      this.skipToCredits();
      return;
    }

    if (!advance) {
      return;
    }

    // Enter/Espaço pula o parágrafo ou os créditos.
    if (this.phase === "epilogue") {
      if (this.healing) {
        this.healing.skip();
        return;
      }

      // Na vila, avança a cena: chega à conversa, próxima fala, fim.
      if (this.village) {
        this.village.advance();
        return;
      }

      // Só pula se há um parágrafo na tela.
      if (this.paragraphTimer) {
        this.nextParagraph();
      }
    } else {
      this.showFinal();
    }
  }
}
