// Cemitério de Dragões: Capítulo 5.
// Chega-se aqui pela trilha a oeste da vila, depois que o Ancião rompe o
// Selo Astral. Missão: atravessar o cemitério até a arena, a oeste, derrotar
// o Cavaleiro Dracônico e pegar o quinto Fragmento Astral, o que abre um
// portal de luz na arena de volta à vila (Capítulo 6 começa com o Ancião).
//
// Está escuro: o herói enxerga só ao redor de si e das tochas que acende
// (E). Cada tocha acesa clareia um pouco o cemitério inteiro; com todas
// acesas, a escuridão quase some. As tochas ficam acesas enquanto o jogo
// estiver aberto. De tempos em tempos, a sombra de Ignis cruza o céu, com
// um rugido distante.
//
// Espectros flutuam pelo cemitério: no escuro são intangíveis (os golpes
// atravessam); só na luz de uma tocha acesa podem ser atingidos. A luz do
// herói não conta: é preciso atraí-los para perto das tochas.
//
// O Cavaleiro Dracônico é um duelo (a arena se ilumina quando ele desperta):
// - combo de 3 golpes à frente, com aviso curto; depois fica parado: brecha;
// - guarda: golpeá-lo nessa hora faz ele aparar e contra-atacar;
// - salto: se o herói se afasta, ele salta até onde o herói está.
// Com metade da vida fica furioso: avisos mais curtos.

import { isWorldAtPeace } from "../systems/peace";
import type { HeroAmbience } from "../world/heroGrounding";
import Phaser from "phaser";
import {
  ARENA_LIGHT_RADIUS,
  DRAGON_KNIGHT_ITEM_POSITION,
  DRAGON_KNIGHT_POSITION,
  DRAGON_KNIGHT_STATS,
  FRAGMENT_COLLECT_RANGE,
  GRAVEYARD_ARENA,
  GRAVEYARD_FRAGMENT_POSITION,
  GRAVEYARD_HEIGHT,
  GRAVEYARD_HOME_PORTAL_POSITION,
  GRAVEYARD_SHRINE_POSITION,
  GRAVEYARD_SPECTRE_SPAWNS,
  GRAVEYARD_TORCHES,
  GRAVEYARD_WIDTH,
  SPECTRE_REVEAL_FACTOR,
  TORCH_STATS,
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
import { createGraveyardWorld } from "../world/graveyard";
import { createDarkness, type Darkness } from "../world/darkness";
import { createTorch, lightTorch, type Torch } from "../world/torch";
import {
  scheduleIgnisShadow,
  type IgnisShadowSchedule,
} from "../world/ignisShadow";
import { createPortal, openPortal, type AstralPortal } from "../world/portal";
import { isInEllipse } from "../world/geometry";
import {
  createAstralFragment,
  revealAstralFragment,
  type AstralFragment,
} from "../world/astralFragment";
import {
  createDragonKnight,
  playDragonKnightAnim,
  playDragonKnightHurt,
  setDragonKnightAwake,
  setDragonKnightPose,
  setDragonKnightRage,
  spawnDragonKnightEmber,
  swingDragonKnightSword,
  tickDragonKnightArms,
  type DragonKnightPose,
  type DragonKnightSprite,
} from "../characters/dragonKnight";
import {
  createConeWarning,
  createDeathBurst,
  createImpactEffect,
  createShockwave,
  createSlamWarning,
  createSlashEffect,
} from "../effects/combatEffects";
import { audio } from "../audio/engine";
import { AREA_SCENE_KEYS } from "./areas";
import { createDaylight } from "../world/daylight";
import { AreaScene } from "./AreaScene";
import type { GroundSurface } from "../world/footsteps";

/**
 * Quanta escuridão cobre o mapa (0 = nenhuma, 1 = preto total): com
 * nenhuma tocha acesa e com todas acesas. Entre os dois, cada tocha
 * acesa clareia um pouco.
 */
const DARKNESS_NO_TORCHES = 0.78;
const DARKNESS_ALL_TORCHES = 0.3;
/** Quanto a escuridão muda por segundo (a transição é suave). */
const DARKNESS_FADE_SPEED = 0.5;
/** Raio da luz em volta do herói. */
const HERO_LIGHT_RADIUS = 160;

/**
 * Estados do Cavaleiro Dracônico:
 * dormant (esperando) → stalking (anda até o herói)
 * ⇄ combo (sequência de golpes) / guard (aparando) / leaping (saltando)
 * / spinning (giro da espada, a partir da fase 2)
 * / recovering (parado depois de atacar: a brecha) → defeated.
 */
type KnightState =
  | "dormant"
  | "stalking"
  | "combo"
  | "guard"
  | "leaping"
  | "spinning"
  | "recovering"
  | "defeated";

const KNIGHT_COLOR = 0xff4a3a;

export class GraveyardScene extends AreaScene {
  protected readonly areaId = "graveyard";
  protected readonly worldWidth = GRAVEYARD_WIDTH;
  protected readonly worldHeight = GRAVEYARD_HEIGHT;
  protected readonly areaName = TEXTS.places.graveyard;
  protected readonly musicTrack = "graveyard";

  private sign!: Phaser.GameObjects.Text;
  private darkness!: Darkness;
  private torches: Torch[] = [];
  /**
   * Índices das tochas já acesas. Fica fora do create(): assim as tochas
   * continuam acesas ao voltar do checkpoint (até recarregar a página).
   */
  private readonly litTorches = new Set<number>();
  private ignisShadow!: IgnisShadowSchedule;
  private shadowHintShown = false;
  private homePortal!: AstralPortal;
  /** true quando a arena está iluminada (duelo começou ou já acabou). */
  private arenaLit = false;
  private fragment!: AstralFragment;

  private knightSprite!: DragonKnightSprite;
  private knight!: Boss;
  private knightState: KnightState = "dormant";
  private enraged = false;
  /** Fase 2 (66% da vida): chama espectros e libera o giro. */
  private phase2 = false;
  /** Anéis e runas da arena (mudam de cor na fúria). */
  private arenaGlow: Phaser.GameObjects.Ellipse[] = [];
  /** Espectros chamados pelo Cavaleiro durante a luta. */
  private summoned: Enemy[] = [];
  private lastSpinAt = 0;
  private nextEmberAt = 0;
  private nextDustAt = 0;
  /** Para onde o Cavaleiro olha (radianos; 0 = direita). */
  private knightFacing = 0;
  private comboIndex = 0;
  private lastComboAt = 0;
  private lastGuardAt = 0;
  private lastLeapAt = 0;

  constructor() {
    super(AREA_SCENE_KEYS.graveyard);
  }

  // ---------------------------------------------------------------------------
  // Criação
  // ---------------------------------------------------------------------------

  protected createWorld(): Phaser.GameObjects.Rectangle[] {
    const { obstacles, sign, arenaGlow } = createGraveyardWorld(this);

    this.sign = sign;
    this.arenaGlow = arenaGlow;
    this.shadowHintShown = false;
    this.arenaLit = false;
    createDaylight(this, 0x988ca0);
    // Depois que Ignis é derrotado, a sombra dele não passa mais.
    this.ignisShadow = scheduleIgnisShadow(this, () => !reachedStage("complete"));

    this.addShrine(
      GRAVEYARD_SHRINE_POSITION.x,
      GRAVEYARD_SHRINE_POSITION.y,
      "graveyardShrine",
    );

    this.torches = GRAVEYARD_TORCHES.map(({ x, y }, index) => {
      const torch = createTorch(this, x, y);

      if (this.litTorches.has(index)) {
        lightTorch(this, torch, false);
      }

      return torch;
    });

    this.fragment = createAstralFragment(
      this,
      GRAVEYARD_FRAGMENT_POSITION.x,
      GRAVEYARD_FRAGMENT_POSITION.y,
    );

    this.darkness = createDarkness(this, this.getTargetDarkness());

    // Portal de luz na arena: volta para a vila depois do fragmento.
    const home = GRAVEYARD_HOME_PORTAL_POSITION;

    this.homePortal = createPortal(this, home.x, home.y);

    this.addExit({
      x: home.x - 40,
      y: home.y - 30,
      width: 80,
      height: 60,
      target: "villagePortal",
      isOpen: () => reachedStage("return2"),
    });

    // Borda leste: volta para a trilha a oeste da Floresta.
    this.addExit({
      x: GRAVEYARD_WIDTH - 40,
      y: 620,
      width: 40,
      height: 160,
      target: "forestWest",
      isOpen: () => true,
    });

    return obstacles;
  }

  protected createActors(): void {
    // Em paz, os espíritos inquietos enfim descansaram.
    const spawns = isWorldAtPeace() ? [] : GRAVEYARD_SPECTRE_SPAWNS;
    const spectres = spawns.map(({ x, y }) =>
      spawnEnemy(this, "spectre", x, y),
    );

    this.enemies.push(...spectres);

    this.knightSprite = createDragonKnight(
      this,
      DRAGON_KNIGHT_POSITION.x,
      DRAGON_KNIGHT_POSITION.y,
    );

    this.knight = createBoss(this, this.knightSprite, DRAGON_KNIGHT_STATS, {
      barWidth: 110,
      barOffsetY: 128,
      nameOffsetY: 146,
      nameColor: "#ff9a8a",
      barColor: 0xd83a3a,
      barBackColor: 0x3a1414,
      impactColor: 0xffd0c8,
      damageTextColor: "#ffe0d8",
      deathColor: KNIGHT_COLOR,
    });

    this.knightState = "dormant";
    this.enraged = false;
    this.phase2 = false;
    this.summoned = [];
    // Olhando para a entrada da arena (leste).
    this.knightFacing = 0;
    setDragonKnightPose(this.knightSprite, this.knightFacing, "idle");
  }

  protected setupAreaPhysics(): void {
    // O herói não atravessa o Cavaleiro.
    this.physics.add.collider(this.player.body, this.knight.sprite.body);
  }

  /** Deixa o cemitério igual ao progresso salvo. */
  protected restoreAreaState(): void {
    if (!reachedStage("fragment5")) {
      return;
    }

    // Cavaleiro já derrotado: a arena fica iluminada e o item no chão.
    this.removeKnight();
    this.lightArena();
    this.placeKnightItem();

    if (progress.questStage === "fragment5") {
      revealAstralFragment(this, this.fragment, false);
    } else {
      // Fragmento já recuperado: o portal de luz está aberto.
      openPortal(this, this.homePortal, false);
    }
  }

  /** Espectros só ficam tangíveis na luz de uma tocha acesa. */
  protected isRevealed(x: number, y: number): boolean {
    const range = TORCH_STATS.lightRadius * SPECTRE_REVEAL_FACTOR;

    // Na arena iluminada pelo duelo, os espectros chamados pelo chefe são tangíveis.
    if (this.arenaLit && isInEllipse(x, y, GRAVEYARD_ARENA)) {
      return true;
    }

    return this.torches.some(
      (torch) =>
        torch.lit && Phaser.Math.Distance.Between(x, y, torch.x, torch.y) <= range,
    );
  }

  protected onAreaEntered(): void {
    // Atravessar o selo cumpre o objetivo "seguir a trilha a oeste".
    if (progress.questStage === "passage") {
      progress.questStage = "knight";
      saveProgress();
    }
  }

  protected applyAreaLanguage(): void {
    this.sign.setText(this.t(TEXTS.places.graveyard));

    if (this.knightState !== "defeated") {
      this.knight.nameText.setText(this.t(TEXTS.bosses.dragonKnight.name));
    }
  }

  // ---------------------------------------------------------------------------
  // A cada quadro
  // ---------------------------------------------------------------------------

  /** Terra seca do cemitério. */
  protected heroAmbience(): HeroAmbience {
    // Cemitério frio e escuro; só as tochas acesas aquecem o herói.
    return {
      tint: 0x9c9cc0,
      groundColor: () => [70, 70, 90],
      lights: () =>
        this.torches
          .filter((torch) => torch.lit)
          .map((torch) => ({
            x: torch.x,
            y: torch.y - 18,
            color: 0xffa04a,
            radius: 150,
          })),
    };
  }

  protected surfaceAt(): GroundSurface {
    return "dirt";
  }

  protected updateArea(): void {
    this.updateTorches();
    this.updateIgnisShadow();
    this.updateKnight();
    this.updateFragment();
    this.updateDarkness();
  }

  // ---------------------------------------------------------------------------
  // Tochas e escuridão
  // ---------------------------------------------------------------------------

  /** Mostra "E • Acender tocha" perto de uma tocha apagada e acende com E. */
  private updateTorches(): void {
    const index = this.torches.findIndex(
      (torch) =>
        !torch.lit &&
        this.distanceToPlayer(torch.x, torch.y) <= TORCH_STATS.lightRange,
    );

    if (index < 0) {
      this.hideInteractionHint();
      return;
    }

    const torch = this.torches[index];

    this.showInteractionHint(
      this.t(TEXTS.chapter5.lightTorch),
      torch.x,
      torch.y - 52,
    );

    if (this.justPressedInteract()) {
      this.hideInteractionHint();
      this.lightTorchAt(index);

      const allLit = this.litTorches.size === this.torches.length;

      this.statusText.setText(
        this.t(
          allLit ? TEXTS.chapter5.allTorchesLit : TEXTS.chapter5.torchLit,
        ),
      );
    }
  }

  /** Acende a tocha de índice `index` (com som; a última toca um sino). */
  private lightTorchAt(index: number): void {
    const torch = this.torches[index];

    if (torch.lit) {
      return;
    }

    lightTorch(this, torch, true);
    this.litTorches.add(index);
    audio.play("flame");

    if (this.litTorches.size === this.torches.length) {
      audio.play("shrine");
      this.unlockAchievement("torchbearer");
    }
  }

  /** Ilumina a arena: acende as tochas dela e abre uma luz grande no centro. */
  private lightArena(): void {
    this.arenaLit = true;

    this.torches.forEach((torch, index) => {
      if (isInEllipse(torch.x, torch.y, GRAVEYARD_ARENA, 60)) {
        this.lightTorchAt(index);
      }
    });
  }

  /** Escuridão que o mapa deve ter com as tochas acesas agora. */
  private getTargetDarkness(): number {
    const litFraction = this.litTorches.size / GRAVEYARD_TORCHES.length;

    const darkness = Phaser.Math.Linear(
      DARKNESS_NO_TORCHES,
      DARKNESS_ALL_TORCHES,
      litFraction,
    );

    // Em paz, o cemitério é só um lugar quieto ao entardecer.
    return isWorldAtPeace() ? darkness * 0.35 : darkness;
  }

  private updateDarkness(): void {
    const { x, y } = this.player.body;

    // Clareia (ou escurece) aos poucos até a escuridão certa.
    const step = (DARKNESS_FADE_SPEED * this.game.loop.delta) / 1000;
    const target = this.getTargetDarkness();
    const current = this.darkness.alpha;

    this.darkness.alpha =
      current > target
        ? Math.max(target, current - step)
        : Math.min(target, current + step);

    const arena = GRAVEYARD_ARENA;

    this.darkness.update([
      { x, y, radius: HERO_LIGHT_RADIUS },
      ...this.torches
        .filter((torch) => torch.lit)
        .map((torch) => ({
          x: torch.x,
          y: torch.y,
          radius: TORCH_STATS.lightRadius,
        })),
      ...(this.knightState !== "dormant" && this.knightState !== "defeated"
        ? [{ x: this.knight.sprite.body.x, y: this.knight.sprite.body.y - 20, radius: this.enraged ? 130 : 95 }]
        : []),
      ...(this.arenaLit
        ? [{ x: arena.x, y: arena.y, radius: ARENA_LIGHT_RADIUS }]
        : []),
    ]);
  }

  // ---------------------------------------------------------------------------
  // A sombra de Ignis
  // ---------------------------------------------------------------------------

  private updateIgnisShadow(): void {
    // A mensagem aparece só na primeira passagem de cada visita.
    if (this.ignisShadow.update() && !this.shadowHintShown) {
      this.shadowHintShown = true;
      this.statusText.setText(this.t(TEXTS.chapter5.ignisShadow));
    }
  }

  // ---------------------------------------------------------------------------
  // Cavaleiro Dracônico
  // ---------------------------------------------------------------------------

  /** Tempo de um aviso (menor quando ele está furioso). */
  private windup(base: number): number {
    return this.enraged ? base * DRAGON_KNIGHT_STATS.enragedSpeedFactor : base;
  }

  private angleToPlayer(): number {
    const { x, y } = this.knight.sprite.body;

    return Math.atan2(this.player.body.y - y, this.player.body.x - x);
  }

  private setPose(pose: DragonKnightPose): void {
    // A espada balança de leve parada; o corpo muda de animação conforme a pose.
    const wobble = pose === "idle" ? Math.sin(this.time.now / 380) * 0.07 : 0;

    setDragonKnightPose(this.knightSprite, this.knightFacing, pose, wobble);

    if (this.knightState === "dormant" || this.knightState === "defeated") {
      return;
    }

    if (pose === "raised") {
      playDragonKnightAnim(this.knightSprite, "windup");
    } else if (pose === "guard") {
      playDragonKnightAnim(this.knightSprite, "guard");
    } else if (this.knightState === "stalking") {
      const body = this.getPhysicsBody(this.knight.sprite);
      const moving = Math.hypot(body.velocity.x, body.velocity.y) > 8;

      playDragonKnightAnim(this.knightSprite, moving ? "walk" : "idle");

      // Poeira nos pés enquanto anda.
      if (moving && this.time.now >= this.nextDustAt) {
        this.nextDustAt = this.time.now + 260;
        createImpactEffect(this, this.knight.sprite.body.x, this.knight.sprite.body.y + 18, 0x6a6478, 3, 14);
      }
    } else {
      playDragonKnightAnim(this.knightSprite, "idle");
    }
  }

  private updateKnight(): void {
    const { x, y } = this.knight.sprite.body;
    const now = this.time.now;
    const stats = DRAGON_KNIGHT_STATS;

    // O outro braço acompanha o corpo (balança ao andar).
    const knightBody = this.getPhysicsBody(this.knight.sprite);

    tickDragonKnightArms(
      this.knightSprite,
      now,
      this.knightState === "stalking" && Math.hypot(knightBody.velocity.x, knightBody.velocity.y) > 8,
    );

    // Brasas subindo da armadura enquanto a luta rola (mais na fúria).
    if (
      this.knightState !== "dormant" &&
      this.knightState !== "defeated" &&
      now >= this.nextEmberAt
    ) {
      this.nextEmberAt = now + (this.enraged ? 90 : 190);
      spawnDragonKnightEmber(this, this.knightSprite, this.enraged);
    }

    switch (this.knightState) {
      case "dormant":
        if (
          progress.questStage === "knight" &&
          this.distanceToPlayer(x, y) <= stats.wakeRange
        ) {
          this.wakeKnight();
        }
        return;

      case "stalking": {
        const distance = this.chasePlayer(
          this.knight.sprite,
          stats.speed,
          stats.stopDistance,
          stats.sightRange,
          20,
        );

        this.knightFacing = this.angleToPlayer();
        this.setPose("idle");
        drawBossHealthBar(this.knight);

        if (
          distance >= stats.leapMinRange &&
          now - this.lastLeapAt >= stats.leapCooldown
        ) {
          this.startLeap();
        } else if (
          this.phase2 &&
          distance <= stats.spinRange &&
          now - this.lastSpinAt >= stats.spinCooldown &&
          now - this.lastComboAt >= stats.comboCooldown * 0.6
        ) {
          this.startSpin();
        } else if (
          distance <= stats.comboRange &&
          now - this.lastComboAt >= stats.comboCooldown
        ) {
          // Às vezes, em vez de atacar, ele se põe em guarda.
          const canGuard = now - this.lastGuardAt >= stats.guardCooldown;

          if (canGuard && Math.random() < stats.guardChance) {
            this.startGuard();
          } else {
            this.startCombo();
          }
        }
        return;
      }

      case "leaping":
        this.syncCharacter(this.knight.sprite, 20);
        drawBossHealthBar(this.knight);
        return;

      case "combo":
      case "guard":
      case "spinning":
      case "recovering":
        // Parado (atacando, aparando ou na brecha).
        this.getPhysicsBody(this.knight.sprite).setVelocity(0, 0);
        drawBossHealthBar(this.knight);
        return;

      case "defeated":
        return;
    }
  }

  private wakeKnight(): void {
    const now = this.time.now;

    this.knightState = "stalking";
    this.lastComboAt = now - DRAGON_KNIGHT_STATS.comboCooldown;
    this.lastGuardAt = now;
    this.lastLeapAt = now;
    this.lastSpinAt = now;

    // A arena se ilumina para o duelo.
    this.lightArena();
    this.cameras.main.flash(400, 255, 120, 90);

    setDragonKnightAwake(this.knightSprite, true);

    // Levanta do sono: cresce de uma pose agachada, com um tremor no chão.
    const { container } = this.knight.sprite;

    container.setScale(0.9);
    this.tweens.add({ targets: container, scale: 1, duration: 600, ease: "Back.Out" });
    createShockwave(this, container.x, container.y, 120);
    this.knight.nameText.setText(this.t(TEXTS.bosses.dragonKnight.name));
    this.startBossFight(this.knight);

    this.cameras.main.shake(250, 0.006);
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.appeared));

    audio.play("bossAppear");
    audio.setDrums(true);
  }

  /** Fica parado um tempo (a brecha) e volta a andar até o herói. */
  private recover(duration: number, showOpening: boolean): void {
    this.knightState = "recovering";
    this.setPose("idle");

    if (showOpening) {
      this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.opening));
    }

    this.time.delayedCall(duration, () => {
      if (this.knightState === "recovering") {
        this.knightState = "stalking";
      }
    });
  }

  // --- Combo -----------------------------------------------------------------

  private startCombo(): void {
    this.knightState = "combo";
    this.comboIndex = 0;
    this.comboStep();
  }

  /** Prepara um golpe do combo (trava a direção, ergue a espada). */
  private comboStep(): void {
    if (this.knightState !== "combo") {
      return;
    }

    const stats = DRAGON_KNIGHT_STATS;
    const isFinisher = this.comboIndex === stats.comboHits - 1;
    const windup = this.windup(
      isFinisher ? stats.comboFinisherWindup : stats.comboWindup,
    );

    this.knightFacing = this.angleToPlayer();
    this.setPose("raised");

    // A espada sobe devagar até o alto (o golpe final ergue mais, por cima da cabeça).
    swingDragonKnightSword(
      this,
      this.knightSprite,
      this.knightFacing + 0.5,
      this.knightFacing - (isFinisher ? 2.4 : 1.6),
      Math.min(windup * 0.8, 320),
      { ease: "Quad.Out" },
    );

    // Mostra no chão a área do golpe (dá tempo de rolar ou defender).
    createConeWarning(
      this,
      this.knight.sprite.body.x,
      this.knight.sprite.body.y,
      this.knightFacing,
      stats.comboReach + (isFinisher ? 20 : 0),
      stats.comboArc,
      windup,
    );

    if (isFinisher) {
      audio.play("warning");
    }

    this.time.delayedCall(windup, () => this.comboStrike(isFinisher));
  }

  /** O golpe: avança um pouco e acerta quem estiver à frente. */
  private comboStrike(isFinisher: boolean): void {
    if (this.knightState !== "combo") {
      return;
    }

    const stats = DRAGON_KNIGHT_STATS;
    const body = this.getPhysicsBody(this.knight.sprite);
    const facingX = Math.cos(this.knightFacing);
    const facingY = Math.sin(this.knightFacing);

    // Avança um passo na direção do golpe.
    body.reset(
      this.knight.sprite.body.x + facingX * stats.comboLunge,
      this.knight.sprite.body.y + facingY * stats.comboLunge,
    );
    this.syncCharacter(this.knight.sprite, 20);
    this.setPose("idle");
    playDragonKnightAnim(this.knightSprite, "strike");

    // O golpe de verdade: a espada corta um arco à frente, deixando rastro, e o
    // corpo desliza para a frente junto com ela.
    swingDragonKnightSword(
      this,
      this.knightSprite,
      this.knightFacing - (isFinisher ? 2.4 : 1.6),
      this.knightFacing + (isFinisher ? 0.7 : 1.2),
      isFinisher ? 170 : 110,
      { ease: "Cubic.In", trail: true, settle: this.knightFacing + 0.5, settleMs: 260 },
    );
    this.knightSprite.art.setPosition(-facingX * 16, -facingY * 8 + 20);
    this.tweens.add({
      targets: this.knightSprite.art,
      x: 0,
      y: 20,
      duration: 220,
      ease: "Cubic.Out",
    });

    // O corpo estica para a frente e volta (peso do golpe).
    this.tweens.add({
      targets: this.knight.sprite.container,
      scaleY: 0.9,
      duration: 70,
      yoyo: true,
      ease: "Quad.Out",
    });

    const { x, y } = this.knight.sprite.body;

    createSlashEffect(this, x, y, facingX, facingY);
    audio.play("swing");

    if (isFinisher) {
      createImpactEffect(
        this,
        x + facingX * 50,
        y + facingY * 50,
        KNIGHT_COLOR,
        10,
        40,
      );
      createShockwave(this, x + facingX * 60, y + facingY * 60, 50);
      this.cameras.main.shake(180, 0.008);
    }

    if (this.isPlayerInFront(stats.comboReach + (isFinisher ? 20 : 0))) {
      this.damagePlayer(
        isFinisher ? stats.finisherDamage : stats.comboDamage,
        this.knight.sprite.body,
      );
    }

    this.comboIndex += 1;

    if (this.comboIndex < stats.comboHits) {
      this.time.delayedCall(this.windup(stats.comboGap), () =>
        this.comboStep(),
      );
      return;
    }

    this.lastComboAt = this.time.now;
    this.recover(stats.comboRecover, true);
  }

  /** true se o herói está à frente do Cavaleiro, a até `reach` pixels. */
  private isPlayerInFront(reach: number): boolean {
    const { x, y } = this.knight.sprite.body;
    const angle = Phaser.Math.Angle.Wrap(
      this.angleToPlayer() - this.knightFacing,
    );

    return (
      Math.abs(angle) <= DRAGON_KNIGHT_STATS.comboArc &&
      this.distanceToPlayer(x, y) <= reach
    );
  }

  // --- Guarda e contra-ataque --------------------------------------------------

  private startGuard(): void {
    this.knightState = "guard";
    this.knightFacing = this.angleToPlayer();
    this.setPose("guard");
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.guard));
    audio.play("block");

    this.time.delayedCall(this.windup(DRAGON_KNIGHT_STATS.guardTime), () => {
      if (this.knightState !== "guard") {
        return;
      }

      this.lastGuardAt = this.time.now;
      this.knightState = "stalking";
      this.setPose("idle");
    });
  }

  /** O herói golpeou durante a guarda: apara e contra-ataca na hora. */
  private parryAndCounter(): void {
    const stats = DRAGON_KNIGHT_STATS;
    const { x, y } = this.knight.sprite.body;

    this.knightState = "combo";
    this.lastGuardAt = this.time.now;
    this.setPose("idle");

    audio.play("block");
    createImpactEffect(this, x, y - 10, 0xffffff, 10, 30);
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.parried));

    this.time.delayedCall(120, () => {
      if (this.knightState !== "combo") {
        return;
      }

      this.knightFacing = this.angleToPlayer();
      swingDragonKnightSword(this, this.knightSprite, this.knightFacing - 1.6, this.knightFacing + 1.2, 100, {
        ease: "Cubic.In",
        trail: true,
        settle: this.knightFacing + 0.5,
      });
      createSlashEffect(
        this,
        x,
        y,
        Math.cos(this.knightFacing),
        Math.sin(this.knightFacing),
      );
      audio.play("swing");

      if (this.distanceToPlayer(x, y) <= stats.counterRange) {
        this.damagePlayer(stats.counterDamage, this.knight.sprite.body);
      }

      this.recover(400, false);
    });
  }

  // --- Salto -------------------------------------------------------------------

  /** Marca onde o herói está e salta até lá. */
  private startLeap(): void {
    this.knightState = "leaping";
    this.lastLeapAt = this.time.now;

    const stats = DRAGON_KNIGHT_STATS;
    const start = {
      x: this.knight.sprite.body.x,
      y: this.knight.sprite.body.y,
    };
    const target = { x: this.player.body.x, y: this.player.body.y };
    const windup = this.windup(stats.leapWindup);
    const { container } = this.knight.sprite;

    this.getPhysicsBody(this.knight.sprite).setVelocity(0, 0);
    this.knightFacing = this.angleToPlayer();
    this.setPose("raised");

    createSlamWarning(
      this,
      target.x,
      target.y,
      stats.leapRadius,
      windup + stats.leapTime,
    );
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.leap));
    audio.play("warning");

    // Agacha antes de saltar.
    this.tweens.add({
      targets: container,
      scaleY: 0.8,
      duration: windup,
      ease: "Quad.In",
    });

    this.time.delayedCall(windup, () => {
      if (this.knightState !== "leaping") {
        return;
      }

      const body = this.getPhysicsBody(this.knight.sprite);
      const jump = { t: 0 };

      this.tweens.killTweensOf(container);

      // Voa em arco até o alvo (o desenho cresce no meio do salto).
      this.tweens.add({
        targets: jump,
        t: 1,
        duration: stats.leapTime,
        ease: "Sine.InOut",
        onUpdate: () => {
          body.reset(
            Phaser.Math.Linear(start.x, target.x, jump.t),
            Phaser.Math.Linear(start.y, target.y, jump.t),
          );
          container.setScale(1 + Math.sin(jump.t * Math.PI) * 0.35);
        },
        onComplete: () => this.land(),
      });
    });
  }

  private land(): void {
    if (this.knightState !== "leaping") {
      return;
    }

    const stats = DRAGON_KNIGHT_STATS;
    const { x, y } = this.knight.sprite.body;

    this.knight.sprite.container.setScale(1);
    this.syncCharacter(this.knight.sprite, 20);

    createShockwave(this, x, y, stats.leapRadius);
    audio.play("slam");
    this.cameras.main.shake(160, 0.008);

    if (this.distanceToPlayer(x, y) <= stats.leapRadius) {
      this.damagePlayer(stats.leapDamage, "unblockable");
    }

    this.recover(stats.leapRecover, true);
  }

  // --- Giro da espada (fase 2) -----------------------------------------------

  /** Gira a espada num círculo: aviso no chão, depois um golpe em volta. */
  private startSpin(): void {
    const stats = DRAGON_KNIGHT_STATS;
    const { x, y } = this.knight.sprite.body;
    const windup = this.windup(stats.spinWindup);

    this.knightState = "spinning";
    this.lastSpinAt = this.time.now;
    this.getPhysicsBody(this.knight.sprite).setVelocity(0, 0);
    this.knightFacing = this.angleToPlayer();
    this.setPose("raised");

    createSlamWarning(this, x, y, stats.spinRadius, windup);
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.spin));
    audio.play("warning");

    this.time.delayedCall(windup, () => this.spinStrike());
  }

  private spinStrike(): void {
    if (this.knightState !== "spinning") {
      return;
    }

    const stats = DRAGON_KNIGHT_STATS;
    const { x, y } = this.knight.sprite.body;
    const turn = { t: 0 };
    const start = this.knightFacing - 1.6;

    // A espada dá uma volta completa.
    this.tweens.add({
      targets: turn,
      t: 1,
      duration: 320,
      ease: "Cubic.Out",
      onUpdate: () => this.knightSprite.swordArm.setRotation(start + turn.t * Math.PI * 2),
    });

    for (let i = 0; i < 4; i++) {
      const angle = this.knightFacing + (i * Math.PI) / 2;

      createSlashEffect(this, x, y, Math.cos(angle), Math.sin(angle));
    }

    createShockwave(this, x, y, stats.spinRadius);
    audio.play("slam");
    this.cameras.main.shake(180, 0.007);

    // Em volta toda: não dá para defender, só rolar ou estar longe.
    if (this.distanceToPlayer(x, y) <= stats.spinRadius) {
      this.damagePlayer(stats.spinDamage, "unblockable");
    }

    this.lastComboAt = this.time.now;
    playDragonKnightAnim(this.knightSprite, "strike");

    this.time.delayedCall(340, () => {
      if (this.knightState === "spinning") {
        this.recover(stats.spinRecover, true);
      }
    });
  }

  // --- Espectros chamados ------------------------------------------------------

  /** Chama `count` Espectros para a arena (no máximo 4 vivos de uma vez). */
  private summonSpectres(count: number): void {
    const arena = GRAVEYARD_ARENA;
    const alive = this.summoned.filter((enemy) => !enemy.defeated).length;
    const total = Math.min(count, Math.max(0, 4 - alive));

    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const x = arena.x + Math.cos(angle) * arena.rx * 0.75;
      const y = arena.y + Math.sin(angle) * arena.ry * 0.75;

      createImpactEffect(this, x, y, 0xb9b0e6, 8, 34);

      const spectre = spawnEnemy(this, "spectre", x, y);

      this.enemies.push(spectre);
      this.summoned.push(spectre);
    }
  }

  // --- Golpes do herói -----------------------------------------------------------

  protected attackSpecialTarget(): boolean {
    // Adormecido, no ar ou derrotado: não dá para acertá-lo.
    if (
      this.knightState === "dormant" ||
      this.knightState === "leaping" ||
      this.knightState === "defeated"
    ) {
      return false;
    }

    const { x, y } = this.knight.sprite.body;

    // Em guarda: se o golpe alcançaria, ele apara e contra-ataca.
    if (
      this.knightState === "guard" &&
      this.isTargetInFront(x, y, this.knight.hitRange)
    ) {
      this.parryAndCounter();
      return true;
    }

    const healthBefore = this.knight.health;

    if (this.strikeBoss(this.knight, TEXTS.bosses.dragonKnight)) {
      this.defeatKnight();
    } else {
      if (this.knight.health < healthBefore) {
        playDragonKnightHurt(this.knightSprite);
      }

      this.checkPhases();
    }

    return true;
  }

  /** Fase 2 (66%): chama espectros e libera o giro. Fúria (33%): fica vermelho e mais rápido. */
  private checkPhases(): void {
    const stats = DRAGON_KNIGHT_STATS;
    const ratio = this.knight.health / this.knight.maxHealth;

    if (!this.phase2 && ratio <= stats.phase2At) {
      this.phase2 = true;
      this.lastComboAt = this.time.now;
      this.cameras.main.shake(200, 0.006);
      this.cameras.main.flash(300, 160, 120, 255);
      this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.phase2));
      audio.play("roar");
      this.summonSpectres(stats.summonCount);
    }

    if (!this.enraged && ratio <= stats.enragedAt) {
      this.enraged = true;
      this.cameras.main.shake(260, 0.008);
      this.cameras.main.flash(350, 255, 90, 70);
      this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.enraged));
      audio.play("bossAppear");
      audio.play("roar");

      setDragonKnightRage(this.knightSprite);
      this.summonSpectres(stats.summonCount);

      // A arena inteira fica vermelha.
      for (const shape of this.arenaGlow) {
        if (shape.isStroked) {
          shape.setStrokeStyle(3, KNIGHT_COLOR, 1);
        } else {
          shape.setFillStyle(0xff6a4a, shape.fillAlpha);
        }
      }
    }
  }

  /** Derrotar o Cavaleiro liberta o quinto Fragmento Astral. */
  private defeatKnight(): void {
    progress.questStage = "fragment5";

    const { x, y } = this.knight.sprite.body;

    createDeathBurst(this, x, y, this.knight.style.deathColor);
    audio.play("enemyDeath");
    this.removeKnight();

    // Os espectros chamados somem junto com o Cavaleiro.
    for (const spectre of this.summoned) {
      if (!spectre.defeated) {
        this.removeEnemy(spectre, true);
      }
    }

    this.dropPotion(x - 60, y + 60);
    this.placeKnightItem();

    revealAstralFragment(this, this.fragment, true);

    this.updateQuestDisplay();
    this.statusText.setText(this.t(TEXTS.bosses.dragonKnight.defeated));

    saveProgress();
  }

  /** O Coração de Dragão aparece num canto da arena até o herói pegá-lo. */
  private placeKnightItem(): void {
    this.placeItem(
      "dragonHeart",
      DRAGON_KNIGHT_ITEM_POSITION.x,
      DRAGON_KNIGHT_ITEM_POSITION.y,
    );
  }

  /** Tira o Cavaleiro do mapa (ao derrotá-lo ou ao carregar um save). */
  private removeKnight(): void {
    this.knightState = "defeated";
    audio.setDrums(false);
    this.tweens.killTweensOf(this.knight.sprite.container);
    this.disableCharacter(this.knight.sprite);
    destroyBoss(this.knight);
  }

  // ---------------------------------------------------------------------------
  // Quinto Fragmento Astral
  // ---------------------------------------------------------------------------

  private updateFragment(): void {
    if (!this.fragment.visible || progress.questStage !== "fragment5") {
      return;
    }

    const distance = this.distanceToPlayer(
      GRAVEYARD_FRAGMENT_POSITION.x,
      GRAVEYARD_FRAGMENT_POSITION.y,
    );

    if (distance <= FRAGMENT_COLLECT_RANGE) {
      this.collectFragment();
    }
  }

  /** Pegar o quinto fragmento abre o portal de luz de volta à vila. */
  private collectFragment(): void {
    progress.questStage = "return2";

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
