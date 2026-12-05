// Sprites em pixel art (gerados por scripts/pixel-art: `npm run sprites`).
//
// Cada folha de sprites tem uma animação por linha; o tamanho dos quadros e
// as animações de cada folha estão em manifest.json (também gerado).
// - preloadPixelSprites(): carrega as folhas (no preload da TitleScene);
// - createPixelAnimations(): cria as animações uma vez (no create da TitleScene);
// - addPixelSprite(): põe um sprite dentro do container de um personagem;
// - playPixelAnim(): toca uma animação pelo nome curto (ex.: "walk").

import type Phaser from "phaser";
import manifest from "./manifest.json";

/** Cada pixel da arte vira um quadrado de 3x3 na tela. */
export const PIXEL_SCALE = 3;

/**
 * Ordem de desenho (profundidade) = altura dos pés + este valor. É a conta do
 * herói (corpo físico + 50, com os pés 14 px abaixo do corpo); objetos e
 * personagens em pixel art usam a mesma, para quem está mais embaixo na tela
 * ficar na frente.
 */
export const FEET_DEPTH_OFFSET = 36;

export type SheetKey = keyof typeof manifest;

interface SheetInfo {
  file: string;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  anims: Record<string, { row: number; frames: number; fps: number; loop: boolean }>;
}

const SHEETS = manifest as Record<SheetKey, SheetInfo>;

/** Ordem dos ícones na folha "items" (scripts/pixel-art/build.ts). */
export const ITEM_ICON_FRAMES = {
  ironSword: 0,
  corruptedBlade: 1,
  glacialBlade: 2,
  travelerTunic: 3,
  stoneArmor: 4,
  emberMantle: 5,
  swampAmulet: 6,
  dragonHeart: 7,
  potion: 8,
} as const;

/** Nome completo de uma animação: "folha:nome" (ex.: "wolf:walk"). */
export function animKey(sheet: SheetKey, name: string): string {
  return `${sheet}:${name}`;
}

/** Borda (em pixels da arte) das molduras esticáveis da interface. */
export const UI_SLICES = { "ui-frame": 6, "ui-box": 3, "ui-slot": 3 } as const;

/**
 * Moldura da interface em pixel art, esticada para `width` x `height`
 * (medidas na tela). Cada pixel da arte vira PIXEL_SCALE pixels.
 */
export function addPixelPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: keyof typeof UI_SLICES,
  width: number,
  height: number,
): Phaser.GameObjects.NineSlice {
  const border = UI_SLICES[key];

  return scene.add
    .nineslice(
      x,
      y,
      key,
      0,
      Math.round(width / PIXEL_SCALE),
      Math.round(height / PIXEL_SCALE),
      border,
      border,
      border,
      border,
    )
    .setScale(PIXEL_SCALE);
}

export function preloadPixelSprites(scene: Phaser.Scene): void {

  for (const key of Object.keys(SHEETS) as SheetKey[]) {
    const { file, frameWidth, frameHeight } = SHEETS[key];

    // BASE_URL: "/" no npm run dev, "/proj_astra_legacy/" no GitHub Pages.
    scene.load.spritesheet(key, `${import.meta.env.BASE_URL}${file}`, {
      frameWidth,
      frameHeight,
    });
  }
}

export function createPixelAnimations(scene: Phaser.Scene): void {
  for (const key of Object.keys(SHEETS) as SheetKey[]) {
    const { columns, anims } = SHEETS[key];

    for (const [name, anim] of Object.entries(anims)) {
      const fullKey = animKey(key, name);

      if (scene.anims.exists(fullKey)) continue;

      const start = anim.row * columns;

      scene.anims.create({
        key: fullKey,
        frames: scene.anims.generateFrameNumbers(key, {
          start,
          end: start + anim.frames - 1,
        }),
        frameRate: anim.fps,
        repeat: anim.loop ? -1 : 0,
      });
    }
  }
}

/**
 * Põe um sprite em pixel art dentro do container de um personagem.
 * `footRow` é a linha (em pixels da arte) onde ficam os pés; ela é posta em
 * `footY` (posição no container), para o desenho pisar no lugar certo.
 */
export function addPixelSprite(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  sheet: SheetKey,
  footRow: number,
  footY: number,
): Phaser.GameObjects.Sprite {
  const { frameHeight } = SHEETS[sheet];
  const sprite = scene.add
    .sprite(0, footY, sheet, 0)
    .setScale(PIXEL_SCALE)
    .setOrigin(0.5, footRow / frameHeight);

  container.add(sprite);
  container.setData("pixelSprite", sprite);

  return sprite;
}

/** O sprite em pixel art de um personagem (ou undefined, se for desenhado com formas). */
export function getPixelSprite(
  container: Phaser.GameObjects.Container,
): Phaser.GameObjects.Sprite | undefined {
  return container.getData("pixelSprite") as Phaser.GameObjects.Sprite | undefined;
}

/**
 * Toca a animação `name` da folha atual do sprite. Se ela já estiver
 * tocando, continua de onde está (não recomeça a cada quadro).
 */
export function playPixelAnim(sprite: Phaser.GameObjects.Sprite, name: string): void {
  sprite.play(animKey(sprite.texture.key as SheetKey, name), true);
}

/** Nome curto da animação que está tocando (ex.: "attack-down"). */
export function currentAnimName(sprite: Phaser.GameObjects.Sprite): string {
  const key = sprite.anims.currentAnim?.key ?? "";

  return key.slice(key.indexOf(":") + 1);
}

/** true enquanto uma animação que não se repete (ataque, dano...) toca. */
export function isPlayingOneShot(sprite: Phaser.GameObjects.Sprite): boolean {
  return sprite.anims.isPlaying && sprite.anims.currentAnim?.repeat === 0;
}

/**
 * Personagens com sprite: anda/parado conforme o movimento, sem cortar
 * um ataque ou um dano que ainda está tocando.
 */
export function animateMovement(sprite: Phaser.GameObjects.Sprite, moving: boolean): void {
  if (isPlayingOneShot(sprite)) return;

  playPixelAnim(sprite, moving ? "walk" : "idle");
}
