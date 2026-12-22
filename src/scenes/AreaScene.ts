// Cena-base de todas as áreas do jogo: cria o que toda área tem, lê os
// controles, cuida do herói e coordena as outras partes a cada quadro.
//
// Cada área (ForestScene, RuinsScene...) herda desta classe e só escreve
// o que é próprio dela: cenário, personagens e regras da missão.
//
// O que tem vida própria fica em arquivos separados (ver createHelpers):
// - systems/enemyBrain.ts    inteligência dos inimigos comuns
// - systems/arenaFight.ts    luta do Modo Arena
// - systems/hitStop.ts       congelamento do golpe
// - ui/dialogueBox.ts        caixa de diálogo
// - ui/endScreen.ts          tela de derrota e vitória
// - ui/heroHud.ts            vida e poções
// - world/areaShrines.ts     Pedras Astrais (checkpoints)
// - world/groundPickups.ts   poções e itens no chão

import Phaser from "phaser";
import { createFootsteps, type GroundSurface } from "../world/footsteps";
import { createHeroGrounding, type HeroAmbience } from "../world/heroGrounding";
import {
  ARENA,
  AREA_FADE_TIME,
  CHECKPOINTS,
  HIT_STOP,
  PLAYER_STATS,
  POTION_STATS,
  type CheckpointId,
} from "../config";
import { ITEM_IDS, type AreaId, type ItemId } from "../types";
import { TEXTS, type Localized } from "../i18n/texts";
import { LANGUAGE_CHANGED_EVENT } from "../i18n/page";
import { clearSave } from "../systems/saveGame";
import { progress, resetProgress, saveProgress } from "../systems/progress";
import { drawEnemyHealthBar, type Enemy } from "../systems/enemies";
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
import { TouchControls, type TouchAction } from "../ui/touchControls";
import { isWorldAtPeace } from "../systems/peace";
import { touchHint } from "../ui/touchHint";
import { isShortcut } from "../utils/keys";
import { countArenaPotion, getArenaPlayerHealth, isArenaActive } from "../systems/arena";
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
import { brushScenery, shakeScenery } from "../world/reactiveScenery";
import { ToastText } from "../ui/toastText";
import { getPixelSprite, playPixelAnim, PIXEL_SCALE } from "../sprites/pixelSprites";
import type { CharacterSprite } from "../characters/types";
import { getHeroLook, getHeroStats, ownsItem } from "../systems/equipment";
import { MAX_LEVEL, gainXp, getLevel, getLevelProgress } from "../systems/leveling";
import { getEnemyDamageMultiplier } from "../systems/difficulty";
import {
  createDeathBurst,
  createImpactEffect,
  createLevelUpEffect,
  createPunchEffect,
  createSlashEffect,
  showDamageNumber,
} from "../effects/combatEffects";
import {
  AREA_SCENE_KEYS,
  EQUIPMENT_SCENE_KEY,
  PAUSE_SCENE_KEY,
  TITLE_SCENE_KEY,
  startFromSave,
} from "./areas";
import type { PauseSceneData } from "./PauseScene";
import type { EquipmentSceneData } from "./EquipmentScene";
import { fontPx, saveLanguagePreference } from "../systems/preferences";
import { chaseTarget, getPhysicsBody, syncCharacter } from "../characters/movement";
import { ArenaFight, getArenaText } from "../systems/arenaFight";
import { EnemyBrain, type EnemyWorld } from "../systems/enemyBrain";
import { HitStop } from "../systems/hitStop";
import { AreaBanner } from "../ui/areaBanner";
import { DialogueBox, type DialogueSource } from "../ui/dialogueBox";
import { EndScreen } from "../ui/endScreen";
import { drawHeroHud } from "../ui/heroHud";
import { AreaShrines } from "../world/areaShrines";
import { GroundPickups } from "../world/groundPickups";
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
  private enemyBrain!: EnemyBrain;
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
  private questText!: Phaser.GameObjects.Text;
  /** Missão já mostrada (para avisar só quando ela muda). */
  private shownQuestStage?: string;
  private interactionHint!: Phaser.GameObjects.Text;

  private dialogue!: DialogueBox;

  private endScreen!: EndScreen;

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

  /** Até quando (ms) o herói está invencível no rolamento. */
  private rollingUntil = 0;
  /** Até quando (ms) o herói ainda está se movendo no rolamento (o fim é vulnerável). */
  private rollMoveUntil = 0;
  private rollStartedAt = 0;
  private lastRollFxAt = 0;
  private lastRollAt = -10000;
  private rollDirection = { x: 0, y: 1 };

  private freeze!: HitStop;

  /**
   * Golpes levados e poções bebidas desde que a luta com o chefe começou
   * (startBossFight), para as conquistas "Intocável" e "Sem Remédio".
   */
  protected bossFightHits = 0;
  protected bossFightPotions = 0;

  private arena!: ArenaFight;
  /** Até quando o herói está protegido, logo depois de vencer um chefe. */
  private victorySafeUntil = 0;

  private exits: AreaExit[] = [];
  private shrines!: AreaShrines;
  private pickups!: GroundPickups;
  private transitioning = false;
  private areaBanner?: AreaBanner;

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
    this.createHelpers();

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
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.dialogue.tap());
    this.applyTextSize();
    this.createInput();
    this.setupPhysics(obstacles);
    this.setupCamera();

    this.shrines.restore();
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

  /** Nome grande ao entrar: o da área ou, na Arena, a rodada e o chefe. */
  private getAreaBannerTitle(): string {
    return isArenaActive()
      ? getArenaText(TEXTS.arena.banner)
      : this.t(this.areaName);
  }

  private showAreaBanner(): void {
    this.areaBanner = new AreaBanner(this, this.getAreaBannerTitle());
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
    this.victorySafeUntil = 0;

    this.gameOver = false;
  }

  /**
   * Partes da área que vivem em arquivos próprios. São refeitas a cada
   * abertura, então começam sempre do zero, e recebem só o que precisam.
   */
  private createHelpers(): void {
    const notify = (text: Localized): void => {
      this.statusText.setText(this.t(text));
    };
    const distanceToPlayer = (x: number, y: number): number =>
      this.distanceToPlayer(x, y);

    this.freeze = new HitStop(this);
    this.shrines = new AreaShrines(this, { distanceToPlayer, notify });
    this.pickups = new GroundPickups(this, {
      distanceToPlayer,
      notify,
      onItemTaken: () => {
        setPlayerLook(this.player, getHeroLook());
        this.checkProgressAchievements();
      },
    });
    this.arena = new ArenaFight(this, {
      notify,
      getPlayerHealth: () => this.playerHealth,
      beginTransition: () => {
        this.transitioning = true;
        this.getPhysicsBody(this.player).setVelocity(0, 0);
      },
      endFight: () => {
        this.gameOver = true;
        this.getPhysicsBody(this.player).setVelocity(0, 0);
      },
    });
    this.endScreen = new EndScreen(this, {
      keepExploring: () => this.continueExploring(),
      returnToCheckpoint: () => startFromSave(this),
      startNewGame: () => this.startNewGame(),
      goToTitle: () => this.goToTitle(),
    });
    this.enemyBrain = new EnemyBrain(this, this.createEnemyWorld(notify));
  }

  /** O que a inteligência dos inimigos enxerga desta área. */
  private createEnemyWorld(notify: (text: Localized) => void): EnemyWorld {
    const area = this;

    return {
      get hero() {
        return area.player.body;
      },
      get enemies() {
        return area.enemies;
      },
      notify,
      distanceToPlayer: (x, y) => this.distanceToPlayer(x, y),
      playerUntouchable: () => this.playerUntouchable(),
      isRevealed: (x, y) => this.isRevealed(x, y),
      isCalm: (enemy) => this.isCalm(enemy),
      damagePlayer: (amount, source) => this.damagePlayer(amount, source),
      fireProjectile: (x, y, angle, options) =>
        this.fireProjectile(x, y, angle, options),
      enemyProjectileColor: (base) => this.enemyProjectileColor(base),
      removeEnemy: (enemy) => this.removeEnemy(enemy),
      defeatEnemy: (enemy) => this.defeatEnemy(enemy),
      unlockAchievement: (id) => this.unlockAchievement(id),
    };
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

    // O dano dos inimigos comuns vem do ataque deles (ver systems/enemyBrain).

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

    this.dialogue.place();

    this.endScreen.place();
    this.areaBanner?.place();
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

    this.dialogue = new DialogueBox(this);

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
    this.dialogue.applyTextSize();
    this.arena.applyTextSize();
    this.touch.refresh();

    this.dialogue.place();
    this.drawHud();
  }

  /** Escolhe o texto no idioma atual. */
  protected t<T>(text: Localized<T>): T {
    return text[progress.language];
  }

  /** Barra de vida e poções (ver ui/heroHud). */
  private drawHud(): void {
    drawHeroHud(this.hudGraphics, this.playerHealth / getHeroStats().maxHealth);
  }

  protected updateQuestDisplay(): void {
    const quest = isArenaActive()
      ? getArenaText(TEXTS.arena.quest)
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
    // No celular os botões cobririam o texto: somem, e tocar na tela continua.
    this.touch.setHidden(true);
    this.hideInteractionHint();

    this.dialogue.open(source, () => {
      this.touch.setHidden(false);
      onClose?.();
    });
  }

  // ---------------------------------------------------------------------------
  // Idioma
  // ---------------------------------------------------------------------------

  /** Atualiza os textos fixos da área, o HUD e a página no idioma atual. */
  private applyLanguage(): void {
    this.applyAreaLanguage();
    this.updateQuestDisplay();
    this.areaBanner?.setTitle(this.getAreaBannerTitle());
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

    this.dialogue.refreshLanguage();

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
    this.shrines.add(x, y, checkpointId);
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
    if (!isArenaActive()) {
      this.pickups.addPotion(x, y);
    }
  }

  /**
   * Coloca um item de equipamento no chão (ex.: ao derrotar um chefe).
   * Se o herói já tem o item, nada acontece.
   */
  protected placeItem(itemId: ItemId, x: number, y: number): void {
    if (!ownsItem(itemId) && !isArenaActive()) {
      this.pickups.addItem(itemId, x, y);
    }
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
   * Congela a ação por `duration` ms quando um golpe acerta (ver
   * systems/hitStop). Na tela de fim de jogo, não.
   */
  protected hitStop(duration: number): void {
    if (!this.gameOver) {
      this.freeze.start(duration);
    }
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
    if (shield && this.enemyBrain.isBlockedByShield(enemy, shield)) {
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

      this.enemyBrain.interrupt(enemy);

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

  /** Arena: só o chefe fica na área, e a vida vem da luta anterior. */
  private setupArenaFight(): void {
    for (const enemy of this.enemies) {
      if (!enemy.defeated) {
        this.removeEnemy(enemy);
      }
    }

    this.playerHealth = getArenaPlayerHealth(getHeroStats().maxHealth);
    this.arena.showTimer();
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
      this.arena.onBossDefeated();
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
      this.arena.bossDown ||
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
      this.arena.showResult(false);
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

  protected showGameOver(isVictory: boolean): void {
    this.gameOver = true;
    this.physics.world.pause();

    // Toques guardados de antes (de tanto atacar) não podem escolher nada por você.
    this.touch.clearPending();
    this.touch.setHidden(true);

    audio.stopMusic();
    audio.play(isVictory ? "victory" : "defeat");

    this.endScreen.show(isVictory);
  }

  /** Fecha a tela de vitória: o jogo continua de onde parou. */
  private continueExploring(): void {
    this.gameOver = false;
    this.endScreen.close();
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
    if (!this.gameOver && !this.transitioning) {
      this.arena.tick(delta);
    }

    // Congelamento do golpe (hit-stop): nada se mexe até ele acabar.
    if (this.freeze.update(!this.gameOver)) {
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
      // No celular, quem escolhe são os botões da tela (ver ui/endScreen).
      // Os toques de Atacar/Usar não escolhem nada (ficam escondidos e são descartados).
      this.touch.clearPending();

      if (this.endScreen.isVictory) {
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
    this.touch.setHidden(this.dialogue.isOpen || this.data.get("cutscene") === true);

    if (this.dialogue.isOpen) {
      this.getPhysicsBody(this.player).setVelocity(0, 0);
      animatePlayerWalk(this.player, false, this.time.now);

      const tapped = this.dialogue.consumeTap();

      if (this.justPressedInteract() || tapped) {
        this.dialogue.advance();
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
      this.shrines.update();
    }

    // O mato se mexe quando o herói passa por dentro dele.
    brushScenery(this, this.player.body.x, this.player.body.y);
    this.drawGuard();

    this.pickups.update();

    for (const enemy of this.enemies) {
      if (enemy.defeated) continue;

      this.enemyBrain.update(enemy);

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

  /** Cor dos tiros dos inimigos à distância. As áreas podem trocar (ex.: fogo na cidadela). */
  protected enemyProjectileColor(base: number): number {
    return base;
  }

  /** Persegue o herói (ver characters/movement). Devolve a distância até ele. */
  protected chasePlayer(
    character: CharacterSprite,
    speed: number,
    minDistance: number,
    sightRange: number,
    depthOffset: number,
  ): number {
    return chaseTarget(
      this.player.body,
      character,
      speed,
      minDistance,
      sightRange,
      depthOffset,
    );
  }

  protected syncCharacter(character: CharacterSprite, depthOffset: number): void {
    syncCharacter(character, depthOffset);
  }

  protected getPhysicsBody(character: CharacterSprite): Phaser.Physics.Arcade.Body {
    return getPhysicsBody(character);
  }
}
