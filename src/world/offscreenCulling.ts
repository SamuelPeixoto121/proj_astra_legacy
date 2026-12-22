// Não desenha o que está fora da tela. A Phaser prepara todos os objetos do
// mapa a cada quadro, mesmo os que estão longe da câmera; nos Picos são mais
// de mil, e em celulares fracos isso deixa o jogo lento.
//
// Nada muda nos objetos (nem "visible"): eles só ficam de fora da lista de
// desenho daquele quadro. O que não tem um tamanho confiável (recipientes,
// desenhos livres, partículas) continua sendo sempre desenhado.

import Phaser from "phaser";

/** Folga (px) em volta da tela, para nada sumir antes de sair dela. */
const MARGIN = 64;

/** Tipos com posição e tamanho confiáveis. */
const CULLED_TYPES = new Set(["Image", "Sprite", "Ellipse", "Arc", "Rectangle"]);

type SizedObject = Phaser.GameObjects.Image;

function isOnScreen(object: SizedObject, view: Phaser.Geom.Rectangle): boolean {
  // Na maior distância possível da posição, para valer com qualquer origem ou rotação.
  const reach = Math.abs(object.displayWidth) + Math.abs(object.displayHeight) + MARGIN;

  return (
    object.x + reach >= view.x &&
    object.x - reach <= view.right &&
    object.y + reach >= view.y &&
    object.y - reach <= view.bottom
  );
}

export function skipOffscreenObjects(scene: Phaser.Scene): void {
  scene.cameras.getVisibleChildren = (children, camera) =>
    children.filter((child) => {
      if (!child.willRender(camera)) {
        return false;
      }

      const object = child as SizedObject;

      if (
        !CULLED_TYPES.has(child.type) ||
        object.scrollFactorX !== 1 ||
        object.scrollFactorY !== 1
      ) {
        return true;
      }

      return isOnScreen(object, camera.worldView);
    });
}
