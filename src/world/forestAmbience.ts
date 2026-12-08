// Ambiente da Floresta Sussurrante, no mapa (não grudado na tela):
// - folhas que se soltam das copas, caem balançando e pousam no chão;
// - rajadas de vento: o vento sopra numa direção (da esquerda para a
//   direita, um pouco inclinado); correntes de ar cruzam a tela ondulando
//   juntas, as árvores se curvam, as folhas voam para o mesmo lado e toca um
//   som de vento;
// - vaga-lumes passeando e piscando.
// Tudo em pixel art: posições sempre em múltiplos de PIXEL_SCALE.

import Phaser from "phaser";
import { audio } from "../audio/engine";
import { PIXEL_SCALE } from "../sprites/pixelSprites";
import { TREE_LEAN_FRAMES } from "./forest";

/** Acima de tudo do mapa, abaixo da interface (HUD fica em 3000). */
const TOP_DEPTH = 2600;
/** Vaga-lumes: acima do filtro da noite (ver forestLighting). */
const FIREFLY_DEPTH = 2690;
/** Folha pousada: logo acima do chão. */
const GROUND_DEPTH = 1;

const LEAF_COUNT = 40;
const FIREFLY_COUNT = 10;

/** Chave (em scene.data) com a força da rajada agora: 0 = calmo, 1 = pico. */
export const FOREST_GUST_KEY = "forest-gust";

/** Vento (px/s para o lado): calmo e no pico de uma rajada. */
const WIND = { calm: 12, gust: 95 };
/** Intervalo entre rajadas (ms). */
const GUST_EVERY = { min: 9000, max: 16000 };

// Folhas desenhadas pixel a pixel (paleta Endesga 32): "." = vazio.
const LEAF_PATTERNS: { rows: string[]; colors: Record<string, string> }[] = [
  { rows: ["..aa", ".abb", "abb.", "c..."], colors: { a: "#63c74d", b: "#3e8948", c: "#733e39" } },
  { rows: ["..aa", ".abb", "abb.", "c..."], colors: { a: "#feae34", b: "#d77643", c: "#733e39" } },
  { rows: ["aa..", "bba.", ".bba", "...c"], colors: { a: "#e4a672", b: "#b86f50", c: "#733e39" } },
  { rows: [".a.", "aba", ".b."], colors: { a: "#63c74d", b: "#265c42" } },
];

type LeafState = "waiting" | "falling" | "landed";

interface Leaf {
  image: Phaser.GameObjects.Image;
  state: LeafState;
  x: number;
  y: number;
  /** Altura do chão onde ela pousa (base do tronco + um pouco). */
  groundY: number;
  fall: number;
  swayPhase: number;
  swaySpeed: number;
  spin: number;
  /** Quanto tempo falta (ms) para sumir depois de pousar. */
  restLeft: number;
}

interface Firefly {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  phase: number;
  speed: number;
}

/** Corrente de vento: a "cabeça" anda na direção do vento e deixa um rastro. */
interface Wisp {
  x: number;
  /** Linha central da corrente (a onda sobe e desce em volta dela). */
  baseY: number;
  speed: number;
  trail: { x: number; y: number }[];
  dying: boolean;
}

const WISP_TRAIL = 28;

function makePixelTexture(
  scene: Phaser.Scene,
  key: string,
  rows: string[],
  colors: Record<string, string>,
): void {
  if (scene.textures.exists(key)) {
    return;
  }

  const texture = scene.textures.createCanvas(key, rows[0].length, rows.length);

  if (!texture) {
    return;
  }

  const context = texture.getContext();

  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (colors[char]) {
        context.fillStyle = colors[char];
        context.fillRect(x, y, 1, 1);
      }
    });
  });

  texture.refresh();
}

/** Arredonda para a grade dos pixels da arte. */
const snap = (value: number): number => Math.round(value / PIXEL_SCALE) * PIXEL_SCALE;

export function createForestAmbience(
  scene: Phaser.Scene,
  trees: Phaser.GameObjects.Image[],
): void {
  LEAF_PATTERNS.forEach((pattern, i) =>
    makePixelTexture(scene, `leaf-${i}`, pattern.rows, pattern.colors),
  );
  makePixelTexture(scene, "firefly", [".a.", "aba", ".a."], {
    a: "#feae34",
    b: "#fee761",
  });

  const camera = scene.cameras.main;
  // Velocidade e direção do vento. A direção (ângulo em radianos, 0 = para a
  // direita) muda um pouco a cada rajada, mas todos seguem a mesma.
  const wind = { speed: WIND.calm, angle: 0.15 };
  const windX = (): number => Math.cos(wind.angle) * wind.speed;
  const windY = (): number => Math.sin(wind.angle) * wind.speed;

  /** Área visível do mapa, com uma folga em volta. */
  const visibleArea = (margin: number): Phaser.Geom.Rectangle => {
    const view = camera.worldView;

    return new Phaser.Geom.Rectangle(
      view.x - margin,
      view.y - margin,
      view.width + margin * 2,
      view.height + margin * 2,
    );
  };

  // ---------- Folhas ----------
  const leaves: Leaf[] = [];

  /** Solta a folha de uma copa que está na tela (ou perto dela). */
  const dropLeaf = (leaf: Leaf): boolean => {
    const area = visibleArea(80);
    const nearby = trees.filter((tree) => area.contains(tree.x, tree.y));

    if (nearby.length === 0) {
      return false;
    }

    const tree = Phaser.Utils.Array.GetRandom(nearby);
    const crown = tree.getBounds();

    // Um ponto na parte de cima/meio da copa.
    leaf.x = crown.x + crown.width * Phaser.Math.FloatBetween(0.15, 0.85);
    leaf.y = crown.y + crown.height * Phaser.Math.FloatBetween(0.15, 0.55);
    leaf.groundY = tree.y + Phaser.Math.Between(-6, 40);
    leaf.fall = Phaser.Math.FloatBetween(18, 34);
    leaf.swayPhase = Math.random() * Math.PI * 2;
    leaf.swaySpeed = Phaser.Math.FloatBetween(1.4, 2.6);
    leaf.spin = Phaser.Math.FloatBetween(2, 4);
    leaf.state = "falling";
    leaf.image
      .setVisible(true)
      .setAlpha(1)
      // Na frente da copa de onde caiu (e de quem estiver atrás dela).
      .setDepth(tree.depth + 1);

    return true;
  };

  for (let i = 0; i < LEAF_COUNT; i++) {
    const image = scene.add
      .image(0, 0, `leaf-${i % LEAF_PATTERNS.length}`)
      .setScale(PIXEL_SCALE)
      .setVisible(false);

    leaves.push({
      image,
      state: "waiting",
      x: 0,
      y: 0,
      groundY: 0,
      fall: 0,
      swayPhase: 0,
      swaySpeed: 0,
      spin: 0,
      restLeft: 0,
    });
  }

  let nextDropAt = 0;

  // ---------- Vaga-lumes ----------
  const fireflies: Firefly[] = [];

  const placeFirefly = (fly: Firefly): void => {
    const area = visibleArea(0);

    fly.x = Phaser.Math.FloatBetween(area.left, area.right);
    fly.y = Phaser.Math.FloatBetween(area.top, area.bottom);
  };

  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const fly: Firefly = {
      image: scene.add
        .image(0, 0, "firefly")
        .setScale(PIXEL_SCALE - 1)
        // Acima do filtro da noite (forestLighting): brilham no escuro.
        .setDepth(FIREFLY_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD),
      x: 0,
      y: 0,
      phase: Math.random() * Math.PI * 2,
      speed: Phaser.Math.FloatBetween(0.4, 0.9),
    };

    placeFirefly(fly);
    fireflies.push(fly);
  }

  // ---------- Rajadas de vento ----------
  const wisps: Wisp[] = [];
  const wispGraphics = scene.add.graphics().setDepth(TOP_DEPTH);

  const spawnWisp = (): void => {
    const area = visibleArea(0);

    wisps.push({
      x: area.left - Phaser.Math.Between(20, 160),
      baseY: Phaser.Math.FloatBetween(area.top + 30, area.bottom - 30),
      speed: Phaser.Math.FloatBetween(300, 360),
      trail: [],
      dying: false,
    });
  };

  const scheduleGust = (): void => {
    scene.time.delayedCall(Phaser.Math.Between(GUST_EVERY.min, GUST_EVERY.max), () => {
      audio.play("wind");

      // Direção desta rajada: sempre da esquerda para a direita, às vezes
      // descendo, às vezes subindo um pouco.
      wind.angle = Phaser.Math.FloatBetween(-0.25, 0.3);

      // O vento sobe, segura um pouco e volta a acalmar.
      scene.tweens.chain({
        targets: wind,
        tweens: [
          { speed: WIND.gust, duration: 1200, ease: "Sine.Out" },
          { speed: WIND.gust, duration: 1000 },
          { speed: WIND.calm, duration: 1800, ease: "Sine.In" },
        ],
      });

      // Correntes de ar cruzando a tela, uma atrás da outra.
      scene.time.addEvent({ delay: 220, repeat: 6, callback: spawnWisp });

      scheduleGust();
    });
  };

  scheduleGust();

  // ---------- Movimento (a cada quadro) ----------
  const update = (time: number, delta: number): void => {
    const seconds = delta / 1000;
    const t = time / 1000;
    // 0 = calmo, 1 = pico da rajada.
    const gust = (wind.speed - WIND.calm) / (WIND.gust - WIND.calm);

    // O laguinho (forestPond.ts) lê isto para agitar a água junto com o vento.
    scene.data.set(FOREST_GUST_KEY, gust);

    // Folhas se soltam aos poucos; na rajada, bem mais.
    if (time >= nextDropAt) {
      const waiting = leaves.find((leaf) => leaf.state === "waiting");

      if (waiting) {
        dropLeaf(waiting);
      }

      nextDropAt = time + (gust > 0.4 ? 70 : 260);
    }

    for (const leaf of leaves) {
      if (leaf.state === "falling") {
        leaf.y += (leaf.fall + windY()) * seconds;
        leaf.x += windX() * seconds;

        const sway = Math.sin(t * leaf.swaySpeed + leaf.swayPhase) * (8 + gust * 4);
        // "Gira" virando de lado (fica fininha e volta).
        const turn = Math.cos(t * leaf.spin + leaf.swayPhase);

        leaf.image
          .setPosition(snap(leaf.x + sway), snap(leaf.y))
          .setScale(PIXEL_SCALE * (Math.abs(turn) < 0.35 ? 0.34 : 1), PIXEL_SCALE)
          .setFlipX(turn < 0);

        if (leaf.y >= leaf.groundY) {
          // Pousou: fica deitada no chão um tempo e some devagar.
          leaf.state = "landed";
          leaf.restLeft = Phaser.Math.Between(2500, 5000);
          leaf.image.setScale(PIXEL_SCALE).setDepth(GROUND_DEPTH);
        }
      } else if (leaf.state === "landed") {
        // Rajada forte arrasta as folhas pelo chão.
        if (gust > 0.5) {
          leaf.x += windX() * 0.5 * seconds;
          leaf.image.setX(snap(leaf.x));
        }

        leaf.restLeft -= delta;
        leaf.image.setAlpha(Phaser.Math.Clamp(leaf.restLeft / 1200, 0, 1));

        if (leaf.restLeft <= 0) {
          leaf.state = "waiting";
          leaf.image.setVisible(false);
        }
      }
    }

    // Vaga-lumes: passeio lento em curvas, empurrados de leve pelo vento.
    const flyArea = visibleArea(40);

    for (const fly of fireflies) {
      fly.x += (Math.cos(t * fly.speed + fly.phase) * 14 + windX() * 0.2) * seconds;
      fly.y += (Math.sin(t * fly.speed * 1.3 + fly.phase) * 10 + windY() * 0.2) * seconds;

      if (!flyArea.contains(fly.x, fly.y)) {
        placeFirefly(fly);
      }

      const glow = 0.5 + 0.5 * Math.sin(t * 2 * fly.speed + fly.phase * 3);

      fly.image.setPosition(snap(fly.x), snap(fly.y)).setAlpha(0.15 + glow * 0.75);
    }

    // Árvores à vista se curvam com a rajada, cada uma num ritmo (a onda
    // de vento passa da esquerda para a direita).
    const treeArea = visibleArea(120);

    for (const tree of trees) {
      if (!treeArea.contains(tree.x, tree.y)) {
        continue;
      }

      const wave = 0.75 + 0.25 * Math.sin(t * 5 - tree.x * 0.01);
      const lean = Math.round(gust * wave * (TREE_LEAN_FRAMES - 1));
      const frame = (tree.getData("baseFrame") as number) + lean;

      if (tree.frame.name !== String(frame)) {
        tree.setFrame(frame);
      }
    }

    // Correntes de ar: todas andam na direção do vento e ondulam juntas
    // (a mesma onda para todas), deixando um rastro que vai sumindo.
    wispGraphics.clear();

    const wispArea = visibleArea(160);

    for (let i = wisps.length - 1; i >= 0; i--) {
      const wisp = wisps[i];

      if (!wisp.dying) {
        wisp.x += Math.cos(wind.angle) * wisp.speed * seconds;
        wisp.baseY += Math.sin(wind.angle) * wisp.speed * seconds;

        // Onda presa ao mapa: correntes vizinhas sobem e descem no mesmo lugar.
        const y = wisp.baseY + Math.sin(wisp.x * 0.016 - t * 2) * 14;
        const point = { x: snap(wisp.x), y: snap(y) };
        const last = wisp.trail[wisp.trail.length - 1];

        if (!last || last.x !== point.x || last.y !== point.y) {
          wisp.trail.push(point);
        }

        if (wisp.x > wispArea.right) {
          wisp.dying = true;
        }
      }

      // O rastro encurta: quando a cabeça some, a cauda alcança.
      if (wisp.trail.length > WISP_TRAIL || (wisp.dying && wisp.trail.length > 0)) {
        wisp.trail.shift();
      }

      if (wisp.dying && wisp.trail.length === 0) {
        wisps.splice(i, 1);
        continue;
      }

      wisp.trail.forEach((p, index) => {
        // Cauda transparente, cabeça mais forte.
        const strength = (index + 1) / wisp.trail.length;
        const previous = wisp.trail[index - 1] ?? p;
        const steps = Math.max(
          1,
          Math.round(Phaser.Math.Distance.Between(previous.x, previous.y, p.x, p.y) / PIXEL_SCALE),
        );

        wispGraphics.fillStyle(strength > 0.7 ? 0xffffff : 0xead4aa, 0.85 * strength);

        // Preenche o caminho entre um ponto e outro, pixel a pixel. Perto da
        // cabeça o traço fica mais grosso (2 pixels da arte).
        const thickness = strength > 0.55 ? 2 : 1;

        for (let k = 1; k <= steps; k++) {
          wispGraphics.fillRect(
            snap(previous.x + ((p.x - previous.x) * k) / steps),
            snap(previous.y + ((p.y - previous.y) * k) / steps),
            PIXEL_SCALE,
            PIXEL_SCALE * thickness,
          );
        }
      });
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
