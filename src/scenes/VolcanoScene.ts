// Terras Vulcânicas: Capítulo 4.
// Chega-se aqui pelo portal de fogo no topo dos Picos Congelados.
// Missão: atravessar os rios de lava até a cratera, a leste, derrotar o
// Arauto de Ignis e pegar o quarto Fragmento Astral, o que abre um portal
// de luz na cratera: ele leva de volta à vila (Capítulo 5 começa com o
// Ancião). Brasas Vivas correm até o herói e explodem (a explosão fere
// também os outros inimigos); aranhas e lobos completam o caminho.
//
// Pisar na lava ou numa poça de fogo queima (dano a cada pouco tempo);
// rolar por cima é seguro, porque o herói fica invencível no rolamento.
//
// O Arauto flutua mantendo distância e ataca com:
// - colunas de fogo: marca o chão onde o herói está, várias vezes seguidas;
//   cada coluna deixa uma poça de fogo, e a cratera vai ficando perigosa;
// - explosão de chamas, se o herói ficar colado nele;
// - chamado: invoca Brasas Vivas.
// Com metade da vida fica furioso: mais colunas e ataques mais rápidos.

import type { HeroAmbience } from "../world/heroGrounding";
import Phaser from "phaser";
import {
  FRAGMENT_COLLECT_RANGE,
  HERALD_ITEM_POSITION,
  HERALD_POSITION,
  HERALD_STATS,
  VOLCANO_CRATER,
  VOLCANO_EMBER_SPAWNS,
  VOLCANO_FRAGMENT_POSITION,
  VOLCANO_HEIGHT,
  VOLCANO_HOME_PORTAL_POSITION,
  VOLCANO_LAVA_DAMAGE,
  VOLCANO_RETURN_PORTAL_POSITION,
  VOLCANO_SHRINE_POSITION,
  VOLCANO_SPIDER_SPAWNS,
  VOLCANO_WIDTH,
  VOLCANO_WOLF_SPAWNS,
} from "../config";
import { TEXTS } from "../i18n/texts";
import { progress, reachedStage, saveProgress } from "../systems/progress";
import { spawnEnemy, type Enemy } from "../systems/enemies";
import {
  createBoss,
  destroyBoss,
  drawBossHealthBar,
  type Boss,
} from "../systems/bosses";
import { createVolcanoWorld, isOnLava } from "../world/volcano";
import { createForestLighting, type ForestLight } from "../world/forestLighting";
import {
  PORTAL_COLORS,
  createPortal,
  openPortal,
  type AstralPortal,
} from "../world/portal";
import {
  createAstralFragment,
  revealAstralFragment,
  type AstralFragment,
} from "../world/astralFragment";
import {
  createHerald,
  playHeraldAnim,
  setHeraldAwake,
  setHeraldRage,
  type HeraldSprite,
} from "../characters/herald";
import {
  createDeathBurst,
  createFireColumn,
  createConeWarning,
  createGroundCracks,
  createImpactEffect,
  createShockwave,
  createSlamWarning,
} from "../effects/combatEffects";
import { audio } from "../audio/engine";
import { AREA_SCENE_KEYS } from "./areas";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";

/**
 * Estados do Arauto:
 * dormant (esperando) → idle (flutua e decide o próximo ataque)
 * ⇄ columns (colunas de fogo) / nova (explosão de chamas) / summoning
 * (chamando Brasas) → defeated (derrotado).
 */
type HeraldState =
  | "dormant"
  | "idle"
  | "columns"
  | "nova"
  | "summoning"
  | "fan"
  | "sweep"
  | "defeated";

/** Poça de fogo deixada por uma coluna: queima até `endsAt`. */
interface FirePool {
  x: number;
  y: number;
  endsAt: number;
  visual: Phaser.GameObjects.Ellipse;
}

const FIRE_COLOR = 0xff7a2a;

export class VolcanoScene extends AreaScene {
  protected readonly areaId = "volcano";
  protected readonly worldWidth = VOLCANO_WIDTH;
  protected readonly worldHeight = VOLCANO_HEIGHT;
  protected readonly areaName = TEXTS.places.volcano;
  protected readonly musicTrack = "volcano";

  private sign!: Phaser.GameObjects.Text;
  private fragment!: AstralFragment;
  private homePortal!: AstralPortal;
  private firePools: FirePool[] = [];
  private lavaGlow: { x: number; y: number; radius: number }[] = [];

  private heraldSprite!: HeraldSprite;
  private herald!: Boss;
  private heraldState: HeraldState = "dormant";
  private enraged = false;
  private phase2 = false;
  private restUntil = 0;
  private lastFanAt = 0;
  private lastSweepAt = 0;
  private lastEruptionAt = 0;
  private lastColumnsAt = 0;
  private lastNovaAt = 0;
  private lastSummonAt = 0;
  /** Brasas chamadas pelo Arauto (para limitar quantas ficam vivas). */
  private summons: Enemy[] = [];

  constructor() {
    super(AREA_SCENE_KEYS.volcano);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const { obstacles, sign, lavaLights } = createVolcanoWorld(this);

    this.sign = sign;
    this.lavaGlow = lavaLights;
    this.createLighting(lavaLights);
    this.firePools = [];

    this.addShrine(
      VOLCANO_SHRINE_POSITION.x,
      VOLCANO_SHRINE_POSITION.y,
      "volcanoShrine",
    );

    this.fragment = createAstralFragment(
      this,
      VOLCANO_FRAGMENT_POSITION.x,
      VOLCANO_FRAGMENT_POSITION.y,
    );

    // Portal de luz na cratera: volta para a vila depois do fragmento.
    this.homePortal = createPortal(
      this,
      VOLCANO_HOME_PORTAL_POSITION.x,
      VOLCANO_HOME_PORTAL_POSITION.y,
    );

    this.addExit({
      x: VOLCANO_HOME_PORTAL_POSITION.x - 40,
      y: VOLCANO_HOME_PORTAL_POSITION.y - 30,
      width: 80,
      height: 60,
      target: "villagePortal",
      isOpen: () => reachedStage("return"),
    });

    // Portal de fogo de volta para os Picos (sempre aberto).
    const { x, y } = VOLCANO_RETURN_PORTAL_POSITION;

    openPortal(this, createPortal(this, x, y, PORTAL_COLORS.fire), false);

    this.addExit({
      x: x - 40,
      y: y - 30,
      width: 80,
      height: 60,
      target: "peaksPortal",
      isOpen: () => true,
    });

    return obstacles;
  }

  protected createActors(): void {
    const spiders = VOLCANO_SPIDER_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "spider", x, y),
    );

    const wolves = VOLCANO_WOLF_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "wolf", x, y),
    );

    const embers = VOLCANO_EMBER_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "ember", x, y),
    );

    this.enemies.push(...spiders, ...wolves, ...embers);

    this.heraldSprite = createHerald(this, HERALD_POSITION.x, HERALD_POSITION.y);

    this.herald = createBoss(this, this.heraldSprite, HERALD_STATS, {
      barWidth: 110,
      barOffsetY: 82,
      nameOffsetY: 102,
      nameColor: "#ffc48a",
      barColor: 0xff7a2a,
      barBackColor: 0x4a1a12,
      impactColor: 0xffd0a0,
      damageTextColor: "#ffe2b0",
      deathColor: FIRE_COLOR,
    });

    this.heraldState = "dormant";
    this.enraged = false;
    this.phase2 = false;
    this.restUntil = 0;
    this.summons = [];
  }

  protected setupAreaPhysics(): void {
    // O herói não atravessa o Arauto.
    this.physics.add.collider(this.player.body, this.herald.sprite.body);
  }

  /** Deixa as Terras Vulcânicas iguais ao progresso salvo. */
  protected restoreAreaState(): void {
    if (!reachedStage("fragment4")) {
      return;
    }

    // Arauto já derrotado. O fragmento só aparece se ainda não foi pego.
    this.removeHerald();
    this.placeHeraldItem();

    if (progress.questStage === "fragment4") {
      revealAstralFragment(this, this.fragment, false);
    } else {
      // Fragmento já recuperado: o portal de luz está aberto.
      openPortal(this, this.homePortal, false);
    }
  }

  protected onAreaEntered(): void {
    // Atravessar o portal cumpre o objetivo "atravessar o portal de fogo".
    if (progress.questStage === "portal3") {
      progress.questStage = "herald";
      saveProgress();
    }
  }

  protected applyAreaLanguage(): void {
    this.sign.setText(this.t(TEXTS.places.volcano));

    if (this.heraldState !== "defeated") {
      this.herald.nameText.setText(this.t(TEXTS.bosses.herald.name));
    }
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Luz como no prólogo: tom arroxeado que escurece, lava que tremula e vinheta. */
  private createLighting(lavaLights: { x: number; y: number; radius: number }[]): void {
    const hero: ForestLight = {
      x: () => this.player?.body.x ?? 0,
      y: () => (this.player?.body.y ?? 0) - 6,
      color: 0xffb070,
      radius: 170,
      alpha: 0.28,
    };
    const lava: ForestLight[] = lavaLights.map((l) => ({
      x: l.x,
      y: l.y,
      color: 0xff7a30,
      radius: l.radius,
      alpha: 0.26,
      flicker: true,
    }));
    // A cratera brilha mais conforme a luta esquenta (fases e fúria).
    const crater: ForestLight = {
      x: VOLCANO_CRATER.x,
      y: VOLCANO_CRATER.y,
      color: 0xff5a1f,
      radius: 330,
      alpha: 0.2,
      pulse: true,
      level: () => (this.enraged ? 1.8 : this.phase2 ? 1.35 : 1),
    };
    // Luz do Arauto: acompanha o chefe e cresce quando ele conjura.
    const casting = (): boolean => ["columns", "nova", "summoning", "fan", "sweep"].includes(this.heraldState);
    const heraldLight: ForestLight = {
      x: () => this.herald?.sprite.body.x ?? 0,
      y: () => (this.herald?.sprite.body.y ?? 0) - 20,
      color: 0xffa04a,
      radius: 210,
      alpha: 0.32,
      flicker: true,
      level: () => (this.heraldState === "dormant" || this.heraldState === "defeated" ? 0 : casting() ? (this.enraged ? 2 : 1.5) : 1),
    };

    createForestLighting(this, [hero, ...lava, crater, heraldLight], { tint: 0xb59aa8, shafts: [], canopies: false });
  }

  /** Cinza quente do vulcão. */
  protected heroAmbience(): HeroAmbience {
    // A cena inteira já tem filtro de luz: o herói só recebe o brilho da lava.
    return {
      tint: null,
      groundColor: () => [40, 32, 48],
      lights: () =>
        this.lavaGlow.map((l) => ({
          x: l.x,
          y: l.y,
          color: 0xff7a30,
          radius: l.radius,
          strength: 0.7,
        })),
    };
  }

  protected surfaceAt(): GroundSurface {
    return "ash";
  }

  protected updateArea(): void {
    this.updateFirePools();
    this.updateBurning();
    this.updateHerald();
    this.updateFragment();
  }

  // ---------------------------------------------------------------------------
  // Lava e poças de fogo
  // ---------------------------------------------------------------------------

  /** Pisar na lava ou numa poça de fogo queima; rolando, não. */
  private updateBurning(): void {
    const { x, y } = this.player.body;

    if (isOnLava(x, y) || this.isInFirePool(x, y)) {
      this.burnPlayer(VOLCANO_LAVA_DAMAGE, TEXTS.chapter4.lava);
    }
  }

  private isInFirePool(x: number, y: number): boolean {
    const radius = HERALD_STATS.columnRadius;

    return this.firePools.some(
      (pool) => Phaser.Math.Distance.Between(x, y, pool.x, pool.y) <= radius,
    );
  }

  /** Deixa uma poça de fogo no chão (a mais antiga some se houver muitas). */
  private addFirePool(x: number, y: number): void {
    const radius = HERALD_STATS.columnRadius;
    const visual = this.add
      .ellipse(x, y, radius * 2, radius * 1.2, FIRE_COLOR, 0.55)
      .setStrokeStyle(2, 0xffb347, 0.8)
      .setDepth(y - 6);

    // Tremula como fogo.
    this.tweens.add({
      targets: visual,
      alpha: { from: 0.45, to: 0.75 },
      scaleX: { from: 0.95, to: 1.05 },
      duration: 260,
      yoyo: true,
      repeat: -1,
    });

    this.firePools.push({
      x,
      y,
      endsAt: this.time.now + HERALD_STATS.firePoolTime,
      visual,
    });

    if (this.firePools.length > HERALD_STATS.maxFirePools) {
      this.removeFirePool(this.firePools[0]);
    }
  }

  private updateFirePools(): void {
    const now = this.time.now;

    for (const pool of [...this.firePools]) {
      if (now >= pool.endsAt) {
        this.removeFirePool(pool);
      }
    }
  }

  private removeFirePool(pool: FirePool): void {
    this.firePools = this.firePools.filter((other) => other !== pool);
    this.tweens.killTweensOf(pool.visual);

    // Some apagando aos poucos.
    this.tweens.add({
      targets: pool.visual,
      alpha: 0,
      duration: 300,
      onComplete: () => pool.visual.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Arauto de Ignis
  // ---------------------------------------------------------------------------

  /** Tempo de espera entre ataques (menor quando ele está furioso). */
  private cooldown(base: number): number {
    return this.enraged ? base * HERALD_STATS.enragedCooldownFactor : base;
  }

  private updateHerald(): void {
    const { x, y } = this.herald.sprite.body;
    const now = this.time.now;
    const stats = HERALD_STATS;

    switch (this.heraldState) {
      case "dormant":
        if (
          progress.questStage === "herald" &&
          this.distanceToPlayer(x, y) <= stats.wakeRange
        ) {
          this.wakeHerald();
        }
        return;

      case "idle": {
        const distance = this.chasePlayer(
          this.herald.sprite,
          stats.speed,
          stats.stopDistance,
          stats.sightRange,
          30,
        );

        drawBossHealthBar(this.herald);

        this.updateEruptions();

        // Descansa um instante depois de cada ataque (dá tempo de contra-atacar).
        if (now < this.restUntil) {
          return;
        }

        if (
          distance <= stats.novaTriggerRange &&
          now - this.lastNovaAt >= this.cooldown(stats.novaCooldown)
        ) {
          this.startNova();
        } else if (
          this.phase2 &&
          distance > 130 &&
          now - this.lastFanAt >= this.cooldown(stats.fanCooldown)
        ) {
          this.startFan();
        } else if (
          this.phase2 &&
          now - this.lastSweepAt >= this.cooldown(stats.sweepCooldown)
        ) {
          this.startSweep();
        } else if (
          now - this.lastSummonAt >= this.cooldown(stats.summonCooldown) &&
          this.aliveSummons() < stats.maxSummons
        ) {
          this.startSummon();
        } else if (
          now - this.lastColumnsAt >= this.cooldown(stats.columnCooldown)
        ) {
          this.startColumns();
        }
        return;
      }

      case "columns":
      case "nova":
      case "summoning":
      case "fan":
      case "sweep":
        // Parado, conjurando.
        this.getPhysicsBody(this.herald.sprite).setVelocity(0, 0);
        drawBossHealthBar(this.herald);
        this.updateEruptions();
        return;

      case "defeated":
        return;
    }
  }

  private wakeHerald(): void {
    const now = this.time.now;

    this.heraldState = "idle";
    // As colunas saem logo; o chamado demora um pouco.
    this.lastColumnsAt = now - HERALD_STATS.columnCooldown + 1000;
    this.lastSummonAt = now - HERALD_STATS.summonCooldown + 6000;
    this.lastNovaAt = now;
    this.lastFanAt = now;
    this.lastSweepAt = now + 2000;
    this.lastEruptionAt = now;

    setHeraldAwake(this.heraldSprite, true);
    this.herald.nameText.setText(this.t(TEXTS.bosses.herald.name));
    this.startBossFight(this.herald);

    this.cameras.main.shake(250, 0.006);
    this.statusText.setText(this.t(TEXTS.bosses.herald.appeared));

    audio.play("bossAppear");
    audio.setDrums(true);
  }

  /** As mãos brilham forte: aviso de que um ataque vem aí. */
  private glowHands(duration: number): void {
    this.tweens.add({
      targets: this.heraldSprite.handGlow,
      scale: 1.7,
      fillAlpha: 0.55,
      duration: duration / 2,
      yoyo: true,
      ease: "Sine.InOut",
    });
  }

  // --- Colunas de fogo -------------------------------------------------------

  private startColumns(): void {
    this.heraldState = "columns";

    const stats = HERALD_STATS;
    const count = this.enraged ? stats.enragedColumnCount : stats.columnCount;

    this.glowHands(count * stats.columnInterval);
    playHeraldAnim(this.heraldSprite, "cast", count * stats.columnInterval + stats.columnWindup);
    this.statusText.setText(this.t(TEXTS.bosses.herald.columns));
    audio.play("warning");

    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * stats.columnInterval, () =>
        this.markColumn(i === count - 1),
      );
    }
  }

  /** Marca o chão onde o herói está; a coluna sobe depois de columnWindup. */
  private markColumn(isLast: boolean): void {
    if (this.heraldState !== "columns") {
      return;
    }

    const { x, y } = this.player.body;
    const { columnRadius, columnWindup, columnDamage } = HERALD_STATS;

    createSlamWarning(this, x, y, columnRadius, columnWindup);

    this.time.delayedCall(columnWindup, () => {
      if (this.heraldState === "defeated") {
        return;
      }

      createFireColumn(this, x, y, columnRadius);
      audio.play("flame");
      this.cameras.main.shake(80, 0.003);
      this.addFirePool(x, y);

      if (this.distanceToPlayer(x, y) <= columnRadius) {
        this.damagePlayer(columnDamage, { x, y });
      }

      if (isLast && this.heraldState === "columns") {
        this.heraldState = "idle";
        this.lastColumnsAt = this.time.now;
        this.restUntil = this.time.now + HERALD_STATS.restTime;
      }
    });
  }

  // --- Explosão de chamas ----------------------------------------------------

  /** Herói colado nele: um anel avisa e ele explode em volta. */
  private startNova(): void {
    this.heraldState = "nova";

    const { x, y } = this.herald.sprite.body;
    const { novaRadius, novaWindup } = HERALD_STATS;

    this.getPhysicsBody(this.herald.sprite).setVelocity(0, 0);
    this.glowHands(novaWindup);
    playHeraldAnim(this.heraldSprite, "nova", novaWindup + 450);
    createSlamWarning(this, x, y, novaRadius, novaWindup);
    this.statusText.setText(this.t(TEXTS.bosses.herald.nova));
    audio.play("fuse");

    this.time.delayedCall(novaWindup, () => this.nova());
  }

  private nova(): void {
    if (this.heraldState !== "nova") {
      return;
    }

    this.heraldState = "idle";
    this.lastNovaAt = this.time.now;
    this.restUntil = this.time.now + HERALD_STATS.restTime + 400;

    const { x, y } = this.herald.sprite.body;
    const { novaRadius, novaDamage } = HERALD_STATS;

    createShockwave(this, x, y, novaRadius);
    createGroundCracks(this, x, y + 20, novaRadius, 10);
    createImpactEffect(this, x, y, FIRE_COLOR, 16, novaRadius);
    audio.play("explosion");
    this.cameras.main.shake(160, 0.008);

    if (this.distanceToPlayer(x, y) <= novaRadius) {
      this.damagePlayer(novaDamage, { x, y });
    }
  }

  // --- Leque de fogo ---------------------------------------------------------

  /** Bolas de fogo em leque, na direção do herói (um cone vermelho avisa). */
  private startFan(): void {
    this.heraldState = "fan";

    const stats = HERALD_STATS;
    const { x, y } = this.herald.sprite.body;
    const count = this.enraged ? stats.enragedFanCount : stats.fanCount;
    const angle = Math.atan2(this.player.body.y - y, this.player.body.x - x);
    const arc = (stats.fanSpread * (count - 1)) / 2 + 0.12;

    this.glowHands(stats.fanWindup);
    playHeraldAnim(this.heraldSprite, "fan", stats.fanWindup + 500);
    createConeWarning(this, x, y + 10, angle, 340, arc, stats.fanWindup);
    this.statusText.setText(this.t(TEXTS.bosses.herald.fan));
    audio.play("warning");

    this.time.delayedCall(stats.fanWindup, () => {
      if (this.heraldState !== "fan") {
        return;
      }

      const from = this.herald.sprite.body;

      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * stats.fanSpread;

        this.fireProjectile(from.x, from.y - 8, angle + offset, {
          speed: stats.fanSpeed,
          damage: stats.fanDamage,
          range: stats.fanRange,
          color: FIRE_COLOR,
          radius: 7,
        });
      }

      createImpactEffect(this, from.x, from.y - 8, FIRE_COLOR, 10, 30);
      this.heraldState = "idle";
      this.lastFanAt = this.time.now;
      this.restUntil = this.time.now + stats.restTime;
    });
  }

  // --- Fileira de colunas ----------------------------------------------------

  /** Uma linha de colunas do Arauto até o herói: todas avisam; sobem em fila. */
  private startSweep(): void {
    this.heraldState = "sweep";

    const stats = HERALD_STATS;
    const { x, y } = this.herald.sprite.body;
    const angle = Math.atan2(this.player.body.y - y, this.player.body.x - x);

    this.glowHands(stats.sweepWindup);
    playHeraldAnim(this.heraldSprite, "cast", stats.sweepWindup + stats.sweepCount * stats.sweepInterval);
    this.statusText.setText(this.t(TEXTS.bosses.herald.sweep));
    audio.play("warning");

    const count = this.enraged ? stats.sweepCount + 2 : stats.sweepCount;

    for (let i = 0; i < count; i++) {
      const distance = 90 + i * stats.sweepSpacing;
      const cx = Phaser.Math.Clamp(x + Math.cos(angle) * distance, 40, VOLCANO_WIDTH - 40);
      const cy = Phaser.Math.Clamp(y + Math.sin(angle) * distance, 40, VOLCANO_HEIGHT - 40);
      const last = i === count - 1;

      createSlamWarning(this, cx, cy, HERALD_STATS.columnRadius, stats.sweepWindup + i * stats.sweepInterval);
      this.time.delayedCall(stats.sweepWindup + i * stats.sweepInterval, () => {
        this.eruptColumn(cx, cy);

        if (last && this.heraldState === "sweep") {
          this.heraldState = "idle";
          this.lastSweepAt = this.time.now;
          this.restUntil = this.time.now + stats.restTime;
        }
      });
    }
  }

  /** Uma coluna de fogo sobe em (x, y): dano em área e poça de fogo. */
  private eruptColumn(x: number, y: number): void {
    if (this.heraldState === "defeated") {
      return;
    }

    const { columnRadius, columnDamage } = HERALD_STATS;

    createFireColumn(this, x, y, columnRadius);
    audio.play("flame");
    this.cameras.main.shake(70, 0.003);
    this.addFirePool(x, y);

    if (this.distanceToPlayer(x, y) <= columnRadius) {
      this.damagePlayer(columnDamage, { x, y });
    }
  }

  // --- Erupções da cratera (só furioso) --------------------------------------

  private updateEruptions(): void {
    if (!this.enraged || this.heraldState === "defeated") {
      return;
    }

    const now = this.time.now;

    if (now - this.lastEruptionAt < HERALD_STATS.eruptionCooldown) {
      return;
    }

    this.lastEruptionAt = now;
    this.statusText.setText(this.t(TEXTS.bosses.herald.eruption));

    for (let i = 0; i < HERALD_STATS.eruptionCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.sqrt(Math.random()) * 0.85;
      const x = VOLCANO_CRATER.x + Math.cos(angle) * VOLCANO_CRATER.rx * reach;
      const y = VOLCANO_CRATER.y + Math.sin(angle) * VOLCANO_CRATER.ry * reach;

      createSlamWarning(this, x, y, HERALD_STATS.columnRadius, HERALD_STATS.eruptionWindup);
      this.time.delayedCall(HERALD_STATS.eruptionWindup, () => this.eruptColumn(x, y));
    }
  }

  // --- Chamado das Brasas ----------------------------------------------------

  private aliveSummons(): number {
    this.summons = this.summons.filter((enemy) => !enemy.defeated);
    return this.summons.length;
  }

  private startSummon(): void {
    this.heraldState = "summoning";

    const duration = 700;

    this.glowHands(duration);
    playHeraldAnim(this.heraldSprite, "summon", duration + 300);
    this.statusText.setText(this.t(TEXTS.bosses.herald.summon));
    audio.play("teleport");

    this.time.delayedCall(duration, () => this.summon());
  }

  /** Brasas surgem dos dois lados do Arauto. */
  private summon(): void {
    if (this.heraldState !== "summoning") {
      return;
    }

    this.heraldState = "idle";
    this.lastSummonAt = this.time.now;
    this.restUntil = this.time.now + HERALD_STATS.restTime;

    const { x, y } = this.herald.sprite.body;
    const free = HERALD_STATS.maxSummons - this.aliveSummons();
    const count = Math.min(HERALD_STATS.summonCount, free);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spawnX = x + side * 60;
      const spawnY = y + 30;

      createImpactEffect(this, spawnX, spawnY, FIRE_COLOR, 10, 30);

      const ember = spawnEnemy(this, "ember", spawnX, spawnY);

      this.enemies.push(ember);
      this.summons.push(ember);
    }
  }

  // --- Golpes do herói -------------------------------------------------------

  protected attackSpecialTarget(): boolean {
    if (this.heraldState === "dormant" || this.heraldState === "defeated") {
      return false;
    }

    if (this.strikeBoss(this.herald, TEXTS.bosses.herald)) {
      this.defeatHerald();
    } else {
      this.checkEnrage();

      // Reage ao golpe (sem interromper um ataque que está sendo conjurado).
      if (this.heraldState === "idle") {
        playHeraldAnim(this.heraldSprite, "hurt", 220);
      }
    }

    return true;
  }

  /** Com 2/3 da vida ele libera poderes novos; com 1/3, fica furioso. */
  private checkEnrage(): void {
    if (
      !this.phase2 &&
      this.herald.health <= this.herald.maxHealth * HERALD_STATS.phase2At
    ) {
      this.phase2 = true;
      this.cameras.main.shake(220, 0.006);
      this.statusText.setText(this.t(TEXTS.bosses.herald.phase2));
      audio.play("bossAppear");

      const { x, y } = this.herald.sprite.body;

      createShockwave(this, x, y, 160);
      createImpactEffect(this, x, y, FIRE_COLOR, 14, 60);
      // Os novos ataques começam logo depois de um descanso curto.
      this.restUntil = this.time.now + 700;
    }

    if (
      this.enraged ||
      this.herald.health > this.herald.maxHealth * HERALD_STATS.enragedAt
    ) {
      return;
    }

    this.enraged = true;
    this.cameras.main.shake(200, 0.006);
    this.statusText.setText(this.t(TEXTS.bosses.herald.enraged));
    audio.play("bossAppear");

    setHeraldRage(this.heraldSprite);
    this.lastEruptionAt = this.time.now;

    // O brilho das mãos fica mais forte e mais vermelho.
    const { handGlow } = this.heraldSprite;

    this.tweens.killTweensOf(handGlow);
    handGlow.setScale(1.3);
    handGlow.setFillStyle(0xff4a2a, 0.45);
  }

  /** Derrotar o Arauto liberta o quarto Fragmento Astral. */
  private defeatHerald(): void {
    progress.questStage = "fragment4";

    const { x, y } = this.herald.sprite.body;

    createDeathBurst(this, x, y, this.herald.style.deathColor);
    audio.play("enemyDeath");
    audio.play("explosion");
    this.removeHerald();
    this.dropPotion(x - 70, y + 60);
    this.placeHeraldItem();

    // As Brasas chamadas por ele se apagam junto.
    for (const ember of this.summons) {
      if (!ember.defeated) {
        createDeathBurst(this, ember.sprite.body.x, ember.sprite.body.y, FIRE_COLOR);
        this.removeEnemy(ember);
      }
    }

    this.summons = [];

    revealAstralFragment(this, this.fragment, true);

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.bosses.herald.defeated));

    saveProgress();
  }

  /** O Manto de Brasas aparece num canto da cratera até o herói pegá-lo. */
  private placeHeraldItem(): void {
    this.placeItem(
      "emberMantle",
      HERALD_ITEM_POSITION.x,
      HERALD_ITEM_POSITION.y,
    );
  }

  /** Tira o Arauto do mapa (ao derrotá-lo ou ao carregar um save). */
  private removeHerald(): void {
    this.heraldState = "defeated";
    audio.setDrums(false);
    this.tweens.killTweensOf(this.herald.sprite.container);
    this.tweens.killTweensOf(this.heraldSprite.handGlow);
    this.disableCharacter(this.herald.sprite);
    destroyBoss(this.herald);
  }

  // ---------------------------------------------------------------------------
  // Quarto Fragmento Astral
  // ---------------------------------------------------------------------------

  private updateFragment(): void {
    if (!this.fragment.visible || progress.questStage !== "fragment4") {
      return;
    }

    const distance = this.distanceToPlayer(
      VOLCANO_FRAGMENT_POSITION.x,
      VOLCANO_FRAGMENT_POSITION.y,
    );

    if (distance <= FRAGMENT_COLLECT_RANGE) {
      this.collectFragment();
    }
  }

  /** Pegar o quarto fragmento abre o portal de luz de volta à vila. */
  private collectFragment(): void {
    progress.questStage = "return";

    const { x, y } = this.fragment.container;

    createDeathBurst(this, x, y, 0xffe08a);
    audio.play("fragment");
    this.fragment.container.destroy();
    this.fragment.visible = false;

    this.cameras.main.flash(500, 255, 240, 200);

    openPortal(this, this.homePortal, true);
    audio.play("shrine");

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.chapter5.portalHome));

    saveProgress();
  }
}
