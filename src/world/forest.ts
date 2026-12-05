// Cenário da Floresta Sussurrante: chão, trilha, árvores e placas (em pixel art).

import Phaser from "phaser";
import {
  ASTRAL_GATE_POSITION,
  FOREST_WEST_TRAIL,
  VILLAGE_PORTAL_POSITION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "../config";
import { createSeededRandom, distanceToLine } from "./geometry";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { registerOccluder } from "./seeThrough";

export interface ForestWorld {
  /** Obstáculos das árvores, usados pela cena para criar as colisões. */
  treeColliders: Phaser.GameObjects.Rectangle[];
  /** Desenhos das árvores (o ambiente solta folhas das copas). */
  trees: Phaser.GameObjects.Image[];
  /** Placas do mapa; a cena preenche o texto conforme o idioma. */
  signs: {
    trail: Phaser.GameObjects.Text;
    forest: Phaser.GameObjects.Text;
  };
}

export function createForestWorld(scene: Phaser.Scene): ForestWorld {
  drawGroundAndPaths(scene);
  const trees: Phaser.GameObjects.Image[] = [];
  const treeColliders = createTrees(scene, trees);
  const signs = createLandmarks(scene);

  return { treeColliders, trees, signs };
}

/** Quadros de cada árvore na folha "forest-trees": reta, inclinada 2 e 3 px. */
export const TREE_LEAN_FRAMES = 3;

// Chão em pixel art: desenhado uma vez numa textura pequena (1 pixel da
// textura = 1 pixel da arte) e mostrado ampliado PIXEL_SCALE vezes, para
// combinar com os sprites dos personagens.
const GROUND_TEXTURE = "forest-ground";

// Paleta Endesga 32 (a mesma dos sprites, ver scripts/pixel-art/palette.ts).
const GROUND_COLORS = {
  grass: 0x3e8948,
  grassLight: 0x63c74d,
  grassDark: 0x265c42,
  dirt: 0xe4a672,
  dirtLight: 0xead4aa,
  dirtMid: 0xb86f50,
  dirtEdge: 0x733e39,
  leaves: 0x3e8948,
} as const;

/** Trilha principal, do sul da vila até o norte (rumo às Ruínas). */
const MAIN_TRAIL = [
  { x: 790, y: WORLD_HEIGHT },
  { x: 790, y: 870 },
  { x: 720, y: 760 },
  { x: 820, y: 650 },
  { x: 800, y: 500 },
  { x: 850, y: 380 },
  // Continuação ao norte, rumo às Ruínas do Santuário.
  { x: 865, y: 230 },
  { x: 850, y: 0 },
] as const;

/** Meia largura das trilhas, em pixels do mundo. */
const MAIN_TRAIL_HALF_WIDTH = 40;
const WEST_TRAIL_HALF_WIDTH = 30;

function drawGroundAndPaths(scene: Phaser.Scene): void {
  // A textura não muda: ao voltar para a Floresta, reaproveita a já desenhada.
  if (!scene.textures.exists(GROUND_TEXTURE)) {
    paintGroundTexture(scene);
  }

  scene.add.image(0, 0, GROUND_TEXTURE).setOrigin(0).setScale(PIXEL_SCALE);
}

function paintGroundTexture(scene: Phaser.Scene): void {
  const width = Math.ceil(WORLD_WIDTH / PIXEL_SCALE);
  const height = Math.ceil(WORLD_HEIGHT / PIXEL_SCALE);
  const texture = scene.textures.createCanvas(GROUND_TEXTURE, width, height);

  if (!texture) {
    return;
  }

  const context = texture.getContext();
  const image = context.createImageData(width, height);
  const random = createSeededRandom(2741);

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      // Centro deste pixel no mundo.
      const x = (px + 0.5) * PIXEL_SCALE;
      const y = (py + 0.5) * PIXEL_SCALE;
      const roll = random(1);

      let color = grassColor(px, py, roll);

      // Trilha principal: borda escura, faixa média e terra clara no meio.
      const mainEdge = MAIN_TRAIL_HALF_WIDTH - distanceToLine(x, y, MAIN_TRAIL);

      if (mainEdge >= 0) {
        color = dirtColor(mainEdge, roll);
      } else {
        // Trilha a oeste da vila, até o Selo Astral (Capítulo 5): mais
        // estreita e coberta de folhas, porque ninguém passa por ali há séculos.
        const westEdge =
          WEST_TRAIL_HALF_WIDTH - distanceToLine(x, y, FOREST_WEST_TRAIL);

        if (westEdge >= 0) {
          color = roll < 0.22 ? GROUND_COLORS.leaves : dirtColor(westEdge, roll);
        }
      }

      const i = (py * width + px) * 4;

      image.data[i] = (color >> 16) & 0xff;
      image.data[i + 1] = (color >> 8) & 0xff;
      image.data[i + 2] = color & 0xff;
      image.data[i + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  texture.refresh();
}

/** Grama com manchas mais claras/escuras (pixels alternados) e pontinhos. */
function grassColor(px: number, py: number, roll: number): number {
  if (roll < 0.03) return GROUND_COLORS.grassLight;
  if (roll < 0.06) return GROUND_COLORS.grassDark;

  const patch = Math.sin(px / 23 + Math.sin(py / 17)) + Math.cos(py / 19 - px / 41);
  const checker = (px + py) % 2 === 0;
  const sparse = px % 2 === 0 && py % 2 === 0;

  if ((patch > 1.3 && checker) || (patch > 0.9 && sparse)) return GROUND_COLORS.grassLight;
  if ((patch < -1.4 && checker) || (patch < -1 && sparse)) return GROUND_COLORS.grassDark;

  return GROUND_COLORS.grass;
}

/** Terra da trilha; `edge` = distância (no mundo) até a beira. */
function dirtColor(edge: number, roll: number): number {
  if (edge < PIXEL_SCALE) return GROUND_COLORS.dirtEdge;
  if (edge < PIXEL_SCALE * 2.5) return GROUND_COLORS.dirtMid;
  if (roll < 0.08) return GROUND_COLORS.dirtLight;
  if (roll < 0.12) return GROUND_COLORS.dirtMid;

  return GROUND_COLORS.dirt;
}

function createTrees(
  scene: Phaser.Scene,
  images: Phaser.GameObjects.Image[],
): Phaser.GameObjects.Rectangle[] {
  const colliders: Phaser.GameObjects.Rectangle[] = [];

  // Gerador "aleatório" com semente fixa: a floresta é sempre igual.
  const random = createSeededRandom(7351);

  for (let i = 0; i < 105; i++) {
    const x = 35 + random(WORLD_WIDTH - 70);
    const y = 35 + random(WORLD_HEIGHT - 70);

    // Mantém a trilha livre.
    if (Math.abs(x - 790) < 105 && y > 340) {
      continue;
    }

    // Mantém a clareira do chefe livre.
    if (Phaser.Math.Distance.Between(x, y, 850, 380) < 115) {
      continue;
    }

    // O tamanho é sorteado ANTES da regra abaixo para não mudar a sequência
    // de sorteios: assim as outras árvores continuam nos mesmos lugares.
    const size = 0.75 + random(0.6);

    // Mantém livre a trilha ao norte (rumo às Ruínas).
    if (Math.abs(x - 855) < 80 && y < 380) {
      continue;
    }

    // Mantém livres a trilha a oeste (rumo ao Selo Astral) e o portal da vila.
    if (
      distanceToLine(x, y, FOREST_WEST_TRAIL) < 80 ||
      Phaser.Math.Distance.Between(
        x,
        y,
        VILLAGE_PORTAL_POSITION.x,
        VILLAGE_PORTAL_POSITION.y,
      ) < 80 ||
      // E o Portal Astral (Capítulo 6), a leste da vila.
      Phaser.Math.Distance.Between(
        x,
        y,
        ASTRAL_GATE_POSITION.x,
        ASTRAL_GATE_POSITION.y,
      ) < 110
    ) {
      continue;
    }

    colliders.push(createTree(scene, x, y, size, images));
  }

  return colliders;
}

function createTree(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  images: Phaser.GameObjects.Image[],
): Phaser.GameObjects.Rectangle {
  // Árvores em pixel art: as menores usam os desenhos menores
  // (quadros 2 e 3 da folha), as maiores os grandes (0 e 1).
  const variant = Math.round(x + y) % 2;
  // Cada árvore tem 3 quadros (inclinações para o vento, ver forestAmbience).
  const frame = (size < 1 ? 2 + variant : variant) * TREE_LEAN_FRAMES;

  // Linha 37 da arte = base do tronco, que fica no chão.
  const trunkBase = y + 23 * size;

  const treeImage = scene.add
    .image(x, trunkBase, "forest-trees", frame)
    .setScale(PIXEL_SCALE)
    .setOrigin(0.5, 37 / 40)
    // Profundidade pela base do tronco, na mesma conta dos personagens
    // (pés + FEET_DEPTH_OFFSET): quem está acima da base fica atrás da copa.
    .setDepth(trunkBase + FEET_DEPTH_OFFSET);

  // Fica meio transparente quando o herói passa atrás da copa.
  registerOccluder(scene, treeImage);
  treeImage.setData("baseFrame", frame);
  images.push(treeImage);

  // Obstáculo invisível no tronco, usado para colisão.
  const obstacle = scene.add.rectangle(
    x,
    y + 15 * size,
    22 * size,
    16 * size,
    0xffffff,
  );

  obstacle.setVisible(false);
  scene.physics.add.existing(obstacle, true);

  return obstacle;
}

function createLandmarks(scene: Phaser.Scene): ForestWorld["signs"] {
  const trail = scene.add
    .text(790, 1080, "", {
      fontFamily: "Georgia, serif",
      fontSize: "15px",
      color: "#e4d6a8",
      stroke: "#1a251b",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(2000);

  scene.add.circle(850, 380, 75, 0x789b66, 0.12);
  scene.add.circle(850, 380, 48, 0x9ebd7c, 0.08);

  const forest = scene.add
    .text(850, 300, "", {
      fontFamily: "Georgia, serif",
      fontSize: "18px",
      color: "#c8d6b0",
      stroke: "#15251a",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(2000);

  return { trail, forest };
}
