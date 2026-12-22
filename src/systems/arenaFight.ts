// Uma luta do Modo Arena dentro da área do chefe: cronômetro no topo, espera
// depois da vitória, próximo chefe e resultado. As regras da tentativa
// (ordem dos chefes, tempo, cura entre lutas) ficam em systems/arena.ts.

import Phaser from "phaser";
import { ARENA, AREA_FADE_TIME } from "../config";
import { TEXTS, type Localized } from "../i18n/texts";
import type { ArenaResultSceneData } from "../scenes/ArenaResultScene";
import { ARENA_RESULT_SCENE_KEY, AREA_SCENE_KEYS } from "../scenes/areas";
import {
  ARENA_BOSSES,
  addArenaTime,
  advanceArena,
  getArenaBoss,
  getArenaDefeatedCount,
  getArenaPotionsUsed,
  getArenaTime,
  isArenaActive,
} from "./arena";
import { formatRunTime, recordArenaRun, type ArenaRecord } from "./arenaRecord";
import { getHeroStats } from "./equipment";
import { fontPx } from "./preferences";
import { progress } from "./progress";

interface ArenaHost {
  getPlayerHealth: () => number;
  notify: (text: Localized) => void;
  /** A área vai fechar para o próximo chefe: o herói para. */
  beginTransition: () => void;
  /** A tentativa acabou: a luta para. */
  endFight: () => void;
}

/** Texto da Arena com a rodada, o total e o nome do chefe atual. */
export function getArenaText(
  text: (round: number, total: number, boss: string) => Localized,
): string {
  const { language } = progress;
  const boss = TEXTS.bosses[getArenaBoss().id].name[language];

  return text(getArenaDefeatedCount() + 1, ARENA_BOSSES.length, boss)[language];
}

export class ArenaFight {
  private timerText?: Phaser.GameObjects.Text;
  private won = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: ArenaHost,
  ) {}

  /** O chefe desta área já caiu (o herói não leva mais dano). */
  get bossDown(): boolean {
    return this.won;
  }

  showTimer(): void {
    const { scene } = this;

    this.timerText = scene.add
      .text(scene.scale.width / 2, 18, formatRunTime(getArenaTime()), {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(20),
        fontStyle: "bold",
        color: "#ffb37a",
        backgroundColor: "#111710e6",
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(3000);

    const place = (): void => {
      this.timerText?.setX(scene.scale.width / 2);
    };

    scene.scale.on("resize", place);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off("resize", place);
      this.timerText = undefined;
    });
  }

  /** Aplica o tamanho do texto escolhido no painel Opções. */
  applyTextSize(): void {
    this.timerText?.setFontSize(fontPx(20));
  }

  /** Soma o tempo do quadro enquanto o chefe está de pé. */
  tick(deltaMs: number): void {
    if (!isArenaActive() || this.won) {
      return;
    }

    addArenaTime(deltaMs);
    this.timerText?.setText(formatRunTime(getArenaTime()));
  }

  /** Chefe vencido: espera um pouco e vai para o próximo. */
  onBossDefeated(): void {
    const { scene } = this;

    this.won = true;

    scene.time.delayedCall(ARENA.nextBossDelay / 3, () => {
      this.host.notify(TEXTS.arena.bossDefeated);
    });

    scene.time.delayedCall(ARENA.nextBossDelay, () => {
      const hasNext = advanceArena(this.host.getPlayerHealth(), getHeroStats().maxHealth);

      if (!hasNext) {
        this.showResult(true);
        return;
      }

      this.host.beginTransition();

      scene.cameras.main.fadeOut(AREA_FADE_TIME, 0, 0, 0);
      scene.cameras.main.once(
        Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
        () => scene.scene.start(AREA_SCENE_KEYS[getArenaBoss().area]),
      );
    });
  }

  /** Fim da tentativa (vitória ou derrota): abre o resultado por cima. */
  showResult(victory: boolean): void {
    this.host.endFight();

    const run: ArenaRecord = {
      timeMs: Math.round(getArenaTime()),
      defeated: getArenaDefeatedCount(),
      date: new Date().toISOString(),
    };
    const { best, isNewRecord } = recordArenaRun(run);

    const data: ArenaResultSceneData = {
      areaKey: this.scene.scene.key,
      victory,
      run,
      best,
      isNewRecord,
      potionsUsed: getArenaPotionsUsed(),
      total: ARENA_BOSSES.length,
    };

    this.scene.scene.launch(ARENA_RESULT_SCENE_KEY, data);
    this.scene.scene.pause();
  }
}
