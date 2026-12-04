// Testes das preferências de acessibilidade (systems/preferences.ts):
// tamanho do texto, fontPx e modo daltônico, guardados no navegador.
// As preferências são lidas quando o módulo carrega: cada teste carrega o
// módulo de novo (vi.resetModules) com um localStorage de mentira.

import { afterEach, describe, expect, it, vi } from "vitest";
import { ACCESSIBILITY } from "../../config";
import { RARITY_PIPS } from "../equipment";

function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));

  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

/** Carrega preferences.ts do zero, com o navegador guardando `stored`. */
async function loadPreferences(stored: Record<string, string> = {}) {
  vi.stubGlobal("localStorage", fakeStorage(stored));
  vi.resetModules();
  return import("../preferences");
}

describe("preferências de acessibilidade", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sem nada guardado: texto normal e modo daltônico desligado", async () => {
    const prefs = await loadPreferences();

    expect(prefs.getTextSize()).toBe("normal");
    expect(prefs.getTextScale()).toBe(1);
    expect(prefs.isColorblindMode()).toBe(false);
  });

  it("fontPx não muda o tamanho no texto normal", async () => {
    const prefs = await loadPreferences();

    expect(prefs.fontPx(14)).toBe("14px");
  });

  it("texto grande aumenta as fontes em largeTextScale (arredondado)", async () => {
    const prefs = await loadPreferences();

    prefs.setTextSize("large");

    expect(prefs.getTextScale()).toBe(ACCESSIBILITY.largeTextScale);
    expect(prefs.fontPx(14)).toBe(`${Math.round(14 * ACCESSIBILITY.largeTextScale)}px`);
  });

  it("as escolhas ficam guardadas para a próxima vez", async () => {
    const prefs = await loadPreferences();

    prefs.setTextSize("large");
    prefs.setColorblindMode(true);

    expect(localStorage.getItem("astra-legacy:text-size")).toBe("large");
    expect(localStorage.getItem("astra-legacy:colorblind")).toBe("1");
  });

  it("lê o que estava guardado ao abrir o jogo", async () => {
    const prefs = await loadPreferences({
      "astra-legacy:text-size": "large",
      "astra-legacy:colorblind": "1",
    });

    expect(prefs.getTextSize()).toBe("large");
    expect(prefs.isColorblindMode()).toBe(true);
  });

  it("um valor estranho guardado volta ao padrão", async () => {
    const prefs = await loadPreferences({
      "astra-legacy:text-size": "gigante",
      "astra-legacy:colorblind": "talvez",
    });

    expect(prefs.getTextSize()).toBe("normal");
    expect(prefs.isColorblindMode()).toBe(false);
  });
});

describe("marcas de raridade (modo daltônico)", () => {
  it("cada raridade tem uma quantidade diferente, crescendo com a raridade", () => {
    expect([
      RARITY_PIPS.common,
      RARITY_PIPS.uncommon,
      RARITY_PIPS.rare,
      RARITY_PIPS.veryRare,
    ]).toEqual([1, 2, 3, 4]);
  });
});
