// Cenário que sente os golpes e os passos do herói. Cada tipo de objeto reage
// do seu jeito:
// - árvore: balança e solta folhas e lascas;  - arbusto/mato: amassa e solta folhinhas;
// - pedra e entulho: só dão uma sacudida, com poeira;  - toco: balança e solta lascas;
// - coluna: treme e cai poeira do alto;  - tocha/braseiro: a chama apaga e acende de novo
//   (reação própria, passada em onHit);  - Pedra Astral: sacode e solta faíscas azuis.
// Passar por dentro do mato (brushScenery) também faz ele se mexer de leve.
//
// Uso: registerReactive(scene, objeto, tipo) quando o cenário é criado (a base
// do desenho fica no chão), shakeScenery(...) a cada golpe e brushScenery(...)
// a cada quadro. Em cenas sem nada registrado, nada disso faz efeito.

import Phaser from "phaser";
import { createImpactEffect } from "../effects/combatEffects";
import { PIXEL_SCALE } from "../sprites/pixelSprites";

export type ReactiveKind =
  | "tree"
  | "snowTree"
  | "deadTree"
  | "bush"
  | "flowerBush"
  | "fern"
  | "reeds"
  | "mushrooms"
  | "rock"
  | "stump"
  | "rubble"
  | "heap"
  | "column"
  | "shrine"
  | "torch"
  | "brazier";

/** Desenho ou grupo (container) que reage. A base fica no chão. */
export type ReactiveObject = Phaser.GameObjects.Image | Phaser.GameObjects.Container;

/** Reação própria (tochas e braseiros): recebe a força do golpe. */
export type HitHandler = (strength: number) => void;

interface Reactive {
  image: ReactiveObject;
  kind: ReactiveKind;
  /** Posição e escala normais (as reações voltam para elas). */
  baseX: number;
  baseScale: number;
  /** Reação própria no lugar da padrão do tipo. */
  onHit?: HitHandler;
  /** Só reage de novo depois deste instante (ms do jogo). */
  readyAt: number;
}

const registry = new WeakMap<Phaser.Scene, Reactive[]>();

/** Até onde (a partir dos pés do herói) o golpe alcança cada tipo. */
const REACH: Record<ReactiveKind, number> = {
  tree: 74,
  snowTree: 74,
  deadTree: 74,
  bush: 62,
  flowerBush: 62,
  fern: 54,
  reeds: 54,
  mushrooms: 46,
  rock: 58,
  stump: 58,
  rubble: 50,
  heap: 92,
  column: 72,
  shrine: 66,
  torch: 66,
  brazier: 66,
};

/** Mato que se mexe quando o herói passa por dentro dele. */
const BRUSH_KINDS: ReadonlySet<ReactiveKind> = new Set(["bush", "flowerBush", "fern", "reeds", "mushrooms"]);

const LEAF_TEXTURES = ["leaf-0", "leaf-1", "leaf-3"];
const LEAF_COLORS = [0x3e6b3a, 0x5d8a4a, 0x6f8a62];
const SNOW_COLORS = [0xffffff, 0xeaf2fa, 0xcfe0f0];
const PETAL_COLORS = [0xf6757a, 0xfee761, 0xffffff];

export function registerReactive(
  scene: Phaser.Scene,
  image: ReactiveObject,
  kind: ReactiveKind,
  onHit?: HitHandler,
): void {
  const list = registry.get(scene) ?? [];

  list.push({ image, kind, baseX: image.x, baseScale: image.scaleX, onHit, readyAt: 0 });
  registry.set(scene, list);
}

/**
 * Golpe do herói em (x, y) virado para (facingX, facingY): balança o que
 * estiver na frente. `strength` 1 = espada, menos = soco.
 */
export function shakeScenery(
  scene: Phaser.Scene,
  x: number,
  y: number,
  facingX: number,
  facingY: number,
  strength = 1,
): void {
  const list = registry.get(scene);

  if (!list || list.length === 0) {
    return;
  }

  const length = Math.hypot(facingX, facingY) || 1;
  const fx = facingX / length;
  const fy = (facingY || (facingX === 0 ? 1 : 0)) / length;
  const feetY = y + 14;
  const hits: { target: Reactive; distance: number }[] = [];

  for (const target of list) {
    if (!target.image.active || scene.time.now < target.readyAt) {
      continue;
    }

    // Ponto do alvo: o tronco / o meio do arbusto, um pouco acima do chão.
    const dx = target.image.x - x;
    const dy = target.image.y - 10 - feetY;
    const distance = Math.hypot(dx, dy);

    // Perto o bastante e na direção do golpe (ou colado em quem bate).
    if (distance > REACH[target.kind] || (distance > 22 && (dx * fx + dy * fy) / distance < 0.35)) {
      continue;
    }

    hits.push({ target, distance });
  }

  hits.sort((a, b) => a.distance - b.distance);

  // A árvore mais perto e até 3 arbustos / plantas.
  let trees = 0;
  let plants = 0;

  for (const { target } of hits) {
    if (target.kind === "tree" || target.kind === "snowTree" || target.kind === "deadTree" ? trees++ >= 1 : plants++ >= 3) {
      continue;
    }

    target.readyAt = scene.time.now + 160;
    react(scene, target, x, strength);
  }
}

function react(scene: Phaser.Scene, target: Reactive, heroX: number, strength: number): void {
  const { image, kind } = target;

  if (target.onHit) {
    target.onHit(strength);

    return;
  }

  // Para o lado oposto ao herói.
  const away = image.x === heroX ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(image.x - heroX);

  scene.tweens.killTweensOf(image);

  if (kind === "rock" || kind === "rubble" || kind === "heap" || kind === "column" || kind === "shrine") {
    // Só dão uma sacudida; o que sai (poeira, lascas, faíscas) depende do material.
    jolt(scene, target, away, kind === "heap" ? 2 : kind === "column" ? 1.5 : 3.5 * strength);

    if (kind === "column") {
      dustFall(scene, image, 0x5d7a85, 6);
    } else if (kind === "shrine") {
      createImpactEffect(scene, image.x, image.y - 40, 0x9fd8ff, 5, 20);
    } else {
      chips(scene, image, kind === "rock" ? [0x8b9bb4, 0x5a6988] : [0x5d7a85, 0x3f5560], kind === "heap" ? 5 : 3);
    }

    return;
  }

  if (kind === "stump") {
    wobble(scene, image, away * 3.6 * strength, [60, 90, 80, 70, 60]);
    chips(scene, image, [0xb4805a, 0x8a5a3c], 4);

    return;
  }
  if (kind === "tree") {
    wobble(scene, image, away * 4.2 * strength, [70, 110, 100, 90, 80]);
    createImpactEffect(scene, image.x, image.y - 14, 0xb4805a, 4, 14);
    dropLeaves(scene, image, Math.round(4 + 5 * strength));

    return;
  }

  if (kind === "snowTree") {
    // Pinheiro nevado: balança e solta torrões de neve em vez de folhas.
    wobble(scene, image, away * 3.6 * strength, [70, 110, 100, 90, 80]);
    createImpactEffect(scene, image.x, image.y - 14, 0xdfeaf5, 5, 16);
    dropLeaves(scene, image, Math.round(6 + 6 * strength), SNOW_COLORS);

    return;
  }

  if (kind === "deadTree") {
    // Árvore morta: duras e secas; balançam pouco e soltam casca e musgo seco.
    wobble(scene, image, away * 3 * strength, [70, 110, 100, 90, 80]);
    createImpactEffect(scene, image.x, image.y - 14, 0x7e6044, 4, 14);
    chips(scene, image, [0x5a4230, 0x7e6044, 0x6f8a62], 4);
    dustFall(scene, image, 0x6f8a62, 5);

    return;
  }

  if (kind === "reeds") {
    wobble(scene, image, away * 6 * strength, [90, 130, 120, 100, 80]);

    return;
  }

  // Arbusto, samambaia, cogumelos: amassa, estica e assenta; leva uma balançada.
  squash(scene, target, away * 4 * strength);

  if (kind === "bush" || kind === "flowerBush") {
    burst(scene, image, kind === "flowerBush", Math.round(3 + 3 * strength));
  } else if (kind === "fern") {
    burst(scene, image, false, 2);
  }
}

/** Gangorra amortecida: o desenho gira em volta da base (origem no chão). */
function wobble(scene: Phaser.Scene, image: ReactiveObject, angle: number, durations: number[]): void {
  const swings = [angle, -angle * 0.7, angle * 0.4, -angle * 0.2, 0];

  scene.tweens.chain({
    targets: image,
    tweens: swings.map((value, i) => ({ angle: value, duration: durations[i], ease: i === 0 ? "Quad.Out" : "Sine.InOut" })),
  });
}

/** Amassa (mais largo e baixo), estica e volta; com uma balançadinha de lado. */
function squash(scene: Phaser.Scene, target: Reactive, angle: number, intensity = 1): void {
  const { image, baseScale } = target;
  const wide = 0.14 * intensity;
  const tall = 0.07 * intensity;

  scene.tweens.chain({
    targets: image,
    tweens: [
      { scaleX: baseScale * (1 + wide), scaleY: baseScale * (1 - wide * 1.0), angle, duration: 60, ease: "Quad.Out" },
      { scaleX: baseScale * (1 - tall * 0.7), scaleY: baseScale * (1 + tall), angle: -angle * 0.6, duration: 90, ease: "Sine.InOut" },
      { scaleX: baseScale * (1 + tall * 0.4), scaleY: baseScale * (1 - tall * 0.3), angle: angle * 0.25, duration: 90, ease: "Sine.InOut" },
      { scaleX: baseScale, scaleY: baseScale, angle: 0, duration: 90, ease: "Sine.Out" },
    ],
  });
}

const snap = (value: number): number => Math.round(value / PIXEL_SCALE) * PIXEL_SCALE;

/** Folhas soltas da copa: caem devagar, balançando, e somem depois de pousar. */
function dropLeaves(
  scene: Phaser.Scene,
  tree: ReactiveObject,
  count: number,
  pieceColors?: readonly number[],
): void {
  const crown = tree.getBounds();

  for (let i = 0; i < count; i++) {
    const startX = crown.x + crown.width * Phaser.Math.FloatBetween(0.2, 0.8);
    const startY = crown.y + crown.height * Phaser.Math.FloatBetween(0.2, 0.6);
    const groundY = tree.y + Phaser.Math.Between(-6, 40);
    const drift = Phaser.Math.Between(-26, 26);
    const phase = Math.random() * Math.PI * 2;
    const spin = Phaser.Math.FloatBetween(1.5, 3);
    const leafKey = Phaser.Utils.Array.GetRandom(LEAF_TEXTURES);
    // As imagens de folha só existem depois da Floresta (e neve não tem folha):
    // nesses casos cada pedaço é um quadradinho de pixel colorido.
    const leaf: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle =
      pieceColors || !scene.textures.exists(leafKey)
        ? scene.add.rectangle(
            snap(startX),
            snap(startY),
            PIXEL_SCALE * 2,
            PIXEL_SCALE * 2,
            Phaser.Utils.Array.GetRandom([...(pieceColors ?? LEAF_COLORS)]),
          )
        : scene.add.image(snap(startX), snap(startY), leafKey).setScale(PIXEL_SCALE);

    leaf.setDepth(tree.depth + 1);

    // Cada folha sai um pouquinho depois da outra (a copa balança primeiro).
    leaf.setVisible(false);

    scene.tweens.addCounter({
      from: 0,
      to: 1,
      delay: i * 45,
      duration: Math.max(700, ((groundY - startY) / Phaser.Math.FloatBetween(34, 52)) * 1000),
      onStart: () => leaf.setVisible(true),
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;

        leaf
          .setPosition(snap(startX + drift * t + Math.sin(t * 9 + phase) * 9), snap(startY + (groundY - startY) * t))
          .setAngle(t * 360 * spin);
      },
      onComplete: () => {
        scene.tweens.add({
          targets: leaf,
          alpha: 0,
          delay: 1200,
          duration: 600,
          onComplete: () => leaf.destroy(),
        });
      },
    });
  }
}

/** Folhinhas (ou pétalas) que pulam do arbusto e caem ao lado. */
function burst(scene: Phaser.Scene, bush: ReactiveObject, flowers: boolean, count: number): void {
  const originX = bush.x;
  const originY = bush.y - ('displayHeight' in bush ? bush.displayHeight : 40) * 0.45;

  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0 ? -1 : 1) * Phaser.Math.Between(10, 34);
    const rise = Phaser.Math.Between(14, 30);
    const leafKey = Phaser.Utils.Array.GetRandom(LEAF_TEXTURES);
    // As imagens das folhas só são criadas na Floresta; nas outras áreas usa um pixel verde.
    const petal = (flowers && i % 2 === 0) || !scene.textures.exists(leafKey);
    const piece: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle = petal
      ? scene.add.rectangle(
          snap(originX),
          snap(originY),
          PIXEL_SCALE,
          PIXEL_SCALE,
          flowers ? Phaser.Utils.Array.GetRandom(PETAL_COLORS) : Phaser.Utils.Array.GetRandom(LEAF_COLORS),
        )
      : scene.add.image(snap(originX), snap(originY), leafKey).setScale(PIXEL_SCALE);

    piece.setDepth(bush.depth + 1);

    scene.tweens.add({ targets: piece, x: snap(originX + side), duration: 620, ease: "Sine.Out" });
    // Sobe depressa e cai mais devagar; depois some.
    scene.tweens.chain({
      targets: piece,
      tweens: [
        { y: snap(originY - rise), angle: side * 8, duration: 240, ease: "Quad.Out" },
        { y: bush.y + Phaser.Math.Between(-2, 8), duration: 380, ease: "Quad.In" },
        { alpha: 0, delay: 500, duration: 400 },
      ],
      onComplete: () => piece.destroy(),
    });
  }
}

/** Sacudida rápida de lado a lado (pedra, entulho, coluna): treme e para. */
function jolt(scene: Phaser.Scene, target: Reactive, away: number, amount: number): void {
  const { image, baseX } = target;

  scene.tweens.chain({
    targets: image,
    tweens: [
      { x: baseX + away * amount, angle: away * 1.4, duration: 50, ease: "Quad.Out" },
      { x: baseX - away * amount * 0.7, angle: -away, duration: 70, ease: "Sine.InOut" },
      { x: baseX + away * amount * 0.35, angle: away * 0.4, duration: 60, ease: "Sine.InOut" },
      { x: baseX, angle: 0, duration: 60, ease: "Sine.Out" },
    ],
  });
}

/** Pedacinhos (pedra ou madeira) que pulam do pé do objeto e caem ao lado. */
function chips(scene: Phaser.Scene, obj: ReactiveObject, colors: number[], count: number): void {
  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0 ? -1 : 1) * Phaser.Math.Between(8, 26);
    const startX = obj.x + Phaser.Math.Between(-10, 10);
    const startY = obj.y - Phaser.Math.Between(6, 18);
    const piece = scene.add
      .rectangle(snap(startX), snap(startY), PIXEL_SCALE, PIXEL_SCALE, Phaser.Utils.Array.GetRandom(colors))
      .setDepth(obj.depth + 1);

    scene.tweens.add({ targets: piece, x: snap(startX + side), duration: 480, ease: "Sine.Out" });
    scene.tweens.chain({
      targets: piece,
      tweens: [
        { y: snap(startY - Phaser.Math.Between(10, 22)), duration: 190, ease: "Quad.Out" },
        { y: obj.y + Phaser.Math.Between(-2, 6), duration: 290, ease: "Quad.In" },
        { alpha: 0, delay: 450, duration: 350 },
      ],
      onComplete: () => piece.destroy(),
    });
  }
}

/** Poeira que se solta do alto do objeto e desce flutuando (colunas). */
function dustFall(scene: Phaser.Scene, obj: ReactiveObject, color: number, count: number): void {
  const top = obj.getBounds();

  for (let i = 0; i < count; i++) {
    const x = top.x + top.width * Phaser.Math.FloatBetween(0.25, 0.75);
    const y = top.y + top.height * Phaser.Math.FloatBetween(0.08, 0.3);
    const dust = scene.add
      .rectangle(snap(x), snap(y), PIXEL_SCALE, PIXEL_SCALE, color, 0.85)
      .setDepth(obj.depth + 1);

    scene.tweens.add({
      targets: dust,
      x: snap(x + Phaser.Math.Between(-8, 8)),
      y: snap(y + Phaser.Math.Between(30, 70)),
      alpha: 0,
      delay: i * 40,
      duration: Phaser.Math.Between(700, 1100),
      ease: "Sine.Out",
      onComplete: () => dust.destroy(),
    });
  }
}

// ---------------------------------------------------------------------------
// Passos: o mato se mexe quando o herói passa por dentro dele
// ---------------------------------------------------------------------------

const lastStep = new WeakMap<Phaser.Scene, { x: number; y: number }>();

/**
 * Chamar a cada quadro com a posição do herói. Se ele andou e seus pés estão
 * em cima de uma moita, ela dá uma balançadinha para o lado em que ele foi.
 */
export function brushScenery(scene: Phaser.Scene, x: number, y: number): void {
  const list = registry.get(scene);
  const previous = lastStep.get(scene);

  lastStep.set(scene, { x, y });

  if (!list || !previous) {
    return;
  }

  const moveX = x - previous.x;
  const moveY = y - previous.y;

  // Parado (ou quase): nada se mexe.
  if (Math.hypot(moveX, moveY) < 0.4) {
    return;
  }

  const feetY = y + 14;
  const lean = moveX === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(moveX);

  for (const target of list) {
    if (!BRUSH_KINDS.has(target.kind) || !target.image.active || scene.time.now < target.readyAt) {
      continue;
    }

    // Os pés do herói dentro da "pegada" da moita.
    if (Math.abs(target.image.x - x) > 22 || Math.abs(target.image.y - feetY) > 14) {
      continue;
    }

    target.readyAt = scene.time.now + 380;
    scene.tweens.killTweensOf(target.image);

    if (target.kind === "reeds") {
      wobble(scene, target.image, lean * 3.5, [90, 120, 100, 90, 70]);

      continue;
    }

    squash(scene, target, lean * 2.4, 0.4);

    // De vez em quando cai uma folhinha.
    if (target.kind !== "mushrooms" && Math.random() < 0.3) {
      burst(scene, target.image, target.kind === "flowerBush", 1);
    }
  }
}
