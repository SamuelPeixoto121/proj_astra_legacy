// Hit-stop: congela a ação por um instante quando um golpe acerta (física,
// animações e timers param; o som continua). Dá a sensação de golpe pesado.

import type Phaser from "phaser";

export class HitStop {
  /** Até quando (relógio do jogo, ms) está congelado; 0 = não está. */
  private until = 0;

  constructor(private readonly scene: Phaser.Scene) {
    // A cena pode ter sido reaberta no meio de um congelamento.
    this.setTimeScale(1);
  }

  get active(): boolean {
    return this.until > 0;
  }

  /** Se já estiver congelado, vale o fim mais distante. */
  start(duration: number): void {
    if (duration <= 0) {
      return;
    }

    if (!this.active) {
      this.scene.physics.world.pause();
      this.setTimeScale(0);
    }

    this.until = Math.max(this.until, this.scene.game.loop.time + duration);
  }

  /**
   * true enquanto o congelamento dura; ao acabar, solta tudo de novo.
   * `resumePhysics` = false deixa a física parada (tela de fim de jogo).
   */
  update(resumePhysics: boolean): boolean {
    if (!this.active) {
      return false;
    }

    if (this.scene.game.loop.time < this.until) {
      return true;
    }

    this.until = 0;
    this.setTimeScale(1);

    if (resumePhysics) {
      this.scene.physics.world.resume();
    }

    return false;
  }

  private setTimeScale(scale: number): void {
    this.scene.tweens.timeScale = scale;
    this.scene.time.timeScale = scale;
  }
}
