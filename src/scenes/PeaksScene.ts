// Picos Congelados: Capítulo 3.
// Chega-se aqui pelo portal gelado na clareira do Pântano Sombrio.
// Lobos e Cavaleiros de Gelo (bloqueiam golpes de frente com o escudo).
// Missão: subir até o platô do topo, derrotar o chefe e pegar o terceiro
// Fragmento Astral, o que abre um portal de fogo no topo do platô: ele leva
// às Terras Vulcânicas (Capítulo 4).
//
// Placas de gelo fazem o herói escorregar (demora para frear e virar);
// a nevasca deixa as bordas da tela esbranquiçadas.
//
// O chefe tem duas fases:
// 1) Colosso de Gelo: lento. Perto, golpeia o chão (de dois em dois golpes
//    sai também um anel de espinhos); longe, solta uma linha de espinhos de
//    gelo na direção do herói ou faz chover estalactites ao redor dele.
// 2) Com metade da vida, a armadura estoura e sobra o Espírito do Inverno:
//    rápido, solta estilhaços (em círculo ou em espiral), uma onda gélida que
//    se rola por cima, some e reaparece atrás do herói, e avança em linha
//    reta. Depois da investida fica tonto: é a hora de atacar. Com 25% da
//    vida ele enlouquece e ataca mais rápido.

import { isWorldAtPeace, peacefulTint } from "../systems/peace";
import { PEACE_VIGNETTE, createForestLighting, GLOW_TEXTURE, type ForestLight } from "../world/forestLighting";
import type { HeroAmbience } from "../world/heroGrounding";
import type Phaser from "phaser";
import {
  FRAGMENT_COLLECT_RANGE,
  FROST_BOSS_ITEM_POSITION,
  FROST_BOSS_NEW,
  FROST_BOSS_POSITION,
  FROST_BOSS_STATS,
  PEAKS_FIRE_PORTAL_POSITION,
  PEAKS_FRAGMENT_POSITION,
  PEAKS_HEIGHT,
  PEAKS_ICE_TRACTION,
  PEAKS_KNIGHT_SPAWNS,
  PEAKS_RETURN_PORTAL_POSITION,
  PEAKS_SHRINE_POSITION,
  PEAKS_WIDTH,
  PEAKS_WOLF_SPAWNS,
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
import { createPeaksWorld, isOnIce } from "../world/peaks";
import { PEAKS_WORLD_HEIGHT, PEAKS_WORLD_WIDTH, createVillage, type PeaksVillage, type VillageHooks } from "../world/peaksVillage";
import { animatePlayerWalk, updatePlayerDirection } from "../characters/player";
import { createTower, type PeaksTower } from "../world/peaksTower";
import type { HeroLight } from "../world/heroGrounding";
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
  createFrostColossus,
  setFrostColossusAwake,
  setFrostColossusMoving,
  playFrostColossusMove,
  playFrostColossusHurt,
  showFrostSpiritForm,
  type FrostColossusSprite,
} from "../characters/frostColossus";
import {
  createChargeWarning,
  createDeathBurst,
  createGroundCracks,
  createGroundRing,
  createIceChips,
  createIceSpike,
  createImpactEffect,
  createShockwave,
  createSlamWarning,
} from "../effects/combatEffects";
import {
  armorShatter,
  frostNovaRing,
  iceAfterimage,
  icicleFall,
  snowPuff,
} from "../effects/frostEffects";
import { audio } from "../audio/engine";
import { AREA_SCENE_KEYS } from "./areas";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";

/**
 * Estados do chefe:
 * dormant (esperando) → chasing (fase 1, persegue)
 * ⇄ slamWindup (golpe no chão) / spikeWindup (linha de espinhos)
 * → transforming (armadura se partindo, não leva dano)
 * → spirit (fase 2, persegue) ⇄ burstWindup (estilhaços)
 * / dashWindup → dashing → dizzy (tonto) → defeated (derrotado).
 */
type ColossusState =
  | "dormant"
  | "chasing"
  | "slamWindup"
  | "spikeWindup"
  | "transforming"
  | "spirit"
  | "burstWindup"
  | "rainWindup"
  | "novaWindup"
  | "blinking"
  | "dashWindup"
  | "dashing"
  | "dizzy"
  | "defeated";

const ICE_COLOR = 0xbfe6ff;
const SPIRIT_COLOR = 0x7fffff;

const NIGHT_TINT = 0x5b6aa8;
/** Filtro de dentro das casas: noite quente e escura, como a luz de velas. */
const HOUSE_TINT = 0x8a86a8;

export class PeaksScene extends AreaScene {
  protected readonly areaId = "peaks";
  protected readonly worldWidth = PEAKS_WORLD_WIDTH;
  protected readonly worldHeight = PEAKS_WORLD_HEIGHT;
  protected readonly areaName = TEXTS.places.peaks;
  protected readonly musicTrack = "peaks";

  private sign!: Phaser.GameObjects.Text;
  private village!: PeaksVillage;
  private tower!: PeaksTower;
  private nightFx!: { tint: Phaser.GameObjects.Rectangle; vignette: Phaser.GameObjects.Image; snow: Phaser.GameObjects.Particles.ParticleEmitter[] };
  private weather: Phaser.GameObjects.GameObject[] = [];
  /** A dica sobre o gelo aparece só na primeira vez em cada visita. */
  private iceHintShown = false;
  private fragment!: AstralFragment;
  private firePortal!: AstralPortal;

  private colossusSprite!: FrostColossusSprite;
  private colossus!: Boss;
  private colossusState: ColossusState = "dormant";
  /** true depois que a armadura se parte (segunda fase). */
  private spiritPhase = false;
  private lastSlamAt = 0;
  private lastSpikeAt = 0;
  private lastBurstAt = 0;
  private lastDashAt = 0;
  private dashDirection = { x: 0, y: 0 };
  private lastRainAt = 0;
  private lastNovaAt = 0;
  private lastBlinkAt = 0;
  /** Quando o último ataque terminou (pausa mínima entre ataques). */
  private attackEndedAt = 0;
  private lastGhostAt = 0;
  /** Quantos golpes no chão já fez (o anel de espinhos sai de dois em dois). */
  private slamCount = 0;
  private slamRing: Array<{ x: number; y: number }> = [];
  private spiralNext = false;
  private enraged = false;

  constructor() {
    super(AREA_SCENE_KEYS.peaks);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const { obstacles, sign, weather } = createPeaksWorld(this);

    this.sign = sign;
    this.weather = weather;
    this.village = createVillage(this, () => this.cameras.main);
    obstacles.push(...this.village.obstacles);
    this.tower = createTower(this, () => this.player?.container, () => this.cameras.main);
    obstacles.push(...this.tower.obstacles);
    this.iceHintShown = false;
    this.createNight();

    this.addShrine(
      PEAKS_SHRINE_POSITION.x,
      PEAKS_SHRINE_POSITION.y,
      "peaksShrine",
    );

    this.fragment = createAstralFragment(
      this,
      PEAKS_FRAGMENT_POSITION.x,
      PEAKS_FRAGMENT_POSITION.y,
    );

    // Portal de fogo no topo: leva às Terras Vulcânicas depois do fragmento.
    this.firePortal = createPortal(
      this,
      PEAKS_FIRE_PORTAL_POSITION.x,
      PEAKS_FIRE_PORTAL_POSITION.y,
      PORTAL_COLORS.fire,
    );

    this.addExit({
      x: PEAKS_FIRE_PORTAL_POSITION.x - 40,
      y: PEAKS_FIRE_PORTAL_POSITION.y - 30,
      width: 80,
      height: 60,
      target: "volcanoEntrance",
      isOpen: () => reachedStage("portal3"),
    });

    // Portal de volta para o Pântano (sempre aberto).
    const { x, y } = PEAKS_RETURN_PORTAL_POSITION;

    openPortal(this, createPortal(this, x, y), false);

    this.addExit({
      x: x - 40,
      y: y - 30,
      width: 80,
      height: 60,
      target: "swampPortal",
      isOpen: () => true,
    });

    return obstacles;
  }

  protected createActors(): void {
    const wolves = PEAKS_WOLF_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "wolf", x, y),
    );

    const knights = PEAKS_KNIGHT_SPAWNS.map(({ x, y }) =>
      spawnEnemy(this, "iceKnight", x, y),
    );

    this.enemies.push(...wolves, ...knights);

    this.colossusSprite = createFrostColossus(
      this,
      FROST_BOSS_POSITION.x,
      FROST_BOSS_POSITION.y,
    );

    this.colossus = createBoss(this, this.colossusSprite, FROST_BOSS_STATS, {
      barWidth: 120,
      barOffsetY: 150,
      nameOffsetY: 170,
      nameColor: "#cfeeff",
      barColor: 0x6fb8e8,
      barBackColor: 0x1f3448,
      impactColor: 0xe8f7ff,
      damageTextColor: "#e8f7ff",
      deathColor: SPIRIT_COLOR,
    });

    this.colossusState = "dormant";
    this.spiritPhase = false;
    this.enraged = false;
  }

  protected setupAreaPhysics(obstacles: Phaser.GameObjects.Rectangle[]): void {
    const colossusBody = this.colossus.sprite.body;

    this.physics.add.collider(colossusBody, obstacles);
    // O chefe é sólido: o herói não atravessa nem empurra.
    this.physics.add.collider(this.player.body, colossusBody);
  }

  /** Deixa os Picos iguais ao progresso salvo. */
  protected restoreAreaState(): void {
    if (!reachedStage("fragment3")) {
      return;
    }

    // Chefe já derrotado. O fragmento só aparece se ainda não foi pego.
    this.removeColossus();
    this.placeColossusItem();

    if (progress.questStage === "fragment3") {
      revealAstralFragment(this, this.fragment, false);
    } else {
      // Fragmento já recuperado: o portal de fogo está aberto.
      openPortal(this, this.firePortal, false);
    }
  }

  protected onAreaEntered(): void {
    // A câmera mostra só o mapa; as salas ficam abaixo dele.
    this.cameras.main.setBounds(0, 0, PEAKS_WIDTH, PEAKS_HEIGHT);

    // Atravessar o portal cumpre o objetivo "atravessar o portal gelado".
    if (progress.questStage === "portal2") {
      progress.questStage = "winter";
      saveProgress();
    }
  }

  protected applyAreaLanguage(): void {
    this.sign.setText(this.t(TEXTS.places.peaks));

    if (this.colossusState !== "defeated") {
      this.colossus.nameText.setText(this.t(this.getColossusName()));
    }
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Neve fofa; nas placas de gelo o passo faz brilhinhos. */
  protected heroAmbience(): HeroAmbience {
    // Neve azulada: o herói ganha o tom frio dos Picos e a sombra é azul-gelo.
    return {
      tint: 0xb9c8ec,
      groundColor: () => (this.village?.isInside() ? [150, 120, 92] : this.tower?.isInside() ? [120, 134, 166] : [190, 208, 232]),
      lights: (): HeroLight[] => [...(this.village?.lights() ?? []), ...(this.tower?.lights() ?? [])],
    };
  }

  /** No alto da torre os inimigos do campo não alcançam o herói. */
  protected playerUntouchable(): boolean {
    return (this.tower?.isInside() ?? false) || (this.village?.isInside() ?? false);
  }

  protected surfaceAt(x: number, y: number): GroundSurface {
    if (this.village?.isInside() || this.tower?.isInside()) {
      return "stone";
    }

    return isOnIce(x, y) ? "ice" : "snow";
  }

  private villageHooks(): VillageHooks {
    return {
      t: (text) => this.t(text),
      language: () => progress.language,
      showHint: (text, x, y) => this.showInteractionHint(text, x, y),
      hideHint: () => this.hideInteractionHint(),
      pressedInteract: () => this.justPressedInteract(),
      openDialogue: (source) => this.openDialogue(source),
      setStatus: (text) => this.statusText.setText(text),
      giveXp: (amount, x, y) => this.gainExperience(amount, x, y),
      setWeather: (visible) => this.weather.forEach((o) => (o as Phaser.GameObjects.Image).setVisible(visible)),
      teleport: (x, y) => this.getPhysicsBody(this.player).reset(x, y),
      freeze: (frozen) => {
        this.playerFrozen = frozen;
      },
      walk: (dx, dy) => {
        updatePlayerDirection(this.player, dx, dy);
        animatePlayerWalk(this.player, true, this.time.now);
      },
      stand: () => animatePlayerWalk(this.player, false, this.time.now),
      input: () => this.readMoveKeys(),
      scaleHero: (scale) => this.player.container.setScale(scale),
    };
  }

  protected updateArea(): void {
    this.updateNight();
    this.village.update(this.villageHooks(), this.player.body);

    if (!this.village.isInside()) {
      this.tower.update(this.villageHooks(), this.player.body);
    }
    if (this.village.isInside() || this.tower.isInside()) {
      // Dentro de uma casa o chefe fica parado: não pode seguir o herói
      // para a área das salas, que fica fora do mapa.
      this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    } else {
      this.updateColossus();
    }
    this.keepColossusOnMap();
    this.updateFragment();
  }

  /** Segurança: o chefe nunca sai do mapa (nem entra na faixa das salas). */
  /** Noite como no prólogo: filtro azul, luzes quentes, vinheta e neve passando na frente da câmera. */
  private createNight(): void {
    const outdoors = (): number => (this.village?.isInside() || this.tower?.isInside() ? 0 : 1);
    const lamps: ForestLight[] = (this.village?.lights() ?? []).map((l) => ({
      x: l.x,
      y: l.y,
      color: 0xffb25a,
      radius: l.radius * 1.3,
      alpha: 0.34,
      flicker: true,
      level: outdoors,
    }));
    const hero: ForestLight = {
      x: () => this.player?.body.x ?? 0,
      y: () => (this.player?.body.y ?? 0) - 6,
      color: 0xffc070,
      radius: 170,
      alpha: 0.3,
      level: outdoors,
    };
    const indoors = (): number => (this.village?.isInside() ? 1 : 0);
    // Dentro de casa: mesma luz do prólogo (fogo que treme, brilho em quadrados de pixel).
    const heroInside: ForestLight = {
      x: () => this.player?.body.x ?? 0,
      y: () => (this.player?.body.y ?? 0) - 6,
      color: 0xffc070,
      radius: 130,
      alpha: 0.22,
      level: indoors,
    };
    const roomLamps: ForestLight[] = (this.village?.roomLights ?? []).map((l) => ({
      x: l.x,
      y: l.y,
      color: l.color,
      radius: l.radius,
      alpha: l.alpha,
      flicker: l.flicker,
      pulse: !l.flicker,
      level: () => (this.village.insideRoom() === l.room ? 1 : 0),
    }));
    const { tint, vignette } = createForestLighting(this, [hero, heroInside, ...lamps, ...roomLamps], { tint: NIGHT_TINT, shafts: [], canopies: false });
    const flakes = (scale: { min: number; max: number }, alpha: { min: number; max: number }, vy: { min: number; max: number }, frequency: number): Phaser.GameObjects.Particles.ParticleEmitter =>
      this.add
        .particles(0, 0, GLOW_TEXTURE, {
          x: { min: -200, max: 2600 },
          y: -30,
          lifespan: 5000,
          speedX: isWorldAtPeace() ? { min: -50, max: 10 } : { min: -190, max: -60 },
          speedY: vy,
          scale,
          alpha: { start: alpha.max, end: alpha.min * 0.4 },
          frequency,
          tint: 0xe8f2ff,
          quantity: 1,
        })
        .setScrollFactor(0)
        .setDepth(2760);
    // Em paz, só flocos pequenos e poucos.
    const peace = isWorldAtPeace();
    const snow = [
      flakes({ min: 0.04, max: 0.09 }, { min: 0.5, max: 0.8 }, { min: 110, max: 200 }, peace ? 90 : 18),
      ...(peace
        ? []
        : [
            flakes({ min: 0.1, max: 0.2 }, { min: 0.3, max: 0.5 }, { min: 240, max: 360 }, 90),
            flakes({ min: 0.28, max: 0.45 }, { min: 0.15, max: 0.3 }, { min: 420, max: 620 }, 420),
          ]),
    ];

    this.nightFx = { tint, vignette, snow };
  }

  private updateNight(): void {
    const indoors = (this.village?.isInside() ?? false) || (this.tower?.isInside() ?? false);
    const k = indoors ? 0 : 1;
    const { tint, vignette, snow } = this.nightFx;

    tint.setFillStyle(this.village?.isInside() ? HOUSE_TINT : peacefulTint(NIGHT_TINT));
    tint.setVisible(!this.tower?.isInside());
    vignette.setAlpha(isWorldAtPeace() ? PEACE_VIGNETTE : 1);
    snow.forEach((e) => e.setVisible(!!k));
  }

  private keepColossusOnMap(): void {
    if (this.colossusState === "defeated") {
      return;
    }
    const { body, container } = this.colossus.sprite;
    const y = Math.min(body.y, PEAKS_HEIGHT - 60);
    const x = Math.min(body.x, PEAKS_WIDTH - 60);

    if (y !== body.y || x !== body.x) {
      body.setPosition(x, y);
      container.setPosition(x, y);
    }
  }

  // ---------------------------------------------------------------------------
  // Gelo
  // ---------------------------------------------------------------------------

  protected getPlayerTraction(): number {
    const { x, y } = this.player.body;

    if (!isOnIce(x, y)) {
      return 1;
    }

    if (!this.iceHintShown) {
      this.iceHintShown = true;
      this.statusText.setText(this.t(TEXTS.chapter3.ice));
    }

    return PEAKS_ICE_TRACTION;
  }

  // ---------------------------------------------------------------------------
  // Chefe: Colosso de Gelo (fase 1) e Espírito do Inverno (fase 2)
  // ---------------------------------------------------------------------------

  private getColossusName() {
    const texts = TEXTS.bosses.colossus;

    return this.spiritPhase ? texts.spiritName : texts.name;
  }

  private updateColossus(): void {
    const { x, y } = this.colossus.sprite.body;
    const now = this.time.now;
    const stats = FROST_BOSS_STATS;

    switch (this.colossusState) {
      case "dormant":
        if (
          progress.questStage === "winter" &&
          this.distanceToPlayer(x, y) <= stats.wakeRange
        ) {
          this.wakeColossus();
        }
        return;

      case "chasing": {
        const distance = this.chasePlayer(
          this.colossus.sprite,
          stats.speed,
          stats.stopDistance,
          stats.sightRange,
          20,
        );

        setFrostColossusMoving(this.colossusSprite, distance > stats.stopDistance);
        drawBossHealthBar(this.colossus);

        if (!this.canStartAttack(now)) {
          return;
        }

        const more = FROST_BOSS_NEW;

        if (
          distance <= stats.slamTriggerRange &&
          now - this.lastSlamAt >= this.cooldown(stats.slamCooldown)
        ) {
          this.startSlam();
        } else if (
          distance >= more.rainMinRange &&
          now - this.lastRainAt >= this.cooldown(more.rainCooldown)
        ) {
          this.startRain();
        } else if (
          distance >= stats.spikeMinRange &&
          now - this.lastSpikeAt >= this.cooldown(stats.spikeCooldown)
        ) {
          this.startSpikes();
        }
        return;
      }

      case "spirit": {
        const distance = this.chasePlayer(
          this.colossus.sprite,
          stats.spiritSpeed,
          stats.spiritStopDistance,
          stats.sightRange,
          20,
        );

        drawBossHealthBar(this.colossus);

        if (!this.canStartAttack(now)) {
          return;
        }

        const more = FROST_BOSS_NEW;

        if (
          distance >= stats.dashMinRange &&
          now - this.lastDashAt >= this.cooldown(stats.dashCooldown)
        ) {
          this.startDashWindup(distance);
        } else if (now - this.lastNovaAt >= this.cooldown(more.novaCooldown)) {
          this.startNova();
        } else if (now - this.lastBlinkAt >= this.cooldown(more.blinkCooldown)) {
          this.startBlink();
        } else if (now - this.lastBurstAt >= this.cooldown(stats.burstCooldown)) {
          this.startBurst();
        }
        return;
      }

      case "dashing":
        this.syncCharacter(this.colossus.sprite, 20);
        drawBossHealthBar(this.colossus);

        // Rastro luminoso atrás do espírito.
        if (now - this.lastGhostAt > 45) {
          this.lastGhostAt = now;
          iceAfterimage(this, x, y);
        }

        if (this.distanceToPlayer(x, y) <= stats.dashHitRange) {
          this.damagePlayer(stats.dashDamage);
        }
        return;

      case "slamWindup":
      case "spikeWindup":
      case "transforming":
      case "burstWindup":
      case "rainWindup":
      case "novaWindup":
      case "blinking":
      case "dashWindup":
      case "dizzy":
        // Parado (preparando um ataque, tonto ou se transformando).
        this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
        drawBossHealthBar(this.colossus);
        return;

      case "defeated":
        return;
    }
  }

  /** Tempo de espera entre ataques: encurta quando o espírito está furioso. */
  private cooldown(ms: number): number {
    return this.enraged ? ms * FROST_BOSS_NEW.enrageSpeed : ms;
  }

  private canStartAttack(now: number): boolean {
    const gap = this.cooldown(FROST_BOSS_NEW.attackGap);

    return now - this.attackEndedAt >= gap;
  }

  /** Volta ao estado normal da fase atual (perseguindo) e marca o fim do ataque. */
  private finishAttack(): void {
    this.attackEndedAt = this.time.now;
    this.colossusState = this.spiritPhase ? "spirit" : "chasing";
  }

  private wakeColossus(): void {
    const now = this.time.now;

    this.colossusState = "chasing";
    this.lastSlamAt = now;
    this.attackEndedAt = now;
    this.lastRainAt = now - FROST_BOSS_NEW.rainCooldown + 4200;
    this.slamCount = 0;
    // Os espinhos saem logo se o herói ficar longe.
    this.lastSpikeAt = now - FROST_BOSS_STATS.spikeCooldown + 1200;

    setFrostColossusAwake(this.colossusSprite, true);
    playFrostColossusMove(this.colossusSprite, "wake");
    this.colossus.nameText.setText(this.t(this.getColossusName()));
    this.startBossFight(this.colossus);

    this.cameras.main.shake(250, 0.006);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.appeared));

    audio.play("bossAppear");
    audio.setDrums(true);
  }

  // --- Fase 1: golpe no chão -------------------------------------------------

  private startSlam(): void {
    this.colossusState = "slamWindup";

    const { x, y } = this.colossus.sprite.body;
    const { slamRadius, slamWindup } = FROST_BOSS_STATS;

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    playFrostColossusMove(this.colossusSprite, "slam-wind");
    audio.play("warning");
    createSlamWarning(this, x, y, slamRadius, slamWindup);

    // De dois em dois golpes, depois do impacto brota um anel de espinhos.
    this.slamRing = [];

    if ((this.slamCount + 1) % 2 === 0) {
      const more = FROST_BOSS_NEW;

      for (let i = 0; i < more.slamSpikeCount; i++) {
        const angle = (Math.PI * 2 * i) / more.slamSpikeCount + Math.PI / 8;

        this.slamRing.push({
          x: x + Math.cos(angle) * more.slamSpikeRadius,
          y: y + 20 + Math.sin(angle) * more.slamSpikeRadius * 0.8,
        });
      }

      this.slamRing.forEach((spot) =>
        createSlamWarning(
          this,
          spot.x,
          spot.y,
          FROST_BOSS_STATS.spikeRadius,
          slamWindup + 180 + more.slamSpikeDelay,
        ),
      );
    }

    this.time.delayedCall(slamWindup, () => this.slam());
  }

  private slam(): void {
    // Pode ter sido interrompido (transformação ou derrota).
    if (this.colossusState !== "slamWindup") {
      return;
    }

    this.finishAttack();
    this.lastSlamAt = this.time.now;
    this.slamCount += 1;

    const { x, y } = this.colossus.sprite.body;
    const { container } = this.colossus.sprite;
    const { slamRadius, slamDamage } = FROST_BOSS_STATS;

    this.tweens.killTweensOf(container);
    container.setScale(1);
    playFrostColossusMove(this.colossusSprite, "slam-hit");

    // O golpe acerta o chão no terceiro quadro da animação.
    this.time.delayedCall(180, () => {
      if (this.colossusState === "defeated") return;

      createGroundRing(this, x, y + 20, slamRadius);
      createGroundCracks(this, x + 52, y + 22, slamRadius * 0.85, 9);
      createIceChips(this, x + 52, y + 22, 10, 50);
      audio.play("slam");
      this.cameras.main.shake(180, 0.01);

      if (this.distanceToPlayer(x, y) <= slamRadius) {
        this.damagePlayer(slamDamage);
      }
    });

    // O anel de espinhos (já avisado no chão) brota um instante depois.
    const ring = this.slamRing;

    this.slamRing = [];
    ring.forEach((spot, i) =>
      this.time.delayedCall(180 + FROST_BOSS_NEW.slamSpikeDelay, () =>
        this.eruptSpike(spot.x, spot.y, i === 0),
      ),
    );
  }

  // --- Fase 1: chuva de estalactites ------------------------------------------

  /**
   * Ergue a espada e faz cair estalactites perto do herói. Cada círculo
   * enche no chão antes da ponta cair; alguns miram exatamente nele.
   */
  private startRain(): void {
    this.colossusState = "rainWindup";
    this.lastRainAt = this.time.now;

    const more = FROST_BOSS_NEW;

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.rain));
    playFrostColossusMove(this.colossusSprite, "spike-wind");
    audio.play("warning");
    this.cameras.main.shake(more.rainCount * more.rainInterval, 0.002);

    for (let i = 0; i < more.rainCount; i++) {
      this.time.delayedCall(i * more.rainInterval, () => {
        if (this.colossusState !== "rainWindup") return;

        const aimed = i % 3 === 0;
        const angle = Math.random() * Math.PI * 2;
        const reach = aimed ? 0 : Math.random() * more.rainSpread;
        const x = this.player.body.x + Math.cos(angle) * reach;
        const y = this.player.body.y + Math.sin(angle) * reach * 0.8;

        icicleFall(this, x, y, more.rainRadius, more.rainWindup, () => {
          if (this.colossusState === "defeated") return;

          audio.play("shatter");

          if (this.distanceToPlayer(x, y) <= more.rainRadius && !this.isRolling()) {
            this.damagePlayer(more.rainDamage, { x, y });
          }
        });
      });
    }

    const total = (more.rainCount - 1) * more.rainInterval + more.rainWindup + 200;

    this.time.delayedCall(more.rainWindup - 130, () => {
      if (this.colossusState === "rainWindup") playFrostColossusMove(this.colossusSprite, "spike-hit");
    });
    this.time.delayedCall(total, () => {
      if (this.colossusState === "rainWindup") this.finishAttack();
    });
  }

  // --- Fase 1: linha de espinhos de gelo -------------------------------------

  /**
   * Mira no herói e marca uma linha de círculos no chão. Depois do aviso,
   * os espinhos brotam um após o outro, do Colosso para fora.
   */
  private startSpikes(): void {
    this.colossusState = "spikeWindup";
    this.lastSpikeAt = this.time.now;

    const stats = FROST_BOSS_STATS;
    // A espada se crava no chão ao lado dele; os espinhos saem dali, na direção do herói.
    const x = this.colossus.sprite.body.x + 48;
    const y = this.colossus.sprite.body.y + 16;
    const angle = Math.atan2(this.player.body.y - y, this.player.body.x - x);

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.spikes));
    playFrostColossusMove(this.colossusSprite, "spike-wind");
    // A espada desce a tempo de bater no chão quando o primeiro espinho brota.
    this.time.delayedCall(stats.spikeWindup - 130, () => {
      if (this.colossusState === "spikeWindup") playFrostColossusMove(this.colossusSprite, "spike-hit");
    });
    this.time.delayedCall(stats.spikeWindup, () => {
      if (this.colossusState !== "spikeWindup") return;
      createGroundCracks(this, x, y, 54, 6);
      createIceChips(this, x, y, 8, 40);
      this.cameras.main.shake(140, 0.008);
    });
    audio.play("warning");

    for (let i = 0; i < stats.spikeCount; i++) {
      const distance = 28 + i * stats.spikeSpacing;
      const spikeX = x + Math.cos(angle) * distance;
      const spikeY = y + Math.sin(angle) * distance;
      const delay = stats.spikeWindup + i * stats.spikeInterval;

      createSlamWarning(this, spikeX, spikeY, stats.spikeRadius, delay);
      this.time.delayedCall(delay, () =>
        this.eruptSpike(spikeX, spikeY, i % 2 === 0),
      );
    }

    // Volta a andar quando o último espinho brota.
    const total = stats.spikeWindup + stats.spikeCount * stats.spikeInterval;

    this.time.delayedCall(total, () => {
      if (this.colossusState === "spikeWindup") {
        this.finishAttack();
      }
    });
  }

  private eruptSpike(x: number, y: number, withSound: boolean): void {
    if (this.colossusState === "defeated") {
      return;
    }

    createIceSpike(this, x, y, FROST_BOSS_STATS.spikeRadius);

    if (withSound) {
      audio.play("shatter");
    }

    if (this.distanceToPlayer(x, y) <= FROST_BOSS_STATS.spikeRadius) {
      this.damagePlayer(FROST_BOSS_STATS.spikeDamage);
    }
  }

  // --- Transformação ---------------------------------------------------------

  /** Com metade da vida, a armadura se parte e começa a segunda fase. */
  private startTransformation(): void {
    this.colossusState = "transforming";
    this.spiritPhase = true;

    const { container } = this.colossus.sprite;

    this.tweens.killTweensOf(container);
    container.setScale(1);
    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);

    this.cameras.main.shake(FROST_BOSS_STATS.transformTime, 0.004);
    playFrostColossusMove(this.colossusSprite, "roar");
    audio.play("warning");

    // Treme cada vez mais até a armadura estourar.
    this.tweens.add({
      targets: container,
      angle: { from: -4, to: 4 },
      duration: 90,
      yoyo: true,
      repeat: -1,
    });

    this.time.delayedCall(FROST_BOSS_STATS.transformTime, () =>
      this.finishTransformation(),
    );
  }

  private finishTransformation(): void {
    if (this.colossusState !== "transforming") {
      return;
    }

    const now = this.time.now;
    const { container, body } = this.colossus.sprite;

    this.tweens.killTweensOf(container);
    container.setAngle(0);

    createDeathBurst(this, body.x, body.y - 10, ICE_COLOR);
    armorShatter(this, body.x, body.y - 20);
    this.cameras.main.shake(260, 0.012);
    this.cameras.main.flash(300, 200, 240, 255);
    audio.play("shatter");
    audio.play("bossAppear");

    showFrostSpiritForm(this.colossusSprite);

    // O espírito surge crescendo.
    container.setScale(0.3);
    this.tweens.add({
      targets: container,
      scale: 1,
      duration: 400,
      ease: "Back.Out",
    });

    // Nome e barra de vida mudam com a forma.
    this.colossus.style = {
      ...this.colossus.style,
      barColor: SPIRIT_COLOR,
      barBackColor: 0x1a3a40,
      nameColor: "#bffcff",
    };
    this.colossus.nameText
      .setColor("#bffcff")
      .setText(this.t(this.getColossusName()));

    this.statusText.setText(this.t(TEXTS.bosses.colossus.transformed));

    this.colossusState = "spirit";
    this.attackEndedAt = now;
    this.lastBurstAt = now - FROST_BOSS_STATS.burstCooldown + 900;
    this.lastDashAt = now;
    this.lastNovaAt = now - FROST_BOSS_NEW.novaCooldown + 3200;
    this.lastBlinkAt = now;
  }

  // --- Fase 2: estilhaços em círculo -----------------------------------------

  private startBurst(): void {
    this.colossusState = "burstWindup";

    const { spiritGlow } = this.colossusSprite;

    // O núcleo brilha forte: aviso de que os estilhaços vêm aí.
    this.tweens.add({
      targets: spiritGlow,
      scale: 2,
      fillAlpha: 0.7,
      duration: FROST_BOSS_STATS.burstWindup / 2,
      yoyo: true,
      ease: "Sine.InOut",
    });

    this.time.delayedCall(FROST_BOSS_STATS.burstWindup, () => this.burst());
  }

  private burst(): void {
    if (this.colossusState !== "burstWindup") {
      return;
    }

    this.lastBurstAt = this.time.now;

    // Alterna entre o círculo e a espiral.
    this.spiralNext = !this.spiralNext;

    if (this.spiralNext) {
      this.spiral();
      return;
    }

    this.finishAttack();

    const stats = FROST_BOSS_STATS;
    const x = this.colossus.sprite.body.x;
    const y = this.colossus.sprite.body.y - 18;
    // Gira o círculo a cada rajada para os buracos mudarem de lugar.
    const offset = Math.random() * Math.PI;
    const count = stats.burstCount + (this.enraged ? 4 : 0);

    for (let i = 0; i < count; i++) {
      const angle = offset + (Math.PI * 2 * i) / count;

      this.fireShard(x, y, angle);
    }
  }

  private fireShard(x: number, y: number, angle: number): void {
    const stats = FROST_BOSS_STATS;

    this.fireProjectile(x, y, angle, {
      speed: stats.shardSpeed,
      damage: stats.shardDamage,
      range: stats.shardRange,
      color: ICE_COLOR,
      radius: 6,
      sprite: "frost-shard",
    });
  }

  /** Espiral: braços de estilhaços que giram enquanto ele solta tiros. */
  private spiral(): void {
    const more = FROST_BOSS_NEW;
    const base = Math.random() * Math.PI * 2;

    for (let k = 0; k < more.spiralShots; k++) {
      this.time.delayedCall(k * more.spiralInterval, () => {
        if (this.colossusState !== "burstWindup") return;

        const x = this.colossus.sprite.body.x;
        const y = this.colossus.sprite.body.y - 18;

        for (let arm = 0; arm < more.spiralArms; arm++) {
          this.fireShard(x, y, base + k * 0.32 + (Math.PI * 2 * arm) / more.spiralArms);
        }
      });
    }

    this.time.delayedCall(more.spiralShots * more.spiralInterval + 120, () => {
      if (this.colossusState === "burstWindup") this.finishAttack();
    });
  }

  // --- Fase 2: onda gélida -----------------------------------------------------

  /** O núcleo brilha e libera um anel que se expande: é só rolar por cima. */
  private startNova(): void {
    this.colossusState = "novaWindup";
    this.lastNovaAt = this.time.now;

    const more = FROST_BOSS_NEW;
    const { spiritGlow } = this.colossusSprite;

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.nova));
    audio.play("warning");

    this.tweens.add({
      targets: spiritGlow,
      scale: 2.4,
      fillAlpha: 0.8,
      duration: more.novaWindup,
      ease: "Quad.In",
      yoyo: true,
      hold: 0,
    });

    this.time.delayedCall(more.novaWindup, () => {
      if (this.colossusState !== "novaWindup") return;

      const { x, y } = this.colossus.sprite.body;
      let hit = false;

      this.cameras.main.shake(200, 0.008);
      audio.play("shatter");

      frostNovaRing(
        this,
        x,
        y + 14,
        more.novaMaxRadius,
        more.novaTime,
        (radius) => {
          if (hit || this.colossusState === "defeated") return;

          const gap = Math.abs(this.distanceToPlayer(x, y + 14) - radius);

          if (gap <= more.novaWidth / 2 + 8 && !this.isRolling()) {
            hit = true;
            this.damagePlayer(more.novaDamage, { x, y });
          }
        },
        () => {
          if (this.colossusState === "novaWindup") this.finishAttack();
        },
      );
    });
  }

  // --- Fase 2: some e reaparece atrás do herói -----------------------------------------

  private startBlink(): void {
    this.colossusState = "blinking";
    this.lastBlinkAt = this.time.now;

    const more = FROST_BOSS_NEW;
    const { spiritForm } = this.colossusSprite;
    const { body } = this.colossus.sprite;

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.blink));
    audio.play("teleport");
    snowPuff(this, body.x, body.y - 10);

    this.tweens.add({ targets: spiritForm, alpha: 0, duration: more.blinkOut });

    this.time.delayedCall(more.blinkOut, () => {
      if (this.colossusState !== "blinking") return;

      // Do outro lado do herói, longe das árvores e das paredes.
      const away = Math.atan2(this.player.body.y - body.y, this.player.body.x - body.x);
      let spot = { x: body.x, y: body.y };

      for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const x = this.player.body.x + Math.cos(away + turn) * more.blinkDistance;
        const y = this.player.body.y + Math.sin(away + turn) * more.blinkDistance;

        if (!this.hitsObstacle(x, y)) {
          spot = { x, y };
          break;
        }
      }

      this.getPhysicsBody(this.colossus.sprite).reset(spot.x, spot.y);
      this.colossus.sprite.container.setPosition(spot.x, spot.y);
      createSlamWarning(this, spot.x, spot.y, 56, more.blinkWarn);
      snowPuff(this, spot.x, spot.y - 10);

      this.time.delayedCall(more.blinkWarn - 200, () => {
        if (this.colossusState === "blinking") {
          this.tweens.add({ targets: spiritForm, alpha: 1, duration: 200 });
        }
      });

      this.time.delayedCall(more.blinkWarn, () => {
        if (this.colossusState !== "blinking") return;

        spiritForm.setAlpha(1);
        snowPuff(this, spot.x, spot.y - 10);
        this.cameras.main.shake(120, 0.006);

        // Reaparece soltando um círculo de estilhaços.
        const count = FROST_BOSS_STATS.burstCount + 2;
        const offset = Math.random() * Math.PI;

        for (let i = 0; i < count; i++) {
          this.fireShard(spot.x, spot.y - 18, offset + (Math.PI * 2 * i) / count);
        }

        this.finishAttack();
      });
    });
  }

  // --- Fase 2: investida -----------------------------------------------------

  /** Para, mostra a faixa de aviso e trava a direção da investida. */
  private startDashWindup(distance: number): void {
    this.colossusState = "dashWindup";
    this.lastDashAt = this.time.now;

    const { x, y } = this.colossus.sprite.body;
    const dx = this.player.body.x - x;
    const dy = this.player.body.y - y;
    const stats = FROST_BOSS_STATS;

    this.dashDirection = { x: dx / distance, y: dy / distance };

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);

    createChargeWarning(
      this,
      x,
      y,
      Math.atan2(dy, dx),
      (stats.dashSpeed * stats.dashDuration) / 1000 + 20,
      46,
      stats.dashWindup,
    );

    // Encolhe enquanto junta força.
    this.tweens.add({
      targets: this.colossus.sprite.container,
      scale: 0.8,
      duration: stats.dashWindup,
      ease: "Quad.In",
    });

    this.statusText.setText(this.t(TEXTS.bosses.colossus.dashing));
    audio.play("warning");

    this.time.delayedCall(stats.dashWindup, () => this.startDash());
  }

  private startDash(): void {
    if (this.colossusState !== "dashWindup") {
      return;
    }

    this.colossusState = "dashing";

    const { container, body } = this.colossus.sprite;
    const { dashSpeed, dashDuration } = FROST_BOSS_STATS;

    this.tweens.killTweensOf(container);
    container.setScale(1);

    this.getPhysicsBody(this.colossus.sprite).setVelocity(
      this.dashDirection.x * dashSpeed,
      this.dashDirection.y * dashSpeed,
    );

    createImpactEffect(this, body.x, body.y, ICE_COLOR, 8, 26);
    audio.play("teleport");

    this.time.delayedCall(dashDuration, () => this.endDash());
  }

  /** Depois da investida, o espírito fica tonto por um tempo. */
  private endDash(): void {
    if (this.colossusState !== "dashing") {
      return;
    }

    this.colossusState = "dizzy";

    const { container } = this.colossus.sprite;

    this.getPhysicsBody(this.colossus.sprite).setVelocity(0, 0);
    this.statusText.setText(this.t(TEXTS.bosses.colossus.dizzy));

    // Balança tonto.
    this.tweens.add({
      targets: container,
      angle: { from: -10, to: 10 },
      duration: 160,
      yoyo: true,
      repeat: -1,
    });

    this.time.delayedCall(FROST_BOSS_STATS.dashRecover, () => {
      if (this.colossusState !== "dizzy") {
        return;
      }

      this.tweens.killTweensOf(container);
      container.setAngle(0);
      this.finishAttack();
    });
  }

  // --- Golpes do herói -------------------------------------------------------

  protected attackSpecialTarget(): boolean {
    // Adormecido, se transformando ou derrotado: não dá para acertá-lo.
    if (
      this.colossusState === "dormant" ||
      this.colossusState === "transforming" ||
      this.colossusState === "defeated"
    ) {
      return false;
    }

    // Sumido (teletransporte): não dá para acertar.
    if (this.colossusState === "blinking") {
      return false;
    }

    const calm =
      this.colossusState === "chasing" ||
      this.colossusState === "spirit" ||
      this.colossusState === "dizzy";

    const before = this.colossus.health;

    if (this.strikeBoss(this.colossus, TEXTS.bosses.colossus)) {
      this.defeatColossus();
      return true;
    }

    // Levou o golpe: pisca de branco (se não estiver no meio de um aviso de ataque).
    if (this.colossus.health < before && calm) {
      playFrostColossusHurt(this.colossusSprite, this);
    }

    if (
      this.spiritPhase &&
      !this.enraged &&
      this.colossus.health <=
        this.colossus.maxHealth * FROST_BOSS_NEW.enrageAt
    ) {
      this.enrage();
    } else if (
      !this.spiritPhase &&
      this.colossus.health <=
        this.colossus.maxHealth * FROST_BOSS_STATS.phaseTwoAt
    ) {
      this.startTransformation();
    }

    return true;
  }

  /** Com pouca vida, o espírito enlouquece: ataques mais rápidos e rajadas maiores. */
  private enrage(): void {
    this.enraged = true;
    this.statusText.setText(this.t(TEXTS.bosses.colossus.enraged));
    this.cameras.main.shake(300, 0.008);
    audio.play("bossAppear");
    snowPuff(this, this.colossus.sprite.body.x, this.colossus.sprite.body.y - 10);
    this.colossusSprite.spiritGlow.setFillStyle(0xff9ad8, 0.45);
  }

  /** Derrotar o Espírito do Inverno liberta o terceiro Fragmento Astral. */
  private defeatColossus(): void {
    progress.questStage = "fragment3";

    const { x, y } = this.colossus.sprite.body;

    createDeathBurst(this, x, y, this.colossus.style.deathColor);
    audio.play("enemyDeath");
    audio.play("shatter");
    this.removeColossus();
    // Um pouco abaixo, para não ficar em cima do fragmento.
    this.dropPotion(x - 60, y + 60);
    this.placeColossusItem();

    revealAstralFragment(this, this.fragment, true);

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.bosses.colossus.defeated));

    saveProgress();
  }

  /** A Lâmina Glacial aparece num canto do platô até o herói pegá-la. */
  private placeColossusItem(): void {
    this.placeItem(
      "glacialBlade",
      FROST_BOSS_ITEM_POSITION.x,
      FROST_BOSS_ITEM_POSITION.y,
    );
  }

  /** Tira o chefe do mapa (ao derrotá-lo ou ao carregar um save). */
  private removeColossus(): void {
    this.colossusState = "defeated";
    audio.setDrums(false);
    this.tweens.killTweensOf(this.colossus.sprite.container);
    this.tweens.killTweensOf(this.colossusSprite.spiritGlow);
    this.disableCharacter(this.colossus.sprite);
    destroyBoss(this.colossus);
  }

  // ---------------------------------------------------------------------------
  // Terceiro Fragmento Astral
  // ---------------------------------------------------------------------------

  private updateFragment(): void {
    if (!this.fragment.visible || progress.questStage !== "fragment3") {
      return;
    }

    const distance = this.distanceToPlayer(
      PEAKS_FRAGMENT_POSITION.x,
      PEAKS_FRAGMENT_POSITION.y,
    );

    if (distance <= FRAGMENT_COLLECT_RANGE) {
      this.collectFragment();
    }
  }

  /** Pegar o terceiro fragmento abre o portal de fogo no topo do platô. */
  private collectFragment(): void {
    progress.questStage = "portal3";

    const { x, y } = this.fragment.container;

    createDeathBurst(this, x, y, 0xffe08a);
    audio.play("fragment");
    this.fragment.container.destroy();
    this.fragment.visible = false;

    this.cameras.main.flash(500, 255, 240, 200);

    openPortal(this, this.firePortal, true);
    audio.play("shrine");

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.chapter4.portalOpened));

    saveProgress();
  }
}
