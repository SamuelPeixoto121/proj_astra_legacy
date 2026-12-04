// Direção de um controle analógico (joystick de toque) "encaixada" em 8
// direções, igual ao teclado: retas com 1 e diagonais com 0,707. Assim o
// herói anda e vira do mesmo jeito com teclado ou toque.

/**
 * (x, y) do joystick, cada um de -1 a 1 → uma das 8 direções, ou {0, 0}
 * se o dedo estiver perto demais do centro (abaixo de `deadZone`).
 */
export function snapToEightDirections(
  x: number,
  y: number,
  deadZone: number,
): { x: number; y: number } {
  if (Math.hypot(x, y) < deadZone) {
    return { x: 0, y: 0 };
  }

  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(y, x) / step) * step;
  // cos/sin de 90° dão 6e-17 em vez de 0: arredonda esses restos.
  const clean = (value: number) => (Math.abs(value) < 1e-6 ? 0 : value);

  return { x: clean(Math.cos(angle)), y: clean(Math.sin(angle)) };
}
