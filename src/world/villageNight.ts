// Fundo dos créditos e do "FIM" (Etapa 4d): a Vila da Alvorada à noite, com
// todos em volta da fogueira. Durante os créditos a vila fica à esquerda e o
// texto sobe à direita; no fim, a câmera sobe para as estrelas.

import Phaser from "phaser";
import { createPlayerFigure, setPlayerLook, updatePlayerDirection } from "../characters/player";
import { PIXEL_SCALE, animKey, type SheetKey } from "../sprites/pixelSprites";
import { getHeroLook } from "../systems/equipment";

export interface VillageNight {
  /** Onde os créditos sobem: centro e largura da coluna (px da tela). */
  creditsColumn: () => { x: number; width: number };
  /** A câmera sobe para o céu estrelado (tela "FIM"). */
  showSky: () => void;
  layout: () => void;
}

const PLATE = { width: 480, height: 270 } as const;
/** Fogueira (CAMPFIRE em scripts/pixel-art/dawnvale.ts). */
const FIRE = { x: 238, y: 200 } as const;
/** Onde a fogueira aparece na tela, da esquerda para a direita (0 a 1). */
const FIRE_AT = 0.3;
/** Os créditos ocupam a tela daqui até a borda direita. */
const COLUMN_FROM = 0.5;
/** Largura (0 a 1) da passagem do claro para a sombra atrás do texto. */
const FADE = 0.16;

/** Quem está em volta do fogo: folha, pés e linha dos pés na arte. */
const PEOPLE: { sheet: SheetKey; x: number; y: number; foot: number }[] = [
  { sheet: "villager-smith", x: 254, y: 186, foot: 28 },
  { sheet: "villager-farmer", x: 226, y: 185, foot: 28 },
  { sheet: "villager-woman", x: 186, y: 199, foot: 28 },
  { sheet: "elder", x: 207, y: 197, foot: 26 },
  { sheet: "villager-child", x: 212, y: 211, foot: 28 },
];
const HERO = { x: 272, y: 201 } as const;
/** Luz do fogo sobre as pessoas. */
const FIRELIGHT = 0xf2b48c;

export function createVillageNight(scene: Phaser.Scene): VillageNight {
  const root = scene.add.container(0, 0).setDepth(-1).setAlpha(0);
  const world = scene.add.container(0, 0);
  const view = { tilt: 1 };
  const rnd = Phaser.Math.Between;

  root.add(world);
  world.add(scene.add.image(0, 0, "dawnvale-night").setOrigin(0, 0));

  // --- Céu: estrelas que piscam e, de vez em quando, uma estrela cadente ---------
  for (let i = 0; i < 26; i++) {
    const star = scene.add.rectangle(rnd(4, PLATE.width - 4), rnd(3, 72), 1, 1, 0xffffff, 1);

    world.add(star);
    scene.tweens.add({
      targets: star,
      alpha: 0.1,
      duration: rnd(700, 1800),
      delay: rnd(0, 1500),
      yoyo: true,
      repeat: -1,
    });
  }

  scene.time.addEvent({
    delay: 5200,
    loop: true,
    callback: () => {
      const star = scene.add.rectangle(rnd(180, 400), rnd(6, 30), 9, 1, 0xffffff, 0.9).setRotation(-0.42);

      world.add(star);
      scene.tweens.add({
        targets: star,
        x: star.x - 80,
        y: star.y + 36,
        alpha: 0,
        duration: 750,
        onComplete: () => star.destroy(),
      });
    },
  });

  // --- Em volta da fogueira ---------------------------------------------------------
  const glow = [
    scene.add.ellipse(FIRE.x, FIRE.y - 6, 120, 60, 0xff9a3c, 0.1),
    scene.add.ellipse(FIRE.x, FIRE.y - 8, 66, 40, 0xffb45a, 0.14),
  ];
  const shadow = (x: number, y: number): void => {
    world.add(scene.add.ellipse(x, y - 1, 15, 5, 0x120c1c, 0.4));
  };

  world.add(glow);

  for (const { sheet, x, y, foot } of PEOPLE) {
    const sprite = scene.add.sprite(x, y, sheet, 0).setTint(FIRELIGHT);

    shadow(x, y);
    sprite.setOrigin(0.5, foot / sprite.height);
    sprite.play({ key: animKey(sheet, "idle"), delay: rnd(0, 400) });
    world.add(sprite);
  }

  shadow(HERO.x, HERO.y);

  const hero = createPlayerFigure(scene, HERO.x, HERO.y - 14 / PIXEL_SCALE);

  setPlayerLook(hero, getHeroLook());
  updatePlayerDirection(hero, -1, 0);
  hero.container.setScale(1 / PIXEL_SCALE);
  hero.sprite.setTint(FIRELIGHT);
  world.add(hero.container);

  const fire = scene.add.sprite(FIRE.x, FIRE.y + 4, "campfire", 0).setOrigin(0.5, 28 / 30);

  fire.play(animKey("campfire", "burn"));
  world.add(fire);
  // A criança fica na frente do fogo.
  world.bringToTop(world.list.find(
    (child) => child instanceof Phaser.GameObjects.Sprite && child.texture.key === "villager-child",
  ) as Phaser.GameObjects.Sprite);

  scene.tweens.add({ targets: glow, scale: 1.08, alpha: "+=0.05", duration: 260, yoyo: true, repeat: -1 });

  // Fagulhas do fogo e vaga-lumes no gramado.
  scene.time.addEvent({
    delay: 240,
    loop: true,
    callback: () => {
      const spark = scene.add.rectangle(FIRE.x + rnd(-5, 5), FIRE.y - 14, 1, 1, rnd(0, 1) ? 0xffd27a : 0xff8a3a);

      world.add(spark);
      scene.tweens.add({
        targets: spark,
        x: spark.x + rnd(-12, 12),
        y: spark.y - rnd(24, 60),
        alpha: 0,
        duration: rnd(1100, 2200),
        onComplete: () => spark.destroy(),
      });
    },
  });

  for (let i = 0; i < 16; i++) {
    const fly = scene.add.rectangle(rnd(20, 460), rnd(150, 262), 1, 1, 0xd8ff8a, 0);

    world.add(fly);
    scene.tweens.add({ targets: fly, alpha: 0.95, duration: rnd(600, 1100), delay: rnd(0, 2500), yoyo: true, repeat: -1, repeatDelay: rnd(500, 1800) });
    scene.tweens.add({ targets: fly, x: fly.x + rnd(-26, 26), y: fly.y + rnd(-12, 12), duration: rnd(3000, 5200), yoyo: true, repeat: -1, ease: "Sine.InOut" });
  }

  // --- Sombra atrás dos créditos ---------------------------------------------------------
  const shade = scene.add.graphics();

  const footer = scene.add.graphics().setAlpha(0);

  root.add([shade, footer]);

  const placeWorld = (): void => {
    const { width, height } = scene.scale;
    const scale = Math.max(1, Math.ceil(Math.max(width / PLATE.width, height / PLATE.height)));

    world.setScale(scale).setPosition(
      Math.round(Phaser.Math.Clamp(width * FIRE_AT - FIRE.x * scale, width - PLATE.width * scale, 0)),
      Math.round((height - PLATE.height * scale) * view.tilt),
    );
  };

  const layout = (): void => {
    const { width, height } = scene.scale;
    const from = Math.round(width * (COLUMN_FROM - FADE));
    const steps = 24;

    placeWorld();
    // Escurece aos poucos até a coluna do texto.
    shade.clear();
    for (let i = 0; i < steps; i++) {
      const x = from + Math.round((width * FADE * i) / steps);

      shade.fillStyle(0x07060f, 0.046).fillRect(x, 0, width - x, height);
    }

    // No "FIM", quem escurece é o pé da tela, atrás das opções.
    footer.clear();
    for (let i = 0; i < steps; i++) {
      const y = Math.round(height * (0.6 + (0.24 * i) / steps));

      footer.fillStyle(0x07060f, 0.05).fillRect(0, y, width, height - y);
    }
  };

  layout();
  scene.tweens.add({ targets: root, alpha: 1, duration: 1600 });

  return {
    creditsColumn: () => {
      const { width } = scene.scale;

      return { x: width * ((1 + COLUMN_FROM) / 2), width: width * (1 - COLUMN_FROM) - 24 };
    },
    showSky: () => {
      scene.tweens.add({ targets: shade, alpha: 0, duration: 900 });
      scene.tweens.add({ targets: footer, alpha: 1, duration: 2400 });
      scene.tweens.add({ targets: view, tilt: 0, duration: 3200, ease: "Sine.InOut", onUpdate: placeWorld });
    },
    layout,
  };
}
