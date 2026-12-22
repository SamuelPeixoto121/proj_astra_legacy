// Inteligência dos inimigos comuns: passear, perseguir, avisar o golpe,
// atacar de perto, atirar, defender com escudo e explodir.
//
// Não conhece a cena inteira, só o que está em EnemyWorld (onde está o herói,
// como machucá-lo...). Os dados de cada inimigo ficam em systems/enemies.ts.

import Phaser from "phaser";
import { audio } from "../audio/engine";
import { chaseTarget, getPhysicsBody, syncCharacter } from "../characters/movement";
import { ENEMY_WANDER } from "../config";
import {
  createDeathBurst,
  createImpactEffect,
  createShockwave,
  createSlamWarning,
  createSlashEffect,
  showDamageNumber,
} from "../effects/combatEffects";
import { TEXTS, type Localized } from "../i18n/texts";
import {
  animateMovement,
  getPixelSprite,
  isPlayingOneShot,
  playPixelAnim,
} from "../sprites/pixelSprites";
import type { AchievementId } from "./achievements";
import {
  drawEnemyHealthBar,
  type Enemy,
  type ExplosiveAttack,
  type MeleeAttack,
  type RangedAttack,
  type ShieldDefense,
} from "./enemies";
import type { ProjectileOptions } from "./projectiles";

/** O que os inimigos precisam saber e poder fazer na área em que estão. */
export interface EnemyWorld {
  /** Posição do herói. */
  readonly hero: { x: number; y: number };
  readonly enemies: readonly Enemy[];
  distanceToPlayer(x: number, y: number): number;
  playerUntouchable(): boolean;
  /** Intangíveis só podem ser vistos e atingidos onde há luz. */
  isRevealed(x: number, y: number): boolean;
  /** Mundo em paz: o inimigo só passeia, até ser provocado. */
  isCalm(enemy: Enemy): boolean;
  damagePlayer(amount: number, source: { x: number; y: number }): void;
  fireProjectile(x: number, y: number, angle: number, options: ProjectileOptions): void;
  enemyProjectileColor(base: number): number;
  /** Tira do mapa sem recompensa (ex.: quem explodiu). */
  removeEnemy(enemy: Enemy): void;
  /** Derrota de verdade: dá experiência e pode deixar poção. */
  defeatEnemy(enemy: Enemy): void;
  unlockAchievement(id: AchievementId): void;
  /** Aviso curto no topo da tela. */
  notify(text: Localized): void;
}

export class EnemyBrain {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: EnemyWorld,
  ) {}

  /**
   * Inimigo comum: passeia perto de casa enquanto o herói está longe;
   * quando o herói chega perto, persegue e ataca ao alcance.
   */
  update(enemy: Enemy): void {
    const { stats, explosive } = enemy.definition;
    const { x, y } = enemy.sprite.body;

    // Pavio aceso: nada mais importa, só esperar a explosão.
    if (explosive && enemy.fuseEndsAt > 0) {
      this.updateFuse(enemy, explosive);
      return;
    }

    if (this.world.isCalm(enemy) || this.world.distanceToPlayer(x, y) >= stats.sightRange) {
      if (enemy.definition.melee && enemy.meleeState !== "approach") {
        // Perdeu o herói de vista: cancela o golpe e volta a passear.
        this.clearWarning(enemy);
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

    const distance = chaseTarget(
      this.world.hero,
      enemy.sprite,
      stats.speed,
      stats.stopDistance,
      stats.sightRange,
      10,
    );

    this.animateEnemy(enemy);

    if (
      distance > stats.attackReach ||
      this.scene.time.now - enemy.lastAttackAt < stats.attackCooldown
    ) {
      return;
    }

    enemy.lastAttackAt = this.scene.time.now;

    const pixelSprite = getPixelSprite(enemy.sprite.container);

    if (pixelSprite) {
      playPixelAnim(pixelSprite, "attack");
    }

    // Pequeno "pulo" para o jogador ver o ataque. Só a altura muda:
    // a largura (scaleX) guarda o espelhamento do desenho.
    this.scene.tweens.add({
      targets: enemy.sprite.container,
      scaleY: 1.18,
      duration: 90,
      yoyo: true,
      ease: "Quad.Out",
    });

    this.world.damagePlayer(stats.damage, enemy.sprite.body);
  }

  /** Levou golpe no meio do aviso: o ataque é cortado e o inimigo fica atordoado. */
  interrupt(enemy: Enemy): void {
    const { melee } = enemy.definition;

    if (!melee || enemy.meleeState !== "windup") {
      return;
    }

    const now = this.scene.time.now;

    this.clearWarning(enemy);
    enemy.meleeState = "recover";
    enemy.meleeUntil = now + melee.recover * 0.8;
    enemy.strikeAt = 0;
    enemy.lastAttackAt = now;
  }

  /**
   * Golpe com aviso: aproxima (o lobo rodeia), PARA e pisca em vermelho com uma
   * linha no chão (dá tempo de rolar ou defender), investe numa direção
   * travada, e fica parado e vulnerável antes de recomeçar.
   */
  private updateMeleeEnemy(enemy: Enemy, melee: MeleeAttack): void {
    const { stats } = enemy.definition;
    const now = this.scene.time.now;
    const body = getPhysicsBody(enemy.sprite);
    const { x, y } = enemy.sprite.body;
    const dx = this.world.hero.x - x;
    const dy = this.world.hero.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const toX = dx / distance;
    const toY = dy / distance;
    const pixel = getPixelSprite(enemy.sprite.container);

    syncCharacter(enemy.sprite, 10);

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

        if (wantsToAttack && !this.world.playerUntouchable()) {
          enemy.meleeState = "windup";
          enemy.meleeUntil = now + melee.windup;
          enemy.strikeAt = enemy.meleeUntil;
          enemy.strikeHit = false;
          enemy.strikeDirX = toX;
          enemy.strikeDirY = toY;
          body.setVelocity(0, 0);

          if (pixel) {
            playPixelAnim(pixel, this.scene.anims.exists(`${pixel.texture.key}:charge`) ? "charge" : "idle");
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
        this.drawWarning(enemy, melee, 1 - left / melee.windup);

        if (now >= enemy.meleeUntil) {
          this.clearWarning(enemy);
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
          this.world.damagePlayer(stats.damage, enemy.sprite.body);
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
      this.clearWarning(enemy);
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
  private drawWarning(enemy: Enemy, melee: MeleeAttack, progress: number): void {
    const warn = (enemy.warn ??= this.scene.add.graphics());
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

  private clearWarning(enemy: Enemy): void {
    enemy.warn?.clear();
  }

  /**
   * Inimigo que explode: corre até o herói e, perto dele, para e acende o
   * pavio (pisca, cresce e mostra o círculo da explosão no chão).
   */
  private updateExplosiveEnemy(enemy: Enemy, explosive: ExplosiveAttack): void {
    const { stats } = enemy.definition;
    const distance = chaseTarget(
      this.world.hero,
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

    enemy.fuseEndsAt = this.scene.time.now + explosive.fuseTime;
    getPhysicsBody(enemy.sprite).setVelocity(0, 0);

    const emberPixel = getPixelSprite(enemy.sprite.container);

    if (emberPixel && this.scene.anims.exists(`${emberPixel.texture.key}:fuse`)) {
      playPixelAnim(emberPixel, "fuse");
    }

    createSlamWarning(this.scene, x, y, explosive.radius, explosive.fuseTime, true);
    audio.play("fuse");
    this.world.notify(TEXTS.chapter4.fuse);

    // Pisca e incha cada vez mais rápido até estourar.
    this.scene.tweens.add({
      targets: enemy.sprite.container,
      scale: 1.45,
      duration: explosive.fuseTime,
      ease: "Quad.In",
    });
    this.scene.tweens.add({
      targets: enemy.sprite.container,
      alpha: { from: 1, to: 0.35 },
      duration: 110,
      yoyo: true,
      repeat: -1,
    });
  }

  /** Espera o pavio queimar e explode. */
  private updateFuse(enemy: Enemy, explosive: ExplosiveAttack): void {
    getPhysicsBody(enemy.sprite).setVelocity(0, 0);

    if (this.scene.time.now >= enemy.fuseEndsAt) {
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

    this.world.removeEnemy(enemy);

    createDeathBurst(this.scene, x, y, enemy.definition.colors.death);
    createImpactEffect(this.scene, x, y, 0xffb347, 16, radius);
    createShockwave(this.scene, x, y, radius);
    audio.play("explosion");
    this.scene.cameras.main.shake(180, 0.008);

    if (this.world.distanceToPlayer(x, y) <= radius) {
      this.world.damagePlayer(enemy.definition.stats.damage, { x, y });
    }

    // A explosão também fere os outros inimigos (dá para usar a favor).
    for (const other of this.world.enemies) {
      const position = other.sprite.body;

      if (
        other.defeated ||
        Phaser.Math.Distance.Between(x, y, position.x, position.y) > radius
      ) {
        continue;
      }

      other.health = Math.max(0, other.health - explosive.enemyDamage);
      showDamageNumber(
        this.scene,
        position.x,
        position.y,
        explosive.enemyDamage,
        other.definition.colors.damageText,
      );
      drawEnemyHealthBar(other);

      if (other.health <= 0) {
        this.world.defeatEnemy(other);
        this.world.unlockAchievement("chainReaction");
      }
    }
  }

  /**
   * Inimigo com escudo: persegue o herói com o escudo virado para ele.
   * Ao atacar, trava a direção, ergue a espada (aviso) e golpeia à frente;
   * depois fica parado um tempo com a guarda baixa.
   */
  private updateShieldedEnemy(enemy: Enemy, shield: ShieldDefense): void {
    const now = this.scene.time.now;
    const { stats } = enemy.definition;
    const body = getPhysicsBody(enemy.sprite);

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
      this.world.hero.y - y,
      this.world.hero.x - x,
    );

    const distance = chaseTarget(
      this.world.hero,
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

      if (pixelSprite && this.scene.anims.exists(`${pixelSprite.texture.key}:windup`)) {
        playPixelAnim(pixelSprite, "windup");
      } else this.scene.tweens.add({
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
    const now = this.scene.time.now;
    const { stats } = enemy.definition;
    const { x, y } = enemy.sprite.body;
    const facingX = Math.cos(enemy.facingAngle);
    const facingY = Math.sin(enemy.facingAngle);

    enemy.strikeAt = 0;
    enemy.lastAttackAt = now;
    enemy.guardDownUntil = now + shield.recovery;

    audio.play("swing");
    createSlashEffect(this.scene, x, y, facingX, facingY);

    const strikeSprite = getPixelSprite(enemy.sprite.container);

    if (strikeSprite) playPixelAnim(strikeSprite, "attack");

    const angleToPlayer = Math.atan2(
      this.world.hero.y - y,
      this.world.hero.x - x,
    );
    const inFront =
      Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - enemy.facingAngle)) <=
      shield.strikeArc;

    if (inFront && this.world.distanceToPlayer(x, y) <= stats.attackReach + 22) {
      this.world.damagePlayer(stats.damage, { x, y });
    }
  }

  /** true se o escudo está erguido e virado para o herói. */
  isBlockedByShield(enemy: Enemy, shield: ShieldDefense): boolean {
    if (this.scene.time.now < enemy.guardDownUntil) {
      return false;
    }

    const { x, y } = enemy.sprite.body;
    const angleToPlayer = Math.atan2(
      this.world.hero.y - y,
      this.world.hero.x - x,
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
    const now = this.scene.time.now;
    const { stats } = enemy.definition;
    const body = getPhysicsBody(enemy.sprite);
    const { x, y } = enemy.sprite.body;
    const dx = this.world.hero.x - x;
    const dy = this.world.hero.y - y;
    const distance = Math.max(1, Math.hypot(dx, dy));

    // Mirando: fica parado até o tiro sair.
    if (enemy.shotReadyAt > 0) {
      body.setVelocity(0, 0);

      if (now >= enemy.shotReadyAt) {
        enemy.shotReadyAt = 0;
        enemy.lastAttackAt = now;

        const shooter = getPixelSprite(enemy.sprite.container);

        if (shooter) playPixelAnim(shooter, "attack");

        this.world.fireProjectile(x, y - 8, Math.atan2(dy, dx), {
          speed: ranged.projectileSpeed,
          damage: stats.damage,
          range: ranged.projectileRange,
          color: this.world.enemyProjectileColor(ranged.projectileColor),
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

      this.scene.tweens.add({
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
    const now = this.scene.time.now;
    const body = getPhysicsBody(enemy.sprite);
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
    const velocity = getPhysicsBody(enemy.sprite).velocity;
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
      this.scene.anims.exists(`${pixelSprite.texture.key}:walk-down`);

    if (pixelSprite && vertical) {
      if (!isPlayingOneShot(pixelSprite)) {
        playPixelAnim(pixelSprite, velocity.y > 0 ? "walk-down" : "walk-up");
      }
    } else if (pixelSprite) {
      // Quem tem escudo (Cavaleiro de Gelo) para na pose de guarda e corre quando persegue.
      const sheet = pixelSprite.texture.key;
      const stats = enemy.definition.stats;
      const guardUp = !!enemy.definition.shield && this.scene.time.now >= enemy.guardDownUntil;
      const fast =
        Math.hypot(velocity.x, velocity.y) > (stats.speed + stats.wanderSpeed) / 2 &&
        this.scene.anims.exists(`${sheet}:run`);

      if (enemy.strikeAt > 0 || isPlayingOneShot(pixelSprite)) {
        // não corta o preparo do golpe, o ataque nem o dano
      } else if (guardUp && !moving && this.scene.anims.exists(`${sheet}:block`)) {
        playPixelAnim(pixelSprite, "block");
      } else if (fast) {
        playPixelAnim(pixelSprite, "run");
      } else {
        animateMovement(pixelSprite, moving);
      }
    } else {
      container.setAngle(moving ? Math.sin(this.scene.time.now / 90) * 4 : 0);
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
      this.scene.time.now >= enemy.guardDownUntil,
    );

    // Intangível: translúcido e sem barra de vida fora da luz.
    if (enemy.definition.ethereal) {
      const revealed = this.world.isRevealed(body.x, body.y);

      container.setAlpha(revealed ? 1 : 0.3);
      enemy.healthBar.setVisible(revealed);
    }
  }
}
