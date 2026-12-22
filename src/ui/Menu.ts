// Menu de opções reaproveitável (tela inicial, pausa, painéis de opções).
// Teclado: ↑ ↓ (ou W S) escolhem, Enter (ou E, J, Espaço) confirma.
// Mouse: passar por cima seleciona, clicar confirma.
// A opção escolhida aparece dourada e entre ◆ ◆.
// Estilo "left" (tela inicial): lista alinhada à esquerda; a opção escolhida
// ganha um losango dourado ao lado e um sublinhado que vai sumindo.

import Phaser from "phaser";
import { audio } from "../audio/engine";
import { fontPx } from "../systems/preferences";

export interface MenuOption {
  /** Texto da opção (função, para acompanhar troca de idioma). */
  label: () => string;
  onSelect: () => void;
  /** Cor especial (ex.: vermelho para confirmação); undefined = cor normal. */
  color?: () => string | undefined;
}

const COLOR_SELECTED = "#f0dfac";
const COLOR_IDLE = "#8f9a86";
/** Cores do estilo "left" (sobre o fundo escuro da tela inicial). */
const LEFT_SELECTED = "#ffe9a8";
const LEFT_IDLE = "#cfc7a8";
const GOLD = 0xf7d77f;
/** Altura mínima (px) da área de toque de uma opção sozinha (ex.: "Voltar"). */
const MIN_TAP_HEIGHT = 44;

export interface MenuStyle {
  /** center: opções no meio com ◆ ◆. left: lista à esquerda com losango. */
  align?: "center" | "left";
  /** Tamanho base da fonte (cresce com "Texto: grande"). */
  fontSize?: number;
}

export class Menu {
  /** false = ignora teclado e mouse (ex.: enquanto a tela escurece). */
  enabled = true;
  /** Chamado sempre que a opção selecionada muda. */
  onSelectionChange?: () => void;

  private options: MenuOption[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private selected = 0;
  private x = 0;
  private top = 0;
  private fontSize: number;
  /** Estilo "left": largura (px) onde o texto quebra e da área clicável. */
  private columnWidth = 0;
  /** Estilo "left": losango e sublinhado da opção escolhida. */
  private readonly decoration?: Phaser.GameObjects.Graphics;

  private readonly keys: {
    up: Phaser.Input.Keyboard.Key[];
    down: Phaser.Input.Keyboard.Key[];
    confirm: Phaser.Input.Keyboard.Key[];
  };

  private readonly left: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private spacing = 46,
    style: MenuStyle = {},
  ) {
    this.left = style.align === "left";
    this.fontSize = style.fontSize ?? 22;

    if (this.left) {
      this.decoration = scene.add.graphics();
    }

    const keyboard = scene.input.keyboard;

    if (!keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    const { KeyCodes } = Phaser.Input.Keyboard;
    const add = (code: number): Phaser.Input.Keyboard.Key =>
      keyboard.addKey(code);

    this.keys = {
      up: [add(KeyCodes.UP), add(KeyCodes.W)],
      down: [add(KeyCodes.DOWN), add(KeyCodes.S)],
      confirm: [
        add(KeyCodes.ENTER),
        add(KeyCodes.SPACE),
        add(KeyCodes.E),
        add(KeyCodes.J),
      ],
    };
  }

  /** Posição (0, 1, 2...) da opção destacada agora. */
  get selectedIndex(): number {
    return this.selected;
  }

  /** Troca as opções do menu. Lista vazia = menu escondido. */
  setOptions(options: MenuOption[], selected = 0): void {
    for (const text of this.texts) {
      text.destroy();
    }

    this.options = options;
    this.selected = Math.min(selected, Math.max(0, options.length - 1));

    this.texts = options.map((_, index) => {
      const text = this.scene.add
        .text(0, 0, "", {
          fontFamily: "Georgia, serif",
          // Cresce com a opção "Texto: grande" (painel Opções).
          fontSize: fontPx(this.fontSize),
          color: this.left ? LEFT_IDLE : COLOR_IDLE,
          stroke: "#0d140f",
          strokeThickness: 4,
        })
        .setOrigin(this.left ? 0 : 0.5, 0.5);

      // A área clicável é a linha do item (refeita em layoutLeft / fitCenterAreas).
      text.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, 10, 10),
        Phaser.Geom.Rectangle.Contains,
      );
      text.input!.cursor = "pointer";

      text.on("pointerover", () => {
        if (this.enabled) this.select(index);
      });

      text.on("pointerdown", () => {
        if (!this.enabled) return;
        this.select(index);
        this.confirm();
      });

      return text;
    });

    this.setPosition(this.x, this.top);
    this.refresh();

    if (options.length === 0) {
      this.clearDecoration();
    }
  }

  /** Estilo "left": limpa o desenho do losango ao esconder o menu. */
  private clearDecoration(): void {
    this.decoration?.clear();
  }

  /** Largura (px) da opção mais longa, como está escrita agora. */
  get widestLabelWidth(): number {
    return Math.max(0, ...this.texts.map((text) => text.width));
  }

  /** Quantas opções o menu tem. */
  get optionCount(): number {
    return this.options.length;
  }

  /** Muda a distância entre as opções (ex.: telas baixas). */
  setSpacing(spacing: number): void {
    this.spacing = spacing;
    this.setPosition(this.x, this.top);
  }

  /**
   * Posição: x do centro (no estilo "left", x da esquerda) e y da primeira
   * opção.
   */
  setPosition(x: number, top: number): void {
    this.x = x;
    this.top = top;

    if (this.left) {
      this.layoutLeft();
      return;
    }

    this.texts.forEach((text, index) => {
      text.setPosition(x, top + index * this.spacing);
    });
    this.fitCenterAreas();
  }

  /** Altura da área de toque: a linha inteira, sem invadir a opção vizinha. */
  private tapHeight(textHeight: number): number {
    const row = Math.max(this.spacing, textHeight);

    return this.texts.length === 1 ? Math.max(row, MIN_TAP_HEIGHT) : row;
  }

  /** Estilo "center": a área de toque é maior que o texto (dedo grande). */
  private fitCenterAreas(): void {
    for (const text of this.texts) {
      const area = text.input?.hitArea as Phaser.Geom.Rectangle | undefined;
      const height = this.tapHeight(text.height);

      area?.setTo(-24, (text.height - height) / 2, text.width + 48, height);
    }
  }

  /** Estilo "left": muda o tamanho base da fonte (ex.: telas baixas). */
  setFontSize(fontSize: number): void {
    this.fontSize = fontSize;

    for (const text of this.texts) {
      text.setFontSize(fontPx(fontSize));
    }

    this.refresh();
  }

  /** Estilo "left": largura (px) da coluna; textos mais longos quebram a linha. */
  setColumnWidth(width: number): void {
    this.columnWidth = Math.max(0, width);
    this.refresh();
  }

  /** Estilo "left": recuo do texto em relação ao x do menu (espaço do losango). */
  private get indent(): number {
    return Math.round(this.fontSize * 1.15);
  }

  /** Estilo "left": põe cada opção abaixo da anterior (as que quebram ocupam mais). */
  private layoutLeft(): void {
    let y = this.top;

    this.texts.forEach((text) => {
      text.setPosition(this.x + this.indent, y);

      const area = text.input?.hitArea as Phaser.Geom.Rectangle | undefined;

      const height = this.tapHeight(text.height);

      area?.setTo(
        -this.indent,
        (text.height - height) / 2,
        this.indent + text.width + 24,
        height,
      );

      y += Math.max(this.spacing, text.height + 10);
    });

    this.drawDecoration();
  }

  /** Estilo "left": losango dourado e sublinhado na opção escolhida. */
  private drawDecoration(): void {
    const g = this.decoration;

    if (!g) return;

    g.clear();

    const text = this.texts[this.selected];

    if (!text) return;

    const size = Math.max(5, Math.round(this.fontSize * 0.22));
    const cx = this.x + Math.round(size * 1.2);

    g.fillStyle(GOLD, 0.25);
    g.fillCircle(cx, text.y, size * 2.1);
    g.fillStyle(GOLD, 1);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(cx, text.y - size),
        new Phaser.Math.Vector2(cx + size, text.y),
        new Phaser.Math.Vector2(cx, text.y + size),
        new Phaser.Math.Vector2(cx - size, text.y),
      ],
      true,
    );

    // Sublinhado dourado que vai sumindo para a direita.
    const lineY = Math.round(text.y + text.height / 2 + 1);
    const lineWidth = Math.min(Math.max(text.width + 70, 230), 340);
    const steps = 24;

    for (let i = 0; i < steps; i++) {
      g.fillStyle(0xd4a84e, 1 - i / steps);
      g.fillRect(
        this.x + this.indent + (lineWidth / steps) * i,
        lineY,
        Math.ceil(lineWidth / steps) + 1,
        2,
      );
    }
  }

  /** Redesenha os textos (ex.: depois de trocar o idioma). */
  refresh(): void {
    this.texts.forEach((text, index) => {
      const option = this.options[index];
      const isSelected = index === this.selected;
      const label = option.label();

      if (this.left) {
        text.setWordWrapWidth(this.columnWidth > 0 ? this.columnWidth : null, true);
        text.setText(label);
        text.setColor(
          option.color?.() ?? (isSelected ? LEFT_SELECTED : LEFT_IDLE),
        );
      } else {
        text.setText(isSelected ? `◆  ${label}  ◆` : label);
        text.setColor(
          option.color?.() ?? (isSelected ? COLOR_SELECTED : COLOR_IDLE),
        );
      }
    });

    if (this.left) {
      this.layoutLeft();
    } else {
      this.fitCenterAreas();
    }
  }

  /** Lê o teclado. Chame no update() da cena. */
  update(): void {
    if (!this.enabled || this.options.length === 0) {
      return;
    }

    const pressed = (keys: Phaser.Input.Keyboard.Key[]): boolean =>
      keys.some((key) => Phaser.Input.Keyboard.JustDown(key));

    if (pressed(this.keys.up)) this.move(-1);
    if (pressed(this.keys.down)) this.move(1);
    if (pressed(this.keys.confirm)) this.confirm();
  }

  private move(delta: number): void {
    const count = this.options.length;
    this.select((this.selected + delta + count) % count);
  }

  private select(index: number): void {
    if (index === this.selected) {
      return;
    }

    this.selected = index;
    audio.play("tick");
    this.onSelectionChange?.();
    this.refresh();
  }

  private confirm(): void {
    this.options[this.selected]?.onSelect();
  }
}
