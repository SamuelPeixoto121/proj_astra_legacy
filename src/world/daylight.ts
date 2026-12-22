// Luz do dia, para o mundo em paz: um filtro que CLAREIA o mapa (cada cor é
// multiplicada por 1 + a cor da luz). Escurecer dá para fazer com o modo
// MULTIPLY do Phaser; clarear sem lavar as cores precisa de um modo próprio.

import Phaser from "phaser";
import { isWorldAtPeace } from "../systems/peace";

/** Logo acima do filtro da noite (forestLighting.ts) e abaixo da interface. */
const DEPTH = 2630;
/** Logo acima do chão: clareia só a grama e as trilhas. */
export const GROUND_LIGHT_DEPTH = -500;

let sunlightMode: number | undefined;

/** Não faz nada durante a história (ou sem WebGL: fica só o filtro mais claro). */
export function createDaylight(scene: Phaser.Scene, color: number, depth: number = DEPTH): void {
  const { renderer } = scene;

  if (!isWorldAtPeace() || !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) {
    return;
  }

  // resultado = mapa * luz + mapa
  if (sunlightMode === undefined) {
    renderer.addBlendMode([renderer.gl.DST_COLOR, renderer.gl.ONE], renderer.gl.FUNC_ADD);
    // O Phaser 4.2 devolve o número do modo com 1 a menos: usa a posição real.
    sunlightMode = renderer.blendModes.length - 1;
  }

  const light = scene.add
    .rectangle(0, 0, scene.scale.width, scene.scale.height, color)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(depth)
    .setBlendMode(sunlightMode);
  const resize = (size: Phaser.Structs.Size): void => {
    light.setSize(size.width, size.height);
  };

  scene.scale.on("resize", resize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off("resize", resize));
}
