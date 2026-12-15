// Cenas de cura do final (Etapa 4b): a luz do Fragmento Central chega a cada
// região do mapa. A região aparece escura e corrompida, uma onda de luz
// dourada passa por ela e tudo volta à cor (árvores, chão), com um efeito
// próprio de cada lugar (névoa saindo, neve parando, espíritos subindo...).
// Cada cena dura poucos segundos e pode ser pulada.

import Phaser from "phaser";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

export type HealingRegion =
  "forest" | "swamp" | "peaks" | "graveyard" | "volcano";

interface RegionStyle {
  /** Foto do mapa de verdade (public/ending), tirada da própria cena do jogo. */
  plate: string;
  /** Cor da corrupção (multiplica as cores no início). */
  dark: number;
  /** Cor das partículas da cura. */
  light: number;
}

export const HEALING_PLATES: Record<HealingRegion, string> = {
  forest: "ending/plate-forest.png",
  swamp: "ending/plate-swamp.png",
  peaks: "ending/plate-peaks.png",
  graveyard: "ending/plate-graveyard.png",
  volcano: "ending/plate-volcano.png",
};

const REGIONS: Record<HealingRegion, RegionStyle> = {
  forest: { plate: "ending-plate-forest", dark: 0x3d2f52, light: 0xc8ff9a },
  swamp: { plate: "ending-plate-swamp", dark: 0x30283f, light: 0xa8ffe0 },
  peaks: { plate: "ending-plate-peaks", dark: 0x4a4f70, light: 0xdff4ff },
  graveyard: { plate: "ending-plate-graveyard", dark: 0x2c2640, light: 0xd4b8ff },
  volcano: { plate: "ending-plate-volcano", dark: 0x4a2a22, light: 0xffb347 },
};

export interface RegionHealing {
  /** Termina agora (com um fade curto) e chama `onDone`. */
  skip: () => void;
  /** Para tudo sem chamar `onDone`. */
  destroy: () => void;
}

export interface RegionHealingOptions {
  title: string;
  caption: string;
  /** Duração total (ms) antes de sumir sozinha. */
  duration?: number;
  fontPx: (size: number) => string;
  onDone: () => void;
}

const WAVE_START = 700;
const WAVE_TIME = 2800;

export function playRegionHealing(
  scene: Phaser.Scene,
  region: HealingRegion,
  options: RegionHealingOptions,
): RegionHealing {
  const style = REGIONS[region];

  const { width, height } = scene.scale;
  const duration = options.duration ?? 6800;
  const objects: Phaser.GameObjects.GameObject[] = [];
  const timers: Phaser.Time.TimerEvent[] = [];
  let ended = false;

  const track = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
    objects.push(object);
    return object;
  };
  const later = (ms: number, fn: () => void): void => {
    timers.push(
      scene.time.delayedCall(ms, () => {
        if (!ended) {
          fn();
        }
      }),
    );
  };

  const stage = track(scene.add.container(0, 0).setDepth(5).setAlpha(0));
  const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
    stage.add(object);
    return object;
  };

  // --- Mapa do jogo cortado em blocos, com uma lenta aproximação ----------------
  const centerX = width / 2;
  const centerY = height / 2;
  const world = add(scene.add.container(centerX, centerY));
  const texture = scene.textures.get(style.plate);
  const source = texture.getSourceImage() as HTMLImageElement;
  const COLS = 10;
  const ROWS = 5;
  const tw = Math.ceil(source.width / COLS);
  const th = Math.ceil(source.height / ROWS);
  const tiles: Array<{ image: Phaser.GameObjects.Image; reach: number }> = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const name = `t${col}_${row}`;

      if (!texture.has(name)) {
        texture.add(name, 0, col * tw, row * th, tw, th);
      }

      const x = col * tw - source.width / 2 + tw / 2;
      const y = row * th - source.height / 2 + th / 2;
      const image = scene.add
        .image(x, y, style.plate, name)
        .setTint(style.dark);

      world.add(image);
      tiles.push({
        image,
        reach: Phaser.Math.Distance.Between(x, y, 0, 0) * 1.05,
      });
    }
  }

  scene.tweens.add({
    targets: world,
    scale: { from: 1.02, to: 1.1 },
    duration,
    ease: "Sine.InOut",
  });

  // --- Onda de luz ----------------------------------------------------------------
  const wave = { r: 0 };
  const ring = add(
    scene.add
      .circle(centerX, centerY, 10)
      .setStrokeStyle(10, 0xffe9a0, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0),
  );
  const glow = add(
    scene.add
      .image(centerX, centerY, "citadel-glow")
      .setTint(0xfff0b0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0),
  );
  const farthest = Math.hypot(width, height) / 2 + 60;
  const dark = Phaser.Display.Color.ValueToColor(style.dark);
  const white = Phaser.Display.Color.ValueToColor(0xffffff);
  const healed = new Set<Phaser.GameObjects.Image>();
  const ground = world;

  const blend = (progress: number): number => {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      dark,
      white,
      100,
      progress * 100,
    );

    return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  };

  later(WAVE_START, () => {
    ring.setAlpha(1);
    glow.setAlpha(0.7);
    scene.tweens.add({
      targets: wave,
      r: farthest,
      duration: WAVE_TIME,
      ease: "Sine.Out",
      onUpdate: () => {
        ring.setRadius(wave.r);
        ring.setAlpha(Math.max(0, 1 - wave.r / farthest));
        glow
          .setDisplaySize(wave.r * 2.6, wave.r * 1.7)
          .setAlpha(0.5 * (1 - wave.r / farthest));

        // Os blocos do mapa que a onda já alcançou voltam à cor.
        for (const tile of tiles) {
          if (!healed.has(tile.image) && tile.reach <= wave.r) {
            healed.add(tile.image);

            const state = { v: 0 };

            scene.tweens.add({
              targets: state,
              v: 1,
              duration: 600,
              onUpdate: () => tile.image.setTint(blend(state.v)),
              onComplete: () => tile.image.clearTint(),
            });
          }
        }
      },
    });
  });

  // --- Efeito próprio de cada região ------------------------------------------------
  const spawn = (
    every: number,
    from: number,
    until: number,
    make: () => void,
  ): void => {
    for (let t = from; t < until; t += every) {
      later(t, make);
    }
  };
  const fadeOut = (
    object: Phaser.GameObjects.GameObject,
    props: Record<string, number>,
    ms: number,
  ): void => {
    add(object as never);
    scene.tweens.add({
      targets: object,
      ...props,
      alpha: 0,
      duration: ms,
      onComplete: () => object.destroy(),
    });
  };
  const rnd = (a: number, b: number): number => Phaser.Math.Between(a, b);
  const dot = (
    x: number,
    y: number,
    size: number,
    color: number,
    alpha = 1,
  ): Phaser.GameObjects.Arc =>
    scene.add
      .circle(x, y, size, color, alpha)
      .setBlendMode(Phaser.BlendModes.ADD);

  if (region === "forest") {
    // Vagalumes e folhinhas subindo depois da cura.
    spawn(70, WAVE_START + 600, duration - 600, () =>
      fadeOut(
        dot(rnd(0, width), rnd(height / 2, height), rnd(2, 3), style.light),
        { y: -rnd(60, 160), x: rnd(-40, 40) },
        rnd(1400, 2400),
      ),
    );
  } else if (region === "swamp") {
    // Névoa pesada que sai de cena quando a luz chega.
    for (let i = 0; i < 14; i++) {
      const fog = add(
        scene.add.ellipse(
          rnd(0, width),
          rnd(height * 0.3, height),
          rnd(220, 380),
          rnd(60, 110),
          0x6a5f86,
          0.5,
        ),
      );

      scene.tweens.add({
        targets: fog,
        x: fog.x + (fog.x < centerX ? -1 : 1) * rnd(260, 420),
        alpha: 0,
        delay:
          WAVE_START +
          (Phaser.Math.Distance.Between(fog.x, fog.y, centerX, centerY) /
            farthest) *
            1400,
        duration: 2200,
        ease: "Sine.In",
        onComplete: () => fog.destroy(),
      });
    }
  } else if (region === "peaks") {
    // Neve forte que vai diminuindo até parar.
    spawn(22, 0, WAVE_START + WAVE_TIME, () => {
      fadeOut(
        dot(rnd(0, width), -10, rnd(1, 3), 0xffffff, 0.9),
        { y: height + 10, x: rnd(-160, -60) },
        rnd(900, 1500),
      );
    });
    // Depois, só uns poucos flocos suaves.
    spawn(260, WAVE_START + WAVE_TIME, duration - 400, () =>
      fadeOut(
        dot(rnd(0, width), -10, 2, 0xffffff, 0.8),
        { y: height + 10, x: rnd(-30, 30) },
        rnd(3200, 4200),
      ),
    );
  } else if (region === "graveyard") {
    // Espíritos azulados subindo em paz.
    spawn(220, WAVE_START + 400, duration - 700, () => {
      const wisp = scene.add
        .image(
          rnd(40, width - 40),
          rnd(height * 0.5, height - 20),
          "citadel-glow",
        )
        .setScale(0.35)
        .setTint(style.light)
        .setBlendMode(Phaser.BlendModes.ADD);

      fadeOut(
        wisp,
        { y: wisp.y - rnd(120, 220), x: wisp.x + rnd(-30, 30) },
        rnd(2200, 3000),
      );
    });
  } else {
    // Vulcão: brasas que se apagam aos poucos; o calor some.
    spawn(40, 0, WAVE_START + WAVE_TIME, () =>
      fadeOut(
        dot(rnd(0, width), rnd(height / 2, height), rnd(2, 4), 0xff7a2a),
        { y: -rnd(80, 200), x: rnd(-30, 30) },
        rnd(1200, 2000),
      ),
    );
    spawn(300, WAVE_START + WAVE_TIME, duration - 400, () =>
      fadeOut(
        dot(rnd(0, width), rnd(height / 2, height), 2, 0xffd27a, 0.7),
        { y: -rnd(40, 80), x: rnd(-20, 20) },
        2200,
      ),
    );
  }

  // --- Título e legenda ----------------------------------------------------------------
  const band = add(
    scene.add.rectangle(0, height, width, 130, 0x000000, 0.78).setOrigin(0, 1),
  );
  const title = add(
    scene.add
      .text(width / 2, height - 108, options.title, {
        fontFamily: "Georgia, serif",
        fontSize: options.fontPx(22),
        color: "#ffe08a",
        stroke: "#120c08",
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setAlpha(0),
  );
  const caption = add(
    scene.add
      .text(width / 2, height - 70, options.caption, {
        fontFamily: "Georgia, serif",
        fontSize: options.fontPx(18),
        color: "#f3ead0",
        align: "center",
        stroke: "#120c08",
        strokeThickness: 4,
        wordWrap: { width: Math.min(820, width - 60) },
      })
      .setOrigin(0.5, 0)
      .setAlpha(0),
  );

  void band;
  scene.tweens.add({ targets: stage, alpha: 1, duration: 600 });
  scene.tweens.add({ targets: title, alpha: 1, delay: 900, duration: 700 });
  scene.tweens.add({ targets: caption, alpha: 1, delay: 1500, duration: 800 });

  // --- Fim ------------------------------------------------------------------------------
  const cleanup = (): void => {
    ended = true;
    timers.forEach((timer) => timer.remove(false));
    objects.forEach((object) => {
      scene.tweens.killTweensOf(object);
    });
    // As partículas e filhos vivem dentro do palco: destruir o palco leva tudo.
    scene.tweens.killTweensOf(world);
    scene.tweens.killTweensOf(wave);
    stage.destroy(true);
  };

  const leave = (ms: number): void => {
    if (ended) {
      return;
    }

    ended = true;
    timers.forEach((timer) => timer.remove(false));
    scene.tweens.add({
      targets: stage,
      alpha: 0,
      duration: ms,
      onComplete: () => {
        stage.destroy(true);
        options.onDone();
      },
    });
  };

  later(duration, () => leave(500));

  return {
    skip: () => leave(250),
    destroy: cleanup,
  };
}
