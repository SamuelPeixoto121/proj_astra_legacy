// Preferências da pessoa que joga, guardadas no navegador separadas do save:
// continuam valendo ao começar um jogo novo ou apagar o progresso.
// - idioma;
// - tamanho do texto (normal/grande) e modo daltônico (painel "Opções");
// - último nome usado no placar online (para não digitar toda vez).
// (O som fica guardado pelo próprio motor de áudio, em audio/engine.ts.)

import { ACCESSIBILITY } from "../config";
import type { Language } from "../types";

const LANGUAGE_KEY = "astra-legacy:language";
const TEXT_SIZE_KEY = "astra-legacy:text-size";
const COLORBLIND_KEY = "astra-legacy:colorblind";
const PLAYER_NAME_KEY = "astra-legacy:player-name";

export type TextSize = "normal" | "large";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Armazenamento bloqueado: a escolha vale só nesta sessão.
  }
}

// ---------------------------------------------------------------------------
// Idioma
// ---------------------------------------------------------------------------

/** Idioma escolhido, ou null se a pessoa nunca escolheu. */
export function readLanguagePreference(): Language | null {
  const value = read(LANGUAGE_KEY);
  return value === "pt" || value === "en" ? value : null;
}

export function saveLanguagePreference(language: Language): void {
  write(LANGUAGE_KEY, language);
}

// ---------------------------------------------------------------------------
// Nome no placar online
// ---------------------------------------------------------------------------

/** Último nome enviado ao placar ("" se nunca enviou). */
export function readPlayerName(): string {
  return read(PLAYER_NAME_KEY) ?? "";
}

export function savePlayerName(name: string): void {
  write(PLAYER_NAME_KEY, name);
}

// ---------------------------------------------------------------------------
// Acessibilidade (lidas uma vez e guardadas em memória: são consultadas a
// cada texto criado)
// ---------------------------------------------------------------------------

const accessibility = {
  textSize: (read(TEXT_SIZE_KEY) === "large" ? "large" : "normal") as TextSize,
  colorblind: read(COLORBLIND_KEY) === "1",
};

export function getTextSize(): TextSize {
  return accessibility.textSize;
}

export function setTextSize(size: TextSize): void {
  accessibility.textSize = size;
  write(TEXT_SIZE_KEY, size);
}

/** Quanto o texto cresce (1 = normal; ACCESSIBILITY.largeTextScale = grande). */
export function getTextScale(): number {
  return accessibility.textSize === "large" ? ACCESSIBILITY.largeTextScale : 1;
}

/**
 * Tamanho de fonte já ajustado à preferência, no formato da Phaser
 * (ex.: fontPx(14) → "14px" no normal, "18px" no grande).
 */
export function fontPx(baseSize: number): string {
  return `${Math.round(baseSize * getTextScale())}px`;
}

export function isColorblindMode(): boolean {
  return accessibility.colorblind;
}

export function setColorblindMode(enabled: boolean): void {
  accessibility.colorblind = enabled;
  write(COLORBLIND_KEY, enabled ? "1" : "0");
}
