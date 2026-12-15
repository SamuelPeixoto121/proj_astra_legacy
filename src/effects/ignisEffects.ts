// Efeitos de ataque do Ignis em pixel art: chamas de verdade (que esquentam
// do branco ao vermelho e viram fumaça), marcas de garra, rachaduras no chão
// com lava, explosões com chão queimado e rastro nas bolas de fogo.

import Phaser from "phaser";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

const ADD = Phaser.BlendModes.ADD;
const TEXTURE = "fx-flames";
const SIZE = 12;
const VARIANTS = 3;

/** Cada fase da chama: [centro, borda]. 0 = quente, 3 = fumaça. */
const STAGES: Array<[string, string]> = [
  ["#fffbe0", "#ffd24a"],
  ["#ffc24a", "#ff7a1f"],
  ["#f0561f", "#9c2410"],
  ["#4a3a3a", "#241a1a"],
];

/** Cria (uma vez) as chamas em pixel art: 4 fases x 3 formas. */
function ensureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE)) {
    return;
  }

  const canvas = scene.textures.createCanvas(TEXTURE, SIZE * VARIANTS, SIZE * STAGES.length);
  const ctx = canvas?.getContext();

  if (!canvas || !ctx) {
    return;
  }

  const random = new Phaser.Math.RandomDataGenerator(["chama"]);

  STAGES.forEach(([core, edge], stage) => {
    for (let v = 0; v < VARIANTS; v++) {
      const ox = v * SIZE;
      const oy = stage * SIZE;
      const radius = 4.6 - v * 0.3;

      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const dx = x - 5.5;
          // A chama é mais comprida para cima.
          const dy = (y - 6) * (y < 6 ? 0.8 : 1.15);
          const distance = Math.hypot(dx, dy);
          const wobble = random.frac() * 1.2 - 0.6;

          if (distance + wobble > radius) {
            continue;
          }

          ctx.fillStyle = distance < radius * 0.5 ? core : edge;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }

      canvas.add(`f${stage}${v}`, 0, ox, oy, SIZE, SIZE);
    }
  });

  canvas.refresh();
  scene.textures.get(TEXTURE).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export interface FlameOptions {
  /** Velocidade (px por segundo). */
  vx: number;
  vy: number;
  /** Vida (ms). */
  life: number;
  /** Tamanho inicial (em pixels de arte, 1 = SIZE x PIXEL_SCALE). */
  size?: number;
  depth: number;
  /** Quanto a chama sobe (px) enquanto queima. */
  rise?: number;
  /** Começa já numa fase mais fria (0 = branca, 2 = vermelha). */
  startStage?: number;
  /** Termina em fumaça? */
  smoke?: boolean;
}

/** Uma chama que esquenta, esfria, vira fumaça e some. */
export function flame(scene: Phaser.Scene, x: number, y: number, options: FlameOptions): void {
  ensureTextures(scene);

  const variant = Phaser.Math.Between(0, VARIANTS - 1);
  const size = (options.size ?? 1) * (PIXEL_SCALE / 3);
  const start = options.startStage ?? 0;
  const image = scene.add
    .image(x, y, TEXTURE, `f${start}${variant}`)
    .setScale(PIXEL_SCALE * size)
    .setDepth(options.depth)
    .setBlendMode(start === 3 ? Phaser.BlendModes.NORMAL : ADD);
  const state = { p: 0 };
  let stage = start;

  scene.tweens.add({
    targets: state,
    p: 1,
    duration: options.life,
    ease: "Sine.Out",
    onUpdate: () => {
      const seconds = (options.life / 1000) * state.p;
      const next = Math.min(
        options.smoke ? 3 : 2,
        start + Math.floor(state.p * (options.smoke ? 4 - start : 3 - start)),
      );

      image.setPosition(
        x + options.vx * seconds,
        y + options.vy * seconds - (options.rise ?? 0) * state.p,
      );

      if (next !== stage) {
        stage = next;
        image.setFrame(`f${stage}${variant}`);
        image.setBlendMode(stage === 3 ? Phaser.BlendModes.NORMAL : ADD);
      }

      image.setScale(PIXEL_SCALE * size * (1 + state.p * 0.9));
      image.setAlpha(stage === 3 ? 0.55 * (1 - state.p) : 1 - Math.max(0, state.p - 0.75) * 3);
    },
    onComplete: () => image.destroy(),
  });
}

/** Mancha escura de chão queimado que some devagar. */
export function scorch(scene: Phaser.Scene, x: number, y: number, radius: number, life = 4500): void {
  const mark = scene.add
    .ellipse(x, y, radius * 2, radius * 1.2, 0x120a08, 0.45)
    .setDepth(3);

  scene.tweens.add({
    targets: mark,
    alpha: 0,
    delay: life * 0.4,
    duration: life * 0.6,
    onComplete: () => mark.destroy(),
  });
}

/** Marca no chão feita de uma linha irregular (arranhão ou rachadura). */
function groundLine(
  scene: Phaser.Scene,
  points: Array<{ x: number; y: number }>,
  color: number,
  width: number,
  alpha: number,
  life: number,
  blend = Phaser.BlendModes.NORMAL,
): void {
  const g = scene.add.graphics().setDepth(3).setBlendMode(blend);

  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.strokePath();

  scene.tweens.add({
    targets: g,
    alpha: 0,
    delay: life * 0.5,
    duration: life * 0.5,
    onComplete: () => g.destroy(),
  });
}

function jagged(
  x: number,
  y: number,
  angle: number,
  length: number,
  steps: number,
  spread: number,
): Array<{ x: number; y: number }> {
  const points = [{ x, y }];
  let px = x;
  let py = y;

  for (let i = 0; i < steps; i++) {
    const a = angle + Phaser.Math.FloatBetween(-spread, spread);

    px += Math.cos(a) * (length / steps);
    py += Math.sin(a) * (length / steps) * 0.8;
    points.push({ x: px, y: py });
  }

  return points;
}

// ---------------------------------------------------------------------------
// Garras
// ---------------------------------------------------------------------------

/** Três riscos de garra que cortam à frente dele, com faíscas e arranhões no chão. */
export function clawSlash(scene: Phaser.Scene, x: number, y: number, dirX: number, dirY: number): void {
  ensureTextures(scene);

  const cx = x + dirX * 90;
  const cy = y + dirY * 90;
  // Perpendicular (o corte atravessa da esquerda para a direita).
  const nx = -dirY;
  const ny = dirX;

  for (let claw = -1; claw <= 1; claw++) {
    const offX = dirX * claw * 24;
    const offY = dirY * claw * 24;
    const points: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= 12; i++) {
      const t = i / 12 - 0.5;
      const bend = (1 - 4 * t * t) * 26;

      points.push({
        x: cx + offX + nx * t * 150 + dirX * bend,
        y: cy + offY + ny * t * 150 + dirY * bend,
      });
    }

    points.forEach((point, i) => {
      scene.time.delayedCall(i * 11, () => {
        const piece = scene.add
          .rectangle(point.x, point.y, 9, 9, 0xfff3c0)
          .setBlendMode(ADD)
          .setDepth(point.y + 200);

        scene.tweens.add({
          targets: piece,
          scale: 0.3,
          alpha: 0,
          duration: 300,
          onComplete: () => piece.destroy(),
        });

        if (i % 3 === 0) {
          flame(scene, point.x, point.y, {
            vx: Phaser.Math.Between(-60, 60) + dirX * 80,
            vy: Phaser.Math.Between(-60, 60) + dirY * 80,
            life: 380,
            size: 0.6,
            depth: point.y + 201,
            startStage: 1,
          });
        }
      });
    });

    // Arranhão fundo no chão.
    groundLine(scene, points.filter((_, i) => i % 2 === 0), 0x0e0806, 4, 0.7, 3200);
    groundLine(scene, points.filter((_, i) => i % 2 === 0), 0xff7a2a, 2, 0.5, 900, ADD);
  }
}

// ---------------------------------------------------------------------------
// Cauda
// ---------------------------------------------------------------------------

/** O giro da cauda: um arco de chama e poeira que dá a volta nele. */
export function tailWhip(scene: Phaser.Scene, x: number, y: number, radius: number, startAngle: number): void {
  ensureTextures(scene);

  const steps = 28;

  for (let i = 0; i < steps; i++) {
    const angle = startAngle + (i / steps) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius * 0.85;
    const py = y + Math.sin(angle) * radius * 0.85 * 0.8;

    scene.time.delayedCall(i * 9, () => {
      flame(scene, px, py, {
        vx: Math.cos(angle) * 40,
        vy: Math.sin(angle) * 30,
        life: 520,
        size: 1.1,
        depth: py + 150,
        startStage: 1,
        smoke: true,
      });
    });
  }

  scorch(scene, x, y, radius * 0.9, 3000);
}

// ---------------------------------------------------------------------------
// Pisada
// ---------------------------------------------------------------------------

/** O impacto da pisada: rachaduras com lava, poeira, pedras voando. */
export function stompImpact(scene: Phaser.Scene, x: number, y: number): void {
  ensureTextures(scene);

  for (let i = 0; i < 9; i++) {
    const angle = (Math.PI * 2 * i) / 9 + Phaser.Math.FloatBetween(-0.2, 0.2);
    const points = jagged(x, y, angle, Phaser.Math.Between(110, 210), 5, 0.45);

    groundLine(scene, points, 0x0e0806, 6, 0.85, 4200);
    groundLine(scene, points, 0xff6a1f, 3, 0.9, 1800, ADD);
  }

  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 * i) / 18;

    flame(scene, x + Math.cos(angle) * 30, y + Math.sin(angle) * 24, {
      vx: Math.cos(angle) * 170,
      vy: Math.sin(angle) * 120,
      life: 800,
      size: 1.5,
      depth: y + 150,
      startStage: 3,
      smoke: true,
    });
  }

  // Pedras e brasas voando.
  for (let i = 0; i < 12; i++) {
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const rock = scene.add
      .rectangle(x, y, Phaser.Math.Between(6, 12), Phaser.Math.Between(6, 10), 0x5a4a44)
      .setDepth(y + 200);
    const dist = Phaser.Math.Between(70, 190);

    scene.tweens.add({
      targets: rock,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist * 0.7,
      duration: 650,
      ease: "Quad.Out",
    });
    scene.tweens.add({
      targets: rock,
      scaleY: { from: 1, to: 1.6 },
      alpha: 0,
      delay: 450,
      duration: 350,
      onComplete: () => rock.destroy(),
    });
    scene.tweens.add({
      targets: rock,
      rotation: Phaser.Math.FloatBetween(-4, 4),
      duration: 800,
    });
  }

  scorch(scene, x, y, 110, 4500);
}

/** Um pedaço do anel da pisada: chama baixa que acompanha a onda. */
export function stompWaveFlame(scene: Phaser.Scene, x: number, y: number, radius: number): void {
  const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);

  flame(scene, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.85, {
    vx: 0,
    vy: -20,
    life: 420,
    size: 0.9,
    depth: y + Math.sin(angle) * radius + 120,
    startStage: 1,
    rise: 26,
  });
}

// ---------------------------------------------------------------------------
// Sopro e bolas de fogo
// ---------------------------------------------------------------------------

/** Um jato de chamas saindo da boca em direção a `angle` (chame várias vezes por segundo). */
export function breathJet(
  scene: Phaser.Scene,
  x: number,
  y: number,
  angle: number,
  arc: number,
  range: number,
): void {
  ensureTextures(scene);

  for (let i = 0; i < 3; i++) {
    const a = angle + Phaser.Math.FloatBetween(-arc, arc) * 0.85;
    const speed = (range / 0.55) * Phaser.Math.FloatBetween(0.55, 1);

    flame(scene, x, y, {
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: Phaser.Math.Between(420, 620),
      size: Phaser.Math.FloatBetween(0.8, 1.4),
      depth: y + 160,
      smoke: Math.random() < 0.35,
    });
  }

  if (Math.random() < 0.2) {
    const distance = range * Phaser.Math.FloatBetween(0.3, 0.95);

    scorch(scene, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 40, 3500);
  }
}

/** A cabeça de uma bola de fogo (chamada a cada quadro, deixa rastro). */
export function fireTrail(scene: Phaser.Scene, x: number, y: number, depth: number, size = 1): void {
  flame(scene, x + Phaser.Math.Between(-5, 5), y + Phaser.Math.Between(-5, 5), {
    vx: Phaser.Math.Between(-20, 20),
    vy: Phaser.Math.Between(-20, 20),
    life: 360,
    size: 0.9 * size,
    depth,
    startStage: 1,
    smoke: true,
  });
}

/** Cria a bola de fogo (cabeça com brilho) e devolve a imagem. */
export function fireballHead(scene: Phaser.Scene, x: number, y: number, depth: number, size = 1): Phaser.GameObjects.Container {
  ensureTextures(scene);

  const glow = scene.add
    .image(0, 0, "citadel-glow")
    .setScale(0.9 * size)
    .setTint(0xff9a3a)
    .setBlendMode(ADD)
    .setAlpha(0.9);
  const core = scene.add.image(0, 0, TEXTURE, "f00").setScale(PIXEL_SCALE * 1.5 * size).setBlendMode(ADD);

  return scene.add.container(x, y, [glow, core]).setDepth(depth);
}

/** A explosão quando a bola de fogo bate no chão. */
export function fireballBurst(scene: Phaser.Scene, x: number, y: number, radius: number): void {
  ensureTextures(scene);

  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16 + Phaser.Math.FloatBetween(-0.2, 0.2);
    const speed = Phaser.Math.Between(120, 300) * (radius / 60);

    flame(scene, x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.75,
      life: Phaser.Math.Between(450, 750),
      size: Phaser.Math.FloatBetween(1, 1.7),
      depth: y + 150,
      smoke: true,
    });
  }

  // Coluna de fogo subindo no meio.
  for (let i = 0; i < 6; i++) {
    scene.time.delayedCall(i * 60, () =>
      flame(scene, x + Phaser.Math.Between(-12, 12), y, {
        vx: 0,
        vy: 0,
        life: 600,
        size: 1.8,
        depth: y + 160,
        rise: 70,
        smoke: true,
      }),
    );
  }

  // Brasas que ficam queimando um pouco.
  for (let i = 0; i < 5; i++) {
    scene.time.delayedCall(250 + i * 150, () =>
      flame(scene, x + Phaser.Math.Between(-radius, radius) * 0.7, y + Phaser.Math.Between(-radius, radius) * 0.4, {
        vx: 0,
        vy: 0,
        life: 700,
        size: 0.7,
        depth: y + 120,
        startStage: 1,
        rise: 34,
      }),
    );
  }

  scorch(scene, x, y, radius * 1.1, 5000);
}

/** Brasas pequenas que escapam da boca enquanto ele junta fogo para cuspir. */
export function mouthEmbers(scene: Phaser.Scene, x: number, y: number, depth: number): void {
  flame(scene, x + Phaser.Math.Between(-6, 6), y + Phaser.Math.Between(-6, 6), {
    vx: Phaser.Math.Between(-30, 30),
    vy: Phaser.Math.Between(-30, 10),
    life: 480,
    size: 0.55,
    depth,
    startStage: 1,
    rise: 30,
    smoke: true,
  });
}
