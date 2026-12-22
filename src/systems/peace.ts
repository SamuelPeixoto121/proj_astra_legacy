// Mundo em paz: depois de derrotar Ignis, o jogo continua com Astra curada.
// As áreas perguntam aqui se já podem mostrar o dia claro, o fogo apagado e
// os bichos calmos. O Novo Jogo+ recomeça a história, então a paz acaba.

import { reachedStage } from "./progress";

export function isWorldAtPeace(): boolean {
  return reachedStage("complete");
}

/** Luz do dia: o filtro de cor das áreas caminha até aqui. */
const DAYLIGHT = 0xfff4e2;

/** Cor do filtro da área: igual durante a história, bem mais clara em paz. */
export function peacefulTint(color: number, amount = 0.75): number {
  if (!isWorldAtPeace()) {
    return color;
  }

  const mix = (shift: number): number => {
    const from = (color >> shift) & 255;
    const to = (DAYLIGHT >> shift) & 255;

    return Math.round(from + (to - from) * amount) << shift;
  };

  return mix(16) | mix(8) | mix(0);
}
