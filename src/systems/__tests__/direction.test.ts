// Testes do encaixe do joystick de toque em 8 direções (utils/direction.ts).

import { describe, expect, it } from "vitest";
import { snapToEightDirections } from "../../utils/direction";

const DEAD_ZONE = 0.25;

describe("snapToEightDirections", () => {
  it("perto do centro, o herói fica parado", () => {
    expect(snapToEightDirections(0.1, -0.1, DEAD_ZONE)).toEqual({ x: 0, y: 0 });
  });

  it("empurrar quase reto vira uma direção reta (sem um x minúsculo)", () => {
    // Um x pequeno viraria o herói para o lado: tem que ser 0.
    expect(snapToEightDirections(0.08, -0.9, DEAD_ZONE)).toEqual({ x: 0, y: -1 });
    expect(snapToEightDirections(0.9, 0.1, DEAD_ZONE)).toEqual({ x: 1, y: 0 });
  });

  it("as diagonais têm a mesma velocidade do teclado (0,707)", () => {
    const { x, y } = snapToEightDirections(-0.6, 0.55, DEAD_ZONE);

    expect(x).toBeCloseTo(-Math.SQRT1_2);
    expect(y).toBeCloseTo(Math.SQRT1_2);
  });

  it("a força do empurrão não muda a velocidade (sempre tamanho 1)", () => {
    const leve = snapToEightDirections(0.3, 0, DEAD_ZONE);
    const forte = snapToEightDirections(1, 0, DEAD_ZONE);

    expect(leve).toEqual(forte);
  });
});
