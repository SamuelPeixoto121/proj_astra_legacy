// Resultado da Arena: abre por cima da área (pausada) quando o herói vence
// o último chefe ou é derrotado. Mostra quantos chefes caíram, o tempo e o
// recorde (systems/arenaRecord.ts), e oferece
// "Tentar de novo" ou "Tela inicial" (Esc também volta à tela inicial).

import Phaser from "phaser";
import { AREA_FADE_TIME } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import { fontPx } from "../systems/preferences";
import { Menu } from "../ui/Menu";
import { announceAchievement } from "../ui/achievementToast";
import { formatRunTime, type ArenaRecord } from "../systems/arenaRecord";
import { ARENA_RESULT_SCENE_KEY, TITLE_SCENE_KEY, startArena } from "./areas";

export interface ArenaResultSceneData {
  /** Chave da cena da área que foi pausada. */
  areaKey: string;
  victory: boolean;
  /** Esta tentativa. */
  run: ArenaRecord;
  /** O recorde (já contando esta tentativa). */
  best: ArenaRecord;
  isNewRecord: boolean;
  /** Poções bebidas na tentativa (conquista "Sangue Frio"). */
  potionsUsed: number;
  total: number;
}

export class ArenaResultScene extends Phaser.Scene {
  private result!: ArenaResultSceneData;
  private leaving = false;

  private overlay!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private summary!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private record!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private menu!: Menu;
  private backKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super(ARENA_RESULT_SCENE_KEY);
  }

  create(data: ArenaResultSceneData): void {
    this.result = data;
    this.leaving = false;

    this.overlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x05080a, 0.82)
      .setOrigin(0, 0);

    this.title = this.add
      .text(0, 0, this.t(data.victory ? TEXTS.arena.victoryTitle : TEXTS.arena.defeatTitle), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(44),
        fontStyle: "bold",
        color: data.victory ? "#ffe08a" : "#e9dfbf",
        stroke: "#0d140f",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.summary = this.add
      .text(0, 0, this.t(TEXTS.arena.defeatedCount(data.run.defeated, data.total)), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(22),
        color: "#f0dfac",
      })
      .setOrigin(0.5);

    this.timeText = this.add
      .text(0, 0, this.t(TEXTS.arena.time(formatRunTime(data.run.timeMs))), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(22),
        color: "#ffb37a",
      })
      .setOrigin(0.5);

    // Novo recorde em destaque; senão, o recorde atual.
    this.record = this.add
      .text(
        0,
        0,
        this.t(
          data.isNewRecord
            ? TEXTS.arena.newRecord
            : TEXTS.arena.best(
                data.best.defeated,
                data.total,
                formatRunTime(data.best.timeMs),
              ),
        ),
        {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(data.isNewRecord ? 24 : 18),
          fontStyle: data.isNewRecord ? "bold" : "normal",
          color: data.isNewRecord ? "#ffe08a" : "#c8d6b0",
        },
      )
      .setOrigin(0.5);

    this.hint = this.add
      .text(0, 0, this.t(TEXTS.title.hint), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(14),
        color: "#7d8a74",
      })
      .setOrigin(0.5);

    this.menu = new Menu(this);
    this.menu.setOptions([
      {
        label: () => this.t(TEXTS.arena.retry),
        onSelect: () => this.leave(() => startArena(this)),
      },
      {
        label: () => this.t(TEXTS.pause.toTitle),
        onSelect: () => this.leave(() => this.scene.start(TITLE_SCENE_KEY)),
      },
    ]);

    if (!this.input.keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    this.backKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC,
    );

    this.layout();
    this.scale.on("resize", this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.layout, this);
    });

    audio.setDrums(false);
    audio.play(data.victory ? "victory" : "defeat");

    // As conquistas da Arena aparecem aqui (a área está pausada por baixo).
    if (data.victory) {
      announceAchievement(this, "arenaChampion");

      if (data.potionsUsed === 0) {
        announceAchievement(this, "arenaNoPotions");
      }
    }
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  private layout(): void {
    const { width, height } = this.scale;
    const centerX = width / 2;

    this.overlay.setSize(width, height);
    const top = height * 0.24;

    this.title.setPosition(centerX, top);
    this.summary.setPosition(centerX, top + 60);
    this.timeText.setPosition(centerX, top + 96);
    this.record.setPosition(centerX, top + 134);
    this.menu.setPosition(centerX, Math.max(top + 200, height * 0.6));
    this.hint.setPosition(centerX, height - 30);
  }

  /** Escurece a tela, fecha a área pausada e então executa `next`. */
  private leave(next: () => void): void {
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
        this.scene.stop(this.result.areaKey);
        next();
      },
    );
  }

  update(): void {
    if (this.leaving) {
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.backKey)) {
      this.leave(() => this.scene.start(TITLE_SCENE_KEY));
      return;
    }

    this.menu.update();
  }
}
