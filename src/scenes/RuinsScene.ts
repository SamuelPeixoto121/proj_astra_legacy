// Ruínas do Santuário: Capítulo 1.
// Missão: derrotar a Sentinela de Pedra, guardiã do primeiro Fragmento
// Astral, e pegar o fragmento no altar. Isso abre um portal atrás do altar,
// que leva ao Pântano Sombrio (Capítulo 2).
//
// A Sentinela é lenta, mas golpeia o chão em área. Antes do golpe, um
// círculo vermelho avisa onde vai bater: sair dele evita o dano.

import type { HeroAmbience } from "../world/heroGrounding";
import type Phaser from "phaser";
import {
  FRAGMENT_COLLECT_RANGE,
  FRAGMENT_POSITION,
  RUINS_HEIGHT,
  RUINS_PORTAL_POSITION,
  RUINS_SHRINE_POSITION,
  RUINS_SPIDER_SPAWNS,
  RUINS_WIDTH,
  SENTINEL_POSITION,
  SENTINEL_STATS,
} from "../config";
import { TEXTS } from "../i18n/texts";
import { progress, reachedStage, saveProgress } from "../systems/progress";
import { spawnEnemy } from "../systems/enemies";
import {
  createBoss,
  destroyBoss,
  drawBossHealthBar,
  type Boss,
} from "../systems/bosses";
import { RUINS_TINT, createRuinsWorld } from "../world/ruins";
import { createForestLighting } from "../world/forestLighting";
import { createPortal, openPortal, type AstralPortal } from "../world/portal";
import {
  createAstralFragment,
  revealAstralFragment,
  type AstralFragment,
} from "../world/astralFragment";
import {
  SENTINEL_DEPTH_OFFSET,
  animateSentinelMovement,
  createSentinel,
  playSentinelOnce,
  type SentinelSprite,
} from "../characters/sentinel";
import {
  createDeathBurst,
  createShockwave,
  createSlamWarning,
} from "../effects/combatEffects";
import { audio } from "../audio/engine";
import { AREA_SCENE_KEYS } from "./areas";
import { createDaylight } from "../world/daylight";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";
import { sampleGround } from "../world/groundSampler";

/**
 * Estados da Sentinela:
 * dormant (adormecida) → waking (acordando, ainda não leva dano) →
 * awake (persegue) ⇄ windup (preparando o golpe) → defeated (derrotada).
 */
type SentinelState = "dormant" | "waking" | "awake" | "windup" | "defeated";

/** Depois do golpe ela fica parada por um instante (ms). */
const SLAM_RECOVERY = 550;
/** Tempo (ms) da animação de morte antes de sumir e soltar o prêmio. */
const DEATH_DURATION = 1300;

export class RuinsScene extends AreaScene {
  protected readonly areaId = "ruins";
  protected readonly worldWidth = RUINS_WIDTH;
  protected readonly worldHeight = RUINS_HEIGHT;
  protected readonly areaName = TEXTS.places.ruins;
  protected readonly musicTrack = "ruins";

  private sign!: Phaser.GameObjects.Text;
  private fragment!: AstralFragment;
  private portal!: AstralPortal;

  private sentinelSprite!: SentinelSprite;
  private sentinel!: Boss;
  private sentinelState: SentinelState = "dormant";
  private lastSlamAt = -10000;

  constructor() {
    super(AREA_SCENE_KEYS.ruins);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const { obstacles, sign, lights } = createRuinsWorld(this);

    this.sign = sign;
    createDaylight(this, 0x5c5440);

    // Santuário à luz de braseiros e tochas: filtro escuro azul-esverdeado,
    // luz quente em volta do herói e brilho nas chamas e no altar.
    createForestLighting(
      this,
      [
        {
          x: () => this.player?.body.x ?? 0,
          y: () => (this.player?.body.y ?? 0) - 6,
          color: 0xffc070,
          radius: 190,
          alpha: 0.24,
        },
        ...lights,
      ],
      { tint: RUINS_TINT, shafts: [], canopies: false },
    );

    this.addShrine(
      RUINS_SHRINE_POSITION.x,
      RUINS_SHRINE_POSITION.y,
      "ruinsShrine",
    );

    this.fragment = createAstralFragment(
      this,
      FRAGMENT_POSITION.x,
      FRAGMENT_POSITION.y,
    );

    // Portal na frente do altar: leva ao Pântano depois de pegar o fragmento.
    const { x, y } = RUINS_PORTAL_POSITION;

    this.portal = createPortal(this, x, y);

    this.addExit({
      x: x - 40,
      y: y - 30,
      width: 80,
      height: 60,
      target: "swampEntrance",
      isOpen: () => reachedStage("portal"),
    });

    // Borda de baixo: volta para a trilha ao norte da Floresta.
    this.addExit({
      x: RUINS_WIDTH / 2 - 90,
      y: RUINS_HEIGHT - 40,
      width: 180,
      height: 40,
      target: "forestNorth",
      isOpen: () => true,
    });

    return obstacles;
  }

  protected createActors(): void {
    const spiders = RUINS_SPIDER_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "spider", x, y),
    );

    this.enemies.push(...spiders);

    this.sentinelSprite = createSentinel(
      this,
      SENTINEL_POSITION.x,
      SENTINEL_POSITION.y,
    );

    this.sentinel = createBoss(this, this.sentinelSprite, SENTINEL_STATS, {
      barWidth: 150,
      barOffsetY: 172,
      nameOffsetY: 196,
      nameColor: "#d9b8ff",
      barColor: 0xb06bff,
      barBackColor: 0x3d2650,
      impactColor: 0xd9c8ff,
      damageTextColor: "#efe4ff",
      deathColor: 0x8d3fb0,
    });

    this.sentinelState = "dormant";
    this.lastSlamAt = -10000;
  }

  protected setupAreaPhysics(obstacles: Phaser.GameObjects.Rectangle[]): void {
    const sentinelBody = this.sentinel.sprite.body;

    this.physics.add.collider(sentinelBody, obstacles);
    // A Sentinela é sólida: o herói não atravessa nem empurra.
    this.physics.add.collider(this.player.body, sentinelBody);
  }

  /** Deixa as Ruínas iguais ao progresso salvo. */
  protected restoreAreaState(): void {
    // A armadura da Sentinela fica onde ela estava até o herói pegá-la.
    if (reachedStage("fragment")) {
      this.placeItem("stoneArmor", SENTINEL_POSITION.x, SENTINEL_POSITION.y);
    }

    if (reachedStage("portal")) {
      // Fragmento já recuperado: Sentinela derrotada e portal aberto.
      this.removeSentinel();
      openPortal(this, this.portal, false);
    } else if (progress.questStage === "fragment") {
      this.removeSentinel();
      revealAstralFragment(this, this.fragment, false);
    }
  }

  protected onAreaEntered(): void {
    // Chegar às Ruínas cumpre o objetivo "ir às Ruínas".
    if (progress.questStage === "ruins") {
      progress.questStage = "guardian";
      saveProgress();
    }
  }

  protected applyAreaLanguage(): void {
    this.sign.setText(this.t(TEXTS.places.ruins));

    if (this.sentinelState !== "defeated") {
      this.sentinel.nameText.setText(this.t(TEXTS.bosses.sentinel.name));
    }
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Laje de pedra; nas poças de água parada o passo respinga. */
  protected heroAmbience(): HeroAmbience {
    // O filtro das Ruínas já dá o tom; aqui só a sombra acompanha o chão.
    return {
      tint: null,
      groundColor: (x, y) => sampleGround(this, "ruins-ground", x, y),
    };
  }

  protected surfaceAt(x: number, y: number): GroundSurface {
    const color = sampleGround(this, "ruins-ground", x, y);

    // Poças são azuis (muito mais azul que vermelho); a pedra é cinza-azulada.
    return color && color[2] - color[0] > 60 ? "water" : "stone";
  }

  protected updateArea(): void {
    this.updateSentinel();
    this.updateFragment();
  }

  // ---------------------------------------------------------------------------
  // Sentinela de Pedra
  // ---------------------------------------------------------------------------

  private updateSentinel(): void {
    const { x, y } = this.sentinel.sprite.body;

    switch (this.sentinelState) {
      case "dormant":
        if (
          progress.questStage === "guardian" &&
          this.distanceToPlayer(x, y) <= SENTINEL_STATS.wakeRange
        ) {
          this.wakeSentinel();
        }
        return;

      case "awake": {
        const distance = this.chasePlayer(
          this.sentinel.sprite,
          SENTINEL_STATS.speed,
          SENTINEL_STATS.stopDistance,
          SENTINEL_STATS.sightRange,
          SENTINEL_DEPTH_OFFSET,
        );

        drawBossHealthBar(this.sentinel);

        // Logo depois do golpe ela fica parada (e a animação termina).
        if (this.time.now - this.lastSlamAt < SLAM_RECOVERY) {
          this.getPhysicsBody(this.sentinel.sprite).setVelocity(0, 0);
          return;
        }

        const velocity = this.getPhysicsBody(this.sentinel.sprite).velocity;

        animateSentinelMovement(
          this.sentinelSprite,
          Math.abs(velocity.x) + Math.abs(velocity.y) > 1,
        );

        if (
          distance <= SENTINEL_STATS.slamTriggerRange &&
          this.time.now - this.lastSlamAt >= SENTINEL_STATS.slamCooldown
        ) {
          this.startSlam();
        }
        return;
      }

      case "waking":
        // Acordando: parada até a animação terminar.
        drawBossHealthBar(this.sentinel);
        return;

      case "windup":
        // Parada, preparando o golpe.
        this.getPhysicsBody(this.sentinel.sprite).setVelocity(0, 0);
        drawBossHealthBar(this.sentinel);
        return;

      case "defeated":
        return;
    }
  }

  private wakeSentinel(): void {
    this.sentinelState = "waking";

    playSentinelOnce(this.sentinelSprite, "wake", () => {
      if (this.sentinelState === "waking") {
        this.sentinelState = "awake";
      }
    });
    this.startBossFight(this.sentinel);

    this.cameras.main.shake(250, 0.006);
    this.statusText.setText(this.t(TEXTS.bosses.sentinel.appeared));

    audio.play("bossAppear");
    audio.setDrums(true);
  }

  /** Começa o golpe no chão: mostra o aviso e golpeia depois do tempo. */
  private startSlam(): void {
    this.sentinelState = "windup";

    const { x, y } = this.sentinel.sprite.body;

    this.getPhysicsBody(this.sentinel.sprite).setVelocity(0, 0);

    audio.play("warning");

    createSlamWarning(
      this,
      x,
      y,
      SENTINEL_STATS.slamRadius,
      SENTINEL_STATS.slamWindup,
    );

    // Ergue os dois punhos acima da cabeça (a animação dura o aviso).
    playSentinelOnce(this.sentinelSprite, "windup");

    this.time.delayedCall(SENTINEL_STATS.slamWindup, () => this.slam());
  }

  private slam(): void {
    // Pode ter sido derrotada durante a preparação.
    if (this.sentinelState !== "windup") {
      return;
    }

    this.sentinelState = "awake";
    this.lastSlamAt = this.time.now;

    const { x, y } = this.sentinel.sprite.body;

    playSentinelOnce(this.sentinelSprite, "smash");

    createShockwave(this, x, y, SENTINEL_STATS.slamRadius);
    audio.play("slam");
    this.cameras.main.shake(150, 0.008);

    if (this.distanceToPlayer(x, y) <= SENTINEL_STATS.slamRadius) {
      this.damagePlayer(SENTINEL_STATS.slamDamage);
    }
  }

  protected attackSpecialTarget(): boolean {
    if (this.sentinelState !== "awake" && this.sentinelState !== "windup") {
      return false;
    }

    if (this.strikeBoss(this.sentinel, TEXTS.bosses.sentinel)) {
      this.defeatSentinel();
    } else if (this.sentinelState === "awake") {
      playSentinelOnce(this.sentinelSprite, "hurt");
    }

    return true;
  }

  /**
   * Derrotar a Sentinela: ela desmorona (animação) e, quando acaba, o corpo
   * some e o Fragmento Astral é liberado no altar.
   */
  private defeatSentinel(): void {
    progress.questStage = "fragment";
    this.sentinelState = "defeated";

    const { x, y } = this.sentinel.sprite.body;
    const { container } = this.sentinel.sprite;

    audio.play("enemyDeath");
    audio.setDrums(false);
    this.tweens.killTweensOf(container);
    // O corpo físico some do mapa, mas o desenho fica para a animação de morte.
    this.getPhysicsBody(this.sentinel.sprite).setVelocity(0, 0);
    this.getPhysicsBody(this.sentinel.sprite).enable = false;
    this.sentinel.healthBar.destroy();
    this.sentinel.nameText.destroy();

    this.cameras.main.shake(300, 0.01);
    playSentinelOnce(this.sentinelSprite, "die");

    this.time.delayedCall(DEATH_DURATION, () => {
      createDeathBurst(this, x, y, this.sentinel.style.deathColor);
      this.tweens.add({
        targets: container,
        alpha: 0,
        duration: 500,
        onComplete: () => container.destroy(),
      });

      this.placeItem("stoneArmor", x, y);
      this.dropPotion(x + 40, y + 10);
      revealAstralFragment(this, this.fragment, true);
    });

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.bosses.sentinel.defeated));

    saveProgress();
  }

  /** Tira a Sentinela do mapa (ao derrotá-la ou ao carregar um save). */
  private removeSentinel(): void {
    this.sentinelState = "defeated";
    audio.setDrums(false);
    this.tweens.killTweensOf(this.sentinel.sprite.container);
    this.disableCharacter(this.sentinel.sprite);
    destroyBoss(this.sentinel);
  }

  // ---------------------------------------------------------------------------
  // Fragmento Astral
  // ---------------------------------------------------------------------------

  private updateFragment(): void {
    if (!this.fragment.visible || progress.questStage !== "fragment") {
      return;
    }

    const distance = this.distanceToPlayer(
      FRAGMENT_POSITION.x,
      FRAGMENT_POSITION.y,
    );

    if (distance <= FRAGMENT_COLLECT_RANGE) {
      this.collectFragment();
    }
  }

  /** Pegar o fragmento conclui o Capítulo 1 e abre o portal para o Pântano. */
  private collectFragment(): void {
    progress.questStage = "portal";

    const { x, y } = this.fragment.container;

    createDeathBurst(this, x, y, 0xffe08a);
    audio.play("fragment");
    this.fragment.container.destroy();
    this.fragment.visible = false;

    this.cameras.main.flash(500, 255, 240, 200);

    openPortal(this, this.portal, true);
    audio.play("shrine");

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.chapter2.portalOpened));

    saveProgress();
  }
}
