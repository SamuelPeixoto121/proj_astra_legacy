// Cena-base de todas as áreas do jogo.
// Aqui fica tudo o que toda área tem: herói, controles, HUD, diálogo,
// combate contra inimigos comuns, checkpoints, saídas para outras áreas,
// troca de idioma e tela de fim de jogo.
//
// Cada área (ForestScene, RuinsScene...) herda desta classe e só escreve
// o que é próprio dela: cenário, personagens e regras da missão.

import Phaser from "phaser";
import { createFootsteps, type GroundSurface } from "../world/footsteps";
import { createHeroGrounding, type HeroAmbience } from "../world/heroGrounding";
import {
  ARENA,
  AREA_BANNER,
  AREA_FADE_TIME,
  CHECKPOINTS,
  ENEMY_WANDER,
  HIT_STOP,
  ITEM_PICKUP_RANGE,
  PLAYER_STATS,
  POTION_STATS,
  SHRINE_ACTIVATION_RANGE,
  type CheckpointId,
} from "../config";
import { ITEM_IDS, type AreaId, type ItemId } from "../types";
import { TEXTS, type Localized } from "../i18n/texts";
import { LANGUAGE_CHANGED_EVENT } from "../i18n/page";
import { clearSave } from "../systems/saveGame";
import {
  progress,
  reachedStage,
  resetProgress,
  saveProgress,
} from "../systems/progress";
import {
  drawEnemyHealthBar,
  type Enemy,
  type ExplosiveAttack,
  type MeleeAttack,
  type RangedAttack,
  type ShieldDefense,
} from "../systems/enemies";
import {
  createProjectile,
  destroyProjectile,
  moveProjectile,
  type Projectile,
  type ProjectileOptions,
} from "../systems/projectiles";
import { drawBossHealthBar, showBossUi, type Boss } from "../systems/bosses";
import { addDeflects, type AchievementId } from "../systems/achievements";
import { announceAchievement } from "../ui/achievementToast";
import { keepHudSteady } from "../ui/steadyHud";
import { skipOffscreenObjects } from "../world/offscreenCulling";
import { TouchControls, isTouchMode, type TouchAction } from "../ui/touchControls";
import { isWorldAtPeace } from "../systems/peace";
import { touchHint } from "../ui/touchHint";
import { isShortcut } from "../utils/keys";
import {
  formatRunTime,
  recordArenaRun,
  type ArenaRecord,
} from "../systems/arenaRecord";
import {
  ARENA_BOSSES,
  addArenaTime,
  advanceArena,
  countArenaPotion,
  getArenaBoss,
  getArenaDefeatedCount,
  getArenaPlayerHealth,
  getArenaPotionsUsed,
  getArenaTime,
  isArenaActive,
} from "../systems/arena";
import type { ArenaResultSceneData } from "./ArenaResultScene";
import {
  animatePlayerHurt,
  animatePlayerRoll,
  animatePlayerWalk,
  animatePunch,
  animateSwordSwing,
  createPlayer,
  setPlayerLook,
  updatePlayerDirection,
  type PlayerSprite,
} from "../characters/player";
import { fadeOccluders } from "../world/seeThrough";
import { brushScenery, registerReactive, shakeScenery } from "../world/reactiveScenery";
import { ToastText } from "../ui/toastText";
import {
  animateMovement,
  getPixelSprite,
  playPixelAnim,
  isPlayingOneShot,
  PIXEL_SCALE,
} from "../sprites/pixelSprites";
import type { CharacterSprite } from "../characters/types";
import {
  activateShrine,
  createCheckpointShrine,
  type CheckpointShrine,
} from "../world/checkpointShrine";
import {
  createPotionPickup,
  drawPotionIcon,
  type PotionPickup,
} from "../world/potion";
import { createItemPickup, type ItemPickup } from "../world/itemPickup";
import {
  ITEM_LOOKS,
  getHeroLook,
  getHeroStats,
  grantItem,
  ownsItem,
} from "../systems/equipment";
import {
  MAX_LEVEL,
  gainXp,
  getLevel,
  getLevelProgress,
} from "../systems/leveling";
import { getEnemyDamageMultiplier } from "../systems/difficulty";
import {
  createDeathBurst,
  createImpactEffect,
  createLevelUpEffect,
  createPunchEffect,
  createShockwave,
  createSlamWarning,
  createSlashEffect,
  showDamageNumber,
} from "../effects/combatEffects";
import {
  ARENA_RESULT_SCENE_KEY,
  AREA_SCENE_KEYS,
  EQUIPMENT_SCENE_KEY,
  PAUSE_SCENE_KEY,
  TITLE_SCENE_KEY,
  startFromSave,
} from "./areas";
import type { PauseSceneData } from "./PauseScene";
import type { EquipmentSceneData } from "./EquipmentScene";
import {
  fontPx,
  getTextScale,
  saveLanguagePreference,
} from "../systems/preferences";
import { audio } from "../audio/engine";
import type { MusicTrackId } from "../audio/music";

/** Dados recebidos ao abrir uma área. */
export interface AreaSceneData {
  /** Mensagem a mostrar no topo ao entrar (ex.: "PROGRESSO CARREGADO"). */
  statusMessage?: Localized;
}

/** Retângulo que leva o herói para outro checkpoint (em outra área). */
interface AreaExit {
  x: number;
  y: number;
  width: number;
  height: number;
  target: CheckpointId;
  isOpen: () => boolean;
}

interface AreaShrine {
  sprite: CheckpointShrine;
  checkpointId: CheckpointId;
  /** true enquanto o herói está perto (tocar de novo recarrega as poções). */
  playerNear: boolean;
}

/** Conteúdo de um diálogo. É uma função para poder ser traduzido na hora. */
type DialogueSource = () => { name: string; lines: string[] };

/** Intervalo (ms) entre as chamas nos pés do herói quando pisa em fogo. */
const BURN_EFFECT_INTERVAL = 140;
const BURN_COLOR = 0xff7a2a;

/** Arco do golpe de espada e do escudo (cosseno do meio-ângulo): o desenho usa o mesmo arco. */
const MELEE_CONE_DOT = 0.25; // ~75°: 150° no total
const GUARD_HALF_ARC = 1.1; // rad (~63°): 126° no total
const GUARD_CONE_DOT = Math.cos(GUARD_HALF_ARC);
/** Depois de defender um golpe, o herói só fica invulnerável por este tempo (ms). */
const BLOCK_INVULNERABILITY = 350;

/** Tempo (ms) sem levar dano logo depois de vencer um chefe. */
const BOSS_VICTORY_SAFE_TIME = 3000;

export abstract class AreaScene extends Phaser.Scene {
  protected abstract readonly areaId: AreaId;
  protected abstract readonly worldWidth: number;
  protected abstract readonly worldHeight: number;
  /** Nome mostrado no centro da tela ao entrar na área. */
  protected abstract readonly areaName: Localized;
  /** Música ambiente da área. */
  protected abstract readonly musicTrack: MusicTrackId;

  protected player!: PlayerSprite;
  /** Inimigos comuns da área. As áreas adicionam os seus em createActors(). */
  protected enemies: Enemy[] = [];
  /** Projéteis voando agora (de inimigos e chefes que atiram de longe). */
  protected projectiles: Projectile[] = [];
  /** Obstáculos fixos (árvores, colunas...): também bloqueiam projéteis. */
  private obstacles: Phaser.GameObjects.Rectangle[] = [];

  protected statusText!: ToastText;
  protected gameOver = false;
  /**
   * true = o herói não se mexe nem ataca (ex.: durante a descida de Ignis).
   * A área continua sendo atualizada (updateArea) normalmente.
   */
  protected playerFrozen = false;

  private facingX = 0;
  private facingY = 1;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<"W" | "A" | "S" | "D", Phaser.Input.Keyboard.Key>;
  private attackKey!: Phaser.Input.Keyboard.Key;
  private rollKey!: Phaser.Input.Keyboard.Key;
  /** Shift: segurar para correr. */
  private sprintKey!: Phaser.Input.Keyboard.Key;
  private lastSprintDustAt = 0;
  /** true depois que o mouse mexeu ou clicou: o herói passa a mirar para o cursor (como no PoE2). */
  private aimActive = false;
  private guardGraphics?: Phaser.GameObjects.Graphics;
  private potionKey!: Phaser.Input.Keyboard.Key;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private languageKey!: Phaser.Input.Keyboard.Key;
  private restartKey!: Phaser.Input.Keyboard.Key;
  private muteKey!: Phaser.Input.Keyboard.Key;
  private titleKey!: Phaser.Input.Keyboard.Key;
  private continueKey!: Phaser.Input.Keyboard.Key;
  private equipmentKey!: Phaser.Input.Keyboard.Key;
  /** Joystick e botões na tela (celular); ver ui/touchControls.ts. */
  private touch!: TouchControls;
  private newGameKey!: Phaser.Input.Keyboard.Key;

  private hudGraphics!: Phaser.GameObjects.Graphics;
  /** "NV 3" ao lado das poções. */
  /** Arena: cronômetro no topo da tela (só existe durante a Arena). */
  private arenaTimerText?: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  /** Missão já mostrada (para avisar só quando ela muda). */
  private shownQuestStage?: string;
  private interactionHint!: Phaser.GameObjects.Text;

  private dialoguePanel!: Phaser.GameObjects.Rectangle;
  private dialogueName!: Phaser.GameObjects.Text;
  private dialogueText!: Phaser.GameObjects.Text;
  private dialogueHint!: Phaser.GameObjects.Text;

  private gameOverOverlay?: Phaser.GameObjects.Rectangle;
  private gameOverText?: Phaser.GameObjects.Text;
  /** Botões da tela de derrota/vitória no celular. */
  private gameOverButtons: Phaser.GameObjects.Container[] = [];
  private gameOverAt = 0;
  private newGameArmedAt = 0;

  private playerHealth: number = PLAYER_STATS.maxHealth;
  private lastAttackAt = -10000;
  /** Queimadura de terreno (ver burnPlayer). */
  private lastBurnEffectAt = 0;
  private burnHintShown = false;
  /** Mão do próximo soco (alterna entre 1 e -1). */
  private punchSide: 1 | -1 = 1;
  private lastDamageAt = -10000;
  /** Quanto tempo (ms) o último dano deixa o herói invulnerável: defender dura menos. */
  private damageWindow: number = PLAYER_STATS.invulnerabilityTime;
  private lastDrinkAt = -10000;
  private victory = false;

  /** Até quando (ms) o herói está invencível no rolamento. */
  private rollingUntil = 0;
  /** Até quando (ms) o herói ainda está se movendo no rolamento (o fim é vulnerável). */
  private rollMoveUntil = 0;
  private rollStartedAt = 0;
  private lastRollFxAt = 0;
  private lastRollAt = -10000;
  private rollDirection = { x: 0, y: 1 };

  /** Até quando (relógio do jogo, ms) a ação fica congelada; 0 = não está. */
  private hitStopUntil = 0;

  /**
   * Golpes levados e poções bebidas desde que a luta com o chefe começou
   * (startBossFight), para as conquistas "Intocável" e "Sem Remédio".
   */
  protected bossFightHits = 0;
  protected bossFightPotions = 0;

  /** Arena: o chefe desta área já caiu (o herói não leva mais dano). */
  private arenaBossDown = false;
  /** Até quando o herói está protegido, logo depois de vencer um chefe. */
  private victorySafeUntil = 0;

  private dialogueOpen = false;
  /** Toque na tela com o diálogo aberto (vale como a tecla E). */
  private dialogueTapped = false;
  private dialogueOpenedAt = 0;
  private dialogueSource?: DialogueSource;
  private onDialogueClose?: () => void;
  private dialogueLines: string[] = [];
  private dialogueIndex = 0;

  private exits: AreaExit[] = [];
  private shrines: AreaShrine[] = [];
  /** Poções caídas no chão (somem ao sair da área). */
  private potionPickups: PotionPickup[] = [];
  /** Itens de equipamento no chão (deixados pelos chefes). */
  private itemPickups: ItemPickup[] = [];
  private transitioning = false;
  private areaBanner?: Phaser.GameObjects.Text;

  // ---------------------------------------------------------------------------
  // O que cada área precisa (ou pode) escrever
  // ---------------------------------------------------------------------------

  /** Desenha o cenário. Devolve os obstáculos fixos (árvores, colunas...). */
  protected abstract createWorld(): Phaser.GameObjects.Rectangle[];

  /** Cria NPCs, inimigos (em this.enemies) e chefes. */
  protected abstract createActors(): void;

  /** Colisões próprias da área (ex.: chefe, NPCs). */
  protected setupAreaPhysics(_obstacles: Phaser.GameObjects.Rectangle[]): void {}

  /** Deixa a área igual ao progresso salvo (sem efeitos nem mensagens). */
  protected restoreAreaState(): void {}

  /** Chamado uma vez, logo depois que a área é aberta. */
  protected onAreaEntered(): void {}

  /** Lógica da área a cada quadro (NPCs, chefe...). */
  protected updateArea(): void {}

  /** Atualiza os textos fixos da área (placas, nomes) no idioma atual. */
  protected applyAreaLanguage(): void {}

  /** Chão sob os pés do herói (muda o efeito e o som dos passos). Cada área sobrescreve. */
  protected surfaceAt(_x: number, _y: number): GroundSurface {
    return "stone";
  }

  /**
   * Multiplica a velocidade do herói andando (ex.: 0.5 na lama do pântano).
   * Não afeta o rolamento.
   */
  protected getPlayerSpeedMultiplier(): number {
    return 1;
  }

  /**
   * Aderência do chão (1 = normal). Menor que 1, o herói escorrega: demora
   * para acelerar, frear e mudar de direção (ex.: gelo dos Picos).
   */
  protected getPlayerTraction(): number {
    return 1;
  }

  /**
   * Chamado quando o golpe não acertou nenhum inimigo comum.
   * Devolve true se a área tratou o golpe (ex.: atacou o chefe).
   */
  protected attackSpecialTarget(): boolean {
    return false;
  }

  /**
   * true se um inimigo intangível (ethereal) neste ponto pode ser visto e
   * atingido. Por padrão, sempre; o Cemitério só revela perto das tochas.
   */
  protected isRevealed(_x: number, _y: number): boolean {
    return true;
  }

  /**
   * Como o herói se mistura ao cenário: tom de cor, luzes por perto e cor do
   * chão para a sombra. O padrão só dá a sombra; cada área pode sobrescrever.
   */
  protected heroAmbience(): HeroAmbience {
    return { tint: null };
  }

  /** Chamado depois que um inimigo comum é derrotado. */
  protected onEnemyDefeated(_enemy: Enemy): void {}

  // ---------------------------------------------------------------------------
  // Criação da área
  // ---------------------------------------------------------------------------

  create(data: AreaSceneData = {}): void {
    this.resetSceneState();

    // Música da área; o tambor de chefe só liga se a área pedir.
    audio.setDrums(false);
    audio.setMusic(this.musicTrack);

    const obstacles = this.createWorld();
    this.obstacles = obstacles;
    const spawn = this.getSpawnPoint();

    this.player = createPlayer(this, spawn.x, spawn.y);
    setPlayerLook(this.player, getHeroLook());
    this.createActors();

    // Passos: o efeito e o som dependem do chão (surfaceAt de cada área).
    createFootsteps(
      this,
      () => this.player && { x: this.player.body.x, y: this.player.body.y },
      (x, y) => this.surfaceAt(x, y),
    );

    // Sombra, tom de cor e luz sobre o herói (cada área ajusta em heroAmbience).
    createHeroGrounding(this, this.player, this.heroAmbience());

    this.createInterface();
    this.touch = new TouchControls(this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      // Os primeiros instantes não contam: o dedo ainda pode estar lutando.
      if (this.dialogueOpen && isTouchMode() && this.time.now - this.dialogueOpenedAt > 300) {
        this.dialogueTapped = true;
      }
    });
    this.applyTextSize();
    this.createInput();
    this.setupPhysics(obstacles);
    this.setupCamera();

    this.restoreShrines();
    this.restoreAreaState();
    this.onAreaEntered();

    if (isArenaActive()) {
      this.setupArenaFight();
    }

    this.applyLanguage();
    // Saves de antes das conquistas: desbloqueia o que já foi feito.
    this.checkProgressAchievements();

    if (data.statusMessage) {
      this.statusText.setText(this.t(data.statusMessage));
    }

    this.cameras.main.fadeIn(AREA_FADE_TIME, 0, 0, 0);
    this.showAreaBanner();
  }

  /** Nome da área grande no centro da tela, aparecendo e sumindo devagar. */
  /** Nome grande ao entrar: o da área ou, na Arena, a rodada e o chefe. */
  private getAreaBannerTitle(): string {
    return isArenaActive()
      ? this.getArenaText(TEXTS.arena.banner)
      : this.t(this.areaName);
  }

  private showAreaBanner(): void {
    const title = this.getAreaBannerTitle();

    const banner = this.add
      .text(this.scale.width / 2, this.scale.height * 0.3, title, {
        fontFamily: "Georgia, serif",
        fontSize: fontPx(34),
        color: "#f0dfac",
        stroke: "#0d140f",
        strokeThickness: 6,
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(4000)
      .setAlpha(0);

    this.areaBanner = banner;

    this.tweens.add({
      targets: banner,
      alpha: 1,
      duration: AREA_BANNER.fade,
      hold: AREA_BANNER.hold,
      yoyo: true,
      ease: "Sine.InOut",
      onComplete: () => {
        banner.destroy();
        this.areaBanner = undefined;
      },
    });
  }

  /** Volta o estado da cena ao inicial (a cena é reaproveitada ao reabrir). */
  private resetSceneState(): void {
    this.playerFrozen = false;
    this.data.set("cutscene", false);
    this.lastBurnEffectAt = 0;
    this.burnHintShown = false;
    this.enemies = [];
    this.projectiles = [];
    this.obstacles = [];
    this.exits = [];
    this.shrines = [];
    this.potionPickups = [];
    this.itemPickups = [];
    this.transitioning = false;
    this.areaBanner = undefined;

    this.playerHealth = getHeroStats().maxHealth;
    this.facingX = 0;
    this.facingY = 1;
    this.lastAttackAt = -10000;
    this.lastDamageAt = -10000;
    this.lastDrinkAt = -10000;
    this.rollingUntil = 0;
    this.rollMoveUntil = 0;
    this.lastRollAt = -10000;
    this.bossFightHits = 0;
    this.bossFightPotions = 0;
    this.arenaBossDown = false;
    this.victorySafeUntil = 0;

    // A cena pode ter sido reaberta no meio de um congelamento.
    this.hitStopUntil = 0;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;

    this.gameOver = false;
    this.victory = false;
    this.gameOverOverlay = undefined;
    this.gameOverText = undefined;
    this.gameOverButtons = [];

    this.dialogueOpen = false;
    this.dialogueSource = undefined;
    this.onDialogueClose = undefined;
    this.dialogueLines = [];
    this.dialogueIndex = 0;
  }

  /** Onde o herói aparece: no checkpoint salvo, se ele for desta área. */
  private getSpawnPoint(): { x: number; y: number } {
    // Na Arena, o herói aparece perto do chefe.
    const arenaSpawn: { x: number; y: number } | undefined =
      ARENA.spawns[this.areaId as keyof typeof ARENA.spawns];

    if (isArenaActive() && arenaSpawn) {
      return arenaSpawn;
    }

    const checkpoint = CHECKPOINTS[progress.checkpointId];

    if (checkpoint.area === this.areaId) {
      return checkpoint;
    }

    // Segurança: usa o primeiro checkpoint desta área.
    const fallback = Object.values(CHECKPOINTS).find(
      (point) => point.area === this.areaId,
    );

    return fallback ?? { x: this.worldWidth / 2, y: this.worldHeight / 2 };
  }

  private createInput(): void {
    if (!this.input.keyboard) {
      throw new Error("O teclado não está disponível.");
    }

    const keyboard = this.input.keyboard;
    const { KeyCodes } = Phaser.Input.Keyboard;

    this.cursors = keyboard.createCursorKeys();

    this.wasd = {
      W: keyboard.addKey(KeyCodes.W),
      A: keyboard.addKey(KeyCodes.A),
      S: keyboard.addKey(KeyCodes.S),
      D: keyboard.addKey(KeyCodes.D),
    };

    this.attackKey = keyboard.addKey(KeyCodes.J);
    this.rollKey = keyboard.addKey(KeyCodes.SPACE);
    this.sprintKey = keyboard.addKey(KeyCodes.SHIFT);

    // Mouse: mexer mira o herói para o cursor; o botão esquerdo ataca.
    this.aimActive = false;
    this.input.mouse?.disableContextMenu(); // botão direito não abre o menu do navegador
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) this.aimActive = true;
    });
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) this.aimActive = true;
    });
    this.potionKey = keyboard.addKey(KeyCodes.Q);
    this.interactKey = keyboard.addKey(KeyCodes.E);
    this.languageKey = keyboard.addKey(KeyCodes.L);
    this.restartKey = keyboard.addKey(KeyCodes.R);
    this.newGameKey = keyboard.addKey(KeyCodes.N);
    this.muteKey = keyboard.addKey(KeyCodes.M);
    this.titleKey = keyboard.addKey(KeyCodes.ESC);
    this.continueKey = keyboard.addKey(KeyCodes.ENTER);
    this.equipmentKey = keyboard.addKey(KeyCodes.TAB);
  }

  private setupPhysics(obstacles: Phaser.GameObjects.Rectangle[]): void {
    // A física pode ter ficado pausada pela tela de fim de jogo.
    this.physics.world.resume();
    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);

    this.getPhysicsBody(this.player).setCollideWorldBounds(true);

    // Quem voa (espíritos) passa por cima de árvores e de outros inimigos.
    const enemyBodies = this.enemies
      .filter((enemy) => !enemy.definition.flying)
      .map((enemy) => enemy.sprite.body);

    this.physics.add.collider([this.player.body, ...enemyBodies], obstacles);

    // Inimigos não se sobrepõem uns aos outros.
    this.physics.add.collider(enemyBodies, enemyBodies);

    // O dano dos inimigos comuns vem do ataque deles (ver updateEnemy).

    this.setupAreaPhysics(obstacles);
  }

  private setupCamera(): void {
    const camera = this.cameras.main;

    camera.setBounds(0, 0, this.worldWidth, this.worldHeight);
    camera.startFollow(this.player.body, true, 0.08, 0.08);
    camera.setZoom(1);
    keepHudSteady(this);
    skipOffscreenObjects(this);

    this.scale.on("resize", this.handleResize, this);

    // Evita acumular o mesmo evento a cada vez que a cena é reaberta.
    this.events.on(Phaser.Scenes.Events.RESUME, this.handleResume, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.handleResize, this);
      this.events.off(Phaser.Scenes.Events.RESUME, this.handleResume, this);
    });
  }

  /** Volta do menu de pausa. */
  private handleResume(): void {
    // Esquece teclas apertadas no menu (senão o Esc que fechou a pausa
    // abriria a pausa de novo aqui).
    this.input.keyboard?.resetKeys();
    this.refreshLanguage();

    // O tamanho do texto pode ter mudado no painel Opções (pausa).
    this.applyTextSize();

    // O equipamento pode ter mudado na tela de equipamento.
    setPlayerLook(this.player, getHeroLook());
    this.drawHud();
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setSize(gameSize.width, gameSize.height);
    this.statusText.setX(gameSize.width / 2).avoidHud();

    this.placeDialogue();

    this.gameOverOverlay?.setSize(gameSize.width, gameSize.height);
    this.gameOverText?.setPosition(gameSize.width / 2, gameSize.height / 2);
    this.layoutGameOverButtons();
    this.areaBanner?.setPosition(gameSize.width / 2, gameSize.height * 0.3);
  }

  // ---------------------------------------------------------------------------
  // Interface (HUD, missão e diálogo)
  // ---------------------------------------------------------------------------

  private createInterface(): void {
    // Avisos curtos no topo da tela, que somem sozinhos (ver ui/toastText).
    this.statusText = new ToastText(this, this.scale.width / 2, {
      fontFamily: "Georgia, serif",
      fontSize: "14px",
      color: "#e9dfbf",
      align: "center",
      backgroundColor: "#111710e0",
      padding: { x: 14, y: 8 },
    })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(3000);

    this.hudGraphics = this.add.graphics();
    this.hudGraphics.setScrollFactor(0);
    this.hudGraphics.setDepth(3000);

    // A missão não fica na tela: aparece no menu de pausa (Esc) e num aviso
    // quando muda. Este texto só guarda a missão atual.
    this.questText = this.add.text(0, 0, "").setVisible(false);

    this.interactionHint = this.add
      .text(0, 0, "", {
        fontFamily: "Georgia, serif",
        fontSize: "14px",
        color: "#f0dfac",
        backgroundColor: "#15231be8",
        padding: { x: 8, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(3500)
      .setVisible(false);

    this.dialoguePanel = this.add
      .rectangle(
        20,
        this.scale.height - 155,
        this.scale.width - 40,
        135,
        0x111710,
        0.96,
      )
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setStrokeStyle(2, 0xc2a76b, 0.95)
      .setDepth(6000)
      .setVisible(false);

    this.dialogueName = this.add
      .text(40, this.scale.height - 140, "", {
        fontFamily: "Georgia, serif",
        fontSize: "17px",
        color: "#f0dfac",
        fontStyle: "bold",
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);

    this.dialogueText = this.add
      .text(40, this.scale.height - 108, "", {
        fontFamily: "Georgia, serif",
        fontSize: "16px",
        color: "#e9dfbf",
        wordWrap: {
          width: Math.max(300, this.scale.width - 100),
        },
        lineSpacing: 5,
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);

    this.dialogueHint = this.add
      .text(this.scale.width - 245, this.scale.height - 43, "", {
        fontFamily: "Georgia, serif",
        fontSize: "12px",
        color: "#c2a76b",
      })
      .setScrollFactor(0)
      .setDepth(6001)
      .setVisible(false);

    this.drawHud();
  }

  /**
   * Aplica o tamanho do texto escolhido (painel Opções) ao HUD, ao diálogo,
   * aos botões de toque e ao cronômetro da Arena. As posições do HUD seguem
   * a altura dos textos (ver drawHud).
   */
  private applyTextSize(): void {
    this.statusText.setFontSize(fontPx(14));
    this.interactionHint.setFontSize(fontPx(14));
    this.dialogueName.setFontSize(fontPx(17));
    this.dialogueText.setFontSize(fontPx(16));
    this.dialogueHint.setFontSize(fontPx(12));
    this.arenaTimerText?.setFontSize(fontPx(20));
    this.touch.refresh();

    this.placeDialogue();
    this.drawHud();
  }

  /** Painel de diálogo embaixo da tela (mais alto com o texto grande). */
  private placeDialogue(): void {
    const { width, height } = this.scale;
    const scale = getTextScale();
    const panelHeight = Math.round(135 * scale);
    const top = height - 20 - panelHeight;

    this.dialoguePanel.setPosition(20, top).setSize(width - 40, panelHeight);
    this.dialogueName.setPosition(40, top + Math.round(15 * scale));
    this.dialogueText
      .setPosition(40, top + Math.round(47 * scale))
      .setWordWrapWidth(Math.max(300, width - 100));
    this.dialogueHint
      .setOrigin(1, 0)
      .setPosition(width - 40, top + panelHeight - Math.round(23 * scale));
  }

  /** Escolhe o texto no idioma atual. */
  protected t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  /**
   * HUD enxuto: só a barra de vida e as poções, no canto de cima. Nível e
   * experiência ficam na tela de equipamento (Tab); a missão, na pausa (Esc).
   */
  private drawHud(): void {
    this.hudGraphics.clear();

    const barY = 20;

    this.hudGraphics.fillStyle(0x111710, 0.9);
    this.hudGraphics.fillRoundedRect(20, barY, 224, 24, 5);

    this.hudGraphics.fillStyle(0x592e31, 1);
    this.hudGraphics.fillRect(24, barY + 4, 216, 16);

    const healthWidth =
      216 * (this.playerHealth / getHeroStats().maxHealth);

    if (healthWidth > 0) {
      this.hudGraphics.fillStyle(0xb83e48, 1);
      this.hudGraphics.fillRect(24, barY + 4, healthWidth, 16);
    }

    // Poções ao lado da barra de vida (cheias e vazias).
    this.hudGraphics.fillStyle(0x111710, 0.9);
    this.hudGraphics.fillRoundedRect(250, barY, POTION_STATS.max * 22 + 6, 24, 5);

    for (let i = 0; i < POTION_STATS.max; i++) {
      drawPotionIcon(this.hudGraphics, 264 + i * 22, barY + 12, i < progress.potions);
    }
  }

  protected updateQuestDisplay(): void {
    const quest = isArenaActive()
      ? this.getArenaText(TEXTS.arena.quest)
      : this.t(TEXTS.quests[progress.questStage]);
    const stageKey = isArenaActive() ? "arena" : progress.questStage;

    this.questText.setText(quest);

    // Missão nova (não na primeira vez nem ao trocar o idioma): aviso curto
    // com o objetivo. A missão completa fica no menu de pausa.
    if (this.shownQuestStage !== undefined && this.shownQuestStage !== stageKey) {
      const objective = quest.split("\n").slice(1).join(" ") || quest;

      this.statusText.setText(`${this.t(TEXTS.hud.newObjective)}\n${objective}`);
    }

    this.shownQuestStage = stageKey;
  }

  /** Mostra a dica de interação (ex.: "E • Conversar") num ponto do mapa. */
  protected showInteractionHint(text: string, x: number, y: number): void {
    this.interactionHint.setText(touchHint(text)).setPosition(x, y).setVisible(true);
  }

  protected hideInteractionHint(): void {
    this.interactionHint.setVisible(false);
  }

  /** true no quadro em que a tecla de interagir (E) foi apertada. */
  protected justPressedInteract(): boolean {
    return this.justPressed(this.interactKey, "interact");
  }

  /**
   * Tecla OU botão de toque apertado agora (cada um vale uma vez, como
   * JustDown). Lê os dois sempre, para um não ficar "guardado" para depois.
   */
  private justPressed(key: Phaser.Input.Keyboard.Key, action: TouchAction): boolean {
    const keyPressed = Phaser.Input.Keyboard.JustDown(key);
    const touched = this.touch.consume(action);

    return keyPressed || touched;
  }

  /** Em lugares altos (torre) o herói não é visto nem atingido pelos inimigos. */
  protected playerUntouchable(): boolean {
    return false;
  }

  protected distanceToPlayer(x: number, y: number): number {
    if (this.playerUntouchable()) {
      return Number.POSITIVE_INFINITY;
    }

    return Phaser.Math.Distance.Between(
      this.player.body.x,
      this.player.body.y,
      x,
      y,
    );
  }

  // ---------------------------------------------------------------------------
  // Diálogo
  // ---------------------------------------------------------------------------

  /**
   * Abre um diálogo. O conteúdo vem de uma função para poder ser
   * traduzido se o jogador trocar o idioma no meio da conversa.
   */
  protected openDialogue(source: DialogueSource, onClose?: () => void): void {
    const { name, lines } = source();

    this.dialogueOpen = true;
    this.dialogueTapped = false;
    this.dialogueOpenedAt = this.time.now;
    // No celular os botões cobririam o texto: somem, e tocar na tela continua.
    this.touch.setHidden(true);
    this.dialogueSource = source;
    this.onDialogueClose = onClose;
    this.dialogueLines = lines;
    this.dialogueIndex = 0;

    this.hideInteractionHint();
    audio.play("tick");

    this.dialoguePanel.setVisible(true);
    this.dialogueName.setVisible(true).setText(name);
    this.dialogueText.setVisible(true);
    this.dialogueHint.setVisible(true);

    this.showCurrentDialogue();
  }

  private showCurrentDialogue(): void {
    this.dialogueText.setText(this.dialogueLines[this.dialogueIndex] ?? "");
    this.dialogueHint.setText(
      this.t(isTouchMode() ? TEXTS.touch.tapToContinue : TEXTS.hints.continue),
    );
  }

  private advanceDialogue(): void {
    this.dialogueIndex += 1;
    audio.play("tick");

    if (this.dialogueIndex < this.dialogueLines.length) {
      this.showCurrentDialogue();
      return;
    }

    this.closeDialogue();
  }

  private closeDialogue(): void {
    this.dialogueOpen = false;
    this.touch.setHidden(false);

    this.dialoguePanel.setVisible(false);
    this.dialogueName.setVisible(false);
    this.dialogueText.setVisible(false);
    this.dialogueHint.setVisible(false);

    const onClose = this.onDialogueClose;

    this.dialogueSource = undefined;
    this.onDialogueClose = undefined;

    onClose?.();
  }

  // ---------------------------------------------------------------------------
  // Idioma
  // ---------------------------------------------------------------------------

  /** Atualiza os textos fixos da área, o HUD e a página no idioma atual. */
  private applyLanguage(): void {
    this.applyAreaLanguage();
    this.updateQuestDisplay();
    this.areaBanner?.setText(this.getAreaBannerTitle());
    this.touch?.refresh();

    this.game.events.emit(LANGUAGE_CHANGED_EVENT, progress.language);
  }

  private toggleLanguage(): void {
    progress.language = progress.language === "pt" ? "en" : "pt";
    saveLanguagePreference(progress.language);

    this.refreshLanguage();
  }

  /**
   * Atualiza todos os textos no idioma atual (HUD, placas, diálogo aberto,
   * tela de fim) e salva. Usado ao trocar o idioma pela tecla L e ao voltar
   * do menu de pausa (onde o idioma pode ter sido trocado).
   */
  private refreshLanguage(): void {
    this.applyLanguage();

    if (this.dialogueOpen && this.dialogueSource) {
      const { name, lines } = this.dialogueSource();

      this.dialogueName.setText(name);
      this.dialogueLines = lines;
      this.dialogueIndex = Math.min(this.dialogueIndex, lines.length - 1);
      this.showCurrentDialogue();
    }

    this.gameOverText?.setText(this.getEndScreenMessage());

    // Na tela final o save já foi tratado (apagado na vitória).
    if (!this.gameOver) {
      saveProgress();
    }
  }

  // ---------------------------------------------------------------------------
  // Checkpoints (Pedras Astrais) e saídas para outras áreas
  // ---------------------------------------------------------------------------

  /** Coloca uma Pedra Astral que salva o jogo no checkpoint indicado. */
  protected addShrine(x: number, y: number, checkpointId: CheckpointId): void {
    const sprite = createCheckpointShrine(this, x, y);

    // A pedra sacode e solta faíscas azuis quando levam um golpe.
    registerReactive(this, sprite.container, "shrine");

    this.shrines.push({
      sprite,
      checkpointId,
      playerNear: false,
    });
  }

  private restoreShrines(): void {
    for (const shrine of this.shrines) {
      if (shrine.checkpointId === progress.checkpointId) {
        activateShrine(this, shrine.sprite, false);
      }
    }
  }

  /**
   * Tocar numa Pedra Astral: a primeira vez ativa o checkpoint; toda vez
   * que o herói chega perto, as poções são recarregadas.
   */
  private updateShrines(): void {
    for (const shrine of this.shrines) {
      const { container } = shrine.sprite;
      const near =
        this.distanceToPlayer(container.x, container.y) <=
        SHRINE_ACTIVATION_RANGE;
      const justArrived = near && !shrine.playerNear;

      shrine.playerNear = near;

      if (justArrived) {
        this.touchShrine(shrine);
      }
    }
  }

  private touchShrine(shrine: AreaShrine): void {
    const activated = !shrine.sprite.active;
    const refilled = progress.potions < POTION_STATS.max;

    if (!activated && !refilled) {
      return;
    }

    if (activated) {
      activateShrine(this, shrine.sprite, true);
      progress.checkpointId = shrine.checkpointId;
    }

    progress.potions = POTION_STATS.max;
    audio.play("shrine");
    saveProgress();

    if (activated && refilled) {
      this.statusText.setText(this.t(TEXTS.potions.checkpointRefilled));
    } else if (activated) {
      this.statusText.setText(this.t(TEXTS.save.checkpointSaved));
    } else {
      this.statusText.setText(this.t(TEXTS.potions.refilled));
    }
  }

  // ---------------------------------------------------------------------------
  // Poções de cura
  // ---------------------------------------------------------------------------

  /** Bebe uma poção (tecla Q). */
  private drinkPotion(): void {
    if (this.time.now - this.lastDrinkAt < POTION_STATS.drinkCooldown) {
      return;
    }

    if (progress.potions <= 0) {
      this.statusText.setText(this.t(TEXTS.potions.none));
      return;
    }

    const { maxHealth, potionHeal } = getHeroStats();

    if (this.playerHealth >= maxHealth) {
      this.statusText.setText(this.t(TEXTS.potions.fullHealth));
      return;
    }

    const heal = Math.min(potionHeal, maxHealth - this.playerHealth);

    this.lastDrinkAt = this.time.now;
    this.bossFightPotions += 1;
    countArenaPotion();
    progress.potions -= 1;
    this.playerHealth += heal;
    saveProgress();

    audio.play("potion");

    const { container } = this.player;

    createImpactEffect(this, container.x, container.y - 10, 0x7dff9a, 10, 30);
    showDamageNumber(this, container.x, container.y - 15, heal, "#7dff9a", "+");

    this.drawHud();
  }

  /** Deixa uma poção no chão (inimigos têm uma chance; chefes, sempre). */
  protected dropPotion(x: number, y: number): void {
    // A Arena não usa o sistema de drops.
    if (isArenaActive()) {
      return;
    }

    this.potionPickups.push(createPotionPickup(this, x, y));
  }

  /**
   * Coloca um item de equipamento no chão (ex.: ao derrotar um chefe).
   * Se o herói já tem o item, nada acontece.
   */
  protected placeItem(itemId: ItemId, x: number, y: number): void {
    if (ownsItem(itemId) || isArenaActive()) {
      return;
    }

    this.itemPickups.push(
      createItemPickup(this, itemId, x, y, ITEM_LOOKS[itemId].icon),
    );
  }

  private updateItemPickups(): void {
    this.itemPickups = this.itemPickups.filter((pickup) => {
      const { x, y } = pickup.container;

      if (this.distanceToPlayer(x, y) > ITEM_PICKUP_RANGE) {
        return true;
      }

      grantItem(pickup.itemId);
      saveProgress();
      setPlayerLook(this.player, getHeroLook());

      audio.play("fragment");
      createImpactEffect(this, x, y - 14, ITEM_LOOKS[pickup.itemId].icon, 12, 36);
      this.tweens.killTweensOf([pickup.container, ...pickup.container.list]);
      pickup.container.destroy();

      this.statusText.setText(
        this.t(TEXTS.equipment.obtained(TEXTS.items[pickup.itemId].name)),
      );
      this.checkProgressAchievements();
      return false;
    });
  }

  private updatePotionPickups(): void {
    this.potionPickups = this.potionPickups.filter((pickup) => {
      const { x, y } = pickup.container;

      if (this.distanceToPlayer(x, y) > POTION_STATS.pickupRange) {
        pickup.fullHintShown = false;
        return true;
      }

      // Bolsa cheia: a poção fica no chão para depois.
      if (progress.potions >= POTION_STATS.max) {
        if (!pickup.fullHintShown) {
          pickup.fullHintShown = true;
          this.statusText.setText(this.t(TEXTS.potions.bagFull));
        }
        return true;
      }

      progress.potions += 1;
      saveProgress();

      audio.play("pickup");
      createImpactEffect(this, x, y - 10, 0xff8a96, 8, 22);
      // Para as animações do frasco e do brilho antes de apagar.
      this.tweens.killTweensOf([pickup.container, ...pickup.container.list]);
      pickup.container.destroy();

      this.statusText.setText(
        this.t(TEXTS.potions.picked(progress.potions, POTION_STATS.max)),
      );
      return false;
    });
  }

  /** Cria uma saída: ao entrar no retângulo, o herói vai para outra área. */
  protected addExit(exit: AreaExit): void {
    this.exits.push(exit);
  }

  private updateExits(): void {
    const { x, y } = this.player.body;

    for (const exit of this.exits) {
      const inside =
        x >= exit.x &&
        x <= exit.x + exit.width &&
        y >= exit.y &&
        y <= exit.y + exit.height;

      if (inside && exit.isOpen()) {
        this.travelTo(exit.target);
        return;
      }
    }
  }

  /** Salva no checkpoint de destino e abre a área dele, com escurecimento. */
  private travelTo(checkpointId: CheckpointId): void {
    this.transitioning = true;
    this.getPhysicsBody(this.player).setVelocity(0, 0);

    progress.checkpointId = checkpointId;
    saveProgress();

    const sceneKey = AREA_SCENE_KEYS[CHECKPOINTS[checkpointId].area];

    this.cameras.main.fadeOut(AREA_FADE_TIME, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => {
        const data: AreaSceneData = { statusMessage: TEXTS.save.progressSaved };
        this.scene.start(sceneKey, data);
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Combate
  // ---------------------------------------------------------------------------

  private attack(): void {
    const now = this.time.now;

    if (now - this.lastAttackAt < getHeroStats().attackCooldown) {
      return;
    }

    this.lastAttackAt = now;
    this.playAttackAnimation();

    // O cenário sente o golpe (árvores e arbustos balançam); soco é mais fraco.
    shakeScenery(
      this,
      this.player.body.x,
      this.player.body.y,
      this.facingX,
      this.facingY,
      progress.equipped.weapon === null ? 0.7 : 1,
    );

    this.deflectProjectiles();

    // A espada acerta todos os inimigos no arco (até 3, os mais próximos);
    // o chefe também pode ser atingido no mesmo golpe.
    for (const target of this.findEnemiesInFront(3)) {
      this.hitEnemy(target);
    }

    this.attackSpecialTarget();
  }

  /** Golpe de espada ou, sem arma, soco (alternando as mãos). */
  private playAttackAnimation(): void {
    const { x, y } = this.player.body;
    const { facingX, facingY } = this;

    if (progress.equipped.weapon === null) {
      animatePunch(this, this.player, facingX, facingY, this.punchSide);
      this.punchSide = this.punchSide === 1 ? -1 : 1;
      audio.play("punch");
      createPunchEffect(this, x, y, facingX, facingY);
      return;
    }

    animateSwordSwing(this, this.player);
    audio.play("swing");
    createSlashEffect(this, x, y, facingX, facingY);
  }

  // ---------------------------------------------------------------------------
  // Projéteis
  // ---------------------------------------------------------------------------

  /** Dispara um projétil de (x, y) na direção `angle` (radianos). */
  protected fireProjectile(
    x: number,
    y: number,
    angle: number,
    options: ProjectileOptions,
  ): void {
    this.projectiles.push(createProjectile(this, x, y, angle, options));
    audio.play("shoot");
  }

  /** Move os projéteis e confere se bateram em algo ou no herói. */
  private updateProjectiles(): void {
    const delta = this.game.loop.delta;

    this.projectiles = this.projectiles.filter((projectile) => {
      const alive = moveProjectile(this, projectile, delta);
      const { x, y } = projectile.container;

      if (!alive || this.hitsObstacle(x, y)) {
        destroyProjectile(this, projectile);
        return false;
      }

      // Rolando, o herói é invencível: o projétil passa direto.
      if (
        !this.isRolling() &&
        this.distanceToPlayer(x, y) <= projectile.radius + 12
      ) {
        this.damagePlayer(projectile.damage, { x, y });
        destroyProjectile(this, projectile);
        return false;
      }

      return true;
    });
  }

  /** O golpe de espada destrói projéteis na frente do herói. */
  private deflectProjectiles(): boolean {
    let deflected = 0;

    this.projectiles = this.projectiles.filter((projectile) => {
      const { x, y } = projectile.container;

      if (!this.isTargetInFront(x, y, 80)) {
        return true;
      }

      destroyProjectile(this, projectile);
      deflected += 1;
      return false;
    });

    if (deflected > 0) {
      audio.play("deflect");
      this.hitStop(HIT_STOP.deflect);

      if (addDeflects(deflected)) {
        this.unlockAchievement("mirror");
      }
    }

    return deflected > 0;
  }

  /**
   * Hit-stop: congela a ação por `duration` ms quando um golpe acerta
   * (física, animações e timers param; o som continua). Dá a sensação de
   * golpe pesado. Se já estiver congelado, vale o fim mais distante.
   */
  protected hitStop(duration: number): void {
    if (this.gameOver || duration <= 0) {
      return;
    }

    if (this.hitStopUntil === 0) {
      this.physics.world.pause();
      this.tweens.timeScale = 0;
      this.time.timeScale = 0;
    }

    this.hitStopUntil = Math.max(
      this.hitStopUntil,
      this.game.loop.time + duration,
    );
  }

  /** true enquanto o hit-stop dura; ao acabar, solta tudo de novo. */
  private updateHitStop(): boolean {
    if (this.hitStopUntil === 0) {
      return false;
    }

    if (this.game.loop.time < this.hitStopUntil) {
      return true;
    }

    this.hitStopUntil = 0;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;

    // A tela de fim de jogo também pausa a física: lá ela fica parada.
    if (!this.gameOver) {
      this.physics.world.resume();
    }

    return false;
  }

  protected hitsObstacle(x: number, y: number): boolean {
    return this.obstacles.some((obstacle) => {
      const body = obstacle.body as Phaser.Physics.Arcade.StaticBody | null;

      return (
        !!body &&
        body.enable &&
        x >= body.x &&
        x <= body.right &&
        y >= body.y &&
        y <= body.bottom
      );
    });
  }

  /** O alvo precisa estar perto e na frente do herói. */
  protected isTargetInFront(
    targetX: number,
    targetY: number,
    range: number,
  ): boolean {
    const dx = targetX - this.player.body.x;
    const dy = targetY - this.player.body.y;
    const distance = Math.hypot(dx, dy);

    if (distance > range || distance === 0) {
      return false;
    }

    const facingDot =
      (dx / distance) * this.facingX + (dy / distance) * this.facingY;

    return facingDot >= MELEE_CONE_DOT;
  }

  /** Os inimigos comuns que a espada consegue acertar, do mais próximo ao mais distante. */
  private findEnemiesInFront(max: number): Enemy[] {
    const found: { enemy: Enemy; distance: number }[] = [];

    for (const enemy of this.enemies) {
      if (enemy.defeated) continue;

      const { x, y } = enemy.sprite.body;

      if (!this.isTargetInFront(x, y, enemy.definition.stats.hitRange)) {
        continue;
      }

      found.push({ enemy, distance: this.distanceToPlayer(x, y) });
    }

    return found
      .sort((a, b) => a.distance - b.distance)
      .slice(0, max)
      .map((entry) => entry.enemy);
  }

  /** Mundo em paz: o inimigo só passeia, até o herói bater nele. */
  private isCalm(enemy: Enemy): boolean {
    return !enemy.provoked && isWorldAtPeace();
  }

  private hitEnemy(enemy: Enemy): void {
    enemy.provoked = true;

    const { x, y } = enemy.sprite.body;
    const { colors, shield } = enemy.definition;
    const damage = getHeroStats().attackDamage;

    // Intangível no escuro: o golpe atravessa.
    if (enemy.definition.ethereal && !this.isRevealed(x, y)) {
      createImpactEffect(this, x, y - 8, colors.impact, 5, 14);
      this.statusText.setText(this.t(TEXTS.chapter5.ethereal));
      return;
    }

    // Escudo erguido e virado para o herói: o golpe não passa.
    if (shield && this.isBlockedByShield(enemy, shield)) {
      audio.play("block");
      createImpactEffect(this, x, y - 4, 0xd8f2ff, 6, 18);
      this.statusText.setText(this.t(TEXTS.combat.blocked));
      return;
    }

    enemy.health = Math.max(0, enemy.health - damage);
    audio.play("hit");

    createImpactEffect(this, x, y, colors.impact);
    showDamageNumber(this, x, y, damage, colors.damageText);

    drawEnemyHealthBar(enemy);
    if (enemy.health <= 0) {
      this.defeatEnemy(enemy);
    } else {
      this.hitStop(HIT_STOP.hit);

      // Levou golpe no meio do aviso: o ataque é cortado e ele fica atordoado.
      if (enemy.definition.melee && enemy.meleeState === "windup") {
        this.clearMeleeWarning(enemy);
        enemy.meleeState = "recover";
        enemy.meleeUntil = this.time.now + enemy.definition.melee.recover * 0.8;
        enemy.strikeAt = 0;
        enemy.lastAttackAt = this.time.now;
      }

      // Reação ao golpe, se o desenho tiver a animação de dano.
      const pixel = getPixelSprite(enemy.sprite.container);

      if (pixel && this.anims.exists(`${pixel.texture.key}:hurt`) && enemy.strikeAt === 0) {
        playPixelAnim(pixel, "hurt");
      }
    }
  }

  private defeatEnemy(enemy: Enemy): void {
    const { x, y } = enemy.sprite.body;

    createDeathBurst(this, x, y, enemy.definition.colors.death);
    audio.play("enemyDeath");
    this.removeEnemy(enemy, true);

    if (Math.random() < POTION_STATS.dropChance) {
      this.dropPotion(x, y);
    }

    this.onEnemyDefeated(enemy);
    this.gainExperience(enemy.definition.stats.xp, x, y);
  }

  /**
   * Dá XP ao herói (número dourado onde o inimigo caiu). Se ele subir de
   * nível: vida cheia (a máxima aumentou), brilho, som e aviso. Salva.
   */
  protected gainExperience(amount: number, x: number, y: number): void {
    // Na Arena o nível é o do save: não se ganha XP.
    if (isArenaActive()) {
      return;
    }

    const levelsGained = gainXp(amount);

    showDamageNumber(this, x, y - 18, amount, "#ffd36b", "+", " XP");
    saveProgress();

    if (levelsGained > 0) {
      const { container } = this.player;
      const { level } = getLevelProgress();

      this.playerHealth = getHeroStats().maxHealth;
      audio.play("levelUp");
      createLevelUpEffect(
        this,
        container.x,
        container.y,
        this.t(TEXTS.level.popup),
      );
      this.statusText.setText(this.t(TEXTS.level.up(level)));
      this.checkProgressAchievements();
    }

    this.drawHud();
  }

  // ---------------------------------------------------------------------------
  // Conquistas (systems/achievements.ts)
  // ---------------------------------------------------------------------------

  /** Desbloqueia uma conquista; na primeira vez, mostra o aviso com som. */
  protected unlockAchievement(id: AchievementId): void {
    announceAchievement(this, id);
  }

  /**
   * Conquistas que dependem só do progresso salvo (chefe derrotado, nível,
   * itens, final). Chamada ao entrar na área e quando o progresso muda.
   */
  protected checkProgressAchievements(): void {
    if (progress.kaelDefeated) {
      this.unlockAchievement("firstDuel");
    }

    if (getLevel() >= MAX_LEVEL) {
      this.unlockAchievement("veteran");
    }

    if (ITEM_IDS.every((id) => ownsItem(id))) {
      this.unlockAchievement("fullArsenal");
    }

    if (progress.questStage === "complete") {
      this.unlockAchievement("legend");

      if (progress.newGamePlus > 0) {
        this.unlockAchievement("beyondLegend");
      }
    }
  }

  /**
   * Começa a luta com um chefe: mostra a barra de vida e zera a contagem
   * de golpes levados e poções bebidas (conquistas).
   */
  protected startBossFight(boss: Boss): void {
    this.bossFightHits = 0;
    this.bossFightPotions = 0;
    showBossUi(boss);
  }

  // ---------------------------------------------------------------------------
  // Modo Arena (systems/arena.ts)
  // ---------------------------------------------------------------------------

  /** Texto da Arena com a rodada, o total e o nome do chefe atual. */
  private getArenaText(
    text: (round: number, total: number, boss: string) => Localized,
  ): string {
    const boss = this.t(TEXTS.bosses[getArenaBoss().id].name);

    return this.t(text(getArenaDefeatedCount() + 1, ARENA_BOSSES.length, boss));
  }

  /** Arena: só o chefe fica na área, e a vida vem da luta anterior. */
  private setupArenaFight(): void {
    for (const enemy of this.enemies) {
      if (!enemy.defeated) {
        this.removeEnemy(enemy);
      }
    }

    this.playerHealth = getArenaPlayerHealth(getHeroStats().maxHealth);

    this.arenaTimerText = this.add
      .text(this.scale.width / 2, 18, formatRunTime(getArenaTime()), {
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

    this.scale.on("resize", this.placeArenaTimer, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.placeArenaTimer, this);
      this.arenaTimerText = undefined;
    });
  }

  private placeArenaTimer(): void {
    this.arenaTimerText?.setX(this.scale.width / 2);
  }

  /**
   * Cronômetro da Arena: soma o tempo do quadro enquanto a luta acontece
   * (não conta depois que o chefe cai nem nas telas por cima).
   */
  private updateArenaTimer(deltaMs: number): void {
    if (
      !isArenaActive() ||
      this.arenaBossDown ||
      this.gameOver ||
      this.transitioning
    ) {
      return;
    }

    addArenaTime(deltaMs);
    this.arenaTimerText?.setText(formatRunTime(getArenaTime()));
  }

  /** Chefe da Arena vencido: espera um pouco e vai para o próximo. */
  private onArenaBossDefeated(): void {
    this.arenaBossDown = true;

    this.time.delayedCall(ARENA.nextBossDelay / 3, () => {
      this.statusText.setText(this.t(TEXTS.arena.bossDefeated));
    });

    this.time.delayedCall(ARENA.nextBossDelay, () => {
      const hasNext = advanceArena(
        this.playerHealth,
        getHeroStats().maxHealth,
      );

      if (!hasNext) {
        this.showArenaResult(true);
        return;
      }

      this.transitioning = true;
      this.getPhysicsBody(this.player).setVelocity(0, 0);

      this.cameras.main.fadeOut(AREA_FADE_TIME, 0, 0, 0);
      this.cameras.main.once(
        Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
        () => this.scene.start(AREA_SCENE_KEYS[getArenaBoss().area]),
      );
    });
  }

  /** Fim da tentativa (vitória ou derrota): abre o resultado por cima. */
  private showArenaResult(victory: boolean): void {
    this.gameOver = true;
    this.getPhysicsBody(this.player).setVelocity(0, 0);

    const run: ArenaRecord = {
      timeMs: Math.round(getArenaTime()),
      defeated: getArenaDefeatedCount(),
      date: new Date().toISOString(),
    };
    const { best, isNewRecord } = recordArenaRun(run);

    const data: ArenaResultSceneData = {
      areaKey: this.scene.key,
      victory,
      run,
      best,
      isNewRecord,
      potionsUsed: getArenaPotionsUsed(),
      total: ARENA_BOSSES.length,
    };

    this.scene.launch(ARENA_RESULT_SCENE_KEY, data);
    this.scene.pause();
  }

  /**
   * O chefe caiu: os tiros que ainda voavam somem e o herói fica protegido
   * por um instante (vencer e morrer logo em seguida seria injusto).
   */
  private calmAfterBoss(): void {
    this.projectiles.forEach((projectile) => destroyProjectile(this, projectile));
    this.projectiles = [];
    this.victorySafeUntil = this.time.now + BOSS_VICTORY_SAFE_TIME;
  }

  /**
   * Golpe da espada num chefe: confere alcance e direção, tira vida,
   * mostra os efeitos e a mensagem. Devolve true se o chefe foi derrotado.
   */
  protected strikeBoss(
    boss: Boss,
    texts: { missed: Localized; hit: (damage: number) => Localized },
  ): boolean {
    const { x, y } = boss.sprite.body;
    const { style } = boss;
    const damage = getHeroStats().attackDamage;

    if (!this.isTargetInFront(x, y, boss.hitRange)) {
      return false;
    }

    boss.health = Math.max(0, boss.health - damage);
    audio.play("hit");

    createImpactEffect(this, x, y, style.impactColor);
    showDamageNumber(this, x, y, damage, style.damageTextColor);

    // O chefe pisca ao ser atingido.
    const { container } = boss.sprite;

    container.setAlpha(0.45);

    this.time.delayedCall(100, () => {
      if (container.active && boss.health > 0) {
        container.setAlpha(1);
      }
    });

    drawBossHealthBar(boss);
    if (boss.health > 0) {
      this.hitStop(HIT_STOP.bossHit);
      return false;
    }

    this.gainExperience(boss.xp, x, y);
    this.calmAfterBoss();

    if (this.bossFightHits === 0) {
      this.unlockAchievement("untouchable");
    }

    if (progress.equipped.weapon === null) {
      this.unlockAchievement("ironFists");
    }

    if (isArenaActive()) {
      this.onArenaBossDefeated();
    }

    return true;
  }

  /** Tira um inimigo do mapa (ao derrotá-lo ou ao carregar um save). */
  protected removeEnemy(enemy: Enemy, animate = false): void {
    enemy.defeated = true;

    this.disableCharacter(enemy.sprite);
    this.tweens.killTweensOf(enemy.sprite.container);
    enemy.healthBar.destroy();
    enemy.warn?.destroy();

    // Quem tem animação de morte cai antes de sumir (só quando é derrotado em jogo).
    const { container } = enemy.sprite;
    const pixel = getPixelSprite(container);
    const key = pixel ? `${pixel.texture.key}:die` : "";

    if (animate && pixel && this.anims.exists(key)) {
      container.setScale(container.scaleX < 0 ? -1 : 1, 1);
      pixel.play(key);

      const duration = pixel.anims.currentAnim?.duration ?? 700;

      this.time.delayedCall(duration + 350, () => {
        this.tweens.add({
          targets: container,
          alpha: 0,
          duration: 400,
          onComplete: () => container.destroy(),
        });
      });
      return;
    }

    container.destroy();
  }

  protected damagePlayer(rawAmount: number, source?: { x: number; y: number } | "unblockable"): void {
    // Rolando, o herói é invencível.
    if (
      this.playerUntouchable() ||
      this.gameOver ||
      this.arenaBossDown ||
      this.time.now < this.victorySafeUntil ||
      this.isRolling() ||
      this.time.now - this.lastDamageAt < this.damageWindow
    ) {
      return;
    }

    const blocked = this.blockReduction(source);

    this.lastDamageAt = this.time.now;
    this.damageWindow = blocked > 0 ? BLOCK_INVULNERABILITY : PLAYER_STATS.invulnerabilityTime;
    this.bossFightHits += 1;
    // A armadura reduz o dano (mínimo de 1); no Novo Jogo+ tudo dói mais.
    let amount = Math.max(
      1,
      Math.round(
        rawAmount * getHeroStats().damageTaken * getEnemyDamageMultiplier(),
      ),
    );

    if (blocked > 0) {
      // Defendeu: o escudo segura o golpe, sem piscar nem som de dor.
      amount = Math.max(1, Math.round(amount * (1 - blocked)));
      audio.play("block");

      const { x, y } = this.player.body;
      const shieldX = x + this.facingX * 24;
      const shieldY = y - 8 + this.facingY * 24;

      createImpactEffect(this, shieldX, shieldY, 0xd8f2ff, 9, 22);
      showDamageNumber(this, x, y - 22, amount, "#9fd3ff");
      this.cameras.main.shake(60, 0.002);
      this.playerHealth = Math.max(0, this.playerHealth - amount);
      this.drawHud();

      if (this.playerHealth <= 0) {
        this.killPlayer();
      }

      return;
    }

    audio.play("hurt");

    const { container } = this.player;

    createImpactEffect(this, container.x, container.y - 10, 0xff5267, 9, 30);
    showDamageNumber(this, container.x, container.y - 15, amount, "#ff5267");

    this.playerHealth = Math.max(0, this.playerHealth - amount);
    this.drawHud();

    // O herói pisca em branco e depois duas vezes ao receber dano.
    animatePlayerHurt(this.player);
    container.setAlpha(0.4);

    for (const [delay, alpha] of [
      [180, 1],
      [360, 0.4],
      [540, 1],
    ]) {
      this.time.delayedCall(delay, () => {
        if (container.active && !this.gameOver) {
          container.setAlpha(alpha);
        }
      });
    }

    if (this.playerHealth <= 0) {
      this.killPlayer();
    }
  }

  /** O herói ficou sem vida: fim da Arena ou volta ao checkpoint. */
  private killPlayer(): void {
    if (isArenaActive()) {
      this.showArenaResult(false);
      return;
    }

    // Ao voltar ao checkpoint, o herói tem as poções recarregadas.
    progress.potions = POTION_STATS.max;
    saveProgress();
    this.showGameOver(false);
  }

  /**
   * Quanto do dano o escudo segura (0 = nada). Golpe de frente, dentro do
   * arco azul: 70%; golpe sem direção (área, chão): 40%; de lado ou de costas
   * e fogo/lava: 0.
   */
  private blockReduction(source?: { x: number; y: number } | "unblockable"): number {
    if (!this.isGuarding() || source === "unblockable") {
      return 0;
    }

    if (!source) {
      return 0.4;
    }

    const dx = source.x - this.player.body.x;
    const dy = source.y - this.player.body.y;
    const length = Math.hypot(dx, dy) || 1;
    const front = (dx / length) * this.facingX + (dy / length) * this.facingY;

    return front >= GUARD_CONE_DOT ? 0.7 : 0;
  }

  /** Para o movimento e desliga a física de um personagem derrotado. */
  protected disableCharacter(character: CharacterSprite): void {
    const body = this.getPhysicsBody(character);

    body.setVelocity(0, 0);
    body.enable = false;

    character.body.setActive(false);
    character.body.setVisible(false);
  }

  // ---------------------------------------------------------------------------
  // Fim de jogo
  // ---------------------------------------------------------------------------

  private getEndScreenMessage(): string {
    return this.t(
      this.victory ? TEXTS.endScreen.victory : TEXTS.endScreen.defeat,
    );
  }

  protected showGameOver(isVictory: boolean): void {
    this.gameOver = true;
    this.victory = isVictory;
    this.gameOverAt = this.time.now;
    this.newGameArmedAt = 0;

    this.physics.world.pause();

    // Toques guardados de antes (de tanto atacar) não podem escolher nada por você.
    this.touch.clearPending();
    this.touch.setHidden(true);

    audio.stopMusic();
    audio.play(isVictory ? "victory" : "defeat");

    this.gameOverOverlay = this.add
      .rectangle(
        0,
        0,
        this.scale.width,
        this.scale.height,
        isVictory ? 0x11120a : 0x080d0a,
        0.9,
      )
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(5000);

    this.gameOverText = this.add
      .text(
        this.scale.width / 2,
        this.scale.height / 2,
        this.getEndScreenMessage(),
        {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(24),
          color: isVictory ? "#f0dfac" : "#e9dfbf",
          align: "center",
          stroke: "#15231b",
          strokeThickness: 3,
          wordWrap: { width: this.scale.width - 60 },
        },
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(5001);

    if (isTouchMode()) {
      this.createGameOverButtons();
    }
  }

  /**
   * No celular não há R, N, Enter nem Esc: a tela de derrota/vitória ganha
   * botões. Eles só respondem depois de um instante (para um toque de ataque
   * na hora da morte não escolher nada) e "Novo jogo" pede confirmação.
   */
  private createGameOverButtons(): void {
    const texts = TEXTS.endScreen.buttons;
    const specs: Array<{ label: Localized; action: () => void }> = this.victory
      ? [
          { label: texts.keepExploring, action: () => this.continueExploring() },
          { label: texts.title, action: () => this.goToTitle() },
        ]
      : [
          { label: texts.checkpoint, action: () => startFromSave(this) },
          { label: texts.newGame, action: () => this.confirmNewGame() },
          { label: texts.title, action: () => this.goToTitle() },
        ];

    // O texto passa a ser só o título (as linhas com teclas somem).
    this.gameOverText?.setText(this.getEndScreenMessage().split("\n\n").slice(0, this.victory ? 2 : 1).join("\n\n"));

    this.gameOverButtons = specs.map(({ label, action }) => {
      const box = this.add
        .rectangle(0, 0, 300, 44, 0x111710, 0.92)
        .setStrokeStyle(2, 0xc2a76b, 0.9)
        .setScrollFactor(0)
        .setInteractive();
      const text = this.add
        .text(0, 0, this.t(label), {
          fontFamily: "Georgia, serif",
          fontSize: fontPx(16),
          fontStyle: "bold",
          color: "#f0dfac",
          align: "center",
          wordWrap: { width: 280 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0);
      const button = this.add
        .container(0, 0, [box, text])
        .setScrollFactor(0)
        .setDepth(5002)
        .setData("label", label)
        .setData("text", text);

      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        // Ainda "esquentando": ignora o toque.
        if (!this.gameOver || this.time.now - this.gameOverAt < 700) {
          return;
        }

        box.setFillStyle(0xc2a76b, 0.5);
        this.time.delayedCall(120, () => box.active && box.setFillStyle(0x111710, 0.92));
        action();
      });

      return button;
    });

    this.layoutGameOverButtons();
  }

  /** "Novo jogo" apaga o save: pede um segundo toque em até 3 segundos. */
  private confirmNewGame(): void {
    const now = this.time.now;

    if (now - this.newGameArmedAt <= 3000 && this.newGameArmedAt > 0) {
      this.startNewGame();
      return;
    }

    this.newGameArmedAt = now;

    const button = this.gameOverButtons[1];
    const text = button?.getData("text") as Phaser.GameObjects.Text | undefined;

    text?.setText(this.t(TEXTS.endScreen.buttons.newGameConfirm)).setColor("#ff9a8a");
    this.time.delayedCall(3000, () => {
      if (text?.active) {
        text.setText(this.t(TEXTS.endScreen.buttons.newGame)).setColor("#f0dfac");
      }
    });
  }

  /** Título no alto e os botões empilhados embaixo dele. */
  private layoutGameOverButtons(): void {
    if (this.gameOverButtons.length === 0) {
      return;
    }

    const { width, height } = this.scale;
    const gap = 54;
    const total = (this.gameOverButtons.length - 1) * gap;
    const bottom = height - 40;

    this.gameOverText?.setPosition(width / 2, Math.max(70, bottom - total - 90));
    this.gameOverButtons.forEach((button, index) => {
      button.setPosition(width / 2, bottom - total + index * gap);
    });
  }

  /** Fecha a tela de vitória: o jogo continua de onde parou. */
  private continueExploring(): void {
    this.gameOver = false;
    this.victory = false;

    this.gameOverOverlay?.destroy();
    this.gameOverText?.destroy();
    this.gameOverButtons.forEach((button) => button.destroy());
    this.gameOverOverlay = undefined;
    this.gameOverText = undefined;
    this.gameOverButtons = [];
    this.touch.setHidden(false);
    this.touch.clearPending();

    this.physics.world.resume();
    audio.setMusic(this.musicTrack);

    this.updateQuestDisplay();
  }

  /** Pausa esta área e abre a tela de equipamento (Tab) por cima. */
  private openEquipmentScreen(): void {
    const data: EquipmentSceneData = {
      areaKey: this.scene.key,
      health: this.playerHealth,
    };

    this.getPhysicsBody(this.player).setVelocity(0, 0);
    this.scene.launch(EQUIPMENT_SCENE_KEY, data);
    this.scene.pause();
  }

  /** Pausa esta área e abre o menu de pausa por cima. */
  private openPauseMenu(): void {
    const data: PauseSceneData = {
      areaKey: this.scene.key,
      quest: this.questText.text,
    };

    this.scene.launch(PAUSE_SCENE_KEY, data);
    this.scene.pause();
  }

  /** Escurece a tela e volta para a tela inicial. */
  private goToTitle(): void {
    this.transitioning = true;
    this.getPhysicsBody(this.player).setVelocity(0, 0);

    this.cameras.main.fadeOut(AREA_FADE_TIME, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start(TITLE_SCENE_KEY),
    );
  }

  private startNewGame(): void {
    clearSave();
    resetProgress();
    this.scene.start(AREA_SCENE_KEYS.forest);
  }

  // ---------------------------------------------------------------------------
  // Loop principal (roda a cada quadro)
  // ---------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    // O cronômetro da Arena conta antes do hit-stop (o congelamento faz
    // parte da luta).
    this.updateArenaTimer(delta);

    // Congelamento do golpe (hit-stop): nada se mexe até ele acabar.
    if (this.updateHitStop()) {
      return;
    }

    if (!this.player || !this.wasd || !this.cursors || this.transitioning) {
      return;
    }

    // Esc (ou Menu no toque): abre o menu de pausa. Nas telas de
    // vitória/derrota, vai direto para a tela inicial (como está escrito nelas).
    // (Durante uma cutscene o Esc serve para pulá-la, não para pausar.)
    if (this.justPressed(this.titleKey, "pause") && this.data.get("cutscene") !== true) {
      if (this.gameOver) {
        this.goToTitle();
      } else {
        this.openPauseMenu();
      }
      return;
    }

    // M: liga/desliga o som (funciona a qualquer momento).
    if (Phaser.Input.Keyboard.JustDown(this.muteKey) && !isShortcut(this.muteKey)) {
      const muted = audio.toggleMute();
      this.statusText.setText(this.t(muted ? TEXTS.sound.off : TEXTS.sound.on));
    }

    if (this.gameOver) {
      // No celular, quem escolhe são os botões da tela (createGameOverButtons).
      // Os toques de Atacar/Usar não escolhem nada (ficam escondidos e são descartados).
      this.touch.clearPending();

      if (this.victory) {
        // Enter: fecha a tela de vitória e continua explorando.
        if (Phaser.Input.Keyboard.JustDown(this.continueKey)) {
          this.continueExploring();
        }
      } else if (Phaser.Input.Keyboard.JustDown(this.newGameKey)) {
        // N: apaga o save e começa do zero.
        this.startNewGame();
      } else if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
        // R: volta ao último save.
        startFromSave(this);
      }
      return;
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.languageKey) &&
      !isShortcut(this.languageKey)
    ) {
      this.toggleLanguage();
    }

    // Cenas e diálogos ocupam a tela: os botões de toque somem enquanto duram.
    this.touch.setHidden(this.dialogueOpen || this.data.get("cutscene") === true);

    if (this.dialogueOpen) {
      this.getPhysicsBody(this.player).setVelocity(0, 0);
      animatePlayerWalk(this.player, false, this.time.now);

      const tapped = this.dialogueTapped;

      this.dialogueTapped = false;

      if (this.justPressedInteract() || tapped) {
        this.advanceDialogue();
      }

      return;
    }

    // Cena acontecendo: o herói fica parado, mas a área continua.
    if (this.playerFrozen) {
      this.getPhysicsBody(this.player).setVelocity(0, 0);
      animatePlayerWalk(this.player, false, this.time.now);
      this.updateArea();
      // A cena pode ter movido o herói (a torre o leva pela escada): o desenho acompanha.
      this.player.container.setPosition(this.player.body.x, this.player.body.y);
      this.drawHud();
      return;
    }

    // Tab (ou Bolsa no toque): tela de equipamento (não durante o rolamento).
    if (!this.isRolling() && this.justPressed(this.equipmentKey, "inventory")) {
      this.openEquipmentScreen();
      return;
    }

    if (this.time.now < this.rollMoveUntil) {
      this.updateRoll();
    } else {
      this.updatePlayerMovement();

      const rollPressed = this.justPressed(this.rollKey, "roll");
      const pointer = this.input.activePointer;
      const mouseAttack = this.aimActive && !pointer.wasTouch && pointer.leftButtonDown() && !pointer.rightButtonDown();

      if (rollPressed) {
        this.startRoll();
      } else if (!this.isGuarding() && (this.justPressed(this.attackKey, "attack") || mouseAttack)) {
        this.attack();
      } else if (this.justPressed(this.potionKey, "potion")) {
        this.drinkPotion();
      }
    }

    // Na Arena não há checkpoints nem saídas: só a luta.
    if (!isArenaActive()) {
      this.updateShrines();
    }

    // O mato se mexe quando o herói passa por dentro dele.
    brushScenery(this, this.player.body.x, this.player.body.y);
    this.drawGuard();

    this.updatePotionPickups();
    this.updateItemPickups();

    for (const enemy of this.enemies) {
      if (enemy.defeated) continue;

      this.updateEnemy(enemy);

      // Quem está calmo não mostra a barra de vida.
      if (!this.isCalm(enemy)) {
        drawEnemyHealthBar(enemy);
      }
    }

    this.updateProjectiles();
    this.updateArea();

    if (!isArenaActive()) {
      this.updateExits();
    }

    this.drawHud();
  }

  /** Direção das teclas de movimento apertadas agora (-1, 0 ou 1 em cada eixo). */
  protected readMoveKeys(): { x: number; y: number } {
    const x = (this.cursors.right.isDown || this.wasd.D.isDown ? 1 : 0) - (this.cursors.left.isDown || this.wasd.A.isDown ? 1 : 0);
    const y = (this.cursors.down.isDown || this.wasd.S.isDown ? 1 : 0) - (this.cursors.up.isDown || this.wasd.W.isDown ? 1 : 0);

    return x === 0 && y === 0 ? { ...this.touch.direction } : { x, y };
  }

  private updatePlayerMovement(): void {
    let x = 0;
    let y = 0;

    if (this.cursors.left.isDown || this.wasd.A.isDown) x -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) x += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) y -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) y += 1;

    // Na diagonal, mantém a mesma velocidade das direções retas.
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }

    // Sem teclas de direção, vale o joystick de toque (já em 8 direções).
    if (x === 0 && y === 0) {
      ({ x, y } = this.touch.direction);
    }

    const moving = x !== 0 || y !== 0;

    if (this.aimActive) {
      // Como no PoE2: andar é com WASD, mas o herói olha e golpeia para o mouse.
      this.updateAim();
      const { facingX, facingY } = this;

      if (Math.abs(facingX) >= Math.abs(facingY)) {
        updatePlayerDirection(this.player, Math.sign(facingX), 0);
      } else {
        updatePlayerDirection(this.player, 0, Math.sign(facingY));
      }
    } else if (moving) {
      this.facingX = x;
      this.facingY = y;
      updatePlayerDirection(this.player, x, y);
    }

    // Shift segurado (ou botão Correr ligado no toque): corre (não vale defendendo nem parado).
    const sprinting =
      moving && (this.sprintKey.isDown || this.touch.sprinting) && !this.isGuarding();
    // Defendendo, o herói anda mais devagar.
    const speed =
      getHeroStats().speed *
      this.getPlayerSpeedMultiplier() *
      (this.isGuarding() ? 0.5 : 1) *
      (sprinting ? PLAYER_STATS.sprintMultiplier : 1);
    const body = this.getPhysicsBody(this.player);
    const traction = this.getPlayerTraction();

    if (traction >= 1) {
      body.setVelocity(x * speed, y * speed);
    } else {
      // Escorregando: a velocidade vai mudando aos poucos até a desejada.
      // A conta usa o tempo do quadro para escorregar igual em qualquer FPS.
      const blend = 1 - Math.pow(1 - traction, this.game.loop.delta / (1000 / 60));

      body.setVelocity(
        body.velocity.x + (x * speed - body.velocity.x) * blend,
        body.velocity.y + (y * speed - body.velocity.y) * blend,
      );
    }

    this.player.container.setPosition(this.player.body.x, this.player.body.y);
    this.player.container.setDepth(this.player.body.y + 50);

    // Copa de árvore na frente do herói fica meio transparente.
    fadeOccluders(this, this.player.body.x, this.player.body.y - 8, this.player.container.depth);

    animatePlayerWalk(this.player, moving, this.time.now, this.isGuarding());
    // Correndo, as pernas se mexem mais rápido e sobe uma poeirinha.
    this.player.sprite.anims.timeScale = sprinting ? 1.5 : 1;

    if (sprinting && this.time.now - this.lastSprintDustAt >= 120) {
      this.lastSprintDustAt = this.time.now;
      this.rollDust(0.2, { x, y }, 2);
    }
  }

  /** Botão direito do mouse segurado: o herói ergue o escudo (não rolando, nem no toque). */
  private isGuarding(): boolean {
    const pointer = this.input.activePointer;

    return this.aimActive && !pointer.wasTouch && pointer.rightButtonDown() && !this.isRolling() && !this.gameOver;
  }

  /** Arco azul na frente do herói enquanto ele defende. */
  private drawGuard(): void {
    const guarding = this.isGuarding();

    if (!guarding) {
      this.guardGraphics?.clear();
      return;
    }

    this.guardGraphics ??= this.add.graphics();

    const g = this.guardGraphics;
    const angle = Math.atan2(this.facingY, this.facingX);
    const { x, y } = this.player.body;
    const pulse = 0.5 + Math.sin(this.time.now / 90) * 0.12;

    g.clear().setDepth(y + 60);
    g.lineStyle(PIXEL_SCALE, 0xbfe6ff, pulse + 0.3);
    g.beginPath();
    g.arc(x, y - 8, 30, angle - GUARD_HALF_ARC, angle + GUARD_HALF_ARC, false);
    g.strokePath();
    g.lineStyle(PIXEL_SCALE, 0x6aa8e8, pulse);
    g.beginPath();
    g.arc(x, y - 8, 25, angle - (GUARD_HALF_ARC - 0.2), angle + (GUARD_HALF_ARC - 0.2), false);
    g.strokePath();
  }

  /** Aponta a direção do herói para o cursor do mouse (em coordenadas do mundo). */
  private updateAim(): void {
    const pointer = this.input.activePointer;

    pointer.updateWorldPoint(this.cameras.main);

    const dx = pointer.worldX - this.player.body.x;
    const dy = pointer.worldY - (this.player.body.y - 8);
    const length = Math.hypot(dx, dy);

    // Com o cursor em cima do herói, mantém a última direção.
    if (length > 6) {
      this.facingX = dx / length;
      this.facingY = dy / length;
    }
  }

  /** Persegue o herói e ataca quando ele está ao alcance. */
  // ---------------------------------------------------------------------------
  // Rolamento (Espaço) e corrida (Shift)
  // ---------------------------------------------------------------------------

  /**
   * O herói está pisando em fogo (lava, brasas...): chamas nos pés, dano
   * (o damagePlayer já espera a invencibilidade entre um dano e outro) e,
   * na primeira vez em cada visita, a dica `hint`. Rolando, não queima.
   */
  protected burnPlayer(damage: number, hint: Localized): void {
    if (this.isRolling()) {
      return;
    }

    const { x, y } = this.player.body;
    const now = this.time.now;

    if (now - this.lastBurnEffectAt >= BURN_EFFECT_INTERVAL) {
      this.lastBurnEffectAt = now;
      createImpactEffect(this, x, y + 8, BURN_COLOR, 5, 16);
    }

    this.damagePlayer(damage, "unblockable");

    // Depois do dano, para a dica não ser trocada pela mensagem de dano.
    if (!this.burnHintShown) {
      this.burnHintShown = true;
      this.statusText.setText(this.t(hint));
    }
  }

  /** true durante a parte invencível do rolamento (o fim dele já é vulnerável). */
  protected isRolling(): boolean {
    return this.time.now < this.rollingUntil;
  }

  /**
   * Rola na direção em que o herói está olhando (que é a direção das teclas
   * apertadas, se ele estiver andando). Invencível até o fim do rolamento.
   */
  private startRoll(): void {
    const now = this.time.now;

    if (now - this.lastRollAt < getHeroStats().rollCooldown) {
      return;
    }

    this.lastRollAt = now;
    this.player.sprite.anims.timeScale = 1;
    audio.play("roll");
    this.rollStartedAt = now;
    this.lastRollFxAt = 0;
    this.rollingUntil = now + PLAYER_STATS.rollInvulnerable;
    this.rollMoveUntil = now + PLAYER_STATS.rollDuration;
    // Como no PoE2: rola para onde as teclas WASD apontam; sem tecla, para o mouse.
    const keys = this.readMoveKeys();
    const keyLength = Math.hypot(keys.x, keys.y);

    this.rollDirection =
      keyLength > 0
        ? { x: keys.x / keyLength, y: keys.y / keyLength }
        : { x: this.facingX, y: this.facingY };

    const { container, body } = this.player;

    // O herói vira uma bola girando (animação do sprite) e fica translúcido
    // enquanto está invencível; ao voltar a ficar sólido, já está se levantando.
    this.tweens.killTweensOf(container);
    container.setAlpha(0.75);
    animatePlayerRoll(this.player, PLAYER_STATS.rollDuration);

    this.time.delayedCall(PLAYER_STATS.rollInvulnerable, () => {
      if (container.active) {
        container.setAlpha(1);
      }
    });

    // Nuvem de poeira na saída, jogada para trás.
    createImpactEffect(this, body.x, body.y + 10, 0x8a7a6a, 8, 22);
    this.rollDust(-0.5);

    this.time.delayedCall(PLAYER_STATS.rollDuration, () => {
      if (container.active) {
        this.rollDust(0.6);
      }
    });
  }

  /** Poeirinha nos pés (sobe e some). `kick` > 0 espalha mais. */
  private rollDust(kick: number, dir = this.rollDirection, count = 4): void {
    const { x, y } = this.player.body;

    for (let i = 0; i < count; i++) {
      const puff = this.add
        .circle(
          x - dir.x * 8 + Phaser.Math.Between(-5, 5),
          y + 12 + Phaser.Math.Between(-2, 3),
          Phaser.Math.Between(3, 5),
          0xcfd6e6,
          0.55,
        )
        .setDepth(y + 1);

      this.tweens.add({
        targets: puff,
        x: puff.x + (Phaser.Math.Between(-14, 14) + dir.x * -kick * 20),
        y: puff.y - Phaser.Math.Between(6, 14),
        scale: 1.8,
        alpha: 0,
        duration: 340,
        onComplete: () => puff.destroy(),
      });
    }
  }

  /** Cópia azulada do herói que fica para trás e some (rastro do rolamento). */
  private rollAfterimage(): void {
    const { container, sprite, body } = this.player;

    const ghost = this.add
      .image(container.x + sprite.x, container.y + sprite.y, sprite.texture.key, sprite.frame.name)
      .setOrigin(sprite.originX, sprite.originY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setTint(0x9ad0ff)
      .setAlpha(0.45)
      .setDepth(body.y + 40);

    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: ghost.scaleX * 0.85,
      duration: 240,
      onComplete: () => ghost.destroy(),
    });
  }

  private updateRoll(): void {
    const { container, body } = this.player;
    const now = this.time.now;
    const t = Math.min(1, (now - this.rollStartedAt) / PLAYER_STATS.rollDuration);
    // Sai rápido e vai freando (a média continua sendo rollSpeed).
    const speed = PLAYER_STATS.rollSpeed * (1.3 - 0.6 * t);

    // Direção travada (árvores ainda bloqueiam).
    this.getPhysicsBody(this.player).setVelocity(
      this.rollDirection.x * speed,
      this.rollDirection.y * speed,
    );

    container.setPosition(body.x, body.y);
    container.setDepth(body.y + 50);

    if (now - this.lastRollFxAt >= 45 && t < 0.9) {
      this.lastRollFxAt = now;
      this.rollAfterimage();
    }
  }

  /**
   * Inimigo comum: passeia perto de casa enquanto o herói está longe;
   * quando o herói chega perto, persegue e ataca ao alcance.
   */
  private updateEnemy(enemy: Enemy): void {
    const { stats, explosive } = enemy.definition;
    const { x, y } = enemy.sprite.body;

    // Pavio aceso: nada mais importa, só esperar a explosão.
    if (explosive && enemy.fuseEndsAt > 0) {
      this.updateFuse(enemy, explosive);
      return;
    }

    if (this.isCalm(enemy) || this.distanceToPlayer(x, y) >= stats.sightRange) {
      if (enemy.definition.melee && enemy.meleeState !== "approach") {
        // Perdeu o herói de vista: cancela o golpe e volta a passear.
        this.clearMeleeWarning(enemy);
        enemy.meleeState = "approach";
        enemy.strikeAt = 0;
        getPixelSprite(enemy.sprite.container)?.clearTint();
      }

      this.wander(enemy);
      this.animateEnemy(enemy);
      return;
    }

    // Viu o herói: esquece o passeio e persegue (ou atira, se for de longe).
    enemy.wanderTarget = undefined;

    if (enemy.definition.ranged) {
      this.updateRangedEnemy(enemy, enemy.definition.ranged);
      this.animateEnemy(enemy);
      return;
    }

    if (enemy.definition.shield) {
      this.updateShieldedEnemy(enemy, enemy.definition.shield);
      this.animateEnemy(enemy);
      return;
    }

    if (explosive) {
      this.updateExplosiveEnemy(enemy, explosive);
      this.animateEnemy(enemy);
      return;
    }

    if (enemy.definition.melee) {
      this.updateMeleeEnemy(enemy, enemy.definition.melee);
      this.animateEnemy(enemy);
      return;
    }

    const distance = this.chasePlayer(
      enemy.sprite,
      stats.speed,
      stats.stopDistance,
      stats.sightRange,
      10,
    );

    this.animateEnemy(enemy);

    if (
      distance > stats.attackReach ||
      this.time.now - enemy.lastAttackAt < stats.attackCooldown
    ) {
      return;
    }

    enemy.lastAttackAt = this.time.now;

    const pixelSprite = getPixelSprite(enemy.sprite.container);

    if (pixelSprite) {
      playPixelAnim(pixelSprite, "attack");
    }

    // Pequeno "pulo" para o jogador ver o ataque. Só a altura muda:
    // a largura (scaleX) guarda o espelhamento do desenho.
    this.tweens.add({
      targets: enemy.sprite.container,
      scaleY: 1.18,
      duration: 90,
      yoyo: true,
      ease: "Quad.Out",
    });

    this.damagePlayer(stats.damage, enemy.sprite.body);
  }

  /**
   * Golpe com aviso: aproxima (o lobo rodeia), PARA e pisca em vermelho com uma
   * linha no chão (dá tempo de rolar ou defender), investe numa direção
   * travada, e fica parado e vulnerável antes de recomeçar.
   */
  private updateMeleeEnemy(enemy: Enemy, melee: MeleeAttack): void {
    const { stats } = enemy.definition;
    const now = this.time.now;
    const body = this.getPhysicsBody(enemy.sprite);
    const { x, y } = enemy.sprite.body;
    const dx = this.player.body.x - x;
    const dy = this.player.body.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const toX = dx / distance;
    const toY = dy / distance;
    const pixel = getPixelSprite(enemy.sprite.container);

    this.syncCharacter(enemy.sprite, 10);

    switch (enemy.meleeState) {
      case "approach":
      case "circle": {
        enemy.facingAngle = Math.atan2(dy, dx);
        const ready = now - enemy.lastAttackAt >= stats.attackCooldown;

        // Rodeia o herói a distância, esperando a hora de atacar.
        if (melee.circleDistance > 0 && enemy.meleeState === "approach" && distance <= melee.circleDistance * 1.15) {
          enemy.meleeState = "circle";
          enemy.meleeUntil = now + Phaser.Math.Between(melee.circleTimeMin, melee.circleTimeMax);
          enemy.circleSign = Math.random() < 0.5 ? 1 : -1;
        }

        const wantsToAttack =
          ready &&
          distance <= melee.startRange &&
          (enemy.meleeState === "approach" || now >= enemy.meleeUntil);

        if (wantsToAttack && !this.playerUntouchable()) {
          enemy.meleeState = "windup";
          enemy.meleeUntil = now + melee.windup;
          enemy.strikeAt = enemy.meleeUntil;
          enemy.strikeHit = false;
          enemy.strikeDirX = toX;
          enemy.strikeDirY = toY;
          body.setVelocity(0, 0);

          if (pixel) {
            playPixelAnim(pixel, this.anims.exists(`${pixel.texture.key}:charge`) ? "charge" : "idle");
          }

          break;
        }

        if (enemy.meleeState === "circle") {
          // Tangente + correção para manter a distância do anel.
          const tx = -toY * enemy.circleSign;
          const ty = toX * enemy.circleSign;
          const radial = Phaser.Math.Clamp((distance - melee.circleDistance) / 60, -1, 1);
          const speed = stats.speed * 0.85;

          body.setVelocity((tx * 0.9 + toX * radial * 0.8) * speed, (ty * 0.9 + toY * radial * 0.8) * speed);

          if (now >= enemy.meleeUntil && !ready) {
            enemy.meleeUntil = now + 400;
          }
        } else if (distance > stats.stopDistance && distance < stats.sightRange) {
          body.setVelocity(toX * stats.speed, toY * stats.speed);
        } else {
          body.setVelocity(0, 0);
        }
        break;
      }

      case "windup": {
        body.setVelocity(0, 0);

        // Acompanha o herói no começo do aviso e trava a direção no fim.
        const left = enemy.meleeUntil - now;

        if (left > melee.windup * 0.4) {
          enemy.strikeDirX = toX;
          enemy.strikeDirY = toY;
        }

        enemy.facingAngle = Math.atan2(enemy.strikeDirY, enemy.strikeDirX);
        this.drawMeleeWarning(enemy, melee, 1 - left / melee.windup);

        if (now >= enemy.meleeUntil) {
          this.clearMeleeWarning(enemy);
          enemy.meleeState = "lunge";
          enemy.meleeUntil = now + melee.lungeTime;
          enemy.strikeAt = enemy.meleeUntil;

          if (pixel) playPixelAnim(pixel, "attack");
          audio.play("swing");
        }
        break;
      }

      case "lunge": {
        body.setVelocity(enemy.strikeDirX * melee.lungeSpeed, enemy.strikeDirY * melee.lungeSpeed);

        if (!enemy.strikeHit && distance <= stats.attackReach) {
          enemy.strikeHit = true;
          this.damagePlayer(stats.damage, enemy.sprite.body);
        }

        if (now >= enemy.meleeUntil) {
          body.setVelocity(0, 0);
          enemy.meleeState = "recover";
          enemy.meleeUntil = now + melee.recover;
          enemy.strikeAt = 0;
          enemy.lastAttackAt = now;
        }
        break;
      }

      case "recover": {
        body.setVelocity(0, 0);

        if (now >= enemy.meleeUntil) {
          enemy.meleeState = melee.retreatTime > 0 ? "retreat" : "approach";
          enemy.meleeUntil = now + melee.retreatTime;
        }
        break;
      }

      case "retreat": {
        // Bate e foge: afasta-se do herói por um instante.
        body.setVelocity(-toX * stats.speed * 0.9, -toY * stats.speed * 0.9);
        enemy.facingAngle = Math.atan2(dy, dx);

        if (now >= enemy.meleeUntil) {
          enemy.meleeState = "approach";
        }
        break;
      }
    }

    if (enemy.meleeState !== "windup") {
      this.clearMeleeWarning(enemy);
    }

    // Preparo do golpe: o inimigo pisca em vermelho (mais forte perto do fim).
    if (pixel) {
      if (enemy.meleeState === "windup") {
        const progress = 1 - (enemy.meleeUntil - now) / melee.windup;
        const flash = Math.floor(now / 70) % 2 === 0;

        pixel.setTint(flash || progress > 0.7 ? 0xff6a5a : 0xffc0b0);
      } else {
        pixel.clearTint();
      }
    }
  }

  /** Linha vermelha no chão mostrando por onde vai a investida. */
  private drawMeleeWarning(enemy: Enemy, melee: MeleeAttack, progress: number): void {
    const warn = (enemy.warn ??= this.add.graphics());
    const { x, y } = enemy.sprite.body;
    const length = (melee.lungeSpeed * melee.lungeTime) / 1000 + 20;
    const width = 26;
    const dx = enemy.strikeDirX;
    const dy = enemy.strikeDirY;

    // Quem é intangível (Espectro) avisa por cima da escuridão, para dar tempo de reagir.
    warn.clear().setDepth(enemy.definition.ethereal ? 2701 : 5);
    warn.fillStyle(0xff3a2a, 0.12 + progress * 0.28);
    warn.beginPath();
    warn.moveTo(x - dy * width * 0.5, y + 8 + dx * width * 0.5);
    warn.lineTo(x + dx * length - dy * width * 0.5, y + 8 + dy * length + dx * width * 0.5);
    warn.lineTo(x + dx * length + dy * width * 0.5, y + 8 + dy * length - dx * width * 0.5);
    warn.lineTo(x + dy * width * 0.5, y + 8 - dx * width * 0.5);
    warn.closePath();
    warn.fillPath();
    warn.lineStyle(2, 0xff6a5a, 0.35 + progress * 0.5);
    warn.strokePath();
  }

  private clearMeleeWarning(enemy: Enemy): void {
    enemy.warn?.clear();
  }

  /**
   * Inimigo que explode: corre até o herói e, perto dele, para e acende o
   * pavio (pisca, cresce e mostra o círculo da explosão no chão).
   */
  private updateExplosiveEnemy(enemy: Enemy, explosive: ExplosiveAttack): void {
    const { stats } = enemy.definition;
    const distance = this.chasePlayer(
      enemy.sprite,
      stats.speed,
      stats.stopDistance,
      stats.sightRange,
      10,
    );

    if (distance > stats.attackReach) {
      return;
    }

    const { x, y } = enemy.sprite.body;

    enemy.fuseEndsAt = this.time.now + explosive.fuseTime;
    this.getPhysicsBody(enemy.sprite).setVelocity(0, 0);

    const emberPixel = getPixelSprite(enemy.sprite.container);

    if (emberPixel && this.anims.exists(`${emberPixel.texture.key}:fuse`)) {
      playPixelAnim(emberPixel, "fuse");
    }

    createSlamWarning(this, x, y, explosive.radius, explosive.fuseTime, true);
    audio.play("fuse");
    this.statusText.setText(this.t(TEXTS.chapter4.fuse));

    // Pisca e incha cada vez mais rápido até estourar.
    this.tweens.add({
      targets: enemy.sprite.container,
      scale: 1.45,
      duration: explosive.fuseTime,
      ease: "Quad.In",
    });
    this.tweens.add({
      targets: enemy.sprite.container,
      alpha: { from: 1, to: 0.35 },
      duration: 110,
      yoyo: true,
      repeat: -1,
    });
  }

  /** Cor dos tiros dos inimigos à distância. As áreas podem trocar (ex.: fogo na cidadela). */
  protected enemyProjectileColor(base: number): number {
    return base;
  }

  /** Espera o pavio queimar e explode. */
  private updateFuse(enemy: Enemy, explosive: ExplosiveAttack): void {
    this.getPhysicsBody(enemy.sprite).setVelocity(0, 0);

    if (this.time.now >= enemy.fuseEndsAt) {
      this.explodeEnemy(enemy, explosive);
    }
  }

  /**
   * A explosão: machuca o herói e os outros inimigos dentro do raio.
   * O inimigo que explodiu some (sem deixar poção: ele não foi derrotado).
   */
  private explodeEnemy(enemy: Enemy, explosive: ExplosiveAttack): void {
    const { x, y } = enemy.sprite.body;
    const { radius } = explosive;

    this.removeEnemy(enemy);

    createDeathBurst(this, x, y, enemy.definition.colors.death);
    createImpactEffect(this, x, y, 0xffb347, 16, radius);
    createShockwave(this, x, y, radius);
    audio.play("explosion");
    this.cameras.main.shake(180, 0.008);

    if (this.distanceToPlayer(x, y) <= radius) {
      this.damagePlayer(enemy.definition.stats.damage, { x, y });
    }

    // A explosão também fere os outros inimigos (dá para usar a favor).
    for (const other of this.enemies) {
      const position = other.sprite.body;

      if (
        other.defeated ||
        Phaser.Math.Distance.Between(x, y, position.x, position.y) > radius
      ) {
        continue;
      }

      other.health = Math.max(0, other.health - explosive.enemyDamage);
      showDamageNumber(
        this,
        position.x,
        position.y,
        explosive.enemyDamage,
        other.definition.colors.damageText,
      );
      drawEnemyHealthBar(other);

      if (other.health <= 0) {
        this.defeatEnemy(other);
        this.unlockAchievement("chainReaction");
      }
    }
  }

  /**
   * Inimigo com escudo: persegue o herói com o escudo virado para ele.
   * Ao atacar, trava a direção, ergue a espada (aviso) e golpeia à frente;
   * depois fica parado um tempo com a guarda baixa.
   */
  private updateShieldedEnemy(enemy: Enemy, shield: ShieldDefense): void {
    const now = this.time.now;
    const { stats } = enemy.definition;
    const body = this.getPhysicsBody(enemy.sprite);

    // Preparando o golpe: parado e com a direção travada.
    if (enemy.strikeAt > 0) {
      body.setVelocity(0, 0);

      if (now >= enemy.strikeAt) {
        this.shieldedStrike(enemy, shield);
      }
      return;
    }

    // Guarda baixa depois do golpe: parado e vulnerável.
    if (now < enemy.guardDownUntil) {
      body.setVelocity(0, 0);
      return;
    }

    const { x, y } = enemy.sprite.body;

    enemy.facingAngle = Math.atan2(
      this.player.body.y - y,
      this.player.body.x - x,
    );

    const distance = this.chasePlayer(
      enemy.sprite,
      stats.speed,
      stats.stopDistance,
      stats.sightRange,
      10,
    );

    if (
      distance <= stats.attackReach &&
      now - enemy.lastAttackAt >= stats.attackCooldown
    ) {
      enemy.strikeAt = now + shield.windup;
      body.setVelocity(0, 0);
      audio.play("warning");

      // Cresce enquanto ergue a espada: o aviso do golpe (com sprite, ergue a espada de verdade).
      const pixelSprite = getPixelSprite(enemy.sprite.container);

      if (pixelSprite && this.anims.exists(`${pixelSprite.texture.key}:windup`)) {
        playPixelAnim(pixelSprite, "windup");
      } else this.tweens.add({
        targets: enemy.sprite.container,
        scaleX: 1.15,
        scaleY: 1.15,
        duration: shield.windup / 2,
        yoyo: true,
        ease: "Sine.InOut",
      });
    }
  }

  /** O golpe do inimigo com escudo: só acerta quem está à frente dele. */
  private shieldedStrike(enemy: Enemy, shield: ShieldDefense): void {
    const now = this.time.now;
    const { stats } = enemy.definition;
    const { x, y } = enemy.sprite.body;
    const facingX = Math.cos(enemy.facingAngle);
    const facingY = Math.sin(enemy.facingAngle);

    enemy.strikeAt = 0;
    enemy.lastAttackAt = now;
    enemy.guardDownUntil = now + shield.recovery;

    audio.play("swing");
    createSlashEffect(this, x, y, facingX, facingY);

    const strikeSprite = getPixelSprite(enemy.sprite.container);

    if (strikeSprite) playPixelAnim(strikeSprite, "attack");

    const angleToPlayer = Math.atan2(
      this.player.body.y - y,
      this.player.body.x - x,
    );
    const inFront =
      Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - enemy.facingAngle)) <=
      shield.strikeArc;

    if (inFront && this.distanceToPlayer(x, y) <= stats.attackReach + 22) {
      this.damagePlayer(stats.damage, { x, y });
    }
  }

  /** true se o escudo está erguido e virado para o herói. */
  private isBlockedByShield(enemy: Enemy, shield: ShieldDefense): boolean {
    if (this.time.now < enemy.guardDownUntil) {
      return false;
    }

    const { x, y } = enemy.sprite.body;
    const angleToPlayer = Math.atan2(
      this.player.body.y - y,
      this.player.body.x - x,
    );

    return (
      Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - enemy.facingAngle)) <=
      shield.blockArc
    );
  }

  /**
   * Inimigo que ataca de longe: mantém a distância preferida do herói;
   * quando pode atirar, para, brilha (aviso) e dispara na direção do herói.
   */
  private updateRangedEnemy(enemy: Enemy, ranged: RangedAttack): void {
    const now = this.time.now;
    const { stats } = enemy.definition;
    const body = this.getPhysicsBody(enemy.sprite);
    const { x, y } = enemy.sprite.body;
    const dx = this.player.body.x - x;
    const dy = this.player.body.y - y;
    const distance = Math.max(1, Math.hypot(dx, dy));

    // Mirando: fica parado até o tiro sair.
    if (enemy.shotReadyAt > 0) {
      body.setVelocity(0, 0);

      if (now >= enemy.shotReadyAt) {
        enemy.shotReadyAt = 0;
        enemy.lastAttackAt = now;

        const shooter = getPixelSprite(enemy.sprite.container);

        if (shooter) playPixelAnim(shooter, "attack");

        this.fireProjectile(x, y - 8, Math.atan2(dy, dx), {
          speed: ranged.projectileSpeed,
          damage: stats.damage,
          range: ranged.projectileRange,
          color: this.enemyProjectileColor(ranged.projectileColor),
        });
      }
      return;
    }

    // Começa a mirar: brilha e cresce (o aviso do tiro).
    if (
      distance <= stats.attackReach &&
      now - enemy.lastAttackAt >= stats.attackCooldown
    ) {
      enemy.shotReadyAt = now + ranged.windup;
      body.setVelocity(0, 0);

      // Quem tem desenho em pixel art carrega o tiro (acende e abre a boca).
      const charging = getPixelSprite(enemy.sprite.container);

      if (charging) playPixelAnim(charging, "windup");

      this.tweens.add({
        targets: enemy.sprite.container,
        scale: 1.3,
        duration: ranged.windup / 2,
        yoyo: true,
        ease: "Sine.InOut",
      });
      return;
    }

    // Mantém a distância: recua se o herói chega perto, avança se ele foge.
    const gap = distance - ranged.preferredDistance;
    const direction = Math.abs(gap) < 30 ? 0 : Math.sign(gap);

    body.setVelocity(
      (dx / distance) * stats.speed * direction,
      (dy / distance) * stats.speed * direction,
    );
  }

  /**
   * Passeio: escolhe um ponto perto de casa, anda devagar até ele,
   * faz uma pausa e escolhe outro. Também traz de volta para casa um
   * inimigo que perdeu o herói de vista longe dali.
   */
  private wander(enemy: Enemy): void {
    const now = this.time.now;
    const body = this.getPhysicsBody(enemy.sprite);
    const { stats } = enemy.definition;

    if (!enemy.wanderTarget) {
      body.setVelocity(0, 0);

      if (now < enemy.nextWanderAt) {
        return;
      }

      // Ponto aleatório dentro do raio de passeio, ao redor de casa.
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const radius = Phaser.Math.FloatBetween(0.3, 1) * stats.wanderRadius;

      enemy.wanderTarget = {
        x: enemy.home.x + Math.cos(angle) * radius,
        y: enemy.home.y + Math.sin(angle) * radius,
      };
      enemy.wanderGiveUpAt = now + ENEMY_WANDER.giveUpTime;
    }

    const dx = enemy.wanderTarget.x - enemy.sprite.body.x;
    const dy = enemy.wanderTarget.y - enemy.sprite.body.y;
    const distance = Math.hypot(dx, dy);

    // Chegou (ou ficou preso tempo demais): para e espera um pouco.
    if (distance < 6 || now >= enemy.wanderGiveUpAt) {
      enemy.wanderTarget = undefined;
      enemy.nextWanderAt =
        now +
        Phaser.Math.Between(ENEMY_WANDER.pauseMin, ENEMY_WANDER.pauseMax);
      body.setVelocity(0, 0);
      return;
    }

    body.setVelocity(
      (dx / distance) * stats.wanderSpeed,
      (dy / distance) * stats.wanderSpeed,
    );
    enemy.facingAngle = Math.atan2(dy, dx);
  }

  /**
   * Mantém o desenho junto do corpo físico; ao andar, balança de leve e,
   * se o desenho olha para a direita, vira para o lado em que anda.
   */
  private animateEnemy(enemy: Enemy): void {
    const { container, body } = enemy.sprite;
    const velocity = this.getPhysicsBody(enemy.sprite).velocity;
    const moving = Math.abs(velocity.x) + Math.abs(velocity.y) > 1;

    container.setPosition(body.x, body.y);
    // Mesma conta do herói (pés ~14 px abaixo do corpo), para inimigos e
    // herói se sobreporem certo entre si e com as árvores.
    container.setDepth(body.y + 50);

    // Com sprite em pixel art, a animação de andar já dá o movimento;
    // os desenhados com formas balançam o corpo.
    const pixelSprite = getPixelSprite(container);

    // Quem tem "walk-up"/"walk-down" (o lobo) anda de frente ou de costas
    // quando o movimento é mais vertical que horizontal.
    const vertical =
      moving && Math.abs(velocity.y) > Math.abs(velocity.x) * 1.2 && !!pixelSprite &&
      this.anims.exists(`${pixelSprite.texture.key}:walk-down`);

    if (pixelSprite && vertical) {
      if (!isPlayingOneShot(pixelSprite)) {
        playPixelAnim(pixelSprite, velocity.y > 0 ? "walk-down" : "walk-up");
      }
    } else if (pixelSprite) {
      // Quem tem escudo (Cavaleiro de Gelo) para na pose de guarda e corre quando persegue.
      const sheet = pixelSprite.texture.key;
      const stats = enemy.definition.stats;
      const guardUp = !!enemy.definition.shield && this.time.now >= enemy.guardDownUntil;
      const fast =
        Math.hypot(velocity.x, velocity.y) > (stats.speed + stats.wanderSpeed) / 2 &&
        this.anims.exists(`${sheet}:run`);

      if (enemy.strikeAt > 0 || isPlayingOneShot(pixelSprite)) {
        // não corta o preparo do golpe, o ataque nem o dano
      } else if (guardUp && !moving && this.anims.exists(`${sheet}:block`)) {
        playPixelAnim(pixelSprite, "block");
      } else if (fast) {
        playPixelAnim(pixelSprite, "run");
      } else {
        animateMovement(pixelSprite, moving);
      }
    } else {
      container.setAngle(moving ? Math.sin(this.time.now / 90) * 4 : 0);
    }

    if (enemy.strikeAt > 0 && enemy.definition.facesRight) {
      container.scaleX = Math.cos(enemy.facingAngle) < 0 ? -1 : 1; // encara o herói ao preparar o golpe
    } else if (vertical) {
      container.scaleX = 1; // de frente/costas não precisa espelhar
    } else if (enemy.definition.facesRight && Math.abs(velocity.x) > 1) {
      container.scaleX = velocity.x < 0 ? -1 : 1;
    }

    enemy.definition.showGuard?.(
      enemy.sprite,
      enemy.facingAngle,
      this.time.now >= enemy.guardDownUntil,
    );

    // Intangível: translúcido e sem barra de vida fora da luz.
    if (enemy.definition.ethereal) {
      const revealed = this.isRevealed(body.x, body.y);

      container.setAlpha(revealed ? 1 : 0.3);
      enemy.healthBar.setVisible(revealed);
    }
  }

  /**
   * Faz um personagem perseguir o herói quando ele está dentro do alcance
   * de visão. Devolve a distância até o herói.
   */
  protected chasePlayer(
    character: CharacterSprite,
    speed: number,
    minDistance: number,
    sightRange: number,
    depthOffset: number,
  ): number {
    const dx = this.player.body.x - character.body.x;
    const dy = this.player.body.y - character.body.y;
    const distance = Math.hypot(dx, dy);

    const body = this.getPhysicsBody(character);

    if (distance > minDistance && distance < sightRange) {
      body.setVelocity((dx / distance) * speed, (dy / distance) * speed);
    } else {
      body.setVelocity(0, 0);
    }

    this.syncCharacter(character, depthOffset);

    return distance;
  }

  /** Mantém o desenho do personagem junto do corpo físico. */
  protected syncCharacter(
    character: CharacterSprite,
    depthOffset: number,
  ): void {
    character.container.setPosition(character.body.x, character.body.y);
    character.container.setDepth(character.body.y + depthOffset);
  }

  protected getPhysicsBody(
    character: CharacterSprite,
  ): Phaser.Physics.Arcade.Body {
    return character.body.body as Phaser.Physics.Arcade.Body;
  }
}
