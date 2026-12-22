// Resultado da Arena: abre por cima da área (pausada) quando o herói vence
// o último chefe ou é derrotado. Mostra quantos chefes caíram, o tempo e o
// recorde (systems/arenaRecord.ts).
//
// Opções: "Enviar ao placar" (pede o nome e envia à API; some depois de
// enviar), "Ver Top 10" (painel do placar online), "Tentar de novo" e
// "Tela inicial" (Esc também volta à tela inicial). As duas primeiras só
// aparecem com o placar ligado (systems/leaderboard.ts); se a API estiver
// fora do ar, a tela avisa e o resto continua funcionando.

import Phaser from "phaser";
import { AREA_FADE_TIME, LEADERBOARD } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import {
  fontPx,
  getTextScale,
  readPlayerName,
  savePlayerName,
} from "../systems/preferences";
import {
  cleanPlayerName,
  isLeaderboardEnabled,
  isValidPlayerName,
  submitScore,
  type LeaderboardFailure,
} from "../systems/leaderboard";
import { Menu, type MenuOption } from "../ui/Menu";
import { isTouchMode } from "../ui/touchControls";
import { NameInput } from "../ui/NameInput";
import { LeaderboardPanel } from "../ui/LeaderboardPanel";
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

const COLOR_STATUS = "#c8d6b0";
const COLOR_SUCCESS = "#ffe08a";
const COLOR_WARNING = "#ff9aa8";

/** Largura (px, texto normal) do campo de nome. */
const NAME_INPUT_WIDTH = 280;

export class ArenaResultScene extends Phaser.Scene {
  private result!: ArenaResultSceneData;
  private leaving = false;
  /** Enviando o tempo agora (a tela espera a resposta da API). */
  private sending = false;
  /** id do tempo enviado ao placar (undefined = ainda não enviou). */
  private sentId?: number;

  private overlay!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private summary!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private record!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private menu!: Menu;
  private nameInput?: NameInput;
  private leaderboardPanel!: LeaderboardPanel;
  private backKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super(ARENA_RESULT_SCENE_KEY);
  }

  create(data: ArenaResultSceneData): void {
    this.result = data;
    this.leaving = false;
    this.sending = false;
    this.sentId = undefined;
    this.nameInput = undefined;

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

    // Mensagens do placar online ("Enviando...", "Enviado!", erros).
    this.status = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(18),
        color: COLOR_STATUS,
        align: "center",
      })
      .setOrigin(0.5);

    this.hint = this.add
      .text(0, 0, this.t(TEXTS.title.hint), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(14),
        color: "#7d8a74",
      })
      .setOrigin(0.5);

    this.menu = new Menu(this);
    this.leaderboardPanel = new LeaderboardPanel(this);

    if (!this.input.keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    this.backKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC,
    );

    this.showMainMenu();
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
    const scale = getTextScale();
    const at = (value: number) => Math.round(value * scale);
    const top = Math.round(height * 0.18);

    this.overlay.setSize(width, height);
    this.leaderboardPanel.layout();
    this.hint.setPosition(centerX, height - 30).setVisible(!isTouchMode());

    if (height < 460) {
      // Tela baixa (celular deitado): título no alto, resultado à esquerda, menu à direita.
      const x = width * 0.3;
      const y = Math.round(height * 0.18);
      const count = Math.max(1, this.menu.optionCount);

      this.title.setPosition(centerX, Math.round(height * 0.12));
      this.summary.setPosition(x, y + at(52));
      this.timeText.setPosition(x, y + at(84));
      this.record.setPosition(x, y + at(118));
      this.status.setPosition(x, y + at(158)).setWordWrapWidth(width * 0.5);
      this.nameInput?.setPosition(x, y + at(178), Math.min(at(NAME_INPUT_WIDTH), width * 0.5));
      this.menu.setPosition(width * 0.76, height * 0.58 - ((count - 1) * 46) / 2);
      return;
    }

    this.title.setPosition(centerX, top);
    this.summary.setPosition(centerX, top + at(60));
    this.timeText.setPosition(centerX, top + at(96));
    this.record.setPosition(centerX, top + at(134));
    this.status.setPosition(centerX, top + at(172));
    this.nameInput?.setPosition(centerX, top + at(194), at(NAME_INPUT_WIDTH));
    this.menu.setPosition(centerX, top + at(this.nameInput ? 266 : 216));
  }

  // ---------------------------------------------------------------------------
  // Menu
  // ---------------------------------------------------------------------------

  private showMainMenu(): void {
    const options: MenuOption[] = [];
    const online = isLeaderboardEnabled();

    // Enviar: só uma vez por tentativa, e só se derrotou ao menos um chefe.
    if (online && this.result.run.defeated > 0 && this.sentId === undefined) {
      options.push({
        label: () => this.t(TEXTS.leaderboard.submit),
        onSelect: () => this.openNameEntry(),
      });
    }

    if (online) {
      options.push({
        label: () => this.t(TEXTS.leaderboard.viewTop),
        onSelect: () => this.openLeaderboard(),
      });
    }

    options.push(
      {
        label: () => this.t(TEXTS.arena.retry),
        onSelect: () => this.leave(() => startArena(this)),
      },
      {
        label: () => this.t(TEXTS.pause.toTitle),
        onSelect: () => this.leave(() => this.scene.start(TITLE_SCENE_KEY)),
      },
    );

    this.menu.setOptions(options);
    this.hint.setText(this.t(TEXTS.title.hint));
    this.layout();
  }

  // ---------------------------------------------------------------------------
  // Enviar ao placar
  // ---------------------------------------------------------------------------

  /** Mostra o campo de nome (o último nome usado já vem preenchido). */
  private openNameEntry(): void {
    audio.play("tick");
    this.setStatus(this.t(TEXTS.leaderboard.namePrompt), COLOR_STATUS);
    this.hint.setText(this.t(TEXTS.leaderboard.inputHint));

    this.nameInput = new NameInput(this, {
      initial: readPlayerName(),
      maxLength: LEADERBOARD.nameMax,
      placeholder: this.t(TEXTS.leaderboard.namePlaceholder),
      onSubmit: (value) => void this.submitName(value),
      onCancel: () => this.closeNameEntry(),
    });

    // Botões para o toque/mouse (o teclado fica com o campo de texto).
    this.menu.setOptions([
      {
        label: () => this.t(TEXTS.leaderboard.send),
        onSelect: () => void this.submitName(this.nameInput?.value ?? ""),
      },
      {
        label: () => this.t(TEXTS.leaderboard.cancel),
        onSelect: () => this.closeNameEntry(),
      },
    ]);

    this.layout();
  }

  private closeNameEntry(): void {
    this.nameInput?.destroy();
    this.nameInput = undefined;
    this.setStatus("", COLOR_STATUS);
    this.showMainMenu();
  }

  /** Confere o nome, envia o tempo e mostra a posição (ou o erro). */
  private async submitName(raw: string): Promise<void> {
    if (this.sending) {
      return;
    }

    const name = cleanPlayerName(raw);

    if (!isValidPlayerName(name)) {
      audio.play("warning");
      this.setStatus(this.t(TEXTS.leaderboard.invalidName), COLOR_WARNING);
      this.nameInput?.focus();
      return;
    }

    savePlayerName(name);
    this.nameInput?.destroy();
    this.nameInput = undefined;
    this.sending = true;
    this.menu.setOptions([]);
    this.setStatus(this.t(TEXTS.leaderboard.sending), COLOR_STATUS);
    this.layout();

    const { timeMs, defeated } = this.result.run;
    const response = await submitScore({ name, timeMs, defeated });

    // A tela pode ter fechado enquanto esperava a API.
    if (!this.sys.isActive() || this.leaving) {
      return;
    }

    this.sending = false;

    if (response.ok) {
      this.sentId = response.id;
      audio.play("fragment");
      this.setStatus(this.t(TEXTS.leaderboard.sent(response.rank)), COLOR_SUCCESS);
    } else {
      audio.play("warning");
      this.setStatus(this.t(this.failureText(response.reason)), COLOR_WARNING);
    }

    this.showMainMenu();
  }

  private failureText(reason: LeaderboardFailure): Localized {
    return reason === "rejected" ? TEXTS.leaderboard.rejected : TEXTS.leaderboard.offline;
  }

  private setStatus(text: string, color: string): void {
    this.status.setText(text).setColor(color);
  }

  // ---------------------------------------------------------------------------
  // Top 10
  // ---------------------------------------------------------------------------

  private openLeaderboard(): void {
    this.menu.setOptions([]);
    this.hint.setText(this.t(TEXTS.title.panelHint));

    this.leaderboardPanel.open(() => this.showMainMenu(), this.sentId);
  }

  // ---------------------------------------------------------------------------

  /** Escurece a tela, fecha a área pausada e então executa `next`. */
  private leave(next: () => void): void {
    if (this.leaving) {
      return;
    }

    this.leaving = true;
    this.menu.enabled = false;
    this.nameInput?.destroy();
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

    // Esc: fecha o Top 10 ou volta à tela inicial. (Com o campo de nome
    // aberto, o Esc é dele: cancela o envio.)
    if (Phaser.Input.Keyboard.JustDown(this.backKey)) {
      if (this.leaderboardPanel.isOpen) {
        this.leaderboardPanel.close();
      } else if (!this.sending) {
        this.leave(() => this.scene.start(TITLE_SCENE_KEY));
      }
      return;
    }

    if (this.leaderboardPanel.isOpen) {
      this.leaderboardPanel.update();
    } else {
      this.menu.update();
    }
  }
}
