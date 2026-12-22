// Cidadela em Ruínas: Capítulo 6, o final.
// Chega-se aqui pelo Portal Astral dourado da vila, aberto pelo Ancião com
// os cinco fragmentos. A antiga capital de Astra ainda arde desde a noite
// em que Ignis destruiu o Fragmento Central.
// Missão: subir as ruas até o pátio do castelo e entrar pelo portão: lá
// dentro, no Salão do Tesouro, Ignis espera.
//
// Fogo nos escombros queima ao pisar (rolar por cima é seguro). Brasas
// Vivas, Espíritos e lobos guardam as ruínas. A sombra de Ignis cruza o céu
// de tempos em tempos.

import { isWorldAtPeace } from "../systems/peace";
import type Phaser from "phaser";
import {
  CITADEL_AMBUSH,
  CITADEL_CASTLE_GATE,
  CITADEL_EMBER_SPAWNS,
  CITADEL_FIRE_DAMAGE,
  CITADEL_GUARD_SPAWNS,
  CITADEL_HEIGHT,
  CITADEL_RETURN_PORTAL_POSITION,
  CITADEL_SHRINE_POSITION,
  CITADEL_WIDTH,
  CITADEL_WISP_SPAWNS,
  CITADEL_WOLF_SPAWNS,
} from "../config";
import { TEXTS } from "../i18n/texts";
import { progress, reachedStage, saveProgress } from "../systems/progress";
import { spawnEnemy, type Enemy } from "../systems/enemies";
import { createCitadelWorld, isOnCitadelFire, type CitadelNote } from "../world/citadel";
import { PORTAL_COLORS, createPortal, openPortal } from "../world/portal";
import {
  scheduleIgnisShadow,
  type IgnisShadowSchedule,
} from "../world/ignisShadow";
import { AREA_SCENE_KEYS } from "./areas";
import { createDaylight } from "../world/daylight";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";

export class CitadelScene extends AreaScene {
  protected readonly areaId = "citadel";
  protected readonly worldWidth = CITADEL_WIDTH;
  protected readonly worldHeight = CITADEL_HEIGHT;
  protected readonly areaName = TEXTS.places.citadel;
  protected readonly musicTrack = "citadel";

  private sign!: Phaser.GameObjects.Text;
  private ignisShadow!: IgnisShadowSchedule;
  private shadowHintShown = false;
  private notes: CitadelNote[] = [];
  private noteHintShown = false;
  /** Emboscada do pátio: 0 = ainda não, 1 = em andamento, 2 = vencida. */
  private ambushState: 0 | 1 | 2 = 0;
  private ambushEnemies: Enemy[] = [];

  constructor() {
    super(AREA_SCENE_KEYS.citadel);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const { obstacles, sign, notes } = createCitadelWorld(this);

    this.sign = sign;
    this.notes = notes;
    this.noteHintShown = false;
    this.ambushState = 0;
    createDaylight(this, 0x7c7466);
    this.ambushEnemies = [];
    this.shadowHintShown = false;
    // Depois que Ignis é derrotado, a sombra dele não passa mais.
    this.ignisShadow = scheduleIgnisShadow(this, () => !reachedStage("complete"));

    this.addShrine(
      CITADEL_SHRINE_POSITION.x,
      CITADEL_SHRINE_POSITION.y,
      "citadelShrine",
    );

    // Portão do castelo: entra no Salão do Tesouro, onde Ignis espera.
    const gate = CITADEL_CASTLE_GATE;

    this.addExit({
      x: gate.x - gate.width / 2,
      y: gate.y - 15,
      width: gate.width,
      height: 30,
      target: "hoardEntrance",
      isOpen: () => reachedStage("ignis"),
    });

    // Portal Astral de volta para a vila (sempre aberto).
    const { x, y } = CITADEL_RETURN_PORTAL_POSITION;

    openPortal(this, createPortal(this, x, y, PORTAL_COLORS.astral), false);

    this.addExit({
      x: x - 40,
      y: y - 30,
      width: 80,
      height: 60,
      target: "villageGate",
      isOpen: () => true,
    });

    return obstacles;
  }

  protected createActors(): void {
    const embers = CITADEL_EMBER_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "ember", x, y),
    );

    const wisps = CITADEL_WISP_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "wisp", x, y),
    );

    const wolves = CITADEL_WOLF_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "wolf", x, y),
    );

    const guards = CITADEL_GUARD_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "emberGuard", x, y),
    );

    this.enemies.push(...embers, ...wisps, ...wolves, ...guards);
  }

  protected onAreaEntered(): void {
    // Atravessar o Portal Astral cumpre o objetivo "atravessar o portal".
    if (progress.questStage === "citadel") {
      progress.questStage = "ignis";
      saveProgress();
    }
  }

  protected applyAreaLanguage(): void {
    this.sign.setText(this.t(TEXTS.places.citadel));
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Os espíritos da cidade atiram brasas, não bolas verdes. */
  protected enemyProjectileColor(): number {
    return 0xff8a2a;
  }

  /** Lajes de pedra da cidadela. */
  protected surfaceAt(): GroundSurface {
    return "stone";
  }

  /** Perto de um escrito (placa, bilhete, diário): "E • Ler" abre o texto. */
  private updateNotes(): void {
    const near = this.notes.find((note) => this.distanceToPlayer(note.x, note.y) < 75);

    if (!near) {
      if (this.noteHintShown) {
        this.hideInteractionHint();
        this.noteHintShown = false;
      }

      return;
    }

    this.noteHintShown = true;
    this.showInteractionHint(this.t(TEXTS.citadelStory.read), near.x, near.y - near.hintHeight);

    if (this.justPressedInteract()) {
      const text = TEXTS.citadelStory.notes[near.key as keyof typeof TEXTS.citadelStory.notes];

      this.noteHintShown = false;
      this.openDialogue(() => ({
        name: this.t(TEXTS.citadelStory.noteName),
        lines: this.t(text),
      }));
    }
  }

  /**
   * Emboscada: ao chegar perto do pátio, dois guardas e duas brasas saem das
   * sombras. Vencer todos limpa o pátio (o portão nunca fica trancado).
   */
  private updateAmbush(playerY: number): void {
    if (this.ambushState === 0 && !isWorldAtPeace() && playerY < CITADEL_AMBUSH.triggerY) {
      this.ambushState = 1;
      this.statusText.setText(this.t(TEXTS.chapter6.ambush));

      const spawned = [
        ...CITADEL_AMBUSH.guards.map(({ x, y }) => spawnEnemy(this, "emberGuard", x, y)),
        ...CITADEL_AMBUSH.embers.map(({ x, y }) => spawnEnemy(this, "ember", x, y)),
      ];

      for (const enemy of spawned) {
        this.cameras.main.flash(120, 255, 140, 40, false);
        this.tweens.add({ targets: enemy.sprite.container, alpha: { from: 0, to: 1 }, duration: 600 });
      }

      this.ambushEnemies = spawned;
      this.enemies.push(...spawned);
    } else if (this.ambushState === 1 && this.ambushEnemies.every((enemy) => enemy.defeated)) {
      this.ambushState = 2;
      this.statusText.setText(this.t(TEXTS.chapter6.ambushOver));
    }
  }

  protected updateArea(): void {
    const { x, y } = this.player.body;

    if (isOnCitadelFire(x, y)) {
      this.burnPlayer(CITADEL_FIRE_DAMAGE, TEXTS.chapter6.fire);
    }

    this.updateNotes();
    this.updateAmbush(y);

    // A mensagem aparece só na primeira passagem de cada visita.
    if (this.ignisShadow.update() && !this.shadowHintShown) {
      this.shadowHintShown = true;
      this.statusText.setText(this.t(TEXTS.chapter5.ignisShadow));
    }
  }
}
