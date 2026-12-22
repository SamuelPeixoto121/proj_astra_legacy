// Campo de texto para digitar o nome (placar online). A Phaser não tem campo
// de texto, então este é um <input> de verdade do navegador, posicionado por
// cima do jogo. Vantagens: cursor, apagar, colar, acentos e o teclado do
// celular abrindo sozinho.
//
// Enquanto ele está aberto, o teclado da Phaser fica desligado nesta cena e
// as teclas "capturadas" (W, S, E, J, Espaço...) voltam a chegar ao campo.
// Enter envia; Esc cancela.

import type Phaser from "phaser";
import { fontPx } from "../systems/preferences";

interface NameInputOptions {
  initial: string;
  maxLength: number;
  placeholder: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export class NameInput {
  private readonly scene: Phaser.Scene;
  private readonly element: HTMLInputElement;

  constructor(scene: Phaser.Scene, options: NameInputOptions) {
    this.scene = scene;

    const input = document.createElement("input");
    input.type = "text";
    input.value = options.initial;
    input.maxLength = options.maxLength;
    input.placeholder = options.placeholder;
    input.setAttribute("autocomplete", "nickname");
    input.spellcheck = false;
    input.setAttribute("aria-label", options.placeholder);

    Object.assign(input.style, {
      position: "absolute",
      zIndex: "5",
      boxSizing: "border-box",
      padding: "6px 12px",
      font: `${fontPx(20)} Georgia, serif`,
      lineHeight: "1.3",
      color: "#f0dfac",
      background: "#111710",
      border: "2px solid #c2a76b",
      borderRadius: "6px",
      outline: "none",
      textAlign: "center",
    } satisfies Partial<CSSStyleDeclaration>);

    input.addEventListener("keydown", (event) => {
      // A tecla é só do campo: não deixa o jogo ver.
      event.stopPropagation();

      if (event.key === "Enter") {
        event.preventDefault();
        options.onSubmit(input.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        options.onCancel();
      }
    });

    // O campo fica dentro da caixa do jogo, que serve de referência.
    const parent = scene.game.canvas.parentElement ?? document.body;

    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }

    parent.appendChild(input);
    this.element = input;

    const keyboard = scene.input.keyboard;

    if (keyboard) {
      keyboard.enabled = false;
      keyboard.disableGlobalCapture();
    }

    // Se a cena fechar com o campo aberto, ele some junto.
    scene.events.once("shutdown", () => this.destroy());

    input.focus();
    input.select();
  }

  get value(): string {
    return this.element.value;
  }

  /** Posição em coordenadas do jogo (x = centro, y = topo). */
  setPosition(centerX: number, top: number, width: number): void {
    const canvas = this.scene.game.canvas;
    // Em tablets o jogo é ampliado (main.ts): o campo acompanha.
    const zoom = this.scene.scale.zoom;

    this.element.style.width = `${Math.round(width * zoom)}px`;
    this.element.style.left = `${Math.round(canvas.offsetLeft + (centerX - width / 2) * zoom)}px`;
    this.element.style.top = `${Math.round(canvas.offsetTop + top * zoom)}px`;
  }

  focus(): void {
    this.element.focus();
  }

  /** Remove o campo e devolve o teclado ao jogo. */
  destroy(): void {
    if (!this.element.isConnected) {
      return;
    }

    this.element.remove();

    const keyboard = this.scene.input.keyboard;

    if (keyboard) {
      keyboard.enableGlobalCapture();
      keyboard.enabled = true;
      // Esquece teclas apertadas enquanto digitava.
      keyboard.resetKeys();
    }
  }
}
