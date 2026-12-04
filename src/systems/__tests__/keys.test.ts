// Testes de qual tecla conta como "jogar com o teclado" (utils/keys.ts).

import { describe, expect, it } from "vitest";
import { isGameKey, isShortcut, type KeyInfo } from "../../utils/keys";

function key(name: string, mods: Partial<KeyInfo> = {}): KeyInfo {
  return { key: name, ctrlKey: false, altKey: false, metaKey: false, ...mods };
}

describe("isGameKey", () => {
  it("teclas do jogo contam (movimento, ataque, rolamento, menu)", () => {
    for (const name of ["w", "ArrowUp", "j", "Shift", "Escape", "Tab", " "]) {
      expect(isGameKey(key(name))).toBe(true);
    }
  });

  it("F12 e outras teclas F não contam", () => {
    expect(isGameKey(key("F12"))).toBe(false);
    expect(isGameKey(key("F5"))).toBe(false);
  });

  it("Ctrl+Shift+M (modo celular do Chrome) não conta", () => {
    expect(isGameKey(key("Control", { ctrlKey: true }))).toBe(false);
    expect(isGameKey(key("Shift", { ctrlKey: true }))).toBe(false);
    expect(isGameKey(key("M", { ctrlKey: true }))).toBe(false);
  });

  it("isShortcut reconhece Ctrl, Alt e Cmd (o M de Ctrl+Shift+M não liga o som)", () => {
    expect(isShortcut(key("M", { ctrlKey: true }))).toBe(true);
    expect(isShortcut(key("L", { altKey: true }))).toBe(true);
    expect(isShortcut(key("M", { metaKey: true }))).toBe(true);
    expect(isShortcut(key("M"))).toBe(false);
  });

  it("combinações com Alt ou Cmd não contam", () => {
    expect(isGameKey(key("Tab", { altKey: true }))).toBe(false);
    expect(isGameKey(key("r", { metaKey: true }))).toBe(false);
  });
});
