// Vida nos lagos do Pântano: a água se mexe (ondas e brilhos que correm),
// névoa baixa passa por cima, bolhas sobem e estouram, ondinhas se abrem e
// luzinhas verdes flutuam sobre a água.
//
// A água do chão (imagem "swamp-ground") é pintada uma vez. Aqui criamos
// poucos quadros transparentes com ondas, só nos pixels de água (as folhas
// de vitória-régia, as pedras e a margem não são cobertas), e trocamos de
// quadro em passos, como animação de pixel art.

import Phaser from "phaser";
import { SWAMP_MUD_POOLS } from "../config";
import { PIXEL_SCALE } from "../sprites/pixelSprites";
import { sampleGround } from "./groundSampler";

const GROUND_KEY = "swamp-ground";
const FRAMES = 8;
const FRAME_MS = 190;
/** Cores da água pintada no chão (scripts/pixel-art/swamp.ts): só estas contam como água livre. */
const WATER_COLORS = ["20,56,56", "29,80,80", "43,110,100", "70,143,118"];
/** Cores das ondas: crista clara, lado claro e sombra funda. */
const WAVE = { crest: [0x8f, 0xdc, 0xb6], light: [0x58, 0xa6, 0x86], dark: [0x0e, 0x2c, 0x2c] } as const;

interface PondMask {
  /** Canto do retângulo do lago, em pixels da arte. */
  x0: number;
  y0: number;
  width: number;
  height: number;
  water: boolean[];
}

const frameKey = (pool: number, frame: number): string => `swamp-pond-${pool}-${frame}`;

/** Lê o chão já pintado e marca os pixels que são água livre. */
function readMask(scene: Phaser.Scene, pool: (typeof SWAMP_MUD_POOLS)[number]): PondMask {
  const x0 = Math.max(0, Math.floor((pool.x - pool.rx * 1.3) / PIXEL_SCALE));
  const y0 = Math.max(0, Math.floor((pool.y - pool.ry * 1.3) / PIXEL_SCALE));
  const width = Math.ceil((pool.rx * 2.6) / PIXEL_SCALE);
  const height = Math.ceil((pool.ry * 2.6) / PIXEL_SCALE);
  const water: boolean[] = new Array(width * height).fill(false);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = sampleGround(scene, GROUND_KEY, (x0 + x) * PIXEL_SCALE, (y0 + y) * PIXEL_SCALE);

      water[y * width + x] = !!color && WATER_COLORS.includes(color.join(","));
    }
  }

  return { x0, y0, width, height, water };
}

/** Cria os quadros de ondas de um lago (uma vez só: as texturas ficam para as próximas visitas). */
function makeWaterFrames(scene: Phaser.Scene, index: number, mask: PondMask): void {
  for (let f = 0; f < FRAMES; f++) {
    const key = frameKey(index, f);

    if (scene.textures.exists(key)) continue;

    const texture = scene.textures.createCanvas(key, mask.width, mask.height);

    if (!texture) continue;

    const context = texture.getContext();
    const image = context.createImageData(mask.width, mask.height);
    // Fase de 0 a 2π: os quadros fecham o ciclo sem "pulo" na volta.
    const phase = (f / FRAMES) * Math.PI * 2;

    for (let y = 0; y < mask.height; y++) {
      for (let x = 0; x < mask.width; x++) {
        if (!mask.water[y * mask.width + x]) continue;

        const px = x + mask.x0;
        const py = y + mask.y0;
        // Ondas largas e lentas, correndo da esquerda para a direita; lago parado, sem pressa.
        const wave =
          Math.sin(px * 0.4 + py * 0.7 - phase) + Math.sin(px * 0.18 - py * 0.5 - phase) + 0.5 * Math.sin(px * 0.8 - phase * 2);
        const color = wave > 2.25 ? WAVE.crest : wave > 1.75 ? WAVE.light : wave < -1.9 ? WAVE.dark : null;
        // Pontinhos que piscam, como luz na água.
        const twinkle = (px * 7 + py * 13) % 53 === 0 && (f + px + py) % 4 < 2;
        const [r, g, b] = color ?? (twinkle ? ([0x9a, 0xd6, 0xb0] as const) : [0, 0, 0]);

        if (!color && !twinkle) continue;

        const i = (y * mask.width + x) * 4;

        image.data[i] = r;
        image.data[i + 1] = g;
        image.data[i + 2] = b;
        image.data[i + 3] = 255;
      }
    }

    context.putImageData(image, 0, 0);
    texture.refresh();
  }
}

/** Anel de água (elipse sem preenchimento) que abre e desaparece. */
function ring(scene: Phaser.Scene, x: number, y: number, alpha: number, grow: number, duration: number): void {
  const circle = scene.add.ellipse(x, y, 8, 3).setStrokeStyle(2, 0x9ad6b0, alpha).setDepth(-998);

  scene.tweens.add({
    targets: circle,
    scaleX: grow,
    scaleY: grow,
    alpha: 0,
    duration,
    ease: "Sine.Out",
    onComplete: () => circle.destroy(),
  });
}

export function createSwampPondLife(scene: Phaser.Scene): void {
  const masks = SWAMP_MUD_POOLS.map((pool) => readMask(scene, pool));

  masks.forEach((mask, i) => makeWaterFrames(scene, i, mask));

  // ---------- água em movimento ----------
  const waters = masks.map((mask, i) =>
    scene.add
      .image(mask.x0 * PIXEL_SCALE, mask.y0 * PIXEL_SCALE, frameKey(i, 0))
      .setOrigin(0)
      .setScale(PIXEL_SCALE)
      // Acima do chão, abaixo de tudo o que fica em pé.
      .setDepth(-999),
  );
  let frame = 0;
  let nextFrameAt = 0;

  const update = (): void => {
    if (scene.time.now < nextFrameAt) return;

    nextFrameAt = scene.time.now + FRAME_MS;
    frame = (frame + 1) % FRAMES;
    waters.forEach((water, i) => water.setTexture(frameKey(i, frame)));
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });

  // ---------- onde é água livre (para bolhas e ondas não caírem na margem) ----------
  const randomSpot = (): { x: number; y: number; pool: number } | null => {
    for (let tries = 0; tries < 20; tries++) {
      const pool = Phaser.Math.Between(0, SWAMP_MUD_POOLS.length - 1);
      const p = SWAMP_MUD_POOLS[pool];
      const mask = masks[pool];
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * 0.75;
      const x = p.x + Math.cos(angle) * p.rx * distance;
      const y = p.y + Math.sin(angle) * p.ry * distance;
      const px = Math.floor(x / PIXEL_SCALE) - mask.x0;
      const py = Math.floor(y / PIXEL_SCALE) - mask.y0;

      if (px >= 0 && py >= 0 && px < mask.width && py < mask.height && mask.water[py * mask.width + px]) {
        return { x, y, pool };
      }
    }

    return null;
  };

  // ---------- névoa baixa sobre cada lago ----------
  SWAMP_MUD_POOLS.forEach((pool, i) => {
    for (let k = 0; k < 3; k++) {
      const bank = scene.add
        .ellipse(
          pool.x + Phaser.Math.Between(-pool.rx * 0.4, pool.rx * 0.4),
          pool.y + Phaser.Math.Between(-pool.ry * 0.3, pool.ry * 0.3),
          pool.rx * Phaser.Math.FloatBetween(0.9, 1.3),
          pool.ry * Phaser.Math.FloatBetween(0.5, 0.8),
          0xb8d8c8,
          0.09,
        )
        .setDepth(2400);

      scene.tweens.add({
        targets: bank,
        x: bank.x + Phaser.Math.Between(30, 60) * (k % 2 === 0 ? 1 : -1),
        alpha: { from: 0.05, to: 0.12 },
        duration: 7000 + i * 900 + k * 1300,
        ease: "Sine.InOut",
        yoyo: true,
        repeat: -1,
      });
    }
  });

  // ---------- bolhas que sobem e estouram ----------
  const bubble = (): void => {
    const spot = randomSpot();

    if (!spot) return;

    const glow = scene.add.circle(spot.x, spot.y, 9, 0x6fe08a, 0.0).setDepth(-997).setBlendMode(Phaser.BlendModes.ADD);
    const drop = scene.add.rectangle(spot.x, spot.y, PIXEL_SCALE, PIXEL_SCALE, 0xcfeedd).setDepth(-997).setAlpha(0);

    scene.tweens.add({ targets: drop, alpha: 0.95, scale: 1.6, y: spot.y - 5, duration: 600, ease: "Sine.Out" });
    scene.tweens.add({ targets: glow, fillAlpha: 0.22, duration: 600, yoyo: true });
    scene.time.delayedCall(760, () => {
      // Estoura: um anelzinho e três respingos.
      ring(scene, spot.x, spot.y - 3, 0.7, 2.6, 700);

      for (let n = 0; n < 3; n++) {
        const spark = scene.add.rectangle(spot.x, spot.y - 5, PIXEL_SCALE, PIXEL_SCALE, 0xcfeedd).setDepth(-997);

        scene.tweens.add({
          targets: spark,
          x: spot.x + Phaser.Math.Between(-9, 9),
          y: spot.y - Phaser.Math.Between(8, 14),
          alpha: 0,
          duration: 360,
          ease: "Quad.Out",
          onComplete: () => spark.destroy(),
        });
      }

      drop.destroy();
      glow.destroy();
    });
  };

  // ---------- ondinhas à toa ----------
  const ripple = (): void => {
    const spot = randomSpot();

    if (spot) ring(scene, spot.x, spot.y, 0.5, 3.2, 1600);
  };

  const every = (min: number, max: number, action: () => void): void => {
    scene.time.delayedCall(Phaser.Math.Between(min, max), () => {
      action();
      every(min, max, action);
    });
  };

  every(900, 2200, bubble);
  every(1500, 3500, ripple);

  // ---------- luzinhas verdes que flutuam sobre a água ----------
  for (let n = 0; n < 8; n++) {
    const home = SWAMP_MUD_POOLS[n % SWAMP_MUD_POOLS.length];
    const orbit = { x: home.x, y: home.y - 30, rx: home.rx * 0.9, ry: home.ry * 0.7 };
    const glow = scene.add.circle(0, 0, 12, 0xb6ff8a, 0.18).setDepth(2500).setBlendMode(Phaser.BlendModes.ADD);
    const core = scene.add.rectangle(0, 0, PIXEL_SCALE, PIXEL_SCALE, 0xeaffc0).setDepth(2501);
    const speed = Phaser.Math.FloatBetween(0.00012, 0.00022) * (n % 2 === 0 ? 1 : -1);
    const offset = Math.random() * Math.PI * 2;

    scene.tweens.add({ targets: glow, alpha: { from: 0.08, to: 0.3 }, duration: 900 + n * 130, yoyo: true, repeat: -1 });

    const move = (): void => {
      const t = scene.time.now * speed + offset;
      const x = orbit.x + Math.cos(t) * orbit.rx;
      const y = orbit.y + Math.sin(t * 1.3) * orbit.ry + Math.sin(scene.time.now * 0.004 + n) * 4;

      glow.setPosition(x, y);
      core.setPosition(Math.round(x / PIXEL_SCALE) * PIXEL_SCALE, Math.round(y / PIXEL_SCALE) * PIXEL_SCALE);
    };

    scene.events.on(Phaser.Scenes.Events.UPDATE, move);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, move));
  }
}
