// A queda de Ignis (Etapa 4a): ele não só explode. A luz dos cinco fragmentos
// no chão corre até ele, as rachaduras do corpo brilham, ele diz uma última
// frase (já sem raiva) e vira brasa e cinza que sobem pelo buraco do teto.
// Enter, Espaço ou Esc pulam a cena.

import Phaser from "phaser";
import { audio } from "../audio/engine";
import type { IgnisSprite } from "../characters/ignis";
import { HOARD_SHARDS, pulseShards } from "./hoard";

const DEPTH = 2400;
/** Tempo (ms) mínimo antes de poder pular a cena. */
const SKIP_DELAY = 1500;
const ADD = Phaser.BlendModes.ADD;

export interface IgnisFallOptions {
  /** Para onde sobem as brasas (o buraco no teto). */
  roof: { x: number; y: number };
  /** Mostra a última fala dele. */
  say: () => void;
  /** Chamado quando Ignis já sumiu (ou a cena foi pulada). */
  onGone: () => void;
}

export function playIgnisFall(
  scene: Phaser.Scene,
  sprite: IgnisSprite,
  options: IgnisFallOptions,
): void {
  const { container, rig, fx, mouthGlow } = sprite;
  const x = container.x;
  const y = container.y;
  const camera = scene.cameras.main;
  const objects: Phaser.GameObjects.GameObject[] = [];
  const timers: Phaser.Time.TimerEvent[] = [];
  let finished = false;

  const later = (ms: number, fn: () => void): void => {
    timers.push(
      scene.time.delayedCall(ms, () => {
        if (!finished) {
          fn();
        }
      }),
    );
  };
  const track = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
    objects.push(object);
    return object;
  };

  const finish = (): void => {
    if (finished) {
      return;
    }

    finished = true;
    scene.input.keyboard?.off("keydown", onKey);
    timers.forEach((timer) => timer.remove(false));
    objects.forEach((object) => {
      scene.tweens.killTweensOf(object);
      object.destroy();
    });
    scene.tweens.killTweensOf(container);
    scene.tweens.killTweensOf(fx);
    scene.tweens.killTweensOf(mouthGlow);
    // Vale também para quem pula a cena no meio da aproximação da câmera.
    camera.zoomTo(1, 900, "Sine.easeInOut", true);
    options.onGone();
  };

  const startedAt = scene.time.now;

  const onKey = (event: KeyboardEvent): void => {
    // Quem ainda estava rolando (Espaço) no golpe final não perde a cena.
    if (scene.time.now - startedAt < SKIP_DELAY) {
      return;
    }

    if (["Enter", "Space", "Escape"].includes(event.code)) {
      finish();
    }
  };

  scene.input.keyboard?.on("keydown", onKey);

  // 0 s: a câmera chega perto; ele cambaleia, se agacha e o rugido é um só.
  camera.pan(x, y, 700, "Sine.easeInOut");
  camera.zoomTo(1.25, 900, "Sine.easeInOut");
  audio.play("roar");
  camera.shake(1400, 0.008);
  scene.tweens.add({ targets: rig, rotation: rig.rotation + 0.25, duration: 220, yoyo: true, repeat: 3 });
  scene.tweens.add({ targets: fx, coil: 1, duration: 1400, ease: "Sine.InOut" });
  mouthGlow.setFillStyle(0xffe08a, 0.8).setScale(1.5);

  // 0,7 s: a luz dos cinco fragmentos corre até ele.
  later(700, () => {
    pulseShards(scene, 1);
    audio.play("fragment");

    HOARD_SHARDS.forEach((shard, index) => {
      const sy = shard.y - 22;
      const length = Phaser.Math.Distance.Between(shard.x, sy, x, y);
      const angle = Math.atan2(y - sy, shard.x === x ? 0.0001 : x - shard.x);
      const ray = track(
        scene.add
          .rectangle((shard.x + x) / 2, (sy + y) / 2, length, 6, shard.color, 0)
          .setRotation(angle)
          .setBlendMode(ADD)
          .setDepth(DEPTH),
      );

      scene.tweens.add({ targets: ray, alpha: 0.7, duration: 600 });
      scene.tweens.add({
        targets: ray,
        scaleY: { from: 0.6, to: 1.6 },
        duration: 260,
        yoyo: true,
        repeat: -1,
      });

      // Bolinhas de luz viajando pelo raio.
      for (let i = 0; i < 8; i++) {
        later(i * 330 + index * 60, () => {
          const orb = track(
            scene.add
              .image(shard.x, sy, "citadel-glow")
              .setScale(0.5)
              .setTint(0xffffff)
              .setBlendMode(ADD)
              .setDepth(DEPTH + 1),
          );

          scene.tweens.add({
            targets: orb,
            x,
            y,
            scale: 0.15,
            duration: 650,
            ease: "Quad.In",
            onComplete: () => orb.destroy(),
          });
        });
      }
    });
  });

  // 1,5 s: o corpo todo passa a brilhar dourado por dentro, soltando faíscas.
  later(1500, () => {
    audio.play("explosion");
    camera.shake(900, 0.006);

    const glow = track(
      scene.add
        .image(x, y, "citadel-glow")
        .setScale(0.4)
        .setTint(0xfff0b0)
        .setAlpha(0)
        .setBlendMode(ADD)
        .setDepth(DEPTH + 2),
    );

    scene.tweens.add({ targets: glow, alpha: 0.5, scale: 3.2, duration: 1800, ease: "Sine.In" });
    scene.tweens.add({ targets: fx, glow: 1, duration: 1800, ease: "Sine.In" });

    for (let i = 0; i < 40; i++) {
      later(i * 55, () => {
        const along = Phaser.Math.Between(-110, 110);
        const spark = track(
          scene.add
            .circle(
              x + Math.cos(container.rotation) * along + Phaser.Math.Between(-20, 20),
              y + Math.sin(container.rotation) * along + Phaser.Math.Between(-15, 15),
              Phaser.Math.Between(2, 3),
              0xfff0b0,
            )
            .setBlendMode(ADD)
            .setDepth(DEPTH + 4),
        );

        scene.tweens.add({
          targets: spark,
          y: spark.y - Phaser.Math.Between(40, 90),
          alpha: 0,
          duration: Phaser.Math.Between(600, 1100),
          onComplete: () => spark.destroy(),
        });
      });
    }
  });

  // 3,3 s: a última fala, já sem raiva; a boca se fecha devagar.
  later(3300, () => {
    options.say();
    scene.tweens.add({ targets: mouthGlow, fillAlpha: 0, scale: 1, duration: 1800 });
  });

  // 5,2 s: ele se desfaz em brasa e cinza que sobem para o buraco do teto.
  later(5200, () => {
    audio.play("roar");
    camera.flash(350, 255, 225, 150, false);
    camera.shake(1200, 0.005);

    scene.tweens.add({
      targets: container,
      alpha: 0,
      duration: 2300,
      ease: "Sine.In",
    });

    for (let i = 0; i < 90; i++) {
      later(i * 28, () => {
        const along = Phaser.Math.Between(-130, 130);
        const px = x + Math.cos(container.rotation) * along + Phaser.Math.Between(-30, 30);
        const py = y + Math.sin(container.rotation) * along + Phaser.Math.Between(-20, 20);
        const ember = track(
          scene.add
            .circle(px, py, Phaser.Math.Between(2, 5), Phaser.Math.RND.pick([0xff7a2a, 0xffb347, 0xffe08a]))
            .setBlendMode(ADD)
            .setDepth(DEPTH + 4),
        );

        scene.tweens.add({
          targets: ember,
          x: px + (options.roof.x - px) * 0.35 + Phaser.Math.Between(-25, 25),
          y: py - Phaser.Math.Between(180, 340),
          alpha: 0,
          scale: 0.3,
          duration: Phaser.Math.Between(1800, 3000),
          ease: "Sine.Out",
          onComplete: () => ember.destroy(),
        });
      });
    }

    // As rachaduras e o brilho se apagam junto com ele.
    objects.forEach((object) => {
      if (object instanceof Phaser.GameObjects.Rectangle) {
        scene.tweens.killTweensOf(object);
        scene.tweens.add({ targets: object, alpha: 0, duration: 1800 });
      }
    });
  });

  // 8 s: ficou só a cinza no ar.
  later(8000, () => {
    finish();
  });
}
