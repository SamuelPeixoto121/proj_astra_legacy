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
import { registerReactive } from "./reactiveScenery";
import { createForestDecor } from "./forestDecor";
import { createPondLife } from "./forestPond";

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
  // Água em movimento e peixe pulando (por cima do chão pintado).
  createPondLife(scene);
  const trees: Phaser.GameObjects.Image[] = [];
  const treeColliders = [...createTrees(scene, trees), ...createPondColliders(scene)];

  // Mata baixa (arbustos, samambaias, pedras...) em volta de tudo.
  treeColliders.push(...createForestDecor(scene));
  const signs = createLandmarks(scene);

  return { treeColliders, trees, signs };
}

/** Quadros de cada árvore na folha "forest-trees": reta, inclinada 2 e 3 px. */
export const TREE_LEAN_FRAMES = 3;

// Chão em pixel art: desenhado uma vez numa textura pequena (1 pixel da
// textura = 1 pixel da arte) e mostrado ampliado PIXEL_SCALE vezes, para
// combinar com os sprites dos personagens.
export const GROUND_TEXTURE = "forest-ground";

// Paleta Endesga 32 (a mesma dos sprites, ver scripts/pixel-art/palette.ts).
// Tons fechados de mata densa: a luz (forestLighting) deixa tudo mais noturno.
export const GROUND_COLORS = {
  grass: 0x265c42,
  grassLight: 0x3e8948,
  grassDark: 0x193c3e,
  dirt: 0xb86f50,
  dirtLight: 0xe4a672,
  dirtEdge: 0x733e39,
  moss: 0x3e8948,
  stone: 0xe4a672,
  stoneGray: 0x8b9bb4,
  stoneLight: 0xead4aa,
  sand: 0xead4aa,
  water: 0x124e89,
  waterDeep: 0x262b44,
  sparkle: 0x2ce8f5,
  lily: 0x3e8948,
  lilyLight: 0x63c74d,
  lilyEdge: 0x193c3e,
  flowerPink: 0xf6757a,
  flowerYellow: 0xfee761,
  flowerWhite: 0xffffff,
} as const;

/** Laguinho a leste da trilha (água: não dá para atravessar). */
export const POND = { x: 1150, y: 640, rx: 165, ry: 92 } as const;

/**
 * Distância "normalizada" até a borda do laguinho, com a margem ondulada:
 * < 1 é água, um pouco acima de 1 é a margem.
 */
export function pondEdge(x: number, y: number): number {
  const angle = Math.atan2(y - POND.y, x - POND.x);
  const wobble = 1 + 0.12 * Math.sin(angle * 3) + 0.07 * Math.sin(angle * 7 + 1);

  return Math.hypot((x - POND.x) / POND.rx, (y - POND.y) / POND.ry) / wobble;
}

/** Trilha principal, do sul da vila até o norte (rumo às Ruínas). */
export const MAIN_TRAIL = [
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
export const MAIN_TRAIL_HALF_WIDTH = 40;
export const WEST_TRAIL_HALF_WIDTH = 30;

/** Chão num ponto do mapa: trilha de terra ou grama (efeito de passos). */
export function forestSurfaceAt(x: number, y: number): "grass" | "dirt" {
  const onTrail =
    distanceToLine(x, y, MAIN_TRAIL) <= MAIN_TRAIL_HALF_WIDTH ||
    distanceToLine(x, y, FOREST_WEST_TRAIL) <= WEST_TRAIL_HALF_WIDTH;

  return onTrail ? "dirt" : "grass";
}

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

  const setPixel = (px: number, py: number, color: number): void => {
    if (px < 0 || py < 0 || px >= width || py >= height) return;

    const i = (py * width + px) * 4;

    image.data[i] = (color >> 16) & 0xff;
    image.data[i + 1] = (color >> 8) & 0xff;
    image.data[i + 2] = color & 0xff;
    image.data[i + 3] = 255;
  };

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      // Centro deste pixel no mundo.
      const x = (px + 0.5) * PIXEL_SCALE;
      const y = (py + 0.5) * PIXEL_SCALE;
      const roll = random(1);

      let color = grassColor(px, py, roll);

      // Beira irregular: a grama "invade" a trilha um pouco.
      const wobble = Math.sin(py * 1.7 + px) * 4;

      // Trilha principal: borda escura, terra avermelhada e musgo.
      const mainEdge =
        MAIN_TRAIL_HALF_WIDTH - distanceToLine(x, y, MAIN_TRAIL) + wobble;

      if (mainEdge >= 0) {
        color = dirtColor(mainEdge, roll);
      } else {
        // Trilha a oeste da vila, até o Selo Astral (Capítulo 5): mais
        // estreita e coberta de folhas, porque ninguém passa por ali há séculos.
        const westEdge =
          WEST_TRAIL_HALF_WIDTH - distanceToLine(x, y, FOREST_WEST_TRAIL) + wobble;

        if (westEdge >= 0) {
          color = roll < 0.25 ? GROUND_COLORS.moss : dirtColor(westEdge, roll);
        }
      }

      // Laguinho: barro com capim, areia, água e o fundo mais escuro.
      const pond = pondEdge(x, y);

      if (pond < 1.16) {
        if (pond >= 1.06) color = (px + py) % 3 === 0 ? GROUND_COLORS.grassLight : GROUND_COLORS.dirtEdge;
        else if (pond >= 0.96) color = GROUND_COLORS.sand;
        else if (pond >= 0.9) color = GROUND_COLORS.water;
        else if (pond < 0.7 || (px + py) % 2 === 0) color = GROUND_COLORS.waterDeep;
        else color = GROUND_COLORS.water;

        // Brilhos na água.
        if (pond < 0.88 && (px * 7 + py * 13) % 41 === 0) color = GROUND_COLORS.sparkle;
      }

      setPixel(px, py, color);
    }
  }

  // Pedras gastas no meio da trilha principal (calçamento antigo).
  for (let i = 0; i < 260; i++) {
    const t = random(1);
    const segment = Math.min(MAIN_TRAIL.length - 2, Math.floor(t * (MAIN_TRAIL.length - 1)));
    const a = MAIN_TRAIL[segment];
    const b = MAIN_TRAIL[segment + 1];
    const along = t * (MAIN_TRAIL.length - 1) - segment;
    const side = (random(2) - 1) * (MAIN_TRAIL_HALF_WIDTH - 10);
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // Ponto na linha + deslocamento para o lado (perpendicular).
    const x = a.x + (b.x - a.x) * along - ((b.y - a.y) / length) * side;
    const y = a.y + (b.y - a.y) * along + ((b.x - a.x) / length) * side;

    paintStone(setPixel, Math.round(x / PIXEL_SCALE), Math.round(y / PIXEL_SCALE), random);
  }

  // Vitórias-régias no laguinho (algumas com flor).
  for (let i = 0; i < 9; i++) {
    const angle = random(Math.PI * 2);
    const distance = 0.25 + random(0.5);
    const x = POND.x + Math.cos(angle) * POND.rx * distance;
    const y = POND.y + Math.sin(angle) * POND.ry * distance;

    paintLilyPad(setPixel, Math.round(x / PIXEL_SCALE), Math.round(y / PIXEL_SCALE), i % 3 === 0);
  }

  // Florzinhas na grama.
  for (let i = 0; i < 500; i++) {
    const x = random(WORLD_WIDTH);
    const y = random(WORLD_HEIGHT);

    if (
      distanceToLine(x, y, MAIN_TRAIL) < MAIN_TRAIL_HALF_WIDTH + 6 ||
      distanceToLine(x, y, FOREST_WEST_TRAIL) < WEST_TRAIL_HALF_WIDTH + 6 ||
      pondEdge(x, y) < 1.25
    ) {
      continue;
    }

    const colors = [GROUND_COLORS.flowerYellow, GROUND_COLORS.flowerPink, GROUND_COLORS.flowerWhite];
    const px = Math.round(x / PIXEL_SCALE);
    const py = Math.round(y / PIXEL_SCALE);

    setPixel(px, py, colors[i % 3]);
    setPixel(px + 1, py, GROUND_COLORS.flowerYellow);
  }

  context.putImageData(image, 0, 0);
  texture.refresh();
}

type SetPixel = (px: number, py: number, color: number) => void;

/** Pedra oval (3 a 5 pixels) com contorno de terra e um brilho. */
function paintStone(setPixel: SetPixel, cx: number, cy: number, random: (max: number) => number): void {
  const rx = 2 + random(1.5);
  const ry = 1.3 + random(1);
  const color = random(1) < 0.5 ? GROUND_COLORS.stone : GROUND_COLORS.stoneGray;

  for (let y = -4; y <= 4; y++) {
    for (let x = -5; x <= 5; x++) {
      const d = (x / rx) ** 2 + (y / ry) ** 2;

      if (d <= 1) setPixel(cx + x, cy + y, color);
      else if (d <= 1.9) setPixel(cx + x, cy + y, GROUND_COLORS.dirtEdge);
    }
  }

  setPixel(cx - 1, cy - 1, GROUND_COLORS.stoneLight);

  if (random(1) < 0.4) setPixel(cx + 1, cy, GROUND_COLORS.moss);
}

/** Folha redonda de vitória-régia, com recorte e (às vezes) uma flor rosa. */
function paintLilyPad(setPixel: SetPixel, cx: number, cy: number, flower: boolean): void {
  for (let y = -3; y <= 3; y++) {
    for (let x = -5; x <= 5; x++) {
      const d = (x / 4) ** 2 + (y / 2.4) ** 2;

      if (d <= 1) setPixel(cx + x, cy + y, GROUND_COLORS.lily);
      else if (d <= 1.6) setPixel(cx + x, cy + y, GROUND_COLORS.lilyEdge);
    }
  }

  setPixel(cx + 1, cy - 1, GROUND_COLORS.lilyLight);
  setPixel(cx - 2, cy, GROUND_COLORS.lilyLight);
  // Recorte da folha (a água aparece).
  setPixel(cx + 3, cy, GROUND_COLORS.water);
  setPixel(cx + 2, cy, GROUND_COLORS.water);

  if (flower) {
    setPixel(cx - 1, cy - 1, GROUND_COLORS.flowerPink);
    setPixel(cx, cy - 2, GROUND_COLORS.flowerPink);
    setPixel(cx + 1, cy - 1, GROUND_COLORS.flowerPink);
    setPixel(cx, cy - 1, GROUND_COLORS.flowerYellow);
  }
}

/** Grama com manchas mais claras/escuras (pixels alternados) e pontinhos. */
function grassColor(px: number, py: number, roll: number): number {
  if (roll < 0.025) return GROUND_COLORS.grassLight;
  if (roll < 0.05) return GROUND_COLORS.grassDark;

  const patch = Math.sin(px / 19 + Math.sin(py / 13)) + Math.cos(py / 17 - px / 31);
  const checker = (px + py) % 2 === 0;

  if (patch > 1.4 || (patch > 1.0 && checker)) return GROUND_COLORS.grassLight;
  if (patch < -1.5 || (patch < -1.1 && checker)) return GROUND_COLORS.grassDark;

  return GROUND_COLORS.grass;
}

/** Terra da trilha; `edge` = distância (no mundo) até a beira. */
function dirtColor(edge: number, roll: number): number {
  if (edge < PIXEL_SCALE * 1.5) return GROUND_COLORS.dirtEdge;
  if (roll < 0.1) return GROUND_COLORS.dirtEdge;
  if (roll < 0.17) return GROUND_COLORS.dirtLight;
  if (roll > 0.985) return GROUND_COLORS.moss;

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

    // Nada de árvore dentro (ou colada) no laguinho.
    if (pondEdge(x, y + 20) < 1.4) {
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

/** A água do laguinho bloqueia a passagem (3 faixas cobrindo a oval). */
function createPondColliders(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const bands = [
    { width: POND.rx * 1.75, height: POND.ry * 0.9 },
    { width: POND.rx * 1.35, height: POND.ry * 1.45 },
    { width: POND.rx * 0.8, height: POND.ry * 1.75 },
  ];

  return bands.map(({ width, height }) => {
    const band = scene.add.rectangle(POND.x, POND.y, width, height, 0xffffff);

    band.setVisible(false);
    scene.physics.add.existing(band, true);

    return band;
  });
}

function createTree(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  images: Phaser.GameObjects.Image[],
): Phaser.GameObjects.Rectangle {
  // Árvores em pixel art (folha "forest-trees"): 0-1 grandes redondas,
  // 2-3 pequenas redondas, 4-5 pinheiros. Mais ou menos 1 em cada 3 vira
  // pinheiro, para a mata ficar variada.
  const variant = Math.round(x + y) % 2;
  // Sorteio fixo pela posição (sempre igual a cada partida), espalhado:
  // árvores vizinhas ou na mesma fileira não caem todas como pinheiro.
  const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
  const isPine = hash < 0.3;
  const kind = isPine ? 4 + variant : size < 1 ? 2 + variant : variant;
  // Cada árvore tem 3 quadros (inclinações para o vento, ver forestAmbience).
  const frame = kind * TREE_LEAN_FRAMES;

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
  // Balança e solta folhas quando o herói bate nela.
  registerReactive(scene, treeImage, "tree");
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

  // Sem placas escritas no chão: o nome da área aparece só ao entrar nela.
  trail.setVisible(false);
  forest.setVisible(false);

  return { trail, forest };
}
