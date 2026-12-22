// Salão do Tesouro: dentro do castelo da Cidadela, a batalha final.
// Só Ignis está aqui. Quando o herói chega perto do centro do salão, a cena
// da descida começa: o herói para, uma sombra enorme cresce no chão e Ignis
// desce do céu pelo buraco no teto, pousando no meio do ouro.
//
// Fase 1 (no chão): Ignis vira devagar para encarar o herói e ataca com
// - garras: golpe à frente quando o herói está perto;
// - cauda: um giro que acerta em volta, se o herói fica atrás ou do lado;
// - sopro de fogo: um cone à frente, com aviso no chão.
//
// Fase 2 (no ar, com 2/3 da vida): voa em volta do salão sem poder ser
// atingido; solta bolas de fogo onde o herói está e mergulha em linha reta.
// Depois do mergulho fica pousado um tempo: é a hora de atacar.
//
// Fase 3 (furioso, com 1/3 da vida): volta ao chão de vez, ataca mais rápido
// e quebra o chão: fendas de fogo que ficam para sempre e queimam quem pisa.
//
// O final: Ignis se desfaz, os cinco fragmentos se unem no centro do salão e
// o Fragmento Central volta a brilhar (e fica ali). Depois, a cena do final
// (EndingScene): desfecho, créditos e "continuar explorando".

import Phaser from "phaser";
import {
  HOARD_ARENA,
  HOARD_HEIGHT,
  HOARD_WIDTH,
  IGNIS_DESCENT,
  IGNIS_LANDING,
  IGNIS_NEW_ATTACKS,
  IGNIS_PHASES,
  IGNIS_STATS,
} from "../config";
import { isTouchMode } from "../ui/touchControls";
import { TEXTS, type Localized } from "../i18n/texts";
import { progress, reachedStage, saveProgress } from "../systems/progress";
import {
  createBoss,
  destroyBoss,
  drawBossHealthBar,
  type Boss,
} from "../systems/bosses";
import {
  HOARD_DOOR,
  collapseGoldPile,
  createCoinBurst,
  createHoardWorld,
  knockDownPillar,
  pulseShards,
  takeShardsForCeremony,
} from "../world/hoard";
import { fontPx } from "../systems/preferences";
import { playIgnisFall } from "../world/ignisFall";
import {
  breathJet,
  clawSlash,
  fireTrail,
  fireballBurst,
  fireballHead,
  mouthEmbers,
  stompImpact,
  stompWaveFlame,
  tailWhip,
} from "../effects/ignisEffects";
import {
  createAstralFragment,
  revealAstralFragment,
} from "../world/astralFragment";
import { playFragmentCeremony } from "../world/fragmentCeremony";
import {
  createIgnis,
  setIgnisFacing,
  setIgnisWings,
  type IgnisSprite,
} from "../characters/ignis";
import {
  createChargeWarning,
  createConeWarning,
  createDeathBurst,
  createImpactEffect,
  createShockwave,
  createSlamWarning,
} from "../effects/combatEffects";
import { audio } from "../audio/engine";
import { createCinematic, type Cinematic } from "../world/ignisIntro";
import { AREA_SCENE_KEYS, ENDING_SCENE_KEY } from "./areas";
import type { EndingSceneData } from "./EndingScene";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";

/**
 * Estados de Ignis:
 * waiting (ainda no céu) → descending (a cena da descida)
 * → fase 1/3 no chão: idle ⇄ claw / tail / breathWindup → breathing /
 *   recovering
 * → fase 2 no ar: takeoff → flying ⇄ barrage / diveWindup → diving
 *   → grounded (pousado: a brecha) → takeoff ...
 * → phaseShift (mudando para a fase 3) → defeated.
 */
type IgnisState =
  | "waiting"
  | "descending"
  | "idle"
  | "claw"
  | "tail"
  | "breathWindup"
  | "breathing"
  | "recovering"
  | "stomp"
  | "takeoff"
  | "flying"
  | "barrage"
  | "diveWindup"
  | "diving"
  | "grounded"
  | "phaseShift"
  | "defeated";

/** Fenda de fogo no chão (fase 3): fica para sempre e queima quem pisa. */
interface FloorCrack {
  x: number;
  y: number;
}

const FIRE_COLORS = [0xff6a2a, 0xffb347, 0xffe0a0, 0xff4a2a];
/** Distância do centro do corpo até a boca (onde o fogo sai). */
const HEAD_OFFSET = 140;
/** Profundidade de Ignis no ar (por cima de tudo, menos o HUD). */
const FLYING_DEPTH = 2500;
/** Tamanho do Fragmento Central (em relação a um fragmento comum). */
const CENTRAL_FRAGMENT_SCALE = 2.4;

export class HoardScene extends AreaScene {
  protected readonly areaId = "hoard";
  protected readonly worldWidth = HOARD_WIDTH;
  protected readonly worldHeight = HOARD_HEIGHT;
  protected readonly areaName = TEXTS.places.hoard;
  protected readonly musicTrack = "citadel";

  private ignisSprite!: IgnisSprite;
  private ignis!: Boss;
  private ignisState: IgnisState = "waiting";
  private cinematic?: Cinematic;
  /** Velocidade atual de caminhada (com peso: acelera e freia devagar). */
  private ignisWalk = 0;
  /** A cena de chegada completa só passa uma vez por sessão. */
  private static introSeen = false;
  private phase: 1 | 2 | 3 = 1;
  /** Para onde Ignis olha (radianos; 0 = direita). */
  private facing = Math.PI / 2;
  private lastClawAt = 0;
  private lastTailAt = 0;
  private lastBreathAt = 0;
  private breathEndsAt = 0;
  private lastFireParticleAt = 0;

  /** Fase 2: posição na volta pelo salão (radianos). */
  private flyAngle = 0;
  private flyShadow?: Phaser.GameObjects.Ellipse;
  private nextFlyAttackAt = 0;
  /** Ordem dos ataques no ar: bolas de fogo, mergulho, chuva de fogo, mergulho. */
  private flyOrder: Array<"barrage" | "dive" | "rain" | "strafe"> = [
    "barrage",
    "strafe",
    "dive",
    "rain",
    "strafe",
    "dive",
  ];
  private flyOrderIndex = 0;
  private groundedUntil = 0;

  /** Ataques novos: pisada, combo e chuva de fogo (Etapa 3b). */
  private lastStompAt = 0;
  private lastComboAt = 0;
  private comboQueue: Array<"tail" | "breath"> = [];
  private comboActive = false;
  private rainStep = 0;
  /** Durante o fogo cuspido do alto, ele vira a cabeça para o herói. */
  private strafeAim = false;
  /** Pilares caídos (muros baixos que protegem do fogo). */
  private fallenPillars: Phaser.Geom.Rectangle[] = [];
  private nextGoldAt = 0;
  private goldCollapsed = 0;
  private speech?: Phaser.GameObjects.Text;

  /** Fase 3: fendas de fogo no chão. */
  private cracks: FloorCrack[] = [];
  private nextCrackAt = 0;

  constructor() {
    super(AREA_SCENE_KEYS.hoard);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const obstacles = createHoardWorld(this);

    this.fallenPillars = [];
    this.comboQueue = [];
    this.comboActive = false;
    this.goldCollapsed = 0;

    this.cracks = [];

    // Porta (embaixo): volta para o pátio da Cidadela.
    this.addExit({ ...HOARD_DOOR, target: "citadelGate", isOpen: () => true });

    return obstacles;
  }

  protected createActors(): void {
    // Só Ignis: nenhum outro inimigo dentro do castelo.
    this.ignisSprite = createIgnis(this, IGNIS_LANDING.x, IGNIS_LANDING.y);

    this.ignis = createBoss(this, this.ignisSprite, IGNIS_STATS, {
      // Ignis é enorme: a barra fica fixa embaixo da tela.
      screenBar: true,
      barWidth: 520,
      barOffsetY: 0,
      nameOffsetY: 0,
      nameColor: "#ffb070",
      barColor: 0xd8402a,
      barBackColor: 0x3a0e0a,
      impactColor: 0xffd0a0,
      damageTextColor: "#ffe0c0",
      deathColor: 0xff7a2a,
    });

    this.ignisState = "waiting";
    this.phase = 1;
    this.flyShadow = undefined;
    this.facing = Math.PI / 2;
    setIgnisFacing(this.ignisSprite, this.facing);

    // Ainda está no céu: invisível e sem corpo físico até pousar.
    this.ignisSprite.container.setVisible(false);
    this.getPhysicsBody(this.ignisSprite).enable = false;
  }

  protected setupAreaPhysics(): void {
    // O herói não atravessa Ignis.
    this.physics.add.collider(this.player.body, this.ignis.sprite.body);
  }

  /** Ignis já derrotado: o salão fica em paz, com o Fragmento Central. */
  protected restoreAreaState(): void {
    if (reachedStage("complete")) {
      this.removeIgnis();
      takeShardsForCeremony(this);
      this.placeCentralFragment(false);
    }
  }

  protected applyAreaLanguage(): void {
    if (this.ignisState !== "defeated") {
      this.ignis.nameText.setText(this.t(TEXTS.bosses.ignis.name));
    }
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Chão do tesouro: pedra com moedas espalhadas. */
  protected surfaceAt(): GroundSurface {
    return "gold";
  }

  protected updateArea(): void {
    this.updateIgnis();
    this.updateCracks();
  }

  // ---------------------------------------------------------------------------
  // A descida de Ignis
  // ---------------------------------------------------------------------------

  /** Cinemática: barras, falas, o teto estremece e Ignis desce. */
  private startDescent(): void {
    this.ignisState = "descending";
    this.playerFrozen = true;

    const { x, y } = IGNIS_LANDING;
    const camera = this.cameras.main;
    const intro = TEXTS.bosses.ignis.intro;

    // Na primeira vez a cena é completa; depois (ao tentar de novo) é curta.
    const short = HoardScene.introSeen;
    HoardScene.introSeen = true;

    const cinematic = createCinematic(this);
    this.cinematic = cinematic;

    camera.stopFollow();
    camera.pan(x, y + 60, 700, "Sine.easeInOut");
    cinematic.barsIn();
    this.statusText.setText(this.t(TEXTS.bosses.ignis.descending));
    audio.play("roar");
    camera.shake(900, 0.003);

    const say = (
      who: "speaker" | "hero",
      line: "line1" | "line2" | "line3" | "line4",
      ms: number,
    ): void => {
      cinematic.say(
        this.t(intro[who]),
        this.t(intro[line]),
        who === "speaker" ? "#ffb070" : "#bfe6ff",
        ms,
      );
    };

    let delay = 800;

    if (!short) {
      this.time.delayedCall(delay, () => say("speaker", "line1", 3200));
      delay += 3600;
      this.time.delayedCall(delay, () => say("hero", "line2", 2600));
      delay += 3000;
    }

    this.time.delayedCall(delay, () => this.dropIgnis(short));
  }

  /** O teto racha, a sombra cresce e Ignis cai no centro do salão. */
  private dropIgnis(short: boolean): void {
    const { x, y } = IGNIS_LANDING;
    const { shadowTime, flightTime } = IGNIS_DESCENT;
    const camera = this.cameras.main;
    const { container } = this.ignisSprite;
    const intro = TEXTS.bosses.ignis.intro;

    audio.play("roar");
    camera.shake(shadowTime + flightTime, 0.005);

    if (!short) {
      this.cinematic?.say(
        this.t(intro.speaker),
        this.t(intro.line3),
        "#ffb070",
        shadowTime + flightTime - 300,
      );
    }

    // Pedaços do teto caem em volta do centro enquanto a sombra cresce.
    this.cinematic?.fallingDebris(x, y, shadowTime + flightTime);

    // A sombra cresce no chão: algo enorme está chegando.
    const shadow = this.add
      .ellipse(x, y + 10, 260, 120, 0x000000, 0)
      .setScale(0.2)
      .setDepth(y - 10);

    this.tweens.add({
      targets: shadow,
      scale: 1,
      fillAlpha: 0.5,
      duration: shadowTime + flightTime,
      ease: "Quad.In",
    });

    // Ignis desce do céu: começa grande e alto, com as asas abertas.
    this.time.delayedCall(shadowTime, () => {
      this.spreadWings(true);
      container
        .setVisible(true)
        .setPosition(x, y - 420)
        .setScale(2.2)
        .setAlpha(0.2);

      this.tweens.add({
        targets: container,
        y,
        scale: 1,
        alpha: 1,
        duration: flightTime,
        ease: "Quad.In",
        onComplete: () => {
          shadow.destroy();
          this.land();
        },
      });
    });
  }

  /** O pouso: impacto, moedas voando, e a batalha começa. */
  private land(): void {
    const { x, y } = IGNIS_LANDING;
    const now = this.time.now;
    const camera = this.cameras.main;

    this.spreadWings(false);
    this.ignisSprite.container.setDepth(y + 60);

    const body = this.getPhysicsBody(this.ignisSprite);

    body.enable = true;
    body.reset(x, y);

    createShockwave(this, x, y, 230);
    createCoinBurst(this, x, y, 50, 280);
    camera.shake(500, 0.012);
    audio.play("slam");
    audio.play("explosion");
    audio.play("roar");

    this.ignis.nameText.setText(this.t(TEXTS.bosses.ignis.name));

    // Depois do impacto: última fala, título do chefe e só então a luta.
    const cinematic = this.cinematic;
    const long = !!cinematic && cinematic.hasSpoken();
    const intro = TEXTS.bosses.ignis.intro;

    if (cinematic && long) {
      cinematic.say(
        this.t(intro.speaker),
        this.t(intro.line4),
        "#ffb070",
        2400,
      );
    }

    cinematic?.title(this.t(TEXTS.bosses.ignis.name), long ? 2600 : 1400);

    this.time.delayedCall(long ? 3000 : 1600, () => {
      cinematic?.barsOut();
      this.cinematic = undefined;
      this.beginFight(now);
    });
  }

  /** A luta começa: o herói se move e Ignis passa a atacar. */
  private beginFight(landedAt: number): void {
    const camera = this.cameras.main;

    this.startBossFight(this.ignis);
    this.statusText.setText(this.t(TEXTS.bosses.ignis.landed));
    audio.setDrums(true);

    // A câmera volta a seguir o herói, e o herói pode se mexer.
    camera.startFollow(this.player.body, true, 0.08, 0.08);
    this.playerFrozen = false;

    const now = this.time.now;

    this.ignisState = "idle";
    this.lastClawAt = now;
    this.lastTailAt = now;
    this.lastBreathAt = now - IGNIS_STATS.breathCooldown + 1500;
    this.lastStompAt = now - IGNIS_NEW_ATTACKS.stompCooldown + 4000;
    void landedAt;

    this.time.delayedCall(900, () =>
      this.ignisSay(TEXTS.bosses.ignis.phaseLines.phase1),
    );
  }

  /** Tira o corpo de qualquer pose de ataque (recuo, agachado, cauda curva). */
  private resetIgnisPose(): void {
    const { rig, fx } = this.ignisSprite;

    this.tweens.killTweensOf(fx);
    rig.setPosition(0, 0);
    fx.tailBend = 0;
    fx.coil = 0;
    fx.flare = 0;
  }

  /** Abre as asas (batendo) para voar ou dobra para ficar no chão. */
  private spreadWings(spread: boolean): void {
    const wings = this.ignisSprite.wingsSpread;

    this.tweens.killTweensOf(wings);
    wings.setScale(1);
    setIgnisWings(this.ignisSprite, spread);
    // (as asas abertas batem sozinhas, quadro a quadro, em characters/ignis.ts)
  }

  // ---------------------------------------------------------------------------
  // Ignis: comum a todas as fases
  // ---------------------------------------------------------------------------

  /** Ângulo de Ignis (voando) até o herói. */
  private angleFromAir(): number {
    const { container } = this.ignisSprite;

    return Math.atan2(
      this.player.body.y - container.y,
      this.player.body.x - container.x,
    );
  }

  private angleToPlayer(): number {
    const { x, y } = this.ignis.sprite.body;

    return Math.atan2(this.player.body.y - y, this.player.body.x - x);
  }

  /** Diferença (0 a π) entre para onde ele olha e onde o herói está. */
  private angleOffPlayer(): number {
    return Math.abs(Phaser.Math.Angle.Wrap(this.angleToPlayer() - this.facing));
  }

  /** Vira devagar na direção do herói (velocidade turnSpeed). */
  private turnTowardPlayer(factor = 1): void {
    const maxStep =
      (IGNIS_STATS.turnSpeed * factor * this.game.loop.delta) / 1000;

    this.facing = Phaser.Math.Angle.RotateTo(
      this.facing,
      this.angleToPlayer(),
      maxStep,
    );
    setIgnisFacing(this.ignisSprite, this.facing);
  }

  /** Onde fica a boca (de onde sai o fogo). */
  private headPosition(): { x: number; y: number } {
    const { x, y } = this.ignis.sprite.body;

    return {
      x: x + Math.cos(this.facing) * HEAD_OFFSET,
      y: y + Math.sin(this.facing) * HEAD_OFFSET,
    };
  }

  /** Tempo de espera entre ataques (menor na fase 3, furioso). */
  private cooldown(base: number): number {
    return this.phase === 3 ? base * IGNIS_PHASES.enragedFactor : base;
  }

  private updateIgnis(): void {
    switch (this.ignisState) {
      case "waiting":
        if (
          progress.questStage === "ignis" &&
          this.distanceToPlayer(IGNIS_LANDING.x, IGNIS_LANDING.y) <=
            IGNIS_STATS.triggerRange
        ) {
          this.startDescent();
        }
        return;

      case "descending":
      case "defeated":
        return;

      case "idle":
        this.updateGroundIdle();
        break;

      case "breathing":
        this.brake();
        this.updateBreath();
        break;

      case "flying":
      case "barrage":
        this.updateFlight();
        break;

      case "diving":
        this.updateDive();
        break;

      case "grounded":
        this.getPhysicsBody(this.ignis.sprite).setVelocity(0, 0);

        if (this.time.now >= this.groundedUntil) {
          this.startTakeoff();
        }
        break;

      case "recovering":
        // No meio de um combo ele ainda se vira para o herói entre os golpes.
        if (this.comboActive) {
          this.turnTowardPlayer(2);
        }

        this.brake();
        break;

      case "claw":
      case "tail":
      case "stomp":
      case "breathWindup":
      case "phaseShift":
        this.brake();
        break;

      case "takeoff":
      case "diveWindup":
        break;
    }

    drawBossHealthBar(this.ignis);
  }

  // ---------------------------------------------------------------------------
  // Fases 1 e 3: no chão
  // ---------------------------------------------------------------------------

  private updateGroundIdle(): void {
    const stats = IGNIS_STATS;
    const now = this.time.now;
    const speed =
      this.phase === 3 ? stats.speed * IGNIS_PHASES.enragedSpeed : stats.speed;
    // Ele é pesado: primeiro gira o corpo para o herói (parado, só ajeitando
    // as patas) e só então caminha para onde está olhando, acelerando e
    // freando aos poucos. Nada de deslizar de lado.
    this.turnTowardPlayer(this.phase === 3 ? 1.15 : 0.95);

    const off = this.angleOffPlayer();
    const distance = this.distanceToPlayer(
      this.ignis.sprite.body.x,
      this.ignis.sprite.body.y,
    );
    const aligned = Phaser.Math.Clamp(1 - (off - 0.35) / 0.8, 0, 1);
    const wantsToWalk =
      distance > stats.stopDistance && distance < stats.sightRange;
    const target = wantsToWalk ? speed * 1.35 * aligned : 0;
    const rate = target > this.ignisWalk ? 0.06 : 0.12;

    this.ignisWalk += (target - this.ignisWalk) * rate;

    const walker = this.getPhysicsBody(this.ignis.sprite);

    walker.setVelocity(
      Math.cos(this.facing) * this.ignisWalk,
      Math.sin(this.facing) * this.ignisWalk,
    );
    this.syncCharacter(this.ignis.sprite, 60);

    const extra = IGNIS_NEW_ATTACKS;

    if (
      this.phase === 3 &&
      distance <= extra.comboRange &&
      off <= 0.6 &&
      now - this.lastComboAt >= extra.comboCooldown
    ) {
      this.startCombo();
    } else if (
      distance <= stats.tailRange &&
      off > 1.9 &&
      now - this.lastTailAt >= this.cooldown(stats.tailCooldown)
    ) {
      this.startTail();
    } else if (
      distance <= stats.clawRange &&
      off <= stats.clawArc &&
      now - this.lastClawAt >= this.cooldown(stats.clawCooldown)
    ) {
      this.startClaw();
    } else if (
      distance >= extra.stompMinRange &&
      distance <= extra.stompMaxRange &&
      off <= 0.6 &&
      now - this.lastStompAt >= this.cooldown(extra.stompCooldown)
    ) {
      this.startStomp();
    } else if (
      distance >= stats.breathMinRange &&
      distance <= stats.breathRange &&
      off <= 0.5 &&
      now - this.lastBreathAt >= this.cooldown(stats.breathCooldown)
    ) {
      this.startBreath();
    }
  }

  /** Freia aos poucos (em vez de parar de uma vez) e mantém o desenho junto. */
  private brake(): void {
    this.ignisWalk *= 0.88;

    if (this.ignisWalk < 1) {
      this.ignisWalk = 0;
    }

    this.getPhysicsBody(this.ignis.sprite).setVelocity(
      Math.cos(this.facing) * this.ignisWalk,
      Math.sin(this.facing) * this.ignisWalk,
    );
    this.syncCharacter(this.ignis.sprite, 60);
  }

  /** Fica parado um pouco depois de atacar (a brecha) e volta a agir. */
  private recover(): void {
    this.ignisState = "recovering";

    // Combo: o próximo golpe sai logo, sem a brecha de sempre.
    const next = this.comboQueue.shift();

    if (next) {
      this.time.delayedCall(IGNIS_NEW_ATTACKS.comboGap, () => {
        if (this.ignisState !== "recovering") {
          return;
        }

        if (next === "tail") {
          this.startTail();
        } else {
          this.startBreath();
        }
      });
      return;
    }

    // Fim do combo: ele fica exausto bastante tempo (a hora de atacar).
    let delay = this.cooldown(IGNIS_STATS.recover);

    if (this.comboActive) {
      this.comboActive = false;
      delay = IGNIS_NEW_ATTACKS.comboPause;
      this.statusText.setText(this.t(TEXTS.bosses.ignis.comboEnd));
    }

    this.time.delayedCall(delay, () => {
      if (this.ignisState === "recovering") {
        this.ignisState = "idle";
      }
    });
  }

  // --- Pisada (fase 1 e 3) --------------------------------------------------------

  private startStomp(): void {
    this.ignisState = "stomp";

    const extra = IGNIS_NEW_ATTACKS;
    const { rig, fx } = this.ignisSprite;
    const windup = this.cooldown(extra.stompWindup);
    const { x, y } = this.ignis.sprite.body;

    this.statusText.setText(this.t(TEXTS.bosses.ignis.stomp));
    audio.play("warning");
    createSlamWarning(this, x, y, 110, windup);

    // Levanta o corpo (encolhe para trás) e depois desce de uma vez.
    this.tweens.add({
      targets: rig,
      x: -Math.cos(this.facing) * 14,
      y: -Math.sin(this.facing) * 14,
      duration: windup,
      ease: "Quad.In",
    });
    this.tweens.add({
      targets: fx,
      coil: 1,
      flare: 0.6,
      duration: windup,
      ease: "Quad.In",
    });

    this.time.delayedCall(windup, () => this.stomp());
  }

  private stomp(): void {
    if (this.ignisState !== "stomp") {
      return;
    }

    const extra = IGNIS_NEW_ATTACKS;
    const { rig, fx } = this.ignisSprite;
    const { x, y } = this.ignis.sprite.body;

    this.lastStompAt = this.time.now;
    this.tweens.killTweensOf(rig);
    this.tweens.killTweensOf(fx);
    rig.setPosition(0, 0);
    fx.coil = -1;
    this.tweens.add({
      targets: fx,
      coil: 0,
      flare: 0,
      duration: 420,
      ease: "Quad.Out",
    });

    audio.play("slam");
    this.cameras.main.shake(260, 0.009);
    createCoinBurst(this, x, y, 20, 150);
    stompImpact(this, x, y);

    // A onda: um anel que cresce a partir dele. Só machuca quem está nele
    // (rolar na hora certa deixa passar).
    const ring = this.add
      .circle(x, y, 20)
      .setStrokeStyle(8, 0xffc070, 0.95)
      .setDepth(y + 80);
    const inner = this.add
      .circle(x, y, 20)
      .setStrokeStyle(3, 0xfff0c0, 0.8)
      .setDepth(y + 81);
    const state = { r: 20 };

    this.tweens.add({
      targets: state,
      r: extra.stompRingMax,
      duration: extra.stompRingTime,
      ease: "Sine.Out",
      onUpdate: () => {
        ring.setRadius(state.r);
        inner.setRadius(Math.max(4, state.r - 12));
        ring.setAlpha(1 - state.r / (extra.stompRingMax * 1.25));

        if (Math.random() < 0.7) {
          stompWaveFlame(this, x, y, state.r);
        }

        if (this.ignisState === "defeated") {
          return;
        }

        const distance = this.distanceToPlayer(x, y);

        if (Math.abs(distance - state.r) <= extra.stompRingWidth) {
          this.damagePlayer(extra.stompDamage);
        }
      },
      onComplete: () => {
        ring.destroy();
        inner.destroy();
      },
    });

    this.recover();
  }

  // --- Combo (fase 3) ---------------------------------------------------------------

  private startCombo(): void {
    this.lastComboAt = this.time.now;
    this.comboActive = true;
    this.comboQueue = ["tail", "breath"];
    this.statusText.setText(this.t(TEXTS.bosses.ignis.combo));
    this.startClaw();
  }

  // --- Garras ------------------------------------------------------------------

  private startClaw(): void {
    this.ignisState = "claw";

    const windup = this.cooldown(IGNIS_STATS.clawWindup);

    // Recua e se agacha antes do golpe (o aviso).
    const { rig, fx } = this.ignisSprite;

    this.tweens.add({
      targets: rig,
      x: -Math.cos(this.facing) * 22,
      y: -Math.sin(this.facing) * 22,
      duration: windup,
      ease: "Quad.In",
    });
    this.tweens.add({
      targets: fx,
      coil: 1,
      duration: windup,
      ease: "Quad.In",
    });

    this.time.delayedCall(windup, () => this.claw());
  }

  private claw(): void {
    if (this.ignisState !== "claw") {
      return;
    }

    const stats = IGNIS_STATS;
    const { x, y } = this.ignis.sprite.body;
    const dirX = Math.cos(this.facing);
    const dirY = Math.sin(this.facing);

    this.lastClawAt = this.time.now;
    this.tweens.killTweensOf(this.ignisSprite.rig);
    this.tweens.killTweensOf(this.ignisSprite.fx);
    this.ignisSprite.rig.setScale(1);

    // O golpe: o corpo se joga para frente e depois volta ao lugar.
    this.tweens.add({
      targets: this.ignisSprite.rig,
      x: dirX * 40,
      y: dirY * 40,
      duration: 110,
      ease: "Quad.Out",
      yoyo: true,
      hold: 60,
      onComplete: () => this.ignisSprite.rig.setPosition(0, 0),
    });
    this.ignisSprite.fx.coil = -1;
    this.tweens.add({
      targets: this.ignisSprite.fx,
      coil: 0,
      duration: 380,
      ease: "Quad.Out",
    });

    clawSlash(this, x, y, dirX, dirY);
    audio.play("swing");
    this.cameras.main.shake(100, 0.004);

    if (
      this.distanceToPlayer(x, y) <= stats.clawRange + 20 &&
      this.angleOffPlayer() <= stats.clawArc
    ) {
      this.damagePlayer(stats.clawDamage);
    }

    this.recover();
  }

  // --- Cauda ---------------------------------------------------------------------

  private startTail(): void {
    this.ignisState = "tail";

    const { rig, fx } = this.ignisSprite;
    const windup = this.cooldown(IGNIS_STATS.tailWindup);
    const dirX = Math.cos(this.facing);
    const dirY = Math.sin(this.facing);

    this.statusText.setText(this.t(TEXTS.bosses.ignis.tail));
    audio.play("warning");

    // Aviso: agacha, recua e curva a cauda para o lado, torcendo o corpo.
    this.tweens.add({
      targets: rig,
      rotation: this.facing - 0.6,
      x: -dirX * 24,
      y: -dirY * 24,
      duration: windup,
      ease: "Quad.In",
      onComplete: () => {
        if (this.ignisState !== "tail") {
          return;
        }

        this.tailSweep();

        // O giro: o corpo avança no meio da volta e a cauda chicoteia atrás.
        this.tweens.add({
          targets: rig,
          rotation: this.facing - 0.6 + Math.PI * 2,
          duration: 420,
          ease: "Quad.Out",
          onComplete: () => {
            setIgnisFacing(this.ignisSprite, this.facing);

            if (this.ignisState === "tail") {
              this.recover();
            }
          },
        });
        this.tweens.add({
          targets: rig,
          x: dirX * 36,
          y: dirY * 36,
          duration: 200,
          ease: "Quad.Out",
          yoyo: true,
          onComplete: () => rig.setPosition(0, 0),
        });
        this.tweens.add({
          targets: fx,
          tailBend: -1.4,
          coil: -1,
          flare: 1,
          duration: 160,
        });
        this.tweens.add({
          targets: fx,
          tailBend: 0,
          coil: 0,
          flare: 0,
          delay: 260,
          duration: 420,
          ease: "Sine.InOut",
        });
      },
    });
    this.tweens.add({
      targets: fx,
      tailBend: 1.1,
      coil: 1,
      duration: windup,
      ease: "Quad.In",
    });
  }

  private tailSweep(): void {
    const stats = IGNIS_STATS;
    const { x, y } = this.ignis.sprite.body;

    this.lastTailAt = this.time.now;

    createShockwave(this, x, y, stats.tailRadius);
    createCoinBurst(this, x, y, 16, stats.tailRadius);
    tailWhip(this, x, y, stats.tailRadius, this.facing);
    audio.play("slam");

    if (this.distanceToPlayer(x, y) <= stats.tailRadius) {
      this.damagePlayer(stats.tailDamage);
    }
  }

  // --- Sopro de fogo -------------------------------------------------------------

  /** Trava a direção, mostra o cone no chão e enche a boca de fogo. */
  private startBreath(): void {
    this.ignisState = "breathWindup";

    const stats = IGNIS_STATS;
    const head = this.headPosition();
    const windup = this.cooldown(stats.breathWindup);

    createConeWarning(
      this,
      head.x,
      head.y,
      this.facing,
      stats.breathRange,
      stats.breathArc,
      windup,
    );

    this.statusText.setText(this.t(TEXTS.bosses.ignis.breath));
    audio.play("warning");
    this.mouthSparks(windup);

    this.tweens.add({
      targets: this.ignisSprite.mouthGlow,
      scale: 2.2,
      fillAlpha: 0.9,
      duration: windup,
      ease: "Quad.In",
    });

    // Antes de soprar ele para, se agacha e puxa o pescoço para trás.
    const { rig, fx } = this.ignisSprite;

    this.tweens.add({
      targets: rig,
      x: -Math.cos(this.facing) * 16,
      y: -Math.sin(this.facing) * 16,
      duration: windup,
      ease: "Sine.InOut",
    });
    this.tweens.add({
      targets: fx,
      coil: 1,
      duration: windup,
      ease: "Sine.InOut",
    });

    this.time.delayedCall(windup, () => {
      if (this.ignisState !== "breathWindup") {
        return;
      }

      this.ignisState = "breathing";
      this.breathEndsAt = this.time.now + stats.breathTime;

      // O sopro: o pescoço se estica para frente junto com o fogo.
      this.tweens.killTweensOf(this.ignisSprite.rig);
      this.tweens.add({
        targets: this.ignisSprite.rig,
        x: Math.cos(this.facing) * 14,
        y: Math.sin(this.facing) * 14,
        duration: 180,
        ease: "Quad.Out",
      });
      this.tweens.killTweensOf(this.ignisSprite.fx);
      this.tweens.add({
        targets: this.ignisSprite.fx,
        coil: -0.8,
        duration: 180,
      });
      audio.play("flame");
      audio.play("explosion");
    });
  }

  /** Enquanto sopra: solta chamas no cone e queima quem estiver nele. */
  private updateBreath(): void {
    const stats = IGNIS_STATS;
    const now = this.time.now;
    const head = this.headPosition();

    if (now >= this.breathEndsAt) {
      this.lastBreathAt = now;
      this.resetMouth();
      // Volta à postura normal devagar.
      this.tweens.killTweensOf(this.ignisSprite.rig);
      this.tweens.add({
        targets: this.ignisSprite.rig,
        x: 0,
        y: 0,
        duration: 450,
        ease: "Sine.InOut",
      });
      this.tweens.killTweensOf(this.ignisSprite.fx);
      this.tweens.add({
        targets: this.ignisSprite.fx,
        coil: 0,
        duration: 450,
        ease: "Sine.InOut",
      });
      this.recover();
      return;
    }

    if (now - this.lastFireParticleAt >= 35) {
      this.lastFireParticleAt = now;
      this.spawnFireParticle(head.x, head.y);
    }

    // Herói dentro do cone: queima (o damagePlayer espera a invencibilidade).
    const dx = this.player.body.x - head.x;
    const dy = this.player.body.y - head.y;
    const angle = Math.atan2(dy, dx);

    if (
      Math.hypot(dx, dy) <= stats.breathRange &&
      Math.abs(Phaser.Math.Angle.Wrap(angle - this.facing)) <=
        stats.breathArc &&
      !this.fireBlocked(head.x, head.y)
    ) {
      this.damagePlayer(stats.breathDamage);
    }
  }

  /** Um pilar caído entre a boca e o herói segura o fogo. */
  private fireBlocked(fromX: number, fromY: number): boolean {
    const line = new Phaser.Geom.Line(
      fromX,
      fromY,
      this.player.body.x,
      this.player.body.y,
    );

    return this.fallenPillars.some((rect) =>
      Phaser.Geom.Intersects.LineToRectangle(line, rect),
    );
  }

  /** Brasas saindo da boca enquanto ele junta fogo (no lugar de uma bola de luz). */
  private mouthSparks(ms: number): void {
    this.time.addEvent({
      delay: 60,
      repeat: Math.floor(ms / 60),
      callback: () => {
        if (this.ignisState === "defeated") {
          return;
        }

        const { tx, ty } = this.ignisSprite.mouthGlow.getWorldTransformMatrix();

        mouthEmbers(this, tx, ty, FLYING_DEPTH - 3);
      },
    });
  }

  private resetMouth(): void {
    const { mouthGlow } = this.ignisSprite;

    this.tweens.killTweensOf(mouthGlow);
    mouthGlow.setScale(1).setFillStyle(0xffa040, 0);
  }

  /** Uma bola de fogo que sai da boca e se espalha pelo cone. */
  private spawnFireParticle(x: number, y: number): void {
    const stats = IGNIS_STATS;

    breathJet(this, x, y, this.facing, stats.breathArc, stats.breathRange);
  }

  // ---------------------------------------------------------------------------
  // Fase 2: no ar
  // ---------------------------------------------------------------------------

  /** Ponto da volta pelo salão para um ângulo da volta. */
  private flightPoint(angle: number): { x: number; y: number } {
    return {
      x: HOARD_ARENA.x + Math.cos(angle) * IGNIS_PHASES.flyRadiusX,
      y: HOARD_ARENA.y + Math.sin(angle) * IGNIS_PHASES.flyRadiusY,
    };
  }

  /** Levanta voo até a volta pelo salão (não pode ser atingido no ar). */
  private startTakeoff(): void {
    this.ignisState = "takeoff";

    const phases = IGNIS_PHASES;
    const { container } = this.ignisSprite;
    const { x, y } = this.ignis.sprite.body;

    this.tweens.killTweensOf(this.ignisSprite.rig);
    this.resetIgnisPose();
    this.ignisSprite.rig.setScale(1);
    this.resetMouth();

    // Começa a volta no ponto mais perto de onde ele está.
    this.flyAngle = Math.atan2(
      (y - HOARD_ARENA.y) / phases.flyRadiusY,
      (x - HOARD_ARENA.x) / phases.flyRadiusX,
    );

    const target = this.flightPoint(this.flyAngle);
    const body = this.getPhysicsBody(this.ignisSprite);

    body.setVelocity(0, 0);
    body.enable = false;

    this.spreadWings(true);
    container.setDepth(FLYING_DEPTH);
    audio.play("roar");
    createShockwave(this, x, y, 160);
    createCoinBurst(this, x, y, 24, 200);

    // Sombra no chão, embaixo dele, enquanto voa.
    this.flyShadow = this.add
      .ellipse(x, y + 20, 220, 100, 0x000000, 0.35)
      .setDepth(5);

    this.tweens.add({
      targets: container,
      x: target.x,
      y: target.y,
      scale: phases.flyScale,
      duration: phases.takeoffTime,
      ease: "Sine.InOut",
      onComplete: () => {
        if (this.ignisState !== "takeoff") {
          return;
        }

        this.ignisState = "flying";
        this.nextFlyAttackAt = this.time.now + phases.attackDelay;
      },
    });
  }

  /** Dá a volta pelo salão olhando para a frente e decide os ataques. */
  private updateFlight(): void {
    const phases = IGNIS_PHASES;
    const delta = this.game.loop.delta / 1000;

    this.flyAngle += phases.flySpeed * delta;

    const point = this.flightPoint(this.flyAngle);

    this.moveInAir(point.x, point.y);

    if (this.strafeAim) {
      // Cuspindo fogo: continua voando em volta, mas vira o corpo para o herói.
      const target = this.angleFromAir();
      const diff = Phaser.Math.Angle.Wrap(target - this.facing);
      const step = 2.4 * delta;

      this.facing += Phaser.Math.Clamp(diff, -step, step);
    } else {
      // Olha na direção em que voa (tangente da volta).
      const next = this.flightPoint(this.flyAngle + 0.05);

      this.facing = Math.atan2(next.y - point.y, next.x - point.x);
    }

    setIgnisFacing(this.ignisSprite, this.facing);

    if (this.ignisState !== "flying" || this.time.now < this.nextFlyAttackAt) {
      return;
    }

    const attack = this.flyOrder[this.flyOrderIndex % this.flyOrder.length];

    this.flyOrderIndex += 1;

    if (attack === "barrage") {
      this.startBarrage();
    } else if (attack === "rain") {
      this.startRain();
    } else if (attack === "strafe") {
      this.startStrafe();
    } else {
      this.startDiveWindup();
    }
  }

  /** Move o desenho no ar (e a sombra no chão junto). */
  private moveInAir(x: number, y: number): void {
    this.ignisSprite.container.setPosition(x, y);
    this.flyShadow?.setPosition(x, y + 20);
  }

  // --- Bolas de fogo -------------------------------------------------------------

  private startBarrage(): void {
    this.ignisState = "barrage";

    const phases = IGNIS_PHASES;

    this.statusText.setText(this.t(TEXTS.bosses.ignis.barrage));
    audio.play("warning");

    for (let i = 0; i < phases.barrageCount; i++) {
      this.time.delayedCall(i * phases.barrageInterval, () =>
        this.markFireball(),
      );
    }

    // Volta a só voar depois da última bola de fogo.
    const total =
      (phases.barrageCount - 1) * phases.barrageInterval + phases.barrageWindup;

    this.time.delayedCall(total, () => {
      if (this.ignisState === "barrage") {
        this.ignisState = "flying";
        this.nextFlyAttackAt = this.time.now + phases.attackDelay;
      }
    });
  }

  /** Marca o chão onde o herói está; a bola de fogo cai lá depois do aviso. */
  private markFireball(): void {
    if (this.ignisState !== "barrage") {
      return;
    }

    const phases = IGNIS_PHASES;
    const { x, y } = this.player.body;

    this.dropFireball(
      x,
      y,
      phases.fireballRadius,
      phases.barrageWindup,
      phases.fireballDamage,
    );
  }

  /** Voando, ele cospe uma rajada de fogo no herói enquanto dá a volta. */
  private startStrafe(): void {
    this.ignisState = "barrage";

    const extra = IGNIS_NEW_ATTACKS;

    this.statusText.setText(this.t(TEXTS.bosses.ignis.strafe));
    audio.play("warning");

    // Aviso: vira para o herói, puxa o pescoço para trás e enche a boca de fogo.
    const { mouthGlow, fx } = this.ignisSprite;

    this.strafeAim = true;
    this.mouthSparks(700);
    mouthGlow.setFillStyle(0xffa040, 0).setScale(1);
    this.tweens.add({
      targets: mouthGlow,
      scale: 2.2,
      fillAlpha: 0.9,
      duration: 700,
      ease: "Quad.In",
    });
    this.tweens.add({
      targets: fx,
      coil: 1,
      duration: 700,
      ease: "Sine.InOut",
    });
    this.time.delayedCall(700, () => {
      this.tweens.killTweensOf(fx);
      this.tweens.add({
        targets: fx,
        coil: -0.6,
        duration: 200,
        ease: "Quad.Out",
      });
    });

    for (let i = 0; i < extra.strafeShots; i++) {
      this.time.delayedCall(700 + i * extra.strafeInterval, () => {
        if (
          this.ignisState === "barrage" &&
          Math.abs(Phaser.Math.Angle.Wrap(this.angleFromAir() - this.facing)) <
            0.35
        ) {
          this.spitFire();
        }
      });
    }

    const total = 700 + extra.strafeShots * extra.strafeInterval + 600;

    this.time.delayedCall(total, () => {
      this.strafeAim = false;
      this.resetMouth();
      this.tweens.killTweensOf(this.ignisSprite.fx);
      this.tweens.add({
        targets: this.ignisSprite.fx,
        coil: 0,
        duration: 450,
        ease: "Sine.InOut",
      });

      if (this.ignisState === "barrage") {
        this.ignisState = "flying";
        this.nextFlyAttackAt = this.time.now + IGNIS_PHASES.attackDelay;
      }
    });
  }

  /** Uma bola de fogo veloz que sai da boca em direção ao herói. */
  private spitFire(): void {
    const extra = IGNIS_NEW_ATTACKS;
    const { container } = this.ignisSprite;
    // O fogo sai da boca, na direção para onde a cabeça aponta (que mira o herói).
    const x =
      container.x + Math.cos(this.facing) * HEAD_OFFSET * IGNIS_PHASES.flyScale;
    const y =
      container.y + Math.sin(this.facing) * HEAD_OFFSET * IGNIS_PHASES.flyScale;
    const angle = this.facing;
    void extra.strafeSpread;
    const reach = 900;
    const shot = fireballHead(this, x, y, FLYING_DEPTH - 1, 0.8);

    audio.play("flame");

    // Coice do pescoço a cada cuspida e chamas na boca.
    this.ignisSprite.fx.coil = -1;
    this.tweens.add({
      targets: this.ignisSprite.fx,
      coil: -0.5,
      duration: 150,
      ease: "Quad.Out",
    });

    for (let i = 0; i < 3; i++) {
      this.spawnFireParticle(x, y);
    }

    this.tweens.add({
      targets: shot,
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      duration: (reach / extra.strafeSpeed) * 1000,
      ease: "Linear",
      onUpdate: () => {
        fireTrail(this, shot.x, shot.y, FLYING_DEPTH - 2, 0.9);

        if (
          this.ignisState !== "defeated" &&
          this.distanceToPlayer(shot.x, shot.y) <= extra.strafeRadius
        ) {
          fireballBurst(this, shot.x, shot.y, 40);
          shot.destroy();
          this.damagePlayer(extra.strafeDamage);
        }
      },
      onComplete: () => shot.destroy(),
    });
  }

  /** Chuva de fogo: bolas por todo o salão, deixando um espaço seguro. */
  private startRain(): void {
    this.ignisState = "barrage";

    const extra = IGNIS_NEW_ATTACKS;

    this.statusText.setText(this.t(TEXTS.bosses.ignis.rain));
    audio.play("warning");

    const points: Array<{ x: number; y: number }> = [];

    // Os primeiros caem em cima do herói (obriga a se mexer); o resto cobre o salão.
    for (
      let i = 0;
      i < extra.rainCount * 8 && points.length < extra.rainCount;
      i++
    ) {
      const aimed = points.length < 5;
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Math.sqrt(Phaser.Math.FloatBetween(0, 1)) * 0.92;
      const point = aimed
        ? {
            x: this.player.body.x + Phaser.Math.FloatBetween(-130, 130),
            y: this.player.body.y + Phaser.Math.FloatBetween(-110, 110),
          }
        : {
            x: HOARD_ARENA.x + Math.cos(angle) * HOARD_ARENA.rx * distance,
            y: HOARD_ARENA.y + Math.sin(angle) * HOARD_ARENA.ry * distance,
          };

      if (
        points.every(
          (other) =>
            Phaser.Math.Distance.Between(point.x, point.y, other.x, other.y) >
            70,
        )
      ) {
        points.push(point);
      }
    }

    points.forEach((point, index) => {
      this.time.delayedCall(index * extra.rainInterval, () => {
        if (this.ignisState === "barrage") {
          this.dropFireball(
            point.x,
            point.y,
            extra.rainRadius,
            extra.rainWindup,
            extra.rainDamage,
          );
        }
      });
    });

    const total = points.length * extra.rainInterval + extra.rainWindup;

    this.time.delayedCall(total, () => {
      if (this.ignisState === "barrage") {
        this.ignisState = "flying";
        this.nextFlyAttackAt = this.time.now + IGNIS_PHASES.attackDelay;
      }
    });
  }

  /** Marca o chão num ponto; a bola de fogo cai lá depois do aviso. */
  private dropFireball(
    x: number,
    y: number,
    radius: number,
    windup: number,
    damage: number,
  ): void {
    createSlamWarning(this, x, y, radius, windup);

    // A bola de fogo cai do alto nos últimos instantes do aviso.
    const fireball = fireballHead(this, x, y - 420, FLYING_DEPTH - 1).setAlpha(0);

    this.tweens.add({
      targets: fireball,
      y,
      alpha: 1,
      delay: windup - 160,
      duration: 160,
      ease: "Quad.In",
      onUpdate: () => fireTrail(this, fireball.x, fireball.y, FLYING_DEPTH - 2),
      onComplete: () => {
        fireball.destroy();

        if (this.ignisState === "defeated") {
          return;
        }

        fireballBurst(this, x, y, radius);
        createShockwave(this, x, y, radius);
        audio.play("slam");

        if (this.distanceToPlayer(x, y) <= radius) {
          this.damagePlayer(damage);
        }
      },
    });
  }

  // --- Mergulho --------------------------------------------------------------------

  /** Para no ar, mira no herói e marca o caminho do mergulho no chão. */
  private startDiveWindup(): void {
    this.ignisState = "diveWindup";

    const phases = IGNIS_PHASES;
    const { x, y } = this.ignisSprite.container;
    const angle = Math.atan2(this.player.body.y - y, this.player.body.x - x);

    this.facing = angle;
    setIgnisFacing(this.ignisSprite, angle);

    // O fim do mergulho fica sempre dentro do salão.
    const end = {
      x: Phaser.Math.Clamp(
        x + Math.cos(angle) * phases.diveLength,
        150,
        HOARD_WIDTH - 150,
      ),
      y: Phaser.Math.Clamp(
        y + Math.sin(angle) * phases.diveLength,
        150,
        HOARD_HEIGHT - 150,
      ),
    };
    const length = Phaser.Math.Distance.Between(x, y, end.x, end.y);

    createChargeWarning(this, x, y, angle, length, 110, phases.diveWindup);
    this.statusText.setText(this.t(TEXTS.bosses.ignis.dive));
    audio.play("warning");

    this.time.delayedCall(phases.diveWindup, () => this.dive(end));
  }

  private dive(end: { x: number; y: number }): void {
    if (this.ignisState !== "diveWindup") {
      return;
    }

    this.ignisState = "diving";

    const { container } = this.ignisSprite;

    audio.play("roar");

    // Desce enquanto avança: termina no chão, no fim do caminho.
    this.tweens.add({
      targets: container,
      x: end.x,
      y: end.y,
      scale: 1,
      duration: IGNIS_PHASES.diveTime,
      ease: "Quad.In",
      onUpdate: () =>
        this.flyShadow?.setPosition(container.x, container.y + 20),
      onComplete: () => this.landAfterDive(),
    });
  }

  /** Durante o mergulho: encostar no herói machuca. */
  private updateDive(): void {
    const { x, y } = this.ignisSprite.container;

    if (this.distanceToPlayer(x, y) <= IGNIS_PHASES.diveHitRange) {
      this.damagePlayer(IGNIS_PHASES.diveDamage);
    }
  }

  /** Pousa no fim do mergulho e fica um tempo no chão: a brecha. */
  private landAfterDive(): void {
    if (this.ignisState !== "diving") {
      return;
    }

    const { x: landX, y: landY } = this.ignisSprite.container;
    const lying = knockDownPillar(
      this,
      landX,
      landY,
      IGNIS_NEW_ATTACKS.pillarFallRange,
    );

    if (lying) {
      this.fallenPillars.push(lying);
      this.time.delayedCall(700, () =>
        this.statusText.setText(this.t(TEXTS.bosses.ignis.pillarFell)),
      );
    }

    this.landHere();
    this.ignisState = "grounded";
    this.groundedUntil = this.time.now + IGNIS_PHASES.groundedTime;
    this.statusText.setText(this.t(TEXTS.bosses.ignis.grounded));
  }

  /** Coloca Ignis no chão onde o desenho está (corpo físico de volta). */
  private landHere(): void {
    const { container } = this.ignisSprite;
    const { x, y } = container;
    const body = this.getPhysicsBody(this.ignisSprite);

    this.tweens.killTweensOf(container);
    container.setScale(1).setDepth(y + 60);
    this.spreadWings(false);
    this.flyShadow?.destroy();
    this.flyShadow = undefined;

    body.enable = true;
    body.reset(x, y);

    createShockwave(this, x, y, 180);
    createCoinBurst(this, x, y, 30, 220);
    audio.play("slam");
    this.cameras.main.shake(250, 0.008);
  }

  // ---------------------------------------------------------------------------
  // Fase 3: furioso, o chão se quebra
  // ---------------------------------------------------------------------------

  private startPhase3(): void {
    this.phase = 3;
    this.ignisState = "phaseShift";
    this.resetMouth();

    // Se ainda estava no ar (não deveria, mas por garantia), pousa.
    if (this.flyShadow) {
      this.landHere();
    }

    this.cameras.main.flash(500, 255, 60, 30);
    this.cameras.main.shake(700, 0.01);
    audio.play("roar");
    audio.play("explosion");
    this.statusText.setText(this.t(TEXTS.bosses.ignis.enraged));
    this.time.delayedCall(1300, () =>
      this.ignisSay(TEXTS.bosses.ignis.phaseLines.phase3),
    );

    // Olhos e brilho da boca vermelhos de raiva por um instante.
    this.ignisSprite.mouthGlow.setFillStyle(0xff3a1a, 0.6).setScale(1.6);

    this.time.delayedCall(1200, () => {
      if (this.ignisState !== "phaseShift") {
        return;
      }

      this.resetMouth();
      this.ignisState = "idle";
      this.nextCrackAt = this.time.now + 800;
      this.nextGoldAt = this.time.now + 3500;
      this.lastComboAt = this.time.now - IGNIS_NEW_ATTACKS.comboCooldown + 3000;
    });
  }

  /** Fase 3: de tempos em tempos o chão racha; e as fendas queimam. */
  private updateCracks(): void {
    // Depois da vitória, o fogo das fendas se apaga.
    if (this.ignisState === "defeated") {
      return;
    }

    const { x, y } = this.player.body;

    if (this.isOnCrack(x, y)) {
      this.burnPlayer(IGNIS_PHASES.crackDamage, TEXTS.bosses.ignis.cracks);
    }

    if (
      this.phase === 3 &&
      this.ignisState !== "phaseShift" &&
      this.goldCollapsed < IGNIS_NEW_ATTACKS.goldCollapseMax &&
      this.time.now >= this.nextGoldAt
    ) {
      this.nextGoldAt = this.time.now + IGNIS_NEW_ATTACKS.goldCollapseInterval;

      if (collapseGoldPile(this)) {
        this.goldCollapsed += 1;
        audio.play("explosion");
        this.statusText.setText(this.t(TEXTS.bosses.ignis.goldCollapse));
      }
    }

    if (
      this.phase !== 3 ||
      this.ignisState === "phaseShift" ||
      this.time.now < this.nextCrackAt
    ) {
      return;
    }

    this.nextCrackAt = this.time.now + IGNIS_PHASES.crackInterval;
    this.breakFloor();
  }

  private isOnCrack(x: number, y: number): boolean {
    return this.cracks.some(
      (crack) =>
        Phaser.Math.Distance.Between(x, y, crack.x, crack.y) <=
        IGNIS_PHASES.crackRadius,
    );
  }

  /** Marca alguns pontos (um deles onde o herói está) e o chão se abre lá. */
  private breakFloor(): void {
    const phases = IGNIS_PHASES;
    const free = phases.maxCracks - this.cracks.length;

    if (free <= 0) {
      return;
    }

    const points = [{ x: this.player.body.x, y: this.player.body.y }];

    while (points.length < Math.min(phases.crackCount, free)) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Phaser.Math.FloatBetween(0.2, 0.9);

      points.push({
        x: HOARD_ARENA.x + Math.cos(angle) * HOARD_ARENA.rx * distance,
        y: HOARD_ARENA.y + Math.sin(angle) * HOARD_ARENA.ry * distance,
      });
    }

    audio.play("warning");

    for (const point of points) {
      createSlamWarning(
        this,
        point.x,
        point.y,
        phases.crackRadius,
        phases.crackWindup,
      );

      this.time.delayedCall(phases.crackWindup, () => {
        if (this.ignisState === "defeated") {
          return;
        }

        this.openCrack(point.x, point.y);
      });
    }
  }

  /** Abre uma fenda de fogo no chão (fica para sempre). */
  private openCrack(x: number, y: number): void {
    const radius = IGNIS_PHASES.crackRadius;
    const crack = this.add.container(x, y).setDepth(4);

    // Buraco escuro com lava lá embaixo e rachaduras em volta.
    const cracksAround = this.add.graphics();

    cracksAround.lineStyle(3, 0x0e0a08, 0.9);

    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 + Phaser.Math.FloatBetween(-0.3, 0.3);

      cracksAround.lineBetween(
        Math.cos(angle) * radius * 0.8,
        Math.sin(angle) * radius * 0.5,
        Math.cos(angle) * radius * 1.4,
        Math.sin(angle) * radius * 0.9,
      );
    }

    const lava = this.add.ellipse(
      0,
      2,
      radius * 1.4,
      radius * 0.8,
      0xff5a1f,
      0.9,
    );

    crack.add([
      cracksAround,
      this.add.ellipse(0, 0, radius * 2, radius * 1.2, 0x0e0a08),
      lava,
      this.add.ellipse(0, 2, radius * 0.7, radius * 0.4, 0xffc15a, 0.8),
    ]);

    this.tweens.add({
      targets: lava,
      alpha: { from: 0.6, to: 1 },
      duration: 500,
      yoyo: true,
      repeat: -1,
    });

    this.cracks.push({ x, y });

    createImpactEffect(this, x, y, 0xff7a2a, 10, radius);
    createCoinBurst(this, x, y, 10, radius * 1.5);
    audio.play("slam");
    this.cameras.main.shake(150, 0.006);
  }

  // ---------------------------------------------------------------------------
  // Golpes do herói
  // ---------------------------------------------------------------------------

  protected attackSpecialTarget(): boolean {
    if (
      this.ignisState === "waiting" ||
      this.ignisState === "descending" ||
      this.ignisState === "defeated"
    ) {
      return false;
    }

    // No ar (fase 2): não dá para acertá-lo.
    if (
      this.ignisState === "takeoff" ||
      this.ignisState === "flying" ||
      this.ignisState === "barrage" ||
      this.ignisState === "diveWindup" ||
      this.ignisState === "diving"
    ) {
      this.statusText.setText(this.t(TEXTS.bosses.ignis.airborne));
      return true;
    }

    if (this.strikeBoss(this.ignis, TEXTS.bosses.ignis)) {
      this.defeatIgnis();
      return true;
    }

    pulseShards(this, 1 - this.ignis.health / this.ignis.maxHealth);
    this.checkPhaseChange();

    return true;
  }

  /** Fala curta de Ignis numa faixa sobre o jogo (sem pausar a luta). */
  private ignisSay(line: Localized): void {
    this.speech?.destroy();

    const text = this.add
      .text(
        this.scale.width / 2,
        64,
        `${this.t(TEXTS.bosses.ignis.intro.speaker)}\n${this.t(line)}`,
        {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(17),
          color: "#ffb070",
          align: "center",
          stroke: "#000000",
          strokeThickness: 5,
          wordWrap: { width: Math.min(720, this.scale.width - 80) },
        },
      )
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(3400)
      .setAlpha(0);

    this.speech = text;
    this.tweens.add({ targets: text, alpha: 1, duration: 300 });
    this.tweens.add({
      targets: text,
      alpha: 0,
      delay: 3600,
      duration: 600,
      onComplete: () => {
        text.destroy();

        if (this.speech === text) {
          this.speech = undefined;
        }
      },
    });
  }

  /** Muda de fase quando a vida passa dos limites (2/3 e 1/3). */
  private checkPhaseChange(): void {
    const fraction = this.ignis.health / this.ignis.maxHealth;

    if (this.phase === 1 && fraction <= IGNIS_PHASES.phase2At) {
      this.phase = 2;
      this.statusText.setText(this.t(TEXTS.bosses.ignis.takeoff));
      this.ignisSay(TEXTS.bosses.ignis.phaseLines.phase2);
      this.startTakeoff();
    } else if (this.phase === 2 && fraction <= IGNIS_PHASES.phase3At) {
      this.startPhase3();
    }
  }

  /**
   * Ignis derrotado: ele se desfaz em explosões, os cinco fragmentos se unem
   * no centro do salão, o Fragmento Central volta a brilhar e o final começa.
   */
  private defeatIgnis(): void {
    progress.questStage = "complete";
    saveProgress();

    if (this.bossFightPotions === 0) {
      this.unlockAchievement("noPotions");
    }

    this.checkProgressAchievements();

    // A partir daqui é uma cena: o herói fica parado e nada mais machuca.
    this.ignisState = "defeated";
    this.playerFrozen = true;
    this.hideBossUi();
    audio.setDrums(false);
    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.bosses.ignis.defeated));

    const camera = this.cameras.main;

    // A queda: a luz dos fragmentos o atravessa e ele vira brasa e cinza.
    camera.stopFollow();
    playIgnisFall(this, this.ignisSprite, {
      roof: IGNIS_LANDING,
      say: () => this.ignisSay(TEXTS.bosses.ignis.lastWords),
      onGone: () => {
        this.removeIgnis();
        camera.pan(
          IGNIS_LANDING.x,
          IGNIS_LANDING.y + 40,
          700,
          "Sine.easeInOut",
        );
        this.time.delayedCall(900, () => this.startFragmentFinale());
      },
    });
  }

  /** Depois que Ignis some, os cinco fragmentos se unem onde ele caiu. */
  private startFragmentFinale(): void {
    // Os cristais do chão são os que voam: eles saem de onde estavam.
    const from = takeShardsForCeremony(this);

    playFragmentCeremony(
      this,
      IGNIS_LANDING.x,
      IGNIS_LANDING.y,
      IGNIS_LANDING,
      () => {
        this.placeCentralFragment(true);
        audio.play("fragment");
        audio.play("victory");
        this.cameras.main.flash(1200, 255, 245, 210);

        this.time.delayedCall(3000, () => this.startEnding());
      },
      { skipLabel: this.t(isTouchMode() ? TEXTS.touch.tapToSkip : TEXTS.hints.skipCutscene), from },
    );
  }

  /** O Fragmento Central, grande e brilhante, no centro do salão. */
  private placeCentralFragment(animate: boolean): void {
    const fragment = createAstralFragment(
      this,
      IGNIS_LANDING.x,
      IGNIS_LANDING.y - 10,
    );

    revealAstralFragment(this, fragment, false);

    if (!animate) {
      fragment.container.setScale(CENTRAL_FRAGMENT_SCALE);
      return;
    }

    fragment.container.setScale(0);
    this.tweens.add({
      targets: fragment.container,
      scale: CENTRAL_FRAGMENT_SCALE,
      duration: 1200,
      ease: "Back.Out",
    });
  }

  /** Abre a cena do final por cima do salão (que fica pausado). */
  private startEnding(): void {
    const data: EndingSceneData = {
      areaKey: this.scene.key,
      musicTrack: this.musicTrack,
    };

    // Ao voltar do final, o herói pode andar de novo (e a câmera o segue).
    this.playerFrozen = false;
    this.cameras.main.startFollow(this.player.body, true, 0.08, 0.08);
    this.scene.launch(ENDING_SCENE_KEY, data);
    this.scene.pause();
  }

  /** Esconde a barra e o nome de Ignis (antes de ele se desfazer). */
  private hideBossUi(): void {
    this.ignis.healthBar.setVisible(false);
    this.ignis.nameText.setVisible(false);
  }

  /** Tira Ignis do salão (ao derrotá-lo ou ao carregar um save). */
  private removeIgnis(): void {
    this.ignisState = "defeated";
    audio.setDrums(false);
    this.tweens.killTweensOf(this.ignisSprite.container);
    this.tweens.killTweensOf(this.ignisSprite.rig);
    this.resetIgnisPose();
    this.tweens.killTweensOf(this.ignisSprite.wingsSpread);
    this.tweens.killTweensOf(this.ignisSprite.mouthGlow);
    this.flyShadow?.destroy();
    this.flyShadow = undefined;
    this.disableCharacter(this.ignis.sprite);
    destroyBoss(this.ignis);
  }
}
