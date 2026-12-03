// Fundo da tela inicial (só desenho; a lógica fica em TitleScene):
// céu noturno em degradê, estrelas piscando, a estrela de Astra girando
// atrás do título, duas camadas de montanhas, a floresta na frente e
// partículas de luz subindo.
// Tudo é redesenhado em layout() quando a janela muda de tamanho.

import Phaser from "phaser";
import { createSeededRandom } from "../world/geometry";

const SKY_TOP = 0x05070f;
const SKY_BOTTOM = 0x10201b;
const FAR_MOUNTAINS = 0x0f1a20;
const NEAR_MOUNTAINS = 0x0b1411;
const TREES = 0x060a07;

/** Área coberta por estrelas e partículas (cobre telas grandes). */
const COVER = { width: 2400, height: 1500 } as const;

export interface TitleBackdrop {
  /** Reposiciona tudo; `focusY` é a altura do centro do título. */
  layout(width: number, height: number, focusY: number): void;
}

export function createTitleBackdrop(scene: Phaser.Scene): TitleBackdrop {
  const sky = scene.add.graphics();

  // Estrelas fixas que piscam devagar, cada uma no seu ritmo.
  for (let i = 0; i < 90; i++) {
    const star = scene.add.circle(
      Phaser.Math.Between(0, COVER.width),
      Phaser.Math.Between(0, COVER.height * 0.6),
      Phaser.Math.FloatBetween(0.6, 1.6),
      Phaser.Math.RND.pick([0xffffff, 0xfff0b0, 0xd9e6ff]),
      Phaser.Math.FloatBetween(0.3, 0.9),
    );

    scene.tweens.add({
      targets: star,
      alpha: 0.1,
      duration: Phaser.Math.Between(1200, 3200),
      delay: Phaser.Math.Between(0, 3000),
      yoyo: true,
      repeat: -1,
      ease: "Sine.InOut",
    });
  }

  // A estrela de Astra: brilho pulsando + estrela de quatro pontas girando.
  const glowOuter = scene.add.circle(0, 0, 230, 0xfff0b0, 0.04);
  const glowInner = scene.add.circle(0, 0, 120, 0xfff0b0, 0.06);
  const astralStar = createAstralStar(scene);

  scene.tweens.add({
    targets: [glowOuter, glowInner],
    scale: { from: 0.92, to: 1.08 },
    duration: 2600,
    yoyo: true,
    repeat: -1,
    ease: "Sine.InOut",
  });

  scene.tweens.add({
    targets: astralStar,
    angle: 360,
    duration: 60000,
    repeat: -1,
  });

  const mountains = scene.add.graphics();
  const trees = scene.add.graphics();

  // Partículas de luz subindo (poeira astral), na frente da floresta.
  for (let i = 0; i < 55; i++) {
    const x = Phaser.Math.Between(0, COVER.width);
    const y = Phaser.Math.Between(0, COVER.height);
    const mote = scene.add.circle(
      x,
      y,
      Phaser.Math.FloatBetween(1, 2.4),
      Phaser.Math.RND.pick([0xfff0b0, 0xc8e6b0, 0xd9c8ff]),
      Phaser.Math.FloatBetween(0.2, 0.7),
    );

    scene.tweens.add({
      targets: mote,
      y: y - Phaser.Math.Between(120, 320),
      alpha: 0,
      duration: Phaser.Math.Between(5000, 11000),
      delay: Phaser.Math.Between(0, 4000),
      repeat: -1,
      onRepeat: () => mote.setAlpha(Phaser.Math.FloatBetween(0.2, 0.7)),
    });
  }

  return {
    layout(width, height, focusY) {
      sky.clear();
      sky.fillGradientStyle(SKY_TOP, SKY_TOP, SKY_BOTTOM, SKY_BOTTOM, 1);
      sky.fillRect(0, 0, width, height);

      glowOuter.setPosition(width / 2, focusY);
      glowInner.setPosition(width / 2, focusY);
      astralStar.setPosition(width / 2, focusY);

      mountains.clear();
      drawRidge(mountains, width, height, height * 0.42, 140, FAR_MOUNTAINS, 11);
      drawRidge(mountains, width, height, height * 0.3, 90, NEAR_MOUNTAINS, 29);

      drawTreeline(trees, width, height);
    },
  };
}

/** Estrela de quatro pontas com um brilho suave (centro em 0, 0). */
function createAstralStar(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const star = scene.add.graphics();
  const point = (angle: number, radius: number) =>
    new Phaser.Math.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);

  const drawStar = (long: number, short: number, color: number, alpha: number) => {
    const points: Phaser.Math.Vector2[] = [];

    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI / 4) * i - Math.PI / 2;
      points.push(point(angle, i % 2 === 0 ? long : short));
    }

    star.fillStyle(color, alpha);
    star.fillPoints(points, true);
  };

  drawStar(170, 26, 0xfff0b0, 0.08);
  drawStar(110, 16, 0xfff0b0, 0.12);
  drawStar(60, 9, 0xffe8a0, 0.18);

  return star;
}

/**
 * Uma cadeia de montanhas: picos com alturas "aleatórias", mas sempre
 * iguais (sorteio com semente), da base `baseFromBottom` acima do chão.
 */
function drawRidge(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  baseFromBottom: number,
  peakHeight: number,
  color: number,
  seed: number,
): void {
  const random = createSeededRandom(seed);
  const baseY = height - baseFromBottom;
  const points = [new Phaser.Math.Vector2(0, height)];

  for (let x = -60; x <= width + 120; x += 90 + random(70)) {
    points.push(new Phaser.Math.Vector2(x, baseY - peakHeight * (0.35 + random(0.65))));
    points.push(new Phaser.Math.Vector2(x + 45, baseY - random(peakHeight * 0.25)));
  }

  points.push(new Phaser.Math.Vector2(width, height));

  g.fillStyle(color, 1);
  g.fillPoints(points, true);
}

/** Pinheiros escuros na frente, com alturas que se repetem sem sorteio. */
function drawTreeline(g: Phaser.GameObjects.Graphics, width: number, height: number): void {
  g.clear();
  g.fillStyle(TREES, 1);
  g.fillRect(0, height - 60, width, 60);

  for (let x = -20; x < width + 40; x += 34) {
    const size = 36 + ((x * 7) % 5) * 9;

    g.fillTriangle(x - 22, height - 52, x + 22, height - 52, x, height - 52 - size * 1.6);
    g.fillCircle(x, height - 52 - size * 0.5, size * 0.45);
  }
}
