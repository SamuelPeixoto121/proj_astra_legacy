// A vila depois do fim da história: a estátua do herói e os moradores, que
// saíram de casa agora que a floresta está em paz. Cada um tem o que dizer.

import Phaser from "phaser";
import { TEXTS, type Localized } from "../i18n/texts";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE, animKey, type SheetKey } from "../sprites/pixelSprites";

/** Algo da vila com que o herói pode falar (ou que pode ler). */
export interface VillageTalker {
  x: number;
  y: number;
  /** Altura da dica acima dos pés. */
  hintHeight: number;
  hint: Localized;
  name: Localized;
  lines: Localized<string[]>;
}

export interface PeacefulVillage {
  obstacles: Phaser.GameObjects.Rectangle[];
  /** O mais próximo do ponto, se estiver ao alcance. */
  nearest: (x: number, y: number) => VillageTalker | null;
}

const TALK_RANGE = 74;
const STATUE = { x: 902, y: 965 } as const;

const VILLAGERS: { sheet: SheetKey; key: keyof typeof TEXTS.peace.villagers; x: number; y: number }[] = [
  { sheet: "villager-child", key: "child", x: 850, y: 1004 },
  { sheet: "villager-woman", key: "woman", x: 556, y: 1000 },
  { sheet: "villager-farmer", key: "farmer", x: 738, y: 862 },
  { sheet: "villager-smith", key: "smith", x: 900, y: 1098 },
];

export function createPeacefulVillage(scene: Phaser.Scene): PeacefulVillage {
  const texts = TEXTS.peace;
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const talkers: VillageTalker[] = [];

  /** Corpo invisível que o herói não atravessa. */
  const block = (x: number, y: number, width: number, height: number): void => {
    const body = scene.add.rectangle(x, y, width, height).setVisible(false);

    scene.physics.add.existing(body, true);
    obstacles.push(body);
  };

  scene.add
    .image(STATUE.x, STATUE.y, "hero-statue", 0)
    .setOrigin(0.5, 43 / 46)
    .setScale(PIXEL_SCALE)
    .setDepth(STATUE.y + FEET_DEPTH_OFFSET);
  block(STATUE.x, STATUE.y - 14, 78, 34);
  talkers.push({
    ...STATUE,
    hintHeight: 142,
    hint: texts.readHint,
    name: texts.statue.name,
    lines: texts.statue.lines,
  });

  for (const { sheet, key, x, y } of VILLAGERS) {
    const sprite = scene.add.sprite(x, y, sheet, 0);

    scene.add.ellipse(x, y - 1, 42, 12, 0x101810, 0.4).setDepth(y + FEET_DEPTH_OFFSET - 1);
    sprite
      .setOrigin(0.5, 28 / sprite.height)
      .setScale(PIXEL_SCALE)
      .setDepth(y + FEET_DEPTH_OFFSET)
      .play({ key: animKey(sheet, "idle"), delay: Phaser.Math.Between(0, 500) });
    block(x, y - 8, 26, 18);

    // De vez em quando, para e olha o céu.
    scene.time.addEvent({
      delay: Phaser.Math.Between(6000, 11000),
      loop: true,
      callback: () => {
        sprite.play(animKey(sheet, "look"));
        scene.time.delayedCall(1800, () => sprite.active && sprite.play(animKey(sheet, "idle")));
      },
    });

    const person = texts.villagers[key];

    talkers.push({ x, y, hintHeight: 82, hint: TEXTS.hints.talk, name: person.name, lines: person.lines });
  }

  return {
    obstacles,
    nearest: (x, y) => {
      let best: VillageTalker | null = null;
      let bestDistance: number = TALK_RANGE;

      for (const talker of talkers) {
        const distance = Phaser.Math.Distance.Between(x, y, talker.x, talker.y - 8);

        if (distance < bestDistance) {
          best = talker;
          bestDistance = distance;
        }
      }

      return best;
    },
  };
}
