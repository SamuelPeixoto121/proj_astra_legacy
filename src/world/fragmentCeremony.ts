// Cerimônia dos cinco fragmentos (Capítulo 6), como uma cena de cinema:
// aparecem tarjas pretas, a tela escurece e a câmera vai até o Ancião, que
// levanta o braço e levita. Os cinco cristais (um por capítulo, cada um com a
// sua cor) surgem um de cada vez, giram em volta dele deixando rastro, se
// fecham numa esfera de luz e explodem num raio até o ponto onde o Portal
// Astral vai se abrir. A câmera acompanha o raio até lá, `onDone` abre o
// portal e a câmera volta para o herói.
// Dá para pular com Enter, Espaço ou Esc. Também é usada depois da queda de
// Ignis, sem o Ancião (`options.elder` fica vazio).

import Phaser from "phaser";
import { audio } from "../audio/engine";
import {
  PIXEL_SCALE,
  animKey,
  getPixelSprite,
} from "../sprites/pixelSprites";

/** Um cristal por capítulo: Ruínas, Pântano, Picos, Vulcão e Cemitério. */
const CRYSTALS = [
  { name: "ruins", color: 0xfee761 },
  { name: "swamp", color: 0x8ff8e2 },
  { name: "peaks", color: 0xbfe6ff },
  { name: "volcano", color: 0xffb347 },
  { name: "graveyard", color: 0xd4b8ff },
] as const;

const ORBIT_RADIUS = 80;
const CRYSTAL_SCALE = 2;
/** Altura do centro da cerimônia acima dos pés do Ancião. */
const CENTER_LIFT = 100;
const BAR_HEIGHT = 58;

const DEPTH_DIM = 3150;
const DEPTH_FX = 3200;
const DEPTH_BARS = 3900;

/** Tempos (ms desde o começo). */
const T = {
  elderRaise: 500,
  firstCrystal: 1100,
  crystalGap: 520,
  spinStart: 3700,
  merge: 6300,
  burst: 6900,
  portalView: 7900,
  restore: 10000,
  end: 10900,
} as const;

export interface CeremonyOptions {
  /** O Ancião (container do personagem), se ele participa da cerimônia. */
  elder?: Phaser.GameObjects.Container;
  /** Quem a câmera volta a seguir no fim. */
  follow?: Phaser.GameObjects.GameObject;
  /** Liga/desliga o "herói parado" da cena durante a cerimônia. */
  freeze?: (frozen: boolean) => void;
  /** Texto da dica de pular (já no idioma certo). */
  skipLabel?: string;
}

export function playFragmentCeremony(
  scene: Phaser.Scene,
  x: number,
  y: number,
  target: { x: number; y: number },
  onDone: () => void,
  options: CeremonyOptions = {},
): void {
  const camera = scene.cameras.main;
  const centerX = x;
  const centerY = y - CENTER_LIFT;

  const objects: Phaser.GameObjects.GameObject[] = [];
  const timers: Phaser.Time.TimerEvent[] = [];
  let alive = true;
  let doneCalled = false;

  const track = <O extends Phaser.GameObjects.GameObject>(object: O): O => {
    objects.push(object);

    return object;
  };

  const later = (ms: number, callback: () => void): void => {
    timers.push(
      scene.time.delayedCall(ms, () => {
        if (alive) {
          callback();
        }
      }),
    );
  };

  const every = (ms: number, callback: () => void): Phaser.Time.TimerEvent => {
    const timer = scene.time.addEvent({
      delay: ms,
      loop: true,
      callback: () => {
        if (alive) {
          callback();
        }
      },
    });

    timers.push(timer);

    return timer;
  };

  const callDone = (): void => {
    if (!doneCalled) {
      doneCalled = true;
      onDone();
    }
  };

  // --- Preparação: o herói para, a pausa não abre e a câmera solta o herói ---------
  scene.data.set("cutscene", true);
  options.freeze?.(true);
  camera.stopFollow();

  // Tela escura e tarjas de cinema (ficam fixas na tela).
  const { width, height } = camera;
  const dim = track(
    scene.add
      .rectangle(0, 0, width, height, 0x050814, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH_DIM),
  );
  const topBar = track(
    scene.add
      .rectangle(0, -BAR_HEIGHT, width, BAR_HEIGHT, 0x000000)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH_BARS),
  );
  const bottomBar = track(
    scene.add
      .rectangle(0, height, width, BAR_HEIGHT, 0x000000)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH_BARS),
  );
  const skipText = options.skipLabel
    ? track(
        scene.add
          .text(width - 16, height - BAR_HEIGHT / 2, options.skipLabel, {
            fontFamily: "Georgia, serif",
            fontSize: "12px",
            color: "#cfc6a6",
          })
          .setOrigin(1, 0.5)
          .setScrollFactor(0)
          .setDepth(DEPTH_BARS + 1)
          .setAlpha(0),
      )
    : undefined;

  scene.tweens.add({ targets: dim, fillAlpha: 0.55, duration: 900 });
  scene.tweens.add({ targets: topBar, y: 0, duration: 700, ease: "Cubic.Out" });
  scene.tweens.add({ targets: bottomBar, y: height - BAR_HEIGHT, duration: 700, ease: "Cubic.Out" });

  if (skipText) {
    scene.tweens.add({ targets: skipText, alpha: 0.85, delay: 900, duration: 500 });
  }

  // A câmera vai até o centro da cerimônia.
  camera.pan(centerX, centerY, 900, "Sine.easeInOut", true);

  // --- O Ancião ---------------------------------------------------------------------
  const elderArt = options.elder ? getPixelSprite(options.elder) : undefined;
  const elderGroundY = elderArt?.y ?? 0;

  if (elderArt) {
    // Levanta o braço: troca para a folha do Ancião de braço erguido.
    later(T.elderRaise, () => {
      elderArt.setTexture("elder-raise");
      elderArt.setOrigin(0.5, 29 / 30);
      elderArt.play(animKey("elder-raise", "raise"));

      // Levita.
      scene.tweens.add({
        targets: elderArt,
        y: elderGroundY - 16,
        duration: 900,
        ease: "Sine.Out",
      });
      audio.play("fragment");
    });
  }

  // Anéis de luz no chão, subindo do Ancião enquanto a cerimônia dura.
  const ringDepth = (options.elder?.depth ?? y) - 2;

  const spawnGroundRing = (): void => {
    const ring = track(
      scene.add
        .ellipse(x, y + 14, 30, 12)
        .setStrokeStyle(3, 0xffe9a0, 0.9)
        .setDepth(ringDepth)
        .setBlendMode(Phaser.BlendModes.ADD),
    );

    scene.tweens.add({
      targets: ring,
      scaleX: 5,
      scaleY: 5,
      alpha: 0,
      duration: 1300,
      ease: "Quad.Out",
      onComplete: () => ring.destroy(),
    });
  };

  later(T.elderRaise + 300, () => {
    spawnGroundRing();
    every(520, spawnGroundRing);
  });

  // Coluna de luz que sobe do chão.
  later(T.firstCrystal, () => {
    const pillar = track(
      scene.add
        .rectangle(x, y + 14, 70, 360, 0xfff0b0, 0)
        .setOrigin(0.5, 1)
        .setDepth(ringDepth)
        .setBlendMode(Phaser.BlendModes.ADD),
    );

    scene.tweens.add({ targets: pillar, fillAlpha: 0.2, scaleX: 1.2, duration: 1200, ease: "Sine.Out" });
    scene.tweens.add({ targets: pillar, scaleX: 0.8, duration: 380, yoyo: true, repeat: -1, delay: 1200 });
  });

  // --- Os cristais -----------------------------------------------------------------
  const orbit = { radius: ORBIT_RADIUS, angle: -Math.PI / 2, spin: 0, squash: 0.55 };

  const crystals = CRYSTALS.map(({ name, color }) => {
    const container = track(scene.add.container(centerX, centerY).setDepth(DEPTH_FX + 2));
    const glow = scene.add
      .circle(0, 0, 30, color, 0.35)
      .setBlendMode(Phaser.BlendModes.ADD);
    const sprite = scene.add.sprite(0, 0, "ceremony-crystals", 0).setScale(CRYSTAL_SCALE);

    sprite.play(animKey("ceremony-crystals", `shine-${name}`));
    container.add([glow, sprite]);
    container.setScale(0);

    return { container, color, glow, shown: false };
  });

  const placeCrystals = (): void => {
    crystals.forEach((crystal, index) => {
      const angle = orbit.angle + (Math.PI * 2 * index) / crystals.length;

      crystal.container.setPosition(
        centerX + Math.cos(angle) * orbit.radius,
        centerY + Math.sin(angle) * orbit.radius * orbit.squash,
      );
      // Quem está na frente (embaixo na elipse) fica por cima.
      crystal.container.setDepth(DEPTH_FX + 2 + Math.sin(angle));
    });
  };

  placeCrystals();

  const crystalFlash = (cx: number, cy: number, color: number): void => {
    const ring = track(
      scene.add.circle(cx, cy, 14).setStrokeStyle(4, color, 0.95).setDepth(DEPTH_FX + 1),
    );

    scene.tweens.add({
      targets: ring,
      scale: 4,
      alpha: 0,
      duration: 600,
      ease: "Quad.Out",
      onComplete: () => ring.destroy(),
    });

    // Raio de luz subindo do cristal.
    const ray = track(
      scene.add
        .rectangle(cx, cy, 8, 260, color, 0.5)
        .setOrigin(0.5, 1)
        .setDepth(DEPTH_FX)
        .setBlendMode(Phaser.BlendModes.ADD),
    );

    scene.tweens.add({
      targets: ray,
      scaleX: 0,
      alpha: 0,
      duration: 500,
      onComplete: () => ray.destroy(),
    });
  };

  // Surgem um depois do outro, subindo do Ancião para a órbita.
  crystals.forEach((crystal, index) => {
    later(T.firstCrystal + index * T.crystalGap, () => {
      crystal.shown = true;
      audio.play("fragment");
      scene.cameras.main.shake(120, 0.002 + index * 0.0006);

      const angle = orbit.angle + (Math.PI * 2 * index) / crystals.length;

      crystalFlash(
        centerX + Math.cos(angle) * orbit.radius,
        centerY + Math.sin(angle) * orbit.radius * orbit.squash,
        crystal.color,
      );

      scene.tweens.add({
        targets: crystal.container,
        scale: 1,
        duration: 450,
        ease: "Back.Out",
      });
      scene.tweens.add({
        targets: crystal.glow,
        scale: { from: 1, to: 1.4 },
        alpha: { from: 0.35, to: 0.15 },
        duration: 700,
        yoyo: true,
        repeat: -1,
      });
    });
  });

  // Começam a girar devagar e aceleram.
  scene.tweens.add({
    targets: orbit,
    spin: 1,
    delay: T.firstCrystal,
    duration: T.merge - T.firstCrystal,
    ease: "Quad.In",
  });

  // Rastro de luz: cópias fracas dos cristais que somem.
  every(45, () => {
    if (orbit.spin < 0.08) {
      return;
    }

    for (const crystal of crystals) {
      if (!crystal.shown) {
        continue;
      }

      const ghost = track(
        scene.add
          .circle(crystal.container.x, crystal.container.y, 7 + orbit.spin * 6, crystal.color, 0.45)
          .setDepth(DEPTH_FX + 1)
          .setBlendMode(Phaser.BlendModes.ADD),
      );

      scene.tweens.add({
        targets: ghost,
        alpha: 0,
        scale: 0.2,
        duration: 320,
        onComplete: () => ghost.destroy(),
      });
    }
  });

  // --- Esfera de luz no centro (cresce enquanto os cristais se fecham) -------------
  const orb = track(
    scene.add
      .circle(centerX, centerY, 10, 0xfff4c8, 0)
      .setDepth(DEPTH_FX + 1)
      .setBlendMode(Phaser.BlendModes.ADD),
  );
  const orbHalo = track(
    scene.add
      .circle(centerX, centerY, 24, 0xffd76a, 0)
      .setDepth(DEPTH_FX)
      .setBlendMode(Phaser.BlendModes.ADD),
  );
  const rays: Phaser.GameObjects.Rectangle[] = [];

  for (let i = 0; i < 6; i++) {
    rays.push(
      track(
        scene.add
          .rectangle(centerX, centerY, 4, 0, 0xfff0b0, 0.5)
          .setOrigin(0.5, 1)
          .setRotation((Math.PI * 2 * i) / 6)
          .setDepth(DEPTH_FX)
          .setBlendMode(Phaser.BlendModes.ADD),
      ),
    );
  }

  const orbState = { power: 0 };

  later(T.spinStart, () => {
    scene.tweens.add({
      targets: orbState,
      power: 1,
      duration: T.merge - T.spinStart,
      ease: "Quad.In",
    });
  });

  const update = (): void => {
    if (!alive) {
      return;
    }

    // Gira a órbita; perto do fim, os cristais se aproximam do centro.
    orbit.angle += orbit.spin * 0.16;

    const closing = Phaser.Math.Clamp((scene.time.now - startedAt - T.spinStart) / (T.merge - T.spinStart), 0, 1);

    orbit.radius = ORBIT_RADIUS * (1 - closing * closing * 0.55);
    orbit.squash = 0.55 - closing * 0.2;
    placeCrystals();

    const power = orbState.power;

    orb.setFillStyle(0xfff4c8, power * 0.9).setRadius(8 + power * 34);
    orbHalo.setFillStyle(0xffd76a, power * 0.4).setRadius(24 + power * 60);

    rays.forEach((ray, index) => {
      ray.setSize(4 + power * 4, power * 150);
      ray.setRotation((Math.PI * 2 * index) / rays.length + scene.time.now / 900);
      ray.setFillStyle(0xfff0b0, power * 0.5);
    });

    if (power > 0.2 && Math.random() < 0.15) {
      camera.shake(90, 0.0015 + power * 0.004);
    }
  };

  const startedAt = scene.time.now;

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);

  // --- Final: os cristais se juntam e explodem num raio ---------------------------
  later(T.merge, () => {
    audio.play("slam");

    for (const crystal of crystals) {
      scene.tweens.add({
        targets: crystal.container,
        scale: 0,
        duration: T.burst - T.merge,
        ease: "Quad.In",
      });
    }
  });

  later(T.burst, () => {
    // Para a órbita: tudo vira luz.
    for (const crystal of crystals) {
      crystal.container.setVisible(false);
    }

    camera.flash(700, 255, 245, 210);
    camera.shake(450, 0.012);
    audio.play("shrine");
    audio.play("explosion");

    // Ondas de choque douradas.
    for (let i = 0; i < 3; i++) {
      const wave = track(
        scene.add
          .circle(centerX, centerY, 20)
          .setStrokeStyle(6 - i * 1.5, i === 1 ? 0xffffff : 0xffd76a, 0.95)
          .setDepth(DEPTH_FX + 3)
          .setBlendMode(Phaser.BlendModes.ADD),
      );

      scene.tweens.add({
        targets: wave,
        scale: 12 + i * 4,
        alpha: 0,
        delay: i * 140,
        duration: 900,
        ease: "Cubic.Out",
        onComplete: () => wave.destroy(),
      });
    }

    // Faíscas das cores de cada capítulo voando para fora.
    for (let i = 0; i < 40; i++) {
      const color = CRYSTALS[i % CRYSTALS.length].color;
      const angle = (Math.PI * 2 * i) / 40 + Math.random() * 0.4;
      const distance = Phaser.Math.Between(90, 260);
      const spark = track(
        scene.add
          .rectangle(centerX, centerY, PIXEL_SCALE * 2, PIXEL_SCALE * 2, color)
          .setDepth(DEPTH_FX + 3),
      );

      scene.tweens.add({
        targets: spark,
        x: centerX + Math.cos(angle) * distance,
        y: centerY + Math.sin(angle) * distance * 0.8,
        alpha: 0,
        angle: Phaser.Math.Between(-180, 180),
        duration: Phaser.Math.Between(700, 1300),
        ease: "Cubic.Out",
        onComplete: () => spark.destroy(),
      });
    }

    // A esfera estoura num clarão e some.
    scene.tweens.add({
      targets: [orb, orbHalo],
      scale: 3,
      alpha: 0,
      duration: 500,
      onComplete: () => {
        orb.setVisible(false);
        orbHalo.setVisible(false);
      },
    });
    orbState.power = 0;
    rays.forEach((ray) => ray.setVisible(false));

    // O raio vai até o portal; a câmera acompanha.
    shootBeam(scene, centerX, centerY, target, track, every, 1900);
    camera.pan(target.x, target.y, 1000, "Sine.easeInOut", true);
  });

  // O portal se abre com a câmera olhando para ele.
  later(T.portalView, () => {
    callDone();
  });

  // --- Fim: tudo volta ao normal -------------------------------------------------------
  later(T.restore, () => finish(false));

  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Enter" || event.code === "Space" || event.code === "Escape") {
      finish(true);
    }
  };

  scene.input.keyboard?.on("keydown", onKey);

  // Se a cena fechar no meio, limpa tudo.
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => finish(true, true));

  function finish(skipped: boolean, shuttingDown = false): void {
    if (!alive) {
      return;
    }

    alive = false;
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    scene.input.keyboard?.off("keydown", onKey);

    for (const timer of timers) {
      timer.remove();
    }

    for (const object of objects) {
      scene.tweens.killTweensOf(object);
    }

    for (const crystal of crystals) {
      scene.tweens.killTweensOf(crystal.glow);
    }

    scene.tweens.killTweensOf(orbState);
    scene.tweens.killTweensOf(orbit);

    // O Ancião volta ao normal.
    if (elderArt && elderArt.active) {
      scene.tweens.killTweensOf(elderArt);
      elderArt.setTexture("elder");
      elderArt.setOrigin(0.5, 26 / 27);
      elderArt.y = elderGroundY;
      elderArt.play(animKey("elder", "idle"));
    }

    if (shuttingDown) {
      for (const object of objects) {
        object.destroy();
      }
      scene.data.set("cutscene", false);

      return;
    }

    // Pulou: o portal tem que abrir mesmo assim.
    callDone();

    // Tudo que sobrou some devagar (ou na hora, se pulou).
    const fade = skipped ? 200 : 700;

    for (const object of objects) {
      if (!object.active) {
        continue;
      }

      scene.tweens.add({
        targets: object,
        alpha: 0,
        duration: fade,
        onComplete: () => object.destroy(),
      });
    }

    // Tarjas saem; a câmera volta para o herói.
    scene.tweens.add({ targets: topBar, y: -BAR_HEIGHT, duration: fade });
    scene.tweens.add({ targets: bottomBar, y: height, duration: fade });

    camera.resetFX();

    const follow = options.follow as (Phaser.GameObjects.GameObject & { x: number; y: number }) | undefined;

    if (follow) {
      if (skipped) {
        camera.centerOn(follow.x, follow.y);
        camera.startFollow(follow, true, 0.08, 0.08);
      } else {
        camera.pan(follow.x, follow.y, 900, "Sine.easeInOut", true, (_cam, progress) => {
          if (progress >= 1) {
            camera.startFollow(follow, true, 0.08, 0.08);
          }
        });
      }
    }

    scene.time.delayedCall(skipped ? 200 : 950, () => {
      options.freeze?.(false);
    });
    // Esc que pulou a cena não deve abrir a pausa logo em seguida.
    scene.time.delayedCall(skipped ? 250 : 950, () => {
      scene.data.set("cutscene", false);
    });
  }
}

/** Raio de luz do centro da cerimônia até o portal, com luz correndo por ele. */
function shootBeam(
  scene: Phaser.Scene,
  x: number,
  y: number,
  target: { x: number; y: number },
  track: <O extends Phaser.GameObjects.GameObject>(object: O) => O,
  every: (ms: number, callback: () => void) => Phaser.Time.TimerEvent,
  duration: number,
): void {
  const beam = track(scene.add.graphics().setDepth(DEPTH_FX + 2));

  const draw = (alpha: number): void => {
    beam.clear();
    beam.lineStyle(26, 0xffd76a, 0.25 * alpha);
    beam.lineBetween(x, y, target.x, target.y);
    beam.lineStyle(12, 0xffe9a0, 0.55 * alpha);
    beam.lineBetween(x, y, target.x, target.y);
    beam.lineStyle(5, 0xffffff, 0.95 * alpha);
    beam.lineBetween(x, y, target.x, target.y);
  };

  const life = { t: 0 };

  draw(1);

  scene.tweens.add({
    targets: life,
    t: 1,
    duration,
    ease: "Quad.In",
    onUpdate: () => draw(1 - life.t * 0.9 + Math.sin(scene.time.now / 40) * 0.08),
    onComplete: () => beam.destroy(),
  });

  // Pontinhos de luz correndo pelo raio.
  const timer = every(35, () => {
    const spark = track(
      scene.add
        .rectangle(x, y, PIXEL_SCALE * 2, PIXEL_SCALE * 2, 0xffffff)
        .setDepth(DEPTH_FX + 3),
    );

    scene.tweens.add({
      targets: spark,
      x: target.x + Phaser.Math.Between(-10, 10),
      y: target.y + Phaser.Math.Between(-10, 10),
      alpha: 0.2,
      duration: Phaser.Math.Between(350, 600),
      ease: "Quad.In",
      onComplete: () => spark.destroy(),
    });
  });

  scene.time.delayedCall(duration, () => timer.remove());
}
