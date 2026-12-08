// Vida no laguinho da Floresta: a água se mexe (ondas e brilhos que correm) e,
// de vez em quando, um peixe pula com respingos.
//
// A água do chão (forest.ts) é pintada uma vez. Aqui criamos poucos quadros
// transparentes com ondas, só nos pixels de água, e trocamos de quadro em
// passos (como animação de pixel art). Folhas de vitória-régia e margem não
// são cobertas, porque só pintamos onde o chão tem a cor da água.

import Phaser from "phaser";
import { GROUND_COLORS, GROUND_TEXTURE, POND, pondEdge } from "./forest";
import { PIXEL_SCALE } from "../sprites/pixelSprites";
import { FOREST_GUST_KEY } from "./forestAmbience";

const FRAMES = 8;
/** Tempo de cada quadro: calmo e com rajada (a água corre mais depressa). */
const FRAME_MS = { calm: 170, gust: 85 };
/** Acima disto a rajada já agita a água (0 a 1). */
const ROUGH_FROM = 0.25;
const WATER_KEY = "forest-pond-water";
/** Cores das ondas (claras e uma escura), na paleta da água do jogo. */
const WAVE = { crest: [0x5a, 0xb6, 0xe8], light: [0x2a, 0x6f, 0xb0], dark: [0x0b, 0x35, 0x66] } as const;

interface PondMask {
  /** Canto do retângulo do lago, em pixels da arte. */
  x0: number;
  y0: number;
  width: number;
  height: number;
  /** true = pixel de água livre (sem folha, margem ou brilho de borda). */
  water: boolean[];
}

const rgb = (color: number): [number, number, number] => [(color >> 16) & 255, (color >> 8) & 255, color & 255];

/** Lê o chão já pintado e marca os pixels que são água. */
function readMask(scene: Phaser.Scene): PondMask | null {
  const ground = scene.textures.get(GROUND_TEXTURE) as Phaser.Textures.CanvasTexture;
  const source = ground.getSourceImage() as HTMLCanvasElement;
  const x0 = Math.max(0, Math.floor((POND.x - POND.rx * 1.25) / PIXEL_SCALE));
  const y0 = Math.max(0, Math.floor((POND.y - POND.ry * 1.25) / PIXEL_SCALE));
  const width = Math.min(source.width - x0, Math.ceil((POND.rx * 2.5) / PIXEL_SCALE));
  const height = Math.min(source.height - y0, Math.ceil((POND.ry * 2.5) / PIXEL_SCALE));
  const data = ground.getContext().getImageData(x0, y0, width, height).data;
  const colors = [GROUND_COLORS.water, GROUND_COLORS.waterDeep, GROUND_COLORS.sparkle].map(rgb);
  const water: boolean[] = [];

  for (let i = 0; i < width * height; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];

    water.push(colors.some(([cr, cg, cb]) => cr === r && cg === g && cb === b));
  }

  return { x0, y0, width, height, water };
}

const waterKey = (rough: boolean, frame: number): string => `${WATER_KEY}${rough ? "-rough" : ""}-${frame}`;

/** Cria os quadros de ondas (uma vez só: as texturas ficam para as próximas visitas). */
function makeWaterFrames(scene: Phaser.Scene, mask: PondMask, rough: boolean): void {
  // Água agitada: mais cristas e mais sombras (limites menores).
  const limit = rough ? { crest: 1.6, light: 1.0, dark: -1.2 } : { crest: 2, light: 1.4, dark: -1.6 };

  for (let f = 0; f < FRAMES; f++) {
    const key = waterKey(rough, f);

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
        // Fase com sinal de menos: as ondas correm da ESQUERDA para a DIREITA,
        // no mesmo sentido do vento.
        const wave =
          Math.sin(px * 0.45 + py * 0.8 - phase) +
          Math.sin(px * 0.2 - py * 0.55 - phase) +
          0.6 * Math.sin(px * 0.9 - phase * 2);
        const color = wave > limit.crest ? WAVE.crest : wave > limit.light ? WAVE.light : wave < limit.dark ? WAVE.dark : null;
        // Os pontinhos de brilho do chão piscam: o quadro cobre alguns deles.
        const twinkle = (px * 7 + py * 13) % 41 === 0 && (f + px + py) % 4 < 2;
        const [r, g, b] = color ?? (twinkle ? rgb(GROUND_COLORS.water) : [0, 0, 0]);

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

export function createPondLife(scene: Phaser.Scene): void {
  const mask = readMask(scene);

  if (!mask) return;

  makeWaterFrames(scene, mask, false);
  makeWaterFrames(scene, mask, true);

  // ---------- água em movimento ----------
  const water = scene.add
    .image(mask.x0 * PIXEL_SCALE, mask.y0 * PIXEL_SCALE, waterKey(false, 0))
    .setOrigin(0)
    .setScale(PIXEL_SCALE)
    .setDepth(1);
  let frame = 0;
  let nextFrameAt = 0;
  let nextRippleAt = 0;

  // A rajada vem de forestAmbience.ts (0 = calmo, 1 = pico). Com vento a água
  // corre mais depressa, troca para os quadros agitados e solta mais ondinhas.
  const update = (): void => {
    const now = scene.time.now;
    const gust = (scene.data.get(FOREST_GUST_KEY) as number | undefined) ?? 0;
    const rough = gust > ROUGH_FROM;

    if (now >= nextFrameAt) {
      nextFrameAt = now + (rough ? FRAME_MS.gust : FRAME_MS.calm);
      frame = (frame + 1) % FRAMES;
    }

    water.setTexture(waterKey(rough, frame));

    // Ondinhas à toa: um anel que abre e some (bem mais seguidas no vento).
    if (rough && nextRippleAt > now + 500) {
      nextRippleAt = now + 300;
    }

    if (now >= nextRippleAt) {
      nextRippleAt = now + (rough ? Phaser.Math.Between(250, 600) : Phaser.Math.Between(1800, 4200));

      const spot = randomSpot();

      if (spot) ring(scene, spot.x, spot.y, rough ? 0.4 : 0.55, rough ? 2.6 : 3.2, rough ? 900 : 1500);
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });

  // ---------- onde é água de verdade (para o peixe não cair na margem) ----------
  const isWater = (x: number, y: number): boolean => {
    const px = Math.floor(x / PIXEL_SCALE) - mask.x0;
    const py = Math.floor(y / PIXEL_SCALE) - mask.y0;

    return px >= 0 && py >= 0 && px < mask.width && py < mask.height && mask.water[py * mask.width + px];
  };

  const randomSpot = (): { x: number; y: number } | null => {
    for (let tries = 0; tries < 20; tries++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * 0.7;
      const x = POND.x + Math.cos(angle) * POND.rx * distance;
      const y = POND.y + Math.sin(angle) * POND.ry * distance;

      if (pondEdge(x, y) < 0.7 && isWater(x, y)) return { x, y };
    }

    return null;
  };

  // ---------- peixe que pula ----------
  const jumpFish = (): void => {
    const start = randomSpot();

    if (!start) return;

    const direction = Math.random() < 0.5 ? -1 : 1;
    const end = { x: start.x + direction * Phaser.Math.Between(46, 80), y: start.y + Phaser.Math.Between(-14, 14) };

    if (!isWater(end.x, end.y) || pondEdge(end.x, end.y) > 0.8) return;

    const fish = scene.add
      .sprite(start.x, start.y, "pond-fish", 0)
      .setScale(PIXEL_SCALE)
      .setFlipX(direction < 0)
      .setDepth(6);
    const peak = Phaser.Math.Between(30, 44);

    splash(scene, start.x, start.y);

    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 760,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;

        fish.setPosition(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t - 4 * peak * t * (1 - t));
        fish.setFrame(t < 0.4 ? 0 : t < 0.62 ? 1 : 2);
      },
      onComplete: () => {
        splash(scene, end.x, end.y);
        fish.destroy();
      },
    });
  };

  // Um pulo a cada 4 a 9 segundos.
  const scheduleFish = (): void => {
    scene.time.delayedCall(Phaser.Math.Between(4000, 9000), () => {
      jumpFish();
      scheduleFish();
    });
  };

  scheduleFish();
}

/** Anel de água (elipse sem preenchimento) que abre e desaparece. */
function ring(scene: Phaser.Scene, x: number, y: number, alpha: number, grow: number, duration: number): void {
  const wave = scene.add
    .ellipse(Math.round(x), Math.round(y), 10, 5)
    .setFillStyle()
    .setStrokeStyle(PIXEL_SCALE - 1, 0xcfeeff, alpha)
    .setDepth(2);

  scene.tweens.add({
    targets: wave,
    scaleX: grow,
    scaleY: grow,
    alpha: 0,
    duration,
    ease: "Sine.Out",
    onComplete: () => wave.destroy(),
  });
}

/** Respingo: dois anéis e gotinhas que sobem e caem. */
function splash(scene: Phaser.Scene, x: number, y: number): void {
  ring(scene, x, y, 0.95, 3.6, 900);
  scene.time.delayedCall(140, () => ring(scene, x, y, 0.7, 2.4, 700));

  for (let i = 0; i < 6; i++) {
    const drop = scene.add
      .rectangle(Math.round(x), Math.round(y), PIXEL_SCALE, PIXEL_SCALE, i % 2 ? 0xffffff : 0xcfeeff)
      .setDepth(7);
    const side = Phaser.Math.Between(-18, 18);

    scene.tweens.add({
      targets: drop,
      x: x + side,
      duration: 460,
      ease: "Linear",
    });
    scene.tweens.add({
      targets: drop,
      y: y - Phaser.Math.Between(12, 26),
      duration: 230,
      yoyo: true,
      ease: "Quad.Out",
      onComplete: () => drop.destroy(),
    });
  }
}
