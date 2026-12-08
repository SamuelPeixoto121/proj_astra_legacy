// Geometria da torre dos Picos por dentro (escada em espiral e mirante).
// Compartilhada entre a arte (scripts/pixel-art) e o jogo; sem Phaser.

/** Tamanho das duas salas da torre, em pixels da arte. */
export const TOWER_ROOM = { width: 300, height: 170 } as const;

/**
 * Escada em espiral vista de cima, meio de lado: o herói anda numa elipse que
 * sobe `rise` pixels a cada volta. Ele fica maior ao subir e menor ao descer.
 */
export const STAIRS = {
  cx: 150,
  cy: 98,
  rxIn: 32,
  ryIn: 11,
  rxOut: 96,
  ryOut: 35,
  turns: 2,
  rise: 38,
  steps: 40,
  /** Escala do herói embaixo e em cima. */
  scaleLow: 0.78,
  scaleHigh: 1.35,
  /** Quanto antes de t=0 ainda há chão (caminho até a porta). */
  doorExtra: 0.07,
} as const;

/** Ponto do herói (pés) na escada, em pixels da arte, para t entre -doorExtra e 1. */
export function stairPoint(t: number): { x: number; y: number; theta: number; scale: number } {
  const { cx, cy, rxIn, ryIn, rxOut, ryOut, turns, rise, scaleLow, scaleHigh, doorExtra } = STAIRS;
  const rx = (rxIn + rxOut) / 2;
  const ry = (ryIn + ryOut) / 2;
  const clamped = Math.max(-doorExtra, Math.min(1, t));
  const theta = Math.PI / 2 + Math.max(0, clamped) * turns * Math.PI * 2;
  const x = cx + rx * Math.cos(theta);
  let y = cy + ry * Math.sin(theta) - rise * turns * Math.max(0, clamped);

  if (clamped < 0) {
    y += (-clamped / doorExtra) * 26;
  }

  const k = Math.max(0, clamped);

  return { x, y, theta, scale: scaleLow + (scaleHigh - scaleLow) * k };
}

/** Variação de (x, y) da arte por unidade de t (para andar com velocidade constante). */
export function stairSpeed(t: number): { dx: number; dy: number; length: number } {
  const a = stairPoint(t - 0.002);
  const b = stairPoint(t + 0.002);
  const dx = (b.x - a.x) / 0.004;
  const dy = (b.y - a.y) / 0.004;

  return { dx, dy, length: Math.hypot(dx, dy) };
}

/** Mirante no alto: plataforma redonda sobre o mundo lá embaixo. */
export const TOP = {
  cx: 150,
  cy: 96,
  /** Área onde o herói anda (pés), em elipse. */
  rx: 84,
  ry: 27,
  hatch: { x: 94, y: 100 },
  chest: { x: 210, y: 84 },
  spawn: { x: 112, y: 106 },
  /** Braseiros e cristais (a arte os desenha; o jogo acende a luz e as faíscas). */
  braziers: [{ x: 116, y: 76 }, { x: 172, y: 76 }],
  crystals: [{ x: 226, y: 108 }, { x: 76, y: 84 }],
  /** Mastro da bandeira (a bandeira é um quadro à parte e balança). */
  flag: { x: 191, y: 45 },
} as const;
