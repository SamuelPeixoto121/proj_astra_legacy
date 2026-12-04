// Painel "Placar online — Top 10" (tela de resultado da Arena). Ao abrir,
// busca os melhores tempos na API (systems/leaderboard.ts) e mostra:
// posição, nome, chefes derrotados e tempo. O tempo que o jogador acabou de
// enviar aparece destacado em dourado.
// Enquanto carrega mostra "Carregando..."; sem API, "Placar indisponível".

import type Phaser from "phaser";
import { ARENA_BOSSES } from "../systems/arena";
import { formatRunTime } from "../systems/arenaRecord";
import { TEXTS } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress } from "../systems/progress";
import { fontPx, getTextScale } from "../systems/preferences";
import { fetchTopScores, type LeaderboardEntry } from "../systems/leaderboard";
import { LEADERBOARD } from "../config";
import { Menu } from "./Menu";

/** Medidas no texto normal (crescem com "Texto: grande"). */
const WIDTH = 560;
const ROW_HEIGHT = 30;
const TOP_SPACE = 70;
const BOTTOM_SPACE = 70;

const COLOR_ROW = "#e9dfbf";
const COLOR_HIGHLIGHT = "#ffe08a";
const COLOR_MUTED = "#8f9a86";

export class LeaderboardPanel {
  isOpen = false;

  private readonly scene: Phaser.Scene;
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly message: Phaser.GameObjects.Text;
  private readonly menu: Menu;
  private rows: Phaser.GameObjects.Text[][] = [];
  private onClose?: () => void;
  /** Muda a cada abertura: respostas de uma abertura antiga são ignoradas. */
  private request = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.box = scene.add
      .rectangle(0, 0, WIDTH, 200, 0x111710, 1)
      .setStrokeStyle(2, 0xc2a76b, 0.95)
      .setVisible(false);

    this.title = scene.add
      .text(0, 0, "", { fontFamily: "Georgia, serif", fontStyle: "bold", color: "#f0dfac" })
      .setOrigin(0.5)
      .setVisible(false);

    this.message = scene.add
      .text(0, 0, "", { fontFamily: "Georgia, serif", color: COLOR_MUTED, align: "center" })
      .setOrigin(0.5)
      .setVisible(false);

    // Criado depois da caixa para "Voltar" ficar por cima dela.
    this.menu = new Menu(scene);
  }

  /** Abre e busca o placar. `highlightId` = tempo a destacar (o enviado agora). */
  open(onClose: () => void, highlightId?: number): void {
    this.isOpen = true;
    this.onClose = onClose;
    this.request += 1;

    const request = this.request;

    audio.play("tick");
    this.clearRows();
    this.box.setVisible(true);
    this.title.setVisible(true).setText(this.t(TEXTS.leaderboard.title));
    this.message.setVisible(true).setText(this.t(TEXTS.leaderboard.loading));
    this.menu.setOptions([
      {
        label: () => this.t(TEXTS.title.back),
        onSelect: () => this.close(),
      },
    ]);
    this.layout();

    void fetchTopScores(LEADERBOARD.topLimit).then((result) => {
      // Fechou (ou reabriu) enquanto carregava: ignora esta resposta.
      if (!this.isOpen || request !== this.request) {
        return;
      }

      if (!result.ok) {
        this.message.setText(this.t(TEXTS.leaderboard.offline));
      } else if (result.scores.length === 0) {
        this.message.setText(this.t(TEXTS.leaderboard.empty));
      } else {
        this.message.setVisible(false);
        this.showRows(result.scores, highlightId);
      }

      this.layout();
    });
  }

  close(): void {
    if (!this.isOpen) {
      return;
    }

    this.isOpen = false;
    this.box.setVisible(false);
    this.title.setVisible(false);
    this.message.setVisible(false);
    this.clearRows();
    this.menu.setOptions([]);

    audio.play("tick");
    this.onClose?.();
  }

  update(): void {
    if (this.isOpen) {
      this.menu.update();
    }
  }

  /** Centraliza na tela (diminui as fontes se a tela for pequena). */
  layout(): void {
    if (!this.isOpen) {
      return;
    }

    const { width, height } = this.scene.scale;
    const lines = Math.max(1, this.rows.length);
    const designHeight = TOP_SPACE + lines * ROW_HEIGHT + BOTTOM_SPACE;
    const factor = Math.min(getTextScale(), (width - 24) / WIDTH, (height - 24) / designHeight);
    const at = (value: number) => Math.round(value * factor);
    const font = (size: number) => `${Math.max(11, Math.round(size * factor))}px`;
    const centerX = Math.round(width / 2);
    const top = Math.round((height - designHeight * factor) / 2);

    this.box
      .setPosition(centerX, top + at(designHeight) / 2)
      .setSize(at(WIDTH), at(designHeight));
    this.title.setPosition(centerX, top + at(34)).setFontSize(font(22));
    this.message.setPosition(centerX, top + at(TOP_SPACE + ROW_HEIGHT / 2)).setFontSize(font(17));

    // Colunas: posição | nome | chefes | tempo.
    const left = centerX - at(WIDTH / 2);
    const columns = [left + at(56), left + at(80), left + at(390), left + at(WIDTH - 40)];

    this.rows.forEach((row, index) => {
      const y = top + at(TOP_SPACE + ROW_HEIGHT * index + ROW_HEIGHT / 2);

      row.forEach((text, column) => text.setPosition(columns[column], y).setFontSize(font(17)));
    });

    this.menu.setPosition(centerX, top + at(designHeight - 34));
  }

  // ---------------------------------------------------------------------------

  private t<T>(text: Record<"pt" | "en", T>): T {
    return text[progress.language];
  }

  private showRows(scores: LeaderboardEntry[], highlightId?: number): void {
    const style = { fontFamily: "Georgia, serif", fontSize: fontPx(17) };

    this.rows = scores.map((score, index) => {
      const color = score.id === highlightId ? COLOR_HIGHLIGHT : COLOR_ROW;
      const make = (text: string, originX: number, bold = false) =>
        this.scene.add
          .text(0, 0, text, { ...style, color, fontStyle: bold ? "bold" : "normal" })
          .setOrigin(originX, 0.5);

      return [
        make(`${index + 1}.`, 1, true),
        make(score.name, 0, score.id === highlightId),
        make(TEXTS.leaderboard.bosses(score.defeated, ARENA_BOSSES.length), 0.5),
        make(formatRunTime(score.timeMs), 1),
      ];
    });
  }

  private clearRows(): void {
    this.rows.flat().forEach((text) => text.destroy());
    this.rows = [];
  }
}
