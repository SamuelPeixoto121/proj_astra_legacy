// Aparência e animações do herói, em pixel art.
// O herói tem animações de frente, de costas e de lado (folhas geradas por
// scripts/pixel-art); virado para a esquerda, usa as de lado espelhadas.
// Cada combinação de armadura e arma tem a sua folha de sprites, então trocar
// de equipamento troca a folha (ver setPlayerLook).

import Phaser from "phaser";
import type { ArmorId, WeaponId } from "../types";
import type { CharacterSprite } from "./types";
import {
  addPixelSprite,
  currentAnimName,
  isPlayingOneShot,
  playPixelAnim,
  type SheetKey,
} from "../sprites/pixelSprites";

export type PlayerDirection = "down" | "up" | "left" | "right";

/** O desenho do herói, sem física (usado também na tela de equipamento). */
export interface PlayerFigure {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  direction: PlayerDirection;
}

export interface PlayerSprite extends CharacterSprite, PlayerFigure {}

/** Linha dos pés na arte do herói (quadros de 32x32). */
const HERO_FOOT_ROW = 28;
/** Onde os pés ficam no container (o centro do container é o corpo físico). */
const HERO_FOOT_Y = 14;

const SKIN = 0xe8b796;

/** Folha usada por cada armadura e por cada arma (null = sem item). */
const ARMOR_SHEETS: Record<ArmorId | "none", string> = {
  travelerTunic: "tunic",
  stoneArmor: "stone",
  emberMantle: "ember",
  none: "none",
};

const WEAPON_SHEETS: Record<WeaponId | "none", string> = {
  ironSword: "iron",
  corruptedBlade: "corrupted",
  glacialBlade: "glacial",
  none: "none",
};

export function createPlayer(
  scene: Phaser.Scene,
  x: number,
  y: number,
): PlayerSprite {
  const body = scene.add.rectangle(x, y, 22, 18, 0xffffff);

  body.setVisible(false);
  scene.physics.add.existing(body);

  const figure = createPlayerFigure(scene, x, y);

  figure.container.setDepth(1010);

  return { ...figure, body };
}

/** Desenha o herói de frente em (x, y), sem física. */
export function createPlayerFigure(
  scene: Phaser.Scene,
  x: number,
  y: number,
): PlayerFigure {
  const container = scene.add.container(x, y);

  // Sombra transparente: combina com qualquer chão.
  container.add(scene.add.ellipse(0, HERO_FOOT_Y - 1, 34, 12, 0x101810, 0.45));

  const sprite = addPixelSprite(
    scene,
    container,
    "hero-tunic-iron",
    HERO_FOOT_ROW,
    HERO_FOOT_Y,
  );

  const figure: PlayerFigure = { container, sprite, direction: "down" };

  playPixelAnim(sprite, "idle-down");

  return figure;
}

/** Nome da direção nas folhas: a esquerda usa a animação da direita espelhada. */
function sheetDirection(direction: PlayerDirection): "down" | "up" | "right" {
  return direction === "left" ? "right" : direction;
}

/**
 * Vira o herói para a direção em que ele está olhando.
 * Nas diagonais, usa a pose de lado.
 */
export function updatePlayerDirection(
  player: PlayerFigure,
  facingX: number,
  facingY: number,
): void {
  let direction: PlayerDirection;

  if (facingX > 0) direction = "right";
  else if (facingX < 0) direction = "left";
  else if (facingY < 0) direction = "up";
  else direction = "down";

  if (direction === player.direction) {
    return;
  }

  player.direction = direction;
  player.sprite.setFlipX(direction === "left");

  // Continua a mesma ação (andar, parado...) já na direção nova.
  const action = currentAnimName(player.sprite).split("-")[0] || "idle";

  playPixelAnim(player.sprite, `${action}-${sheetDirection(direction)}`);
}

/** Animação de andar ou de parado (sem cortar ataque, rolamento ou dano). */
export function animatePlayerWalk(
  player: PlayerFigure,
  moving: boolean,
  _time?: number,
  guarding = false,
): void {
  if (isPlayingOneShot(player.sprite)) {
    return;
  }

  // Defendendo (botão direito): escudo erguido, parado ou andando.
  const action = guarding ? (moving ? "guardwalk" : "guard") : moving ? "walk" : "idle";

  playPixelAnim(player.sprite, `${action}-${sheetDirection(player.direction)}`);
}

/** Golpe de espada na direção em que o herói está olhando. */
export function animateSwordSwing(
  _scene: Phaser.Scene,
  player: PlayerFigure,
): void {
  player.sprite.play(
    `${player.sprite.texture.key}:attack-${sheetDirection(player.direction)}`,
  );
}

/** Rolamento: o herói vira uma bola girando durante `duration` ms. */
export function animatePlayerRoll(player: PlayerFigure, duration: number): void {
  player.sprite.play({
    key: `${player.sprite.texture.key}:roll-${sheetDirection(player.direction)}`,
    duration,
  });
}

/** Pisca em branco e recua um pouco ao tomar dano. */
export function animatePlayerHurt(player: PlayerFigure): void {
  player.sprite.play(
    `${player.sprite.texture.key}:hurt-${sheetDirection(player.direction)}`,
  );
}

/**
 * Soco (herói sem arma): um punho sai do corpo na direção (facingX,
 * facingY) e volta. `side` (1 ou -1) escolhe a mão: alternar dá a
 * sensação de uma sequência de socos.
 */
export function animatePunch(
  scene: Phaser.Scene,
  player: PlayerSprite,
  facingX: number,
  facingY: number,
  side: 1 | -1,
): void {
  const { x, y } = player.body;
  // A mão fica um pouco para o lado (perpendicular à direção do soco).
  const handX = x - facingY * 7 * side;
  const handY = y - 4 + facingX * 7 * side;

  const fist = scene.add
    .rectangle(handX, handY, 9, 9, SKIN)
    .setStrokeStyle(3, 0x181425)
    // Olhando para cima, o braço fica atrás do corpo.
    .setDepth(facingY < 0 ? y + 40 : y + 60);

  scene.tweens.add({
    targets: fist,
    x: handX + facingX * 24,
    y: handY + facingY * 24,
    duration: 70,
    yoyo: true,
    ease: "Quad.Out",
    onComplete: () => fist.destroy(),
  });
}

/** Equipamento que muda a aparência do herói (null = espaço vazio). */
export interface PlayerLook {
  weapon: WeaponId | null;
  armor: ArmorId | null;
}

/** Troca a folha de sprites do herói conforme a armadura e a arma. */
export function setPlayerLook(player: PlayerFigure, look: PlayerLook): void {
  const armor = ARMOR_SHEETS[look.armor ?? "none"];
  const weapon = WEAPON_SHEETS[look.weapon ?? "none"];
  const sheet = `hero-${armor}-${weapon}` as SheetKey;
  const { sprite } = player;

  if (sprite.texture.key === sheet) {
    return;
  }

  // Mesma animação, no mesmo quadro, só que na folha nova.
  const name = currentAnimName(sprite) || `idle-${sheetDirection(player.direction)}`;
  const frameIndex = sprite.anims.currentFrame?.index ?? 1;

  sprite.setTexture(sheet);
  sprite.play({ key: `${sheet}:${name}`, startFrame: frameIndex - 1 });
}
