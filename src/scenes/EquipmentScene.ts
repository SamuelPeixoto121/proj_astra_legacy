// Tela de equipamento (inventário): abre por cima da área com Tab (a área
// fica pausada, como no menu de pausa). Inspirada no Path of Exile 2:
// - esquerda: atributos do herói (com a mudança que um item causaria);
// - centro: espaços de equipamento em volta do herói e os frascos (poções);
// - direita: a mochila em grade (cada item ocupa vários quadrados).
//
// Como no PoE2: clique num item para pegá-lo (ele fica preso ao cursor) e
// clique no lugar onde quer soltá-lo; também dá para arrastar. Soltar sobre
// outro item troca os dois. Botão direito (ou Enter) equipa / tira na hora;
// botão direito com um item na mão devolve ele ao lugar de onde saiu.
// Passar o mouse sobre um item mostra o tooltip com os atributos e a
// comparação com o item em uso.
// Setas escolhem um item (teclado). Tab fecha; Esc cancela ou fecha.
//
// Só arma, armadura e amuleto têm itens hoje; os outros espaços (capacete,
// luvas, botas, cinto, anéis) já aparecem, mas ficam vazios até existirem
// itens para eles.
//
// Tudo é desenhado num "quadro" de tamanho fixo (DESIGN_WIDTH x
// DESIGN_HEIGHT) que diminui em telas pequenas.

import Phaser from "phaser";
import { PLAYER_STATS, POTION_STATS } from "../config";
import { isTouchMode } from "../ui/touchControls";
import { TEXTS, type Localized } from "../i18n/texts";
import { audio } from "../audio/engine";
import { progress, saveProgress } from "../systems/progress";
import { getTextScale, isColorblindMode } from "../systems/preferences";
import {
  ITEM_RARITY,
  RARITY_COLORS,
  RARITY_PIPS,
  equipItem,
  getEquippedItem,
  getHeroLook,
  getHeroStats,
  getItemSlot,
  ownsItem,
  unequipSlot,
  type HeroStats,
} from "../systems/equipment";
import {
  BAG_COLUMNS,
  BAG_ROWS,
  ITEM_SIZES,
  findFreeSpot,
  insideBag,
  loadBagLayout,
  normalizeLayout,
  overlappingItems,
  saveBagLayout,
  type BagLayout,
  type BagPosition,
} from "../systems/bagLayout";
import { formatStat, getStatLines, type ItemStatLine } from "../systems/itemStats";
import { getLevelProgress } from "../systems/leveling";
import {
  ITEM_IDS,
  type EquippedItems,
  type EquipmentSlot,
  type ItemId,
} from "../types";
import {
  createPlayerFigure,
  setPlayerLook,
  type PlayerFigure,
} from "../characters/player";
import { ITEM_ICON_FRAMES, PIXEL_SCALE } from "../sprites/pixelSprites";
import { createItemIcon } from "../ui/itemIcon";
import { EQUIPMENT_SCENE_KEY } from "./areas";

export interface EquipmentSceneData {
  /** Chave da cena da área que foi pausada. */
  areaKey: string;
  /** Vida atual do herói (só para mostrar). */
  health: number;
}

const DESIGN_WIDTH = 920;
const DESIGN_HEIGHT = 500;

/** Lado de um quadrado da grade (mochila e espaços de equipamento). */
const CELL = 32;

// Visual escuro, no estilo do PoE2.
const COLORS = {
  background: 0x070605,
  panel: 0x110f0d,
  slot: 0x0c0a09,
  gridLine: 0x1d1813,
  bronze: 0x6a5634,
  bronzeDark: 0x2a2216,
  gold: 0xc8a45c,
  highlight: 0xe6c36a,
  good: 0x3f9e4d,
  bad: 0xb0303a,
};

const TEXT_COLORS = {
  title: "#c8a45c",
  label: "#8b8578",
  value: "#e3d6bb",
  better: "#63c74d",
  worse: "#e0505a",
  magic: "#8f95ff",
  flavor: "#af6025",
  muted: "#5d574c",
};

// Posições (centro do quadro = 0, 0).
const MIDDLE_X = -55;
const BAG_LEFT = 120;
const BAG_TOP = -165;

/** Quanto (em pixels) o mouse precisa andar para virar "arrastar". */
const DRAG_THRESHOLD = 8;

type SocketId =
  | "helmet"
  | "amulet"
  | "weapon"
  | "armor"
  | "gloves"
  | "belt"
  | "ring1"
  | "ring2"
  | "boots";

/** Espaço de equipamento no boneco. slot = null: ainda não há itens para ele. */
interface Socket {
  id: SocketId;
  slot: EquipmentSlot | null;
  label: Localized;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SOCKETS: Socket[] = [
  { id: "helmet", slot: null, label: TEXTS.equipment.moreSlots.helmet, x: MIDDLE_X, y: -150, w: 2, h: 2 },
  { id: "amulet", slot: "amulet", label: TEXTS.equipment.slots.amulet, x: MIDDLE_X + 56, y: -138, w: 1, h: 1 },
  { id: "weapon", slot: "weapon", label: TEXTS.equipment.slots.weapon, x: MIDDLE_X - 105, y: -68, w: 2, h: 3 },
  { id: "armor", slot: "armor", label: TEXTS.equipment.slots.armor, x: MIDDLE_X, y: -68, w: 2, h: 3 },
  { id: "gloves", slot: null, label: TEXTS.equipment.moreSlots.gloves, x: MIDDLE_X + 105, y: -68, w: 2, h: 2 },
  { id: "belt", slot: null, label: TEXTS.equipment.moreSlots.belt, x: MIDDLE_X, y: 0, w: 2, h: 1 },
  { id: "ring1", slot: null, label: TEXTS.equipment.moreSlots.ring, x: MIDDLE_X - 56, y: 0, w: 1, h: 1 },
  { id: "ring2", slot: null, label: TEXTS.equipment.moreSlots.ring, x: MIDDLE_X + 56, y: 0, w: 1, h: 1 },
  { id: "boots", slot: null, label: TEXTS.equipment.moreSlots.boots, x: MIDDLE_X, y: 64, w: 2, h: 2 },
];

const FLASK = { w: 36, h: 56, y: 165, step: 48 };

/** Para onde o cursor (mouse ou teclado) aponta. */
type Hit =
  | { kind: "socket"; socket: Socket }
  | { kind: "bag"; cell: BagPosition; id: ItemId | null }
  | { kind: "flask"; index: number };

/** Item preso ao cursor. origin = de onde saiu (null: veio de uma troca). */
interface Held {
  id: ItemId;
  origin: { kind: "bag"; pos: BagPosition } | { kind: "socket"; slot: EquipmentSlot } | null;
  ghost: Phaser.GameObjects.Container;
  /** Posição do ponteiro quando pegou (para saber se virou arrastar). */
  startX: number;
  startY: number;
  /** O botão ainda está apertado desde o clique que pegou o item. */
  pressing: boolean;
  dragged: boolean;
}

/** Uma linha da coluna de atributos. */
interface StatRow {
  label: Localized;
  get: (stats: HeroStats) => number;
  format: (value: number) => string;
  higherIsBetter: boolean;
  valueText?: Phaser.GameObjects.Text;
}

interface TooltipLine {
  label: Localized;
  value: string;
  delta?: { text: string; better: boolean };
}

interface TooltipModel {
  name: string;
  nameColor: string;
  sub: string;
  lines: TooltipLine[];
  description?: string;
  note?: string;
  hint?: string;
}

const TOOLTIP_WIDTH = 270;
const TOOLTIP_MAX_LINES = 3;

const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

export class EquipmentScene extends Phaser.Scene {
  private areaKey = "";
  private health = 0;
  private leaving = false;

  private overlay!: Phaser.GameObjects.Rectangle;
  /** O quadro inteiro (tudo fica dentro dele). */
  private root!: Phaser.GameObjects.Container;
  /** Itens, silhuetas e destaques (refeitos a cada mudança). */
  private itemLayer!: Phaser.GameObjects.Container;
  private highlight!: Phaser.GameObjects.Graphics;
  private dropPreview!: Phaser.GameObjects.Graphics;
  private focusRing!: Phaser.GameObjects.Graphics;

  /**
   * Todos os textos do quadro, com as medidas originais (ver applyTextScale).
   * stroke fica undefined até a primeira vez que a escala é aplicada.
   */
  private crispTexts: {
    text: Phaser.GameObjects.Text;
    fontSize: number;
    wrapWidth?: number;
    stroke?: number;
  }[] = [];

  private layoutData: BagLayout = {};
  private held: Held | null = null;
  /** Toque: item já tocado uma vez (o próximo toque nele equipa / tira). */
  private tappedItem: ItemId | null = null;
  private hover: Hit | null = null;
  /** Onde o tooltip aparece quando o teclado escolhe (null = junto do mouse). */
  private tipAnchor: { x: number; y: number } | null = null;
  // Começa longe de tudo: o tooltip só aparece depois que o mouse se mexe.
  private pointerFrame = { x: 9999, y: 9999 };

  private statRows: StatRow[] = [];
  private healthValue!: Phaser.GameObjects.Text;
  private levelValue!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private statusTimer?: Phaser.Time.TimerEvent;
  private heroFigure!: PlayerFigure;

  private tip!: Phaser.GameObjects.Container;
  private tipBackground!: Phaser.GameObjects.Graphics;
  private tipName!: Phaser.GameObjects.Text;
  private tipSub!: Phaser.GameObjects.Text;
  private tipLabels: Phaser.GameObjects.Text[] = [];
  private tipValues: Phaser.GameObjects.Text[] = [];
  private tipDeltas: Phaser.GameObjects.Text[] = [];
  private tipDescription!: Phaser.GameObjects.Text;
  private tipNote!: Phaser.GameObjects.Text;
  private tipHint!: Phaser.GameObjects.Text;

  /** Itens que o teclado consegue escolher (refeito a cada mudança). */
  private targets: { hit: Hit; x: number; y: number }[] = [];
  private focusIndex = 0;

  private keys!: {
    up: Phaser.Input.Keyboard.Key[];
    down: Phaser.Input.Keyboard.Key[];
    left: Phaser.Input.Keyboard.Key[];
    right: Phaser.Input.Keyboard.Key[];
    confirm: Phaser.Input.Keyboard.Key[];
    back: Phaser.Input.Keyboard.Key[];
    tab: Phaser.Input.Keyboard.Key[];
  };

  constructor() {
    super(EQUIPMENT_SCENE_KEY);
  }

  create(data: EquipmentSceneData): void {
    this.areaKey = data.areaKey;
    this.health = data.health;
    this.leaving = false;
    this.crispTexts = [];
    this.held = null;
    this.tappedItem = null;
    this.hover = null;
    this.tipAnchor = null;
    this.pointerFrame = { x: 9999, y: 9999 };
    this.focusIndex = 0;
    this.tipLabels = [];
    this.tipValues = [];
    this.tipDeltas = [];
    this.layoutData = loadBagLayout();

    this.overlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.78)
      .setOrigin(0, 0);

    this.root = this.add.container(0, 0);

    this.createFrame();
    this.createCloseButton();
    this.createAttributesColumn();
    this.createHeroColumn();
    this.createBagColumn();

    this.highlight = this.add.graphics();
    this.itemLayer = this.add.container(0, 0);
    this.dropPreview = this.add.graphics();
    this.focusRing = this.add.graphics();
    this.root.add([this.highlight, this.itemLayer, this.dropPreview, this.focusRing]);

    this.statusText = this.text(0, 205, "", 13, TEXT_COLORS.worse, true).setOrigin(0.5);

    this.createTooltip();
    this.setupKeys();
    this.setupPointer();
    this.refresh();
    this.layout();

    this.scale.on("resize", this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.layout, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    });

    audio.play("tick");
  }

  private t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  /** Centraliza o quadro e diminui ele se a tela for pequena. */
  private layout(): void {
    const { width, height } = this.scale;
    // "Texto: grande" aumenta o quadro todo; a tela é o limite.
    const scale = Math.min(
      getTextScale(),
      (width - 16) / DESIGN_WIDTH,
      (height - 16) / DESIGN_HEIGHT,
    );

    this.overlay.setSize(width, height);
    this.root.setPosition(width / 2, height / 2).setScale(scale);
    this.applyTextScale(scale);
  }

  /**
   * O quadro diminui com setScale, mas texto encolhido com pixelArt fica com
   * as letras quebradas. Então cada texto ganha a escala inversa (1/scale) e
   * uma fonte `scale` vezes menor: na tela, ele é desenhado já no tamanho
   * final (nítido) e continua no mesmo lugar do quadro.
   */
  private applyTextScale(scale: number): void {
    for (const entry of this.crispTexts) {
      const { text } = entry;

      entry.stroke ??= text.style.strokeThickness;

      text
        .setFontSize(`${Math.max(isTouchMode() ? 9 : 8, Math.round(entry.fontSize * scale))}px`)
        .setStroke(text.style.stroke, Math.round(entry.stroke * scale))
        .setScale(1 / scale);

      if (entry.wrapWidth !== undefined) {
        text.setWordWrapWidth(Math.round(entry.wrapWidth * scale));
      }
    }

    // Os textos mudaram de tamanho: o tooltip precisa ser medido de novo.
    if (this.tip) {
      this.updateTooltip();
    }
  }

  /** Quebra de linha na largura indicada (em medidas do quadro). */
  private wrapText(
    text: Phaser.GameObjects.Text,
    width: number,
  ): Phaser.GameObjects.Text {
    const entry = this.crispTexts.find((item) => item.text === text);

    if (entry) {
      entry.wrapWidth = width;
    }

    return text.setWordWrapWidth(width);
  }

  // ---------------------------------------------------------------------------
  // Criação (partes fixas)
  // ---------------------------------------------------------------------------

  private text(
    x: number,
    y: number,
    content: string,
    fontSize: number,
    color: string,
    bold = false,
    parent: Phaser.GameObjects.Container = this.root,
  ): Phaser.GameObjects.Text {
    const text = this.add.text(x, y, content, {
      fontFamily: "Georgia, serif",
      fontSize: `${fontSize}px`,
      fontStyle: bold ? "bold" : "normal",
      color,
      stroke: "#000000",
      strokeThickness: 3,
    });

    parent.add(text);
    this.crispTexts.push({ text, fontSize });

    return text;
  }

  /** Painel escuro com borda de bronze e losangos dourados nos cantos. */
  private darkPanel(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number): void {
    const left = cx - w / 2;
    const top = cy - h / 2;

    g.fillStyle(COLORS.panel, 1).fillRect(left, top, w, h);
    g.lineStyle(2, COLORS.bronzeDark, 1).strokeRect(left, top, w, h);
    g.lineStyle(1, COLORS.bronze, 1).strokeRect(left + 3, top + 3, w - 6, h - 6);

    for (const [px, py] of [
      [left + 3, top + 3],
      [left + w - 3, top + 3],
      [left + 3, top + h - 3],
      [left + w - 3, top + h - 3],
    ]) {
      g.fillStyle(COLORS.gold, 1).fillPoints(
        [
          new Phaser.Math.Vector2(px, py - 4),
          new Phaser.Math.Vector2(px + 4, py),
          new Phaser.Math.Vector2(px, py + 4),
          new Phaser.Math.Vector2(px - 4, py),
        ],
        true,
      );
    }
  }

  private createFrame(): void {
    const g = this.add.graphics();

    // Moldura geral: preto com friso de bronze duplo.
    g.fillStyle(COLORS.background, 1).fillRect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    g.lineStyle(3, COLORS.bronzeDark, 1).strokeRect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
    g.lineStyle(1, COLORS.bronze, 1).strokeRect(-DESIGN_WIDTH / 2 + 5, -DESIGN_HEIGHT / 2 + 5, DESIGN_WIDTH - 10, DESIGN_HEIGHT - 10);

    // Friso dourado dos lados do título.
    for (const side of [-1, 1]) {
      g.fillStyle(COLORS.gold, 1).fillRect(side * 215 - 100, -225, 200, 1);
      g.fillStyle(COLORS.bronze, 1).fillRect(side * 215 - 100, -222, 200, 1);
    }

    this.darkPanel(g, -335, 3, 220, 402);
    this.darkPanel(g, MIDDLE_X, 3, 320, 402);
    this.darkPanel(g, 280, 3, 330, 402);

    this.root.add(g);

    this.text(0, -224, this.t(TEXTS.equipment.title), 24, TEXT_COLORS.title, true).setOrigin(0.5);

    this.text(0, 230, this.t(isTouchMode() ? TEXTS.touch.equipmentHint : TEXTS.equipment.hint), isTouchMode() ? 16 : 12, TEXT_COLORS.label)
      .setOrigin(0.5)
      .setStroke("#000000", 0);
  }

  /**
   * Botão ✕ no canto de cima (fecha como Tab/Esc). Importante no celular,
   * onde não há teclado.
   */
  private createCloseButton(): void {
    const x = DESIGN_WIDTH / 2 - 26;
    const y = -DESIGN_HEIGHT / 2 + 26;
    const button = this.add
      .image(x, y, "ui-close")
      .setScale(PIXEL_SCALE)
      .setInteractive({ useHandCursor: true });

    button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => button.setTint(0xffd0c0));
    button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => button.clearTint());
    button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.close());

    this.root.add(button);
  }

  /** Coluna da esquerda: nível, vida e atributos. */
  private createAttributesColumn(): void {
    const stats = TEXTS.equipment.stats;
    const seconds = (value: number): string =>
      this.t(TEXTS.equipment.secondsValue(value));

    this.text(-335, -184, this.t(TEXTS.equipment.attributes), 16, TEXT_COLORS.title, true)
      .setOrigin(0.5);

    this.statRows = [
      { label: stats.damage, get: (s) => s.attackDamage, format: (v) => `${v}`, higherIsBetter: true },
      { label: stats.attackInterval, get: (s) => s.attackCooldown, format: seconds, higherIsBetter: false },
      { label: stats.defense, get: (s) => Math.round((1 - s.damageTaken) * 100), format: (v) => `${v}%`, higherIsBetter: true },
      { label: stats.speed, get: (s) => Math.round((s.speed / PLAYER_STATS.speed) * 100), format: (v) => `${v}%`, higherIsBetter: true },
      { label: stats.potionHeal, get: (s) => s.potionHeal, format: (v) => `+${v}`, higherIsBetter: true },
      { label: stats.rollCooldown, get: (s) => s.rollCooldown, format: seconds, higherIsBetter: false },
    ];

    const rowY = (index: number): number => -148 + index * 44;

    this.statLabel(stats.level, rowY(0));
    this.levelValue = this.statValue(rowY(0)).setColor("#e6c36a");

    this.statLabel(stats.health, rowY(1));
    this.healthValue = this.statValue(rowY(1));

    this.statRows.forEach((row, index) => {
      this.statLabel(row.label, rowY(index + 2));
      row.valueText = this.statValue(rowY(index + 2));
    });
  }

  private statLabel(label: Localized, y: number): void {
    // Nome em cima, valor embaixo (à direita): cabe "atual → novo".
    this.text(-433, y - 9, this.t(label), 12, TEXT_COLORS.label).setOrigin(0, 0.5);

    const line = this.add.rectangle(-335, y + 24, 196, 1, COLORS.gridLine);

    this.root.add(line);
  }

  private statValue(y: number): Phaser.GameObjects.Text {
    return this.text(-237, y + 10, "", 15, TEXT_COLORS.value, true).setOrigin(1, 0.5);
  }

  /** Coluna do meio: espaços de equipamento, herói e frascos. */
  private createHeroColumn(): void {
    const g = this.add.graphics();

    // Os desenhos vêm primeiro: os textos dos espaços ficam por cima.
    this.root.add(g);

    // Sombra do herói.
    g.fillStyle(0x000000, 0.45).fillEllipse(-148, 126, 70, 16);

    for (const socket of SOCKETS) {
      const w = socket.w * CELL;
      const h = socket.h * CELL;

      g.fillStyle(COLORS.slot, 1).fillRect(socket.x - w / 2, socket.y - h / 2, w, h);
      g.lineStyle(2, COLORS.bronzeDark, 1).strokeRect(socket.x - w / 2, socket.y - h / 2, w, h);
      g.lineStyle(1, COLORS.bronze, 0.7).strokeRect(socket.x - w / 2 + 2, socket.y - h / 2 + 2, w - 4, h - 4);

      // Espaços sem itens no jogo: o nome fica escrito, bem apagado.
      if (!socket.slot && socket.w * socket.h > 1) {
        this.text(socket.x, socket.y, this.t(socket.label), 10, TEXT_COLORS.muted)
          .setOrigin(0.5)
          .setStroke("#000000", 0);
      } else if (!socket.slot) {
        // Anel: só um aro apagado (o nome aparece no tooltip).
        g.lineStyle(2, COLORS.bronzeDark, 1).strokeCircle(socket.x, socket.y, 7);
      }
    }

    // Frascos (poções).
    this.text(MIDDLE_X, 128, this.t(TEXTS.equipment.potions), 12, TEXT_COLORS.label)
      .setOrigin(0.5);

    for (let i = 0; i < POTION_STATS.max; i++) {
      const x = MIDDLE_X + (i - (POTION_STATS.max - 1) / 2) * FLASK.step;

      g.fillStyle(COLORS.slot, 1).fillRect(x - FLASK.w / 2, FLASK.y - FLASK.h / 2, FLASK.w, FLASK.h);
      g.lineStyle(2, COLORS.bronzeDark, 1).strokeRect(x - FLASK.w / 2, FLASK.y - FLASK.h / 2, FLASK.w, FLASK.h);
      g.lineStyle(1, COLORS.bronze, 0.7).strokeRect(x - FLASK.w / 2 + 2, FLASK.y - FLASK.h / 2 + 2, FLASK.w - 4, FLASK.h - 4);
    }

    this.heroFigure = createPlayerFigure(this, -148, 92);
    // Herói em pixel art: cada pixel da arte vira 5 pixels na tela.
    this.heroFigure.container.setScale(5 / PIXEL_SCALE);
    this.root.add(this.heroFigure.container);
  }

  /** Coluna da direita: a mochila em grade. */
  private createBagColumn(): void {
    this.text(280, -184, this.t(TEXTS.equipment.inventory), 16, TEXT_COLORS.title, true)
      .setOrigin(0.5);

    const g = this.add.graphics();

    g.fillStyle(COLORS.slot, 1).fillRect(BAG_LEFT, BAG_TOP, BAG_COLUMNS * CELL, BAG_ROWS * CELL);
    g.lineStyle(1, COLORS.gridLine, 1);

    for (let i = 0; i <= BAG_COLUMNS; i++) {
      g.lineBetween(BAG_LEFT + i * CELL, BAG_TOP, BAG_LEFT + i * CELL, BAG_TOP + BAG_ROWS * CELL);
    }

    for (let j = 0; j <= BAG_ROWS; j++) {
      g.lineBetween(BAG_LEFT, BAG_TOP + j * CELL, BAG_LEFT + BAG_COLUMNS * CELL, BAG_TOP + j * CELL);
    }

    g.lineStyle(2, COLORS.bronzeDark, 1).strokeRect(BAG_LEFT - 1, BAG_TOP - 1, BAG_COLUMNS * CELL + 2, BAG_ROWS * CELL + 2);

    this.root.add(g);
  }

  // ---------------------------------------------------------------------------
  // Tooltip
  // ---------------------------------------------------------------------------

  private createTooltip(): void {
    this.tip = this.add.container(0, 0).setVisible(false);
    this.root.add(this.tip);

    this.tipBackground = this.add.graphics();
    this.tip.add(this.tipBackground);

    const add = (size: number, color: string, bold = false): Phaser.GameObjects.Text =>
      this.text(0, 0, "", size, color, bold, this.tip);

    this.tipName = add(16, TEXT_COLORS.value, true).setOrigin(0.5, 0);
    this.tipSub = add(11, TEXT_COLORS.label).setOrigin(0.5, 0);

    for (let i = 0; i < TOOLTIP_MAX_LINES; i++) {
      this.tipLabels.push(add(13, TEXT_COLORS.magic).setOrigin(0, 0));
      this.tipValues.push(add(13, TEXT_COLORS.magic, true).setOrigin(1, 0));
      this.tipDeltas.push(add(11, TEXT_COLORS.better).setOrigin(1, 0));
    }

    this.tipDescription = this.wrapText(add(12, TEXT_COLORS.flavor).setOrigin(0, 0), TOOLTIP_WIDTH - 24)
      .setFontStyle("italic");
    this.tipNote = this.wrapText(add(11, TEXT_COLORS.label).setOrigin(0, 0), TOOLTIP_WIDTH - 24);
    this.tipHint = this.wrapText(add(11, TEXT_COLORS.label).setOrigin(0.5, 0), TOOLTIP_WIDTH - 24);
  }

  /** Monta o tooltip para o que está sob o cursor (nada, se estiver segurando um item). */
  private updateTooltip(): void {
    const model = this.held ? null : this.buildTooltipModel(this.hover);

    if (!model) {
      this.tip.setVisible(false);
      return;
    }

    this.renderTooltip(model);
  }

  private buildTooltipModel(hit: Hit | null): TooltipModel | null {
    if (!hit) {
      return null;
    }

    const equipment = TEXTS.equipment;

    if (hit.kind === "flask") {
      const used = hit.index < progress.potions;

      return {
        name: this.t(equipment.flask.name),
        nameColor: TEXT_COLORS.value,
        sub: this.t(equipment.flask.kind),
        lines: [],
        description: this.t(equipment.flask.heal(getHeroStats().potionHeal)),
        note: this.t(equipment.flask.charges(progress.potions, POTION_STATS.max)),
        hint: used ? this.t(isTouchMode() ? TEXTS.touch.useFlask : equipment.flask.use) : undefined,
      };
    }

    if (hit.kind === "socket" && !hit.socket.slot) {
      return {
        name: this.t(hit.socket.label),
        nameColor: TEXT_COLORS.muted,
        sub: "",
        lines: [],
        description: this.t(equipment.reservedSlot),
      };
    }

    const slot = hit.kind === "socket" ? hit.socket.slot : null;
    const id = hit.kind === "socket" && slot ? getEquippedItem(slot) : hit.kind === "bag" ? hit.id : null;

    if (hit.kind === "bag" && !id) {
      return null;
    }

    const itemSlot = slot ?? (id ? getItemSlot(id) : null);

    if (!itemSlot) {
      return null;
    }

    // Espaço vazio do herói (soco, sem armadura, sem amuleto).
    if (!id) {
      const empty = equipment.emptySlot[itemSlot];

      return {
        name: this.t(empty.name),
        nameColor: TEXT_COLORS.muted,
        sub: this.t(equipment.slots[itemSlot]),
        lines: this.statLinesFor(itemSlot, null, null),
        description: this.t(empty.description),
      };
    }

    const rarity = ITEM_RARITY[id];
    const equippedHere = getEquippedItem(itemSlot);
    const inBag = hit.kind === "bag";
    const replaces = inBag && equippedHere
      ? this.t(equipment.replaces(TEXTS.items[equippedHere].name))
      : undefined;

    return {
      name: this.t(TEXTS.items[id].name),
      nameColor: hex(RARITY_COLORS[rarity]),
      sub: `${this.t(equipment.rarity[rarity])}  •  ${this.t(equipment.slots[itemSlot])}`,
      lines: this.statLinesFor(itemSlot, id, inBag ? equippedHere : null, inBag),
      description: this.t(TEXTS.items[id].description),
      note: replaces,
      hint: isTouchMode()
        ? this.t(inBag ? TEXTS.touch.tapEquip : TEXTS.touch.tapRemove)
        : inBag
        ? `${this.t(equipment.tip.pickUp)}  •  ${this.t(equipment.tip.equip)}`
        : `${this.t(equipment.tip.pickUp)}  •  ${this.t(equipment.tip.remove)}`,
    };
  }

  /** Linhas de atributos; compara com o item em uso (verde melhor, vermelho pior). */
  private statLinesFor(
    slot: EquipmentSlot,
    id: ItemId | null,
    compareTo: ItemId | null,
    compare = false,
  ): TooltipLine[] {
    const labels = TEXTS.equipment.stats;
    const baseline = compare ? getStatLines(slot, compareTo) : [];

    return getStatLines(slot, id).map((line: ItemStatLine) => {
      const other = baseline.find((entry) => entry.key === line.key);
      const result: TooltipLine = { label: labels[line.key], value: formatStat(line.key, line.value) };

      if (other && other.value !== line.value) {
        const diff = line.value - other.value;
        const better = line.higherIsBetter ? diff > 0 : diff < 0;
        const sign = diff > 0 ? "+" : "-";

        result.delta = { text: `(${sign}${formatStat(line.key, Math.abs(diff)).replace(/^\+/, "")})`, better };
      }

      return result;
    });
  }

  private renderTooltip(model: TooltipModel): void {
    const pad = 12;
    const width = TOOLTIP_WIDTH;
    let y = 10;

    this.tip.setVisible(true);

    this.tipName.setText(model.name).setColor(model.nameColor).setPosition(width / 2, y);
    y += this.tipName.displayHeight + 2;

    this.tipSub.setText(model.sub).setPosition(width / 2, y);
    y += model.sub ? this.tipSub.displayHeight + 8 : 4;

    const separators: number[] = [];

    if (model.lines.length > 0) {
      separators.push(y);
      y += 8;
    }

    for (let i = 0; i < TOOLTIP_MAX_LINES; i++) {
      const line = model.lines[i];
      const label = this.tipLabels[i];
      const value = this.tipValues[i];
      const delta = this.tipDeltas[i];

      label.setVisible(Boolean(line));
      value.setVisible(Boolean(line));
      delta.setVisible(Boolean(line?.delta));

      if (!line) {
        continue;
      }

      label.setText(this.t(line.label)).setPosition(pad, y);
      value.setText(line.value).setPosition(width - pad - (line.delta ? 52 : 0), y);

      if (line.delta) {
        delta
          .setText(line.delta.text)
          .setColor(line.delta.better ? TEXT_COLORS.better : TEXT_COLORS.worse)
          .setPosition(width - pad, y + 2);
      }

      y += label.displayHeight + 4;
    }

    const blocks: [Phaser.GameObjects.Text, string | undefined][] = [
      [this.tipDescription, model.description],
      [this.tipNote, model.note],
      [this.tipHint, model.hint],
    ];

    for (const [text, content] of blocks) {
      text.setVisible(Boolean(content));

      if (!content) {
        continue;
      }

      separators.push(y);
      y += 8;

      text.setText(content).setPosition(text === this.tipHint ? width / 2 : pad, y);
      y += text.displayHeight + 6;
    }

    const height = y + 6;
    const g = this.tipBackground;

    g.clear();
    g.fillStyle(0x0a0908, 0.97).fillRect(0, 0, width, height);
    g.lineStyle(2, COLORS.bronzeDark, 1).strokeRect(0, 0, width, height);
    g.lineStyle(1, COLORS.bronze, 1).strokeRect(3, 3, width - 6, height - 6);

    for (const sepY of separators) {
      g.fillStyle(COLORS.bronzeDark, 1).fillRect(pad, sepY, width - pad * 2, 1);
    }

    // Posição: junto do cursor (ou do item escolhido pelo teclado), dentro do quadro.
    const anchor = this.tipAnchor ?? this.pointerFrame;
    let x = anchor.x + 18;
    let top = anchor.y + 14;

    if (x + width > DESIGN_WIDTH / 2 - 6) {
      x = anchor.x - 18 - width;
    }

    top = Math.min(top, DESIGN_HEIGHT / 2 - 6 - height);
    top = Math.max(top, -DESIGN_HEIGHT / 2 + 6);

    this.tip.setPosition(Phaser.Math.Clamp(x, -DESIGN_WIDTH / 2 + 6, DESIGN_WIDTH / 2 - 6 - width), top);
  }

  // ---------------------------------------------------------------------------
  // Entrada: teclado
  // ---------------------------------------------------------------------------

  private setupKeys(): void {
    const keyboard = this.input.keyboard;

    if (!keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    const { KeyCodes } = Phaser.Input.Keyboard;
    const add = (...codes: number[]): Phaser.Input.Keyboard.Key[] =>
      codes.map((code) => keyboard.addKey(code));

    this.keys = {
      up: add(KeyCodes.UP, KeyCodes.W),
      down: add(KeyCodes.DOWN, KeyCodes.S),
      left: add(KeyCodes.LEFT, KeyCodes.A),
      right: add(KeyCodes.RIGHT, KeyCodes.D),
      confirm: add(KeyCodes.ENTER, KeyCodes.SPACE, KeyCodes.E, KeyCodes.J),
      back: add(KeyCodes.ESC),
      tab: add(KeyCodes.TAB),
    };
  }

  /** Move o cursor do teclado para o item mais próximo na direção (dx, dy). */
  private moveFocus(dx: number, dy: number): void {
    if (this.targets.length === 0) {
      return;
    }

    const from = this.targets[this.focusIndex] ?? this.targets[0];
    let best = -1;
    let bestScore = Infinity;

    this.targets.forEach((target, index) => {
      const vx = target.x - from.x;
      const vy = target.y - from.y;
      const along = vx * dx + vy * dy;

      if (target === from || along <= 0) {
        return;
      }

      // Prefere alvos bem alinhados com a direção.
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2;

      if (score < bestScore) {
        bestScore = score;
        best = index;
      }
    });

    if (best >= 0) {
      audio.play("tick");
      this.setKeyboardFocus(best);
    }
  }

  private setKeyboardFocus(index: number): void {
    this.focusIndex = index;

    const target = this.targets[index];

    if (!target) {
      return;
    }

    this.hover = target.hit;
    this.tipAnchor = { x: target.x, y: target.y };
    this.refreshHoverState();
  }

  // ---------------------------------------------------------------------------
  // Entrada: mouse / toque
  // ---------------------------------------------------------------------------

  private setupPointer(): void {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
  }

  /** Posição do mouse dentro do quadro (que pode estar diminuído). */
  private toFrame(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    return {
      x: (pointer.x - this.root.x) / this.root.scale,
      y: (pointer.y - this.root.y) / this.root.scale,
    };
  }

  /** O que existe sob o ponto (x, y) do quadro. */
  private hitAt(x: number, y: number): Hit | null {
    for (const socket of SOCKETS) {
      if (
        Math.abs(x - socket.x) <= (socket.w * CELL) / 2 &&
        Math.abs(y - socket.y) <= (socket.h * CELL) / 2
      ) {
        return { kind: "socket", socket };
      }
    }

    for (let i = 0; i < POTION_STATS.max; i++) {
      const fx = MIDDLE_X + (i - (POTION_STATS.max - 1) / 2) * FLASK.step;

      if (Math.abs(x - fx) <= FLASK.w / 2 && Math.abs(y - FLASK.y) <= FLASK.h / 2) {
        return { kind: "flask", index: i };
      }
    }

    const cx = Math.floor((x - BAG_LEFT) / CELL);
    const cy = Math.floor((y - BAG_TOP) / CELL);

    if (cx >= 0 && cx < BAG_COLUMNS && cy >= 0 && cy < BAG_ROWS) {
      return { kind: "bag", cell: { x: cx, y: cy }, id: this.bagItemAt(cx, cy) };
    }

    return null;
  }

  private bagItemAt(cx: number, cy: number): ItemId | null {
    for (const [id, pos] of Object.entries(this.layoutData) as [ItemId, BagPosition][]) {
      const { w, h } = ITEM_SIZES[id];

      if (cx >= pos.x && cx < pos.x + w && cy >= pos.y && cy < pos.y + h) {
        return id;
      }
    }

    return null;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.leaving) {
      return;
    }

    const frame = this.toFrame(pointer);

    this.pointerFrame = frame;
    this.tipAnchor = null;
    this.hover = this.hitAt(frame.x, frame.y);

    const held = this.held;

    if (held) {
      held.ghost.setPosition(frame.x, frame.y);

      if (
        !held.dragged &&
        Math.hypot(pointer.x - held.startX, pointer.y - held.startY) >= DRAG_THRESHOLD
      ) {
        held.dragged = true;
      }
    }

    this.refreshHoverState();
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.leaving) {
      return;
    }

    const frame = this.toFrame(pointer);
    const hit = this.hitAt(frame.x, frame.y);

    this.pointerFrame = frame;
    this.tipAnchor = null;
    this.hover = hit;

    // Botão direito: devolve o item da mão, ou equipa / tira na hora.
    if (pointer.rightButtonDown()) {
      if (this.held) {
        this.cancelHold();
      } else if (hit) {
        this.quickAction(hit);
      }

      return;
    }

    if (this.held) {
      this.tryDrop(hit, frame);
      return;
    }

    this.pickUp(hit, pointer);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const held = this.held;

    if (!held || this.leaving || !held.pressing) {
      return;
    }

    held.pressing = false;

    const frame = this.toFrame(pointer);

    // Foi um clique (não arrastou): o item continua preso ao cursor.
    if (!held.dragged) {
      // No toque não há cursor: o 1º toque mostra o item, o 2º equipa / tira.
      if (pointer.wasTouch) {
        this.tapItem(held.id, frame);
      }

      return;
    }

    this.tappedItem = null;

    // Arrastou e soltou: se não der para largar ali, volta para onde estava.
    if (!this.tryDrop(this.hitAt(frame.x, frame.y), frame)) {
      this.cancelHold();
    } else if (pointer.wasTouch && this.held) {
      // Trocou de lugar com outro item: no toque ele não fica "preso" ao dedo.
      this.cancelHold();
    }
  }

  /** Toque curto num item: devolve ao lugar e mostra; de novo, equipa ou tira. */
  private tapItem(id: ItemId, frame: { x: number; y: number }): void {
    this.cancelHold();

    if (this.tappedItem !== id) {
      this.tappedItem = id;
      return;
    }

    this.tappedItem = null;

    const hit = this.hitAt(frame.x, frame.y);

    if (hit) {
      this.quickAction(hit);
    }
  }

  // ---------------------------------------------------------------------------
  // Pegar, soltar, equipar
  // ---------------------------------------------------------------------------

  /** Item que está no alvo (null = nada que pegar). */
  private itemAtHit(hit: Hit | null): ItemId | null {
    if (!hit) return null;
    if (hit.kind === "bag") return hit.id;
    if (hit.kind === "socket" && hit.socket.slot) return getEquippedItem(hit.socket.slot);
    return null;
  }

  private pickUp(hit: Hit | null, pointer: Phaser.Input.Pointer): void {
    const id = this.itemAtHit(hit);

    if (!hit || !id) {
      this.tappedItem = null;
      return;
    }

    let origin: Held["origin"];

    if (hit.kind === "bag") {
      origin = { kind: "bag", pos: { ...(this.layoutData[id] as BagPosition) } };
      delete this.layoutData[id];
    } else if (hit.kind === "socket" && hit.socket.slot) {
      origin = { kind: "socket", slot: hit.socket.slot };
      unequipSlot(hit.socket.slot);
    } else {
      return;
    }

    this.startHolding(id, origin, pointer);
    audio.play("tick");
    this.refresh();
  }

  private startHolding(id: ItemId, origin: Held["origin"], pointer?: Phaser.Input.Pointer): void {
    const { w, h } = ITEM_SIZES[id];
    const ghost = this.add.container(this.pointerFrame.x, this.pointerFrame.y);

    this.drawItem(ghost, id, 0, 0, w * CELL, h * CELL, 0.92);
    this.root.add(ghost);

    this.held = {
      id,
      origin,
      ghost,
      startX: pointer?.x ?? 0,
      startY: pointer?.y ?? 0,
      pressing: Boolean(pointer),
      dragged: false,
    };
  }

  /** Tenta soltar o item da mão no alvo. Devolve true se soltou (ou trocou). */
  private tryDrop(hit: Hit | null, frame: { x: number; y: number }): boolean {
    const held = this.held;

    if (!held || !hit) {
      return false;
    }

    if (hit.kind === "socket") {
      if (hit.socket.slot !== getItemSlot(held.id)) {
        this.say(this.t(TEXTS.equipment.tip.wrongSlot));
        return false;
      }

      const previous = getEquippedItem(hit.socket.slot);

      equipItem(held.id);
      this.finishDrop(previous ? previous : null, hit.socket.slot);
      return true;
    }

    if (hit.kind === "bag") {
      const { w, h } = ITEM_SIZES[held.id];
      const pos = {
        x: Phaser.Math.Clamp(Math.round((frame.x - BAG_LEFT) / CELL - w / 2), 0, BAG_COLUMNS - w),
        y: Phaser.Math.Clamp(Math.round((frame.y - BAG_TOP) / CELL - h / 2), 0, BAG_ROWS - h),
      };
      const others = overlappingItems(this.layoutData, held.id, pos);

      if (others.length > 1 || !insideBag(held.id, pos)) {
        return false;
      }

      const swapped = others[0] ?? null;

      if (swapped) {
        delete this.layoutData[swapped];
      }

      this.layoutData[held.id] = pos;
      this.finishDrop(swapped, null);
      return true;
    }

    return false;
  }

  /** Larga o item da mão; `next` (se houver) é o item trocado, que fica na mão. */
  private finishDrop(next: ItemId | null, _slot: EquipmentSlot | null): void {
    const held = this.held;

    if (!held) {
      return;
    }

    held.ghost.destroy();
    this.held = null;

    if (next) {
      // A troca deixa o outro item na mão (sem lugar de origem).
      if (next in this.layoutData) delete this.layoutData[next];
      this.startHolding(next, null);
    }

    this.commit();
    audio.play("pickup");
  }

  /** Devolve o item da mão para onde estava (ou para o primeiro espaço livre). */
  private cancelHold(): void {
    const held = this.held;

    if (!held) {
      return;
    }

    held.ghost.destroy();
    this.held = null;

    const { id, origin } = held;

    if (origin?.kind === "socket" && !getEquippedItem(origin.slot)) {
      equipItem(id);
    } else if (
      origin?.kind === "bag" &&
      insideBag(id, origin.pos) &&
      overlappingItems(this.layoutData, id, origin.pos).length === 0
    ) {
      this.layoutData[id] = origin.pos;
    } else {
      const spot = findFreeSpot(this.layoutData, id);

      if (spot) {
        this.layoutData[id] = spot;
      } else {
        // Sem lugar na mochila (não deve acontecer): volta para o espaço dele.
        equipItem(id);
      }
    }

    this.commit();
    audio.play("tick");
  }

  /** Botão direito / Enter: equipa o item da mochila ou tira o do herói. */
  private quickAction(hit: Hit): void {
    const id = this.itemAtHit(hit);

    if (!id) {
      return;
    }

    const slot = getItemSlot(id);

    if (hit.kind === "socket") {
      const spot = findFreeSpot(this.layoutData, id);

      if (!spot) {
        this.say(this.t(TEXTS.equipment.tip.bagFull));
        return;
      }

      unequipSlot(slot);
      this.layoutData[id] = spot;
    } else {
      const previous = getEquippedItem(slot);
      const freed = this.layoutData[id] as BagPosition;

      delete this.layoutData[id];
      equipItem(id);

      if (previous) {
        const spot =
          insideBag(previous, freed) && overlappingItems(this.layoutData, previous, freed).length === 0
            ? freed
            : findFreeSpot(this.layoutData, previous);

        if (!spot) {
          // Sem lugar para o item antigo: desfaz.
          equipItem(previous);
          this.layoutData[id] = freed;
          this.say(this.t(TEXTS.equipment.tip.bagFull));
          return;
        }

        this.layoutData[previous] = spot;
      }
    }

    this.commit();
    audio.play("pickup");
  }

  /** Salva equipamento e arrumação da mochila e redesenha tudo. */
  private commit(): void {
    saveProgress();
    saveBagLayout(this.layoutData);
    this.refresh();
  }

  /** Mensagem curta embaixo do quadro. */
  private say(message: string): void {
    audio.play("tick");
    this.statusText.setText(message);
    this.statusTimer?.remove();
    this.statusTimer = this.time.delayedCall(1800, () => this.statusText.setText(""));
  }

  // ---------------------------------------------------------------------------
  // Desenhar o que muda
  // ---------------------------------------------------------------------------

  /** Quadrado de item: fundo na cor da raridade, borda e ícone em pixel art. */
  private drawItem(
    parent: Phaser.GameObjects.Container,
    id: ItemId,
    cx: number,
    cy: number,
    w: number,
    h: number,
    alpha = 1,
  ): void {
    const color = RARITY_COLORS[ITEM_RARITY[id]];
    const back = this.add.graphics();

    back.fillStyle(color, 0.16 * alpha).fillRect(cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2);
    back.lineStyle(1, color, 0.9 * alpha).strokeRect(cx - w / 2 + 1.5, cy - h / 2 + 1.5, w - 3, h - 3);
    parent.add(back);

    // O ícone tem 16 px de arte: cresce em múltiplos inteiros para não borrar.
    const factor = Math.max(1, Math.floor(Math.min(w, h) / 16));
    const icon = createItemIcon(this, cx, cy, getItemSlot(id), id).setScale(factor / 2).setAlpha(alpha);

    parent.add(icon);

    if (isColorblindMode()) {
      parent.add(this.createRarityPips(cx - w / 2, cy - h / 2, RARITY_PIPS[ITEM_RARITY[id]]));
    }
  }

  /**
   * Modo daltônico: losangos brancos numa plaquinha escura no canto de cima
   * do item, um por nível de raridade (1 = comum ... 4 = muito raro).
   */
  private createRarityPips(left: number, top: number, count: number): Phaser.GameObjects.Graphics {
    const pips = this.add.graphics();
    const size = 4;
    const step = 10;
    const x0 = left + 3;
    const y0 = top + 3;
    const centerY = y0 + size + 2;

    pips.fillStyle(0x0b0805, 0.85);
    pips.fillRoundedRect(x0, y0, count * step + 4, size * 2 + 5, 3);
    pips.fillStyle(0xffffff, 1);

    for (let i = 0; i < count; i++) {
      const x = x0 + 2 + step / 2 + i * step;

      pips.fillPoints(
        [
          new Phaser.Math.Vector2(x, centerY - size),
          new Phaser.Math.Vector2(x + size, centerY),
          new Phaser.Math.Vector2(x, centerY + size),
          new Phaser.Math.Vector2(x - size, centerY),
        ],
        true,
      );
    }

    return pips;
  }

  /** Itens que estão na mochila agora (o item da mão não conta). */
  private bagIds(): ItemId[] {
    return ITEM_IDS.filter(
      (id) =>
        ownsItem(id) &&
        getEquippedItem(getItemSlot(id)) !== id &&
        this.held?.id !== id,
    );
  }

  /** Redesenha itens, herói, frascos e atributos (depois de cada mudança). */
  private refresh(): void {
    this.layoutData = normalizeLayout(this.layoutData, this.bagIds());

    this.itemLayer.removeAll(true);
    this.targets = [];

    // Espaços do herói: item equipado ou silhueta.
    for (const socket of SOCKETS) {
      const w = socket.w * CELL;
      const h = socket.h * CELL;

      this.targets.push({ hit: { kind: "socket", socket }, x: socket.x, y: socket.y });

      if (!socket.slot) {
        continue;
      }

      const id = getEquippedItem(socket.slot);

      if (id) {
        const { w: iw, h: ih } = ITEM_SIZES[id];

        this.drawItem(this.itemLayer, id, socket.x, socket.y, iw * CELL, ih * CELL);
      } else {
        const icon = createItemIcon(this, socket.x, socket.y, socket.slot, null);

        icon.setScale(Math.max(1, Math.floor(Math.min(w, h) / 16)) / 2);
        this.itemLayer.add(icon);
      }
    }

    // Itens na mochila.
    for (const [id, pos] of Object.entries(this.layoutData) as [ItemId, BagPosition][]) {
      const { w, h } = ITEM_SIZES[id];
      const cx = BAG_LEFT + (pos.x + w / 2) * CELL;
      const cy = BAG_TOP + (pos.y + h / 2) * CELL;

      this.drawItem(this.itemLayer, id, cx, cy, w * CELL, h * CELL);
      this.targets.push({ hit: { kind: "bag", cell: pos, id }, x: cx, y: cy });
    }

    // Frascos: cheios coloridos, vazios como silhueta apagada.
    for (let i = 0; i < POTION_STATS.max; i++) {
      const x = MIDDLE_X + (i - (POTION_STATS.max - 1) / 2) * FLASK.step;
      const icon = this.add.image(x, FLASK.y, "items", ITEM_ICON_FRAMES.potion).setScale(2);

      if (i >= progress.potions) {
        icon.setTint(0x262b44).setTintMode(Phaser.TintModes.FILL).setAlpha(0.6);
      }

      this.itemLayer.add(icon);
    }

    setPlayerLook(this.heroFigure, getHeroLook());

    const { level, current, needed } = getLevelProgress();

    this.levelValue.setText(
      this.t(TEXTS.equipment.levelValue(level, current, needed)),
    );
    this.healthValue.setText(`${this.health} / ${getHeroStats().maxHealth}`);

    // O alvo do cursor pode ter mudado de lugar (o item saiu ou entrou).
    if (!this.tipAnchor) {
      this.hover = this.hitAt(this.pointerFrame.x, this.pointerFrame.y);
    } else if (this.targets[this.focusIndex]) {
      this.hover = this.targets[this.focusIndex].hit;
    }

    this.refreshHoverState();
  }

  /** Atualiza destaques, tooltip, anel do teclado e a prévia dos atributos. */
  private refreshHoverState(): void {
    this.drawHighlights();
    this.updateTooltip();
    this.refreshStats(this.getPreviewEquipment());
  }

  /** Dourado onde dá para soltar; verde / vermelho na mochila; anel do teclado. */
  private drawHighlights(): void {
    const g = this.highlight;
    const preview = this.dropPreview;
    const ring = this.focusRing;

    g.clear();
    preview.clear();
    ring.clear();

    const held = this.held;

    if (held) {
      for (const socket of SOCKETS) {
        if (socket.slot === getItemSlot(held.id)) {
          g.lineStyle(2, COLORS.highlight, 1).strokeRect(
            socket.x - (socket.w * CELL) / 2,
            socket.y - (socket.h * CELL) / 2,
            socket.w * CELL,
            socket.h * CELL,
          );
        }
      }

      const hover = this.hover;

      if (hover?.kind === "bag") {
        const { w, h } = ITEM_SIZES[held.id];
        const pos = {
          x: Phaser.Math.Clamp(Math.round((this.pointerFrame.x - BAG_LEFT) / CELL - w / 2), 0, BAG_COLUMNS - w),
          y: Phaser.Math.Clamp(Math.round((this.pointerFrame.y - BAG_TOP) / CELL - h / 2), 0, BAG_ROWS - h),
        };
        const others = overlappingItems(this.layoutData, held.id, pos);
        const ok = others.length <= 1;

        preview.fillStyle(ok ? COLORS.good : COLORS.bad, 0.35).fillRect(
          BAG_LEFT + pos.x * CELL,
          BAG_TOP + pos.y * CELL,
          w * CELL,
          h * CELL,
        );
      }
    }

    // Anel do teclado (só quando o teclado escolheu).
    if (this.tipAnchor && !held) {
      const hit = this.hover;
      let rect: { x: number; y: number; w: number; h: number } | null = null;

      if (hit?.kind === "socket") {
        rect = { x: hit.socket.x, y: hit.socket.y, w: hit.socket.w * CELL, h: hit.socket.h * CELL };
      } else if (hit?.kind === "bag" && hit.id) {
        const pos = this.layoutData[hit.id] as BagPosition;
        const { w, h } = ITEM_SIZES[hit.id];

        rect = { x: BAG_LEFT + (pos.x + w / 2) * CELL, y: BAG_TOP + (pos.y + h / 2) * CELL, w: w * CELL, h: h * CELL };
      }

      if (rect) {
        ring.lineStyle(3, COLORS.highlight, 1).strokeRect(rect.x - rect.w / 2 - 2, rect.y - rect.h / 2 - 2, rect.w + 4, rect.h + 4);
      }
    }
  }

  /**
   * Equipamento que ficaria em uso se o jogador agisse agora no que está
   * sob o cursor (null = nada mudaria). Usado para comparar os atributos.
   */
  private getPreviewEquipment(): EquippedItems | null {
    const hover = this.hover;
    const held = this.held;

    if (held) {
      if (hover?.kind === "socket" && hover.socket.slot === getItemSlot(held.id)) {
        return { ...progress.equipped, [hover.socket.slot]: held.id };
      }

      return null;
    }

    if (hover?.kind === "bag" && hover.id) {
      return { ...progress.equipped, [getItemSlot(hover.id)]: hover.id };
    }

    if (hover?.kind === "socket" && hover.socket.slot && getEquippedItem(hover.socket.slot)) {
      return { ...progress.equipped, [hover.socket.slot]: null };
    }

    return null;
  }

  /** Atributos atuais; com `preview`, mostra "atual → novo" em cores. */
  private refreshStats(preview: EquippedItems | null): void {
    const current = getHeroStats();
    const next = preview ? getHeroStats(preview) : current;

    for (const row of this.statRows) {
      const now = row.get(current);
      const then = row.get(next);
      const text = row.valueText;

      if (!text) {
        continue;
      }

      if (now === then) {
        text.setText(row.format(now)).setColor(TEXT_COLORS.value);
        continue;
      }

      const better = row.higherIsBetter ? then > now : then < now;

      text
        .setText(`${row.format(now)} → ${row.format(then)}`)
        .setColor(better ? TEXT_COLORS.better : TEXT_COLORS.worse);
    }
  }

  // ---------------------------------------------------------------------------
  // Fechar
  // ---------------------------------------------------------------------------

  /** Fecha a tela e continua o jogo (a área atualiza a aparência do herói). */
  private close(): void {
    if (this.leaving) {
      return;
    }

    // Um item na mão volta para o lugar antes de fechar.
    this.cancelHold();
    saveBagLayout(this.layoutData);

    this.leaving = true;
    audio.play("tick");

    this.scene.resume(this.areaKey);
    this.scene.stop();
  }

  update(): void {
    if (this.leaving) {
      return;
    }

    const pressed = (keys: Phaser.Input.Keyboard.Key[]): boolean =>
      keys.some((key) => Phaser.Input.Keyboard.JustDown(key));

    if (pressed(this.keys.tab)) {
      this.close();
    } else if (pressed(this.keys.back)) {
      if (this.held) {
        this.cancelHold();
      } else {
        this.close();
      }
    } else if (this.held) {
      // Com um item na mão, o teclado espera.
      return;
    } else if (pressed(this.keys.confirm)) {
      if (this.hover) {
        this.quickAction(this.hover);
      }
    } else if (pressed(this.keys.up)) {
      this.moveFocus(0, -1);
    } else if (pressed(this.keys.down)) {
      this.moveFocus(0, 1);
    } else if (pressed(this.keys.left)) {
      this.moveFocus(-1, 0);
    } else if (pressed(this.keys.right)) {
      this.moveFocus(1, 0);
    }
  }
}
