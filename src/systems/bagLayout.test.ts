import { describe, expect, it } from "vitest";
import {
  BAG_COLUMNS,
  findFreeSpot,
  insideBag,
  normalizeLayout,
  overlappingItems,
} from "./bagLayout";

describe("mochila em grade", () => {
  it("mantém o item dentro da grade", () => {
    expect(insideBag("ironSword", { x: 0, y: 0 })).toBe(true);
    expect(insideBag("ironSword", { x: BAG_COLUMNS - 1, y: 0 })).toBe(false);
    expect(insideBag("ironSword", { x: -1, y: 0 })).toBe(false);
  });

  it("detecta itens sobrepostos", () => {
    const layout = { ironSword: { x: 0, y: 0 } };

    expect(overlappingItems(layout, "stoneArmor", { x: 1, y: 2 })).toEqual(["ironSword"]);
    expect(overlappingItems(layout, "stoneArmor", { x: 2, y: 0 })).toEqual([]);
    // O próprio item não conta como sobreposição.
    expect(overlappingItems(layout, "ironSword", { x: 0, y: 0 })).toEqual([]);
  });

  it("acha o primeiro espaço livre", () => {
    expect(findFreeSpot({}, "ironSword")).toEqual({ x: 0, y: 0 });
    expect(findFreeSpot({ ironSword: { x: 0, y: 0 } }, "stoneArmor")).toEqual({ x: 2, y: 0 });
    expect(findFreeSpot({ ironSword: { x: 0, y: 0 } }, "swampAmulet")).toEqual({ x: 2, y: 0 });
  });

  it("normaliza: remove o que saiu, corrige inválidos e posiciona novos", () => {
    const layout = normalizeLayout(
      {
        ironSword: { x: 0, y: 0 },
        stoneArmor: { x: 1, y: 1 }, // sobrepõe a espada
        glacialBlade: { x: 99, y: 0 }, // fora da grade
        dragonHeart: { x: 5, y: 5 }, // não está mais na mochila
      },
      ["ironSword", "stoneArmor", "glacialBlade"],
    );

    expect(layout.ironSword).toEqual({ x: 0, y: 0 });
    expect(layout.dragonHeart).toBeUndefined();
    expect(layout.stoneArmor).toEqual({ x: 2, y: 0 });
    expect(layout.glacialBlade).toEqual({ x: 4, y: 0 });
  });
});
