// HUD parado durante o zoom da câmera. A Phaser aplica o zoom também ao que
// é fixo na tela (scrollFactor 0): a vida, as poções e os avisos crescem e
// saem pelas bordas. Aqui, só na hora de desenhar, cada item fixo recebe o
// zoom ao contrário; logo depois tudo volta ao valor original, então o resto
// do jogo nem percebe.

import Phaser from "phaser";

type HudItem = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.ScrollFactor;

interface Original {
  item: HudItem;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
}

export function keepHudSteady(scene: Phaser.Scene): void {
  const originals: Original[] = [];

  const before = (): void => {
    const { zoom, centerX, centerY } = scene.cameras.main;

    if (zoom === 1) {
      return;
    }

    for (const child of scene.children.list) {
      const item = child as HudItem;

      if (item.scrollFactorX !== 0 || item.x === undefined) {
        continue;
      }

      const { x, y, scaleX, scaleY } = item;

      originals.push({ item, x, y, scaleX, scaleY });
      item
        .setPosition(centerX + (x - centerX) / zoom, centerY + (y - centerY) / zoom)
        .setScale(scaleX / zoom, scaleY / zoom);
    }
  };

  const after = (): void => {
    for (const { item, x, y, scaleX, scaleY } of originals) {
      item.setPosition(x, y).setScale(scaleX, scaleY);
    }

    originals.length = 0;
  };

  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, before);
  scene.events.on(Phaser.Scenes.Events.RENDER, after);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.PRE_RENDER, before);
    scene.events.off(Phaser.Scenes.Events.RENDER, after);
  });
}
