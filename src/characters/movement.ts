// Movimento básico dos personagens (inimigos, chefes e herói).

import type Phaser from "phaser";
import type { CharacterSprite } from "./types";

export function getPhysicsBody(character: CharacterSprite): Phaser.Physics.Arcade.Body {
  return character.body.body as Phaser.Physics.Arcade.Body;
}

/** Mantém o desenho do personagem junto do corpo físico. */
export function syncCharacter(character: CharacterSprite, depthOffset: number): void {
  character.container.setPosition(character.body.x, character.body.y);
  character.container.setDepth(character.body.y + depthOffset);
}

/**
 * Faz um personagem perseguir o alvo quando ele está dentro do alcance de
 * visão. Devolve a distância até o alvo.
 */
export function chaseTarget(
  target: { x: number; y: number },
  character: CharacterSprite,
  speed: number,
  minDistance: number,
  sightRange: number,
  depthOffset: number,
): number {
  const dx = target.x - character.body.x;
  const dy = target.y - character.body.y;
  const distance = Math.hypot(dx, dy);

  const body = getPhysicsBody(character);

  if (distance > minDistance && distance < sightRange) {
    body.setVelocity((dx / distance) * speed, (dy / distance) * speed);
  } else {
    body.setVelocity(0, 0);
  }

  syncCharacter(character, depthOffset);

  return distance;
}
