// As Pedras Astrais de uma área: salvam o checkpoint e recarregam as poções.
// O desenho da pedra fica em world/checkpointShrine.ts.

import type Phaser from "phaser";
import { audio } from "../audio/engine";
import { POTION_STATS, SHRINE_ACTIVATION_RANGE, type CheckpointId } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import { progress, saveProgress } from "../systems/progress";
import {
  activateShrine,
  createCheckpointShrine,
  type CheckpointShrine,
} from "./checkpointShrine";
import { registerReactive } from "./reactiveScenery";

interface PlacedShrine {
  sprite: CheckpointShrine;
  checkpointId: CheckpointId;
  /** true enquanto o herói está perto (tocar de novo recarrega as poções). */
  playerNear: boolean;
}

interface ShrineHost {
  distanceToPlayer: (x: number, y: number) => number;
  notify: (text: Localized) => void;
}

export class AreaShrines {
  private readonly shrines: PlacedShrine[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: ShrineHost,
  ) {}

  add(x: number, y: number, checkpointId: CheckpointId): void {
    const sprite = createCheckpointShrine(this.scene, x, y);

    // A pedra sacode e solta faíscas azuis quando levam um golpe.
    registerReactive(this.scene, sprite.container, "shrine");

    this.shrines.push({ sprite, checkpointId, playerNear: false });
  }

  /** Acende a pedra do checkpoint salvo (sem efeitos). */
  restore(): void {
    for (const shrine of this.shrines) {
      if (shrine.checkpointId === progress.checkpointId) {
        activateShrine(this.scene, shrine.sprite, false);
      }
    }
  }

  /**
   * Tocar numa Pedra Astral: a primeira vez ativa o checkpoint; toda vez
   * que o herói chega perto, as poções são recarregadas.
   */
  update(): void {
    for (const shrine of this.shrines) {
      const { container } = shrine.sprite;
      const near =
        this.host.distanceToPlayer(container.x, container.y) <=
        SHRINE_ACTIVATION_RANGE;
      const justArrived = near && !shrine.playerNear;

      shrine.playerNear = near;

      if (justArrived) {
        this.touch(shrine);
      }
    }
  }

  private touch(shrine: PlacedShrine): void {
    const activated = !shrine.sprite.active;
    const refilled = progress.potions < POTION_STATS.max;

    if (!activated && !refilled) {
      return;
    }

    if (activated) {
      activateShrine(this.scene, shrine.sprite, true);
      progress.checkpointId = shrine.checkpointId;
    }

    progress.potions = POTION_STATS.max;
    audio.play("shrine");
    saveProgress();

    if (activated && refilled) {
      this.host.notify(TEXTS.potions.checkpointRefilled);
    } else if (activated) {
      this.host.notify(TEXTS.save.checkpointSaved);
    } else {
      this.host.notify(TEXTS.potions.refilled);
    }
  }
}
