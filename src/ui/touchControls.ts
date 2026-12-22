// Controles de toque (celular/tablet): joystick virtual à esquerda e botões
// à direita (atacar, rolar, poção, usar) + menu e bolsa no topo.
//
// - Aparecem sozinhos em telas de toque (ponteiro "grosso") ou no primeiro
//   toque; somem quando uma tecla de jogo é apertada (o que foi usado por
//   último manda). Atalhos do navegador (F12, Ctrl+Shift+M...) não contam.
//   Teclado e toque funcionam juntos, um não trava o outro.
// - O joystick fica parado, meio apagado, no canto de baixo à esquerda (para
//   o jogador ver onde tocar) e "pula" para onde o dedo encostar na metade
//   esquerda da tela.
// - Os botões funcionam como JustDown do teclado: o toque fica guardado até
//   a cena ler com consume() (ver AreaScene).
// - Desenho fixo na tela (scrollFactor 0), acima do HUD e do diálogo.

import Phaser from "phaser";
import { TEXTS, type Localized } from "../i18n/texts";
import { progress } from "../systems/progress";
import { fontPx } from "../systems/preferences";
import { snapToEightDirections } from "../utils/direction";
import { isGameKey } from "../utils/keys";

export type TouchAction =
  | "attack"
  | "roll"
  | "potion"
  | "interact"
  | "sprint"
  | "inventory"
  | "pause";

/** Medidas (px) e aparência dos controles. */
const JOYSTICK = {
  radius: 56,
  knobRadius: 26,
  /** Abaixo desta fração do raio, o herói fica parado. */
  deadZone: 0.25,
  /** O joystick só começa na parte esquerda da tela (fração da largura). */
  areaWidth: 0.5,
  /** Posição de descanso: distância do canto de baixo à esquerda. */
  restOffset: 100,
  /** Transparência do joystick parado (esperando o dedo). */
  restAlpha: 0.45,
} as const;

const DEPTH = 7000;
const COLOR_FILL = 0x111710;
const COLOR_LINE = 0xc2a76b;

interface ButtonSpec {
  action: TouchAction;
  label: Localized;
  radius: number;
  /** Posição a partir do canto (direita/embaixo ou direita/em cima). */
  right: number;
  bottom?: number;
  top?: number;
}

const BUTTONS: readonly ButtonSpec[] = [
  { action: "attack", label: TEXTS.touch.attack, radius: 44, right: 82, bottom: 92 },
  { action: "roll", label: TEXTS.touch.roll, radius: 32, right: 178, bottom: 62 },
  { action: "potion", label: TEXTS.touch.potion, radius: 30, right: 168, bottom: 156 },
  { action: "interact", label: TEXTS.touch.interact, radius: 30, right: 74, bottom: 196 },
  { action: "sprint", label: TEXTS.touch.sprint, radius: 28, right: 256, bottom: 112 },
  { action: "pause", label: TEXTS.touch.pause, radius: 24, right: 40, top: 40 },
  { action: "inventory", label: TEXTS.touch.inventory, radius: 24, right: 100, top: 40 },
];

interface Button {
  spec: ButtonSpec;
  circle: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
}

/** "Ponteiro grosso" = tela de toque (celular, tablet, modo celular do F12). */
const coarsePointer =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(pointer: coarse)")
    : null;

/** Tela de toque? (vale para todas as cenas e muda com o uso). */
let touchMode = coarsePointer?.matches ?? false;

/** Botão Correr ligado? (um toque liga, outro desliga; vale entre as áreas). */
let sprintOn = false;

/** Controles abertos agora (para avisar quando o tipo de tela muda). */
const activeControls = new Set<TouchControls>();

// Ligou/desligou o modo celular (ou conectou uma tela de toque): segue a tela.
coarsePointer?.addEventListener("change", (event) => {
  touchMode = event.matches;
  activeControls.forEach((controls) => controls.refresh());
});

/** O dedo (ou caneta) tocou a tela? Mouse não conta. */
function isTouch(pointer: Phaser.Input.Pointer): boolean {
  const event: Event | undefined = pointer.event;

  return (
    pointer.wasTouch ||
    (event !== undefined && "pointerType" in event && event.pointerType !== "mouse")
  );
}

/** Celular/tablet (tela de toque) agora? Outras telas usam isto para mostrar botões em vez de teclas. */
export function isTouchMode(): boolean {
  return touchMode;
}

export class TouchControls {
  private readonly scene: Phaser.Scene;
  private readonly pressed = new Set<TouchAction>();
  private readonly buttons: Button[];
  private readonly base: Phaser.GameObjects.Arc;
  private readonly knob: Phaser.GameObjects.Arc;

  /** Escondidos (por exemplo, na tela de derrota, que tem botões próprios). */
  private hidden = false;
  /** A cena está pausada por baixo de um menu (os botões não valem nada ali). */
  private paused = false;
  /** Dedo que está no joystick (null = nenhum). */
  private joystickPointer: number | null = null;
  private vector = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.base = scene.add
      .circle(0, 0, JOYSTICK.radius, COLOR_FILL, 0.35)
      .setStrokeStyle(2, COLOR_LINE, 0.6)
      .setScrollFactor(0)
      .setDepth(DEPTH);

    this.knob = scene.add
      .circle(0, 0, JOYSTICK.knobRadius, COLOR_LINE, 0.55)
      .setScrollFactor(0)
      .setDepth(DEPTH + 1);

    this.buttons = BUTTONS.map((spec) => this.createButton(spec));

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    scene.input.keyboard?.on("keydown", this.onKeyDown, this);
    activeControls.add(this);
    scene.scale.on("resize", this.layout, this);
    // Pausada (menu, bolsa), a cena não ouve o dedo sair: solta o joystick.
    scene.events.on(Phaser.Scenes.Events.PAUSE, this.onScenePause, this);
    scene.events.on(Phaser.Scenes.Events.RESUME, this.onSceneResume, this);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      scene.input.keyboard?.off("keydown", this.onKeyDown, this);
      activeControls.delete(this);
      scene.scale.off("resize", this.layout, this);
      scene.events.off(Phaser.Scenes.Events.PAUSE, this.onScenePause, this);
      scene.events.off(Phaser.Scenes.Events.RESUME, this.onSceneResume, this);
    });

    this.layout();
    this.refresh();
  }

  /**
   * Direção do joystick, já "encaixada" em 8 direções como no teclado
   * (diagonais com 0,707). {0, 0} = parado.
   */
  get direction(): { x: number; y: number } {
    return snapToEightDirections(this.vector.x, this.vector.y, JOYSTICK.deadZone);
  }

  /** Botão Correr ligado (só vale no modo toque). */
  get sprinting(): boolean {
    return touchMode && sprintOn;
  }

  /** true uma vez para cada toque no botão (como JustDown do teclado). */
  consume(action: TouchAction): boolean {
    return this.pressed.delete(action);
  }

  /** Esconde (ou mostra) o joystick e os botões; ao esconder, descarta toques guardados. */
  setHidden(hidden: boolean): void {
    if (this.hidden === hidden) {
      return;
    }

    this.hidden = hidden;

    if (hidden) {
      this.pressed.clear();
    }

    this.updateVisibility();
  }

  /** Descarta os toques guardados (para uma tela nova não "herdar" toques antigos). */
  clearPending(): void {
    this.pressed.clear();
  }

  /** Atualiza os textos dos botões (depois de trocar o idioma). */
  refresh(): void {
    for (const button of this.buttons) {
      button.label
        .setText(button.spec.label[progress.language])
        .setFontSize(fontPx(button.spec.radius >= 40 ? 15 : 12));
    }

    this.updateVisibility();
  }

  // ---------------------------------------------------------------------------

  private get visible(): boolean {
    return touchMode && !this.hidden && !this.paused;
  }

  /** Menu ou bolsa por cima: esconde tudo e solta o joystick. */
  private onScenePause(): void {
    this.paused = true;
    this.releaseJoystick();
    this.updateVisibility();
  }

  private onSceneResume(): void {
    this.paused = false;
    this.pressed.clear();
    this.updateVisibility();
  }

  /** Cor normal do botão (Correr fica dourado enquanto está ligado). */
  private restFill({ spec, circle, label }: Button): void {
    const on = spec.action === "sprint" && sprintOn;

    circle.setFillStyle(on ? COLOR_LINE : COLOR_FILL, on ? 0.9 : 0.55);
    label.setColor(on ? "#1a140a" : "#f0dfac");
  }

  private createButton(spec: ButtonSpec): Button {
    const circle = this.scene.add
      .circle(0, 0, spec.radius, COLOR_FILL, 0.55)
      .setStrokeStyle(2, COLOR_LINE, 0.85)
      .setScrollFactor(0)
      .setDepth(DEPTH)
      .setInteractive();

    const label = this.scene.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(spec.radius >= 40 ? 15 : 12),
        fontStyle: "bold",
        color: "#f0dfac",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH + 1);

    const button: Button = { spec, circle, label };

    circle.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (!touchMode || this.hidden) {
        return;
      }

      if (spec.action === "sprint") {
        sprintOn = !sprintOn;
        this.restFill(button);
        return;
      }

      this.pressed.add(spec.action);
      circle.setFillStyle(COLOR_LINE, 0.6);
      this.scene.time.delayedCall(120, () => this.restFill(button));
    });

    this.restFill(button);

    return button;
  }

  /** Posiciona os botões nos cantos e esconde o joystick. */
  private layout(): void {
    const { width, height } = this.scene.scale;

    for (const { spec, circle, label } of this.buttons) {
      const x = Math.round(width - spec.right);
      const y = Math.round(spec.top ?? height - (spec.bottom ?? 0));

      circle.setPosition(x, y);
      label.setPosition(x, y);
    }

    this.releaseJoystick();
  }

  private updateVisibility(): void {
    for (const { circle, label } of this.buttons) {
      circle.setVisible(this.visible);
      label.setVisible(this.visible);
    }

    if (!this.visible || this.joystickPointer === null) {
      this.releaseJoystick();
    }
  }

  private onPointerDown(pointer: Phaser.Input.Pointer, over: unknown[]): void {
    if (isTouch(pointer) && !touchMode) {
      touchMode = true;
      this.updateVisibility();
    }

    // Toque em botão, joystick ocupado ou fora da parte esquerda: ignora.
    if (
      !touchMode ||
      this.hidden ||
      over.length > 0 ||
      this.joystickPointer !== null ||
      pointer.x > this.scene.scale.width * JOYSTICK.areaWidth
    ) {
      return;
    }

    this.joystickPointer = pointer.id;
    this.base.setPosition(pointer.x, pointer.y).setVisible(true).setAlpha(1);
    this.knob.setPosition(pointer.x, pointer.y).setVisible(true).setAlpha(1);
    this.vector = { x: 0, y: 0 };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.joystickPointer) {
      return;
    }

    const dx = pointer.x - this.base.x;
    const dy = pointer.y - this.base.y;
    const distance = Math.hypot(dx, dy);
    const limit = Math.min(1, JOYSTICK.radius / Math.max(distance, 1));

    this.knob.setPosition(this.base.x + dx * limit, this.base.y + dy * limit);
    this.vector = {
      x: (dx * limit) / JOYSTICK.radius,
      y: (dy * limit) / JOYSTICK.radius,
    };
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.joystickPointer) {
      this.releaseJoystick();
    }
  }

  /** Solta o joystick: ele volta ao canto, meio apagado (só no modo toque). */
  private releaseJoystick(): void {
    const { height } = this.scene.scale;
    const x = JOYSTICK.restOffset;
    const y = height - JOYSTICK.restOffset;

    this.joystickPointer = null;
    this.vector = { x: 0, y: 0 };
    this.base.setPosition(x, y).setAlpha(JOYSTICK.restAlpha).setVisible(this.visible);
    this.knob.setPosition(x, y).setAlpha(JOYSTICK.restAlpha).setVisible(this.visible);
  }

  /** Tecla de jogo apertada: volta ao modo teclado (os botões somem). */
  private onKeyDown(event: KeyboardEvent): void {
    if (touchMode && isGameKey(event)) {
      touchMode = false;
      this.updateVisibility();
    }
  }
}
