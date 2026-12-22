// Final do jogo (Etapa 4c): a volta para a Vila da Alvorada, ao amanhecer.
// 1) A câmera começa no céu limpo e desce até a praça;
// 2) o Portal Astral se abre e o herói volta andando;
// 3) o Ancião, uma criança e o herói conversam;
// 4) a vila comemora e a câmera sobe de novo para o céu.
// `advance` (Enter, Espaço ou toque) pula a chegada, passa as falas e encerra.
//
// Tudo fica num palco (container) em pixels da arte, ampliado de uma vez: o
// mesmo código serve para o computador e para o celular.

import Phaser from "phaser";
import { audio } from "../audio/engine";
import { createPlayerFigure, setPlayerLook, updatePlayerDirection, animatePlayerWalk } from "../characters/player";
import { TEXTS, type Localized } from "../i18n/texts";
import { PIXEL_SCALE, animKey, type SheetKey } from "../sprites/pixelSprites";
import { getHeroLook } from "../systems/equipment";
import { fontPx } from "../systems/preferences";

export interface VillageReturn {
  /** Pula a chegada, passa para a próxima fala ou encerra a cena. */
  advance: () => void;
  /** Reposiciona tudo (a tela mudou de tamanho). */
  layout: () => void;
  /** Para tudo sem chamar `onDone`. */
  destroy: () => void;
}

export interface VillageReturnOptions {
  t: (text: Localized) => string;
  onDone: () => void;
}

/** Tamanho do painel "dawnvale" (scripts/pixel-art/dawnvale.ts). */
const PLATE = { width: 480, height: 270 } as const;
/** Coluna do painel que fica no meio da tela. */
const FOCUS_X = 236;
const PORTAL = { x: 128, y: 176 } as const;
const HERO_FROM = { x: 134, y: 198 } as const;
const HERO_TO_X = 196;
/** Linha dos pés do Ancião e do herói. */
const ROW = 199;

/** Moradores: folha, posição dos pés e atraso ao comemorar. */
const VILLAGERS: { sheet: SheetKey; x: number; y: number; delay: number }[] = [
  { sheet: "villager-woman", x: 270, y: 190, delay: 90 },
  { sheet: "villager-smith", x: 318, y: 196, delay: 260 },
  { sheet: "villager-farmer", x: 294, y: 186, delay: 180 },
  { sheet: "villager-child", x: 256, y: 206, delay: 0 },
];
const ELDER_X = 228;
const CHILD = VILLAGERS[3];

const PANEL = { height: 118, margin: 16, maxWidth: 860 } as const;
/** Tela baixa (celular deitado): painel menor, para não cobrir ninguém. */
const LOW_SCREEN = 420;
/** Chaminés, para a fumacinha. */
const CHIMNEYS = [{ x: 113, y: 88 }, { x: 208, y: 83 }, { x: 410, y: 88 }] as const;

type Phase = "arrival" | "talk" | "party" | "closing" | "ended";

export function playVillageReturn(
  scene: Phaser.Scene,
  options: VillageReturnOptions,
): VillageReturn {
  const texts = TEXTS.ending.village;
  const { t } = options;
  const timers = new Set<Phaser.Time.TimerEvent>();
  let phase: Phase = "arrival";
  let lineIndex = -1;
  let lineTimer: Phaser.Time.TimerEvent | undefined;

  const later = (ms: number, fn: () => void): Phaser.Time.TimerEvent => {
    const timer = scene.time.delayedCall(ms, () => {
      timers.delete(timer);
      fn();
    });

    timers.add(timer);

    return timer;
  };

  // `root` guarda a cena inteira; `world` é o cenário ampliado.
  const root = scene.add.container(0, 0).setDepth(5).setAlpha(0);
  const world = scene.add.container(0, 0);

  root.add(world);

  // --- Cenário -----------------------------------------------------------------
  world.add(scene.add.image(0, 0, "dawnvale").setOrigin(0, 0));

  /** Põe um sprite no cenário; `foot` é a linha dos pés na arte. */
  const place = (sheet: SheetKey, x: number, y: number, foot: number): Phaser.GameObjects.Sprite => {
    const sprite = scene.add.sprite(x, y, sheet, 0);

    sprite.setOrigin(0.5, foot / sprite.height);

    return sprite;
  };
  const shadow = (x: number, y: number, width: number): Phaser.GameObjects.Ellipse =>
    scene.add.ellipse(x, y - 1, width, 5, 0x5a3a20, 0.35);

  const clouds = [
    { frame: 0, x: 70, y: 34, speed: 26 },
    { frame: 1, x: 226, y: 24, speed: 18 },
    { frame: 2, x: 396, y: 26, speed: 22 },
  ].map(({ frame, x, y, speed }) => {
    const image = scene.add.image(x, y, "dawnvale-clouds", frame);

    world.add(image);
    scene.tweens.add({ targets: image, x: x + speed, duration: 30000 });

    return image;
  });

  // Pássaros atravessando o céu, em "V" (na chegada e de novo no fim).
  const flyBirds = (fromX: number): void => {
    for (let i = 0; i < 5; i++) {
      const bird = scene.add
        .sprite(fromX - Math.abs(i - 2) * 12, 74 + (i - 2) * 7, "dawnvale-bird")
        .play({ key: animKey("dawnvale-bird", "fly"), startFrame: i % 4 });

      world.addAt(bird, 1);
      scene.tweens.add({
        targets: bird,
        x: bird.x + 460,
        y: bird.y - 34,
        duration: 15000,
        onComplete: () => bird.destroy(),
      });
    }
  };

  flyBirds(90);

  const smoke = scene.time.addEvent({
    delay: 420,
    loop: true,
    callback: () => {
      const { x, y } = Phaser.Utils.Array.GetRandom([...CHIMNEYS]);
      const puff = scene.add.rectangle(x, y, 3, 3, 0xf4f6fb, 0.75);

      world.addAt(puff, 1);
      scene.tweens.add({
        targets: puff,
        x: x - Phaser.Math.Between(6, 14),
        y: y - Phaser.Math.Between(20, 32),
        scale: 2,
        alpha: 0,
        duration: 2600,
        onComplete: () => puff.destroy(),
      });
    },
  });

  // --- Portal ------------------------------------------------------------------
  const portal = scene.add.container(PORTAL.x, PORTAL.y).setScale(0);
  const portalSprite = scene.add
    .sprite(0, 0, "portal-astral", 0)
    .setOrigin(0.5, 19 / 44)
    .play(animKey("portal-astral", "spin"));

  portal.add([
    scene.add.ellipse(0, 0, 50, 64, 0xfff0b0, 0.14),
    scene.add.ellipse(0, 0, 42, 55, 0xfff0b0, 0.2),
    scene.add.ellipse(0, 0, 35, 47, 0xfffbe8, 0.3),
    portalSprite,
  ]);
  world.add(portal);

  // --- Personagens (de trás para a frente) -----------------------------------------
  const crowd = [...VILLAGERS]
    .sort((a, b) => a.y - b.y)
    .map((spot) => ({ spot, sprite: place(spot.sheet, spot.x, spot.y, 28), under: shadow(spot.x, spot.y, 14) }));
  const elder = place("elder", ELDER_X, ROW, 26);
  const elderShadow = shadow(ELDER_X + 2, ROW, 18);

  // O herói usa a armadura e a espada de verdade do jogador.
  const hero = createPlayerFigure(scene, HERO_FROM.x, HERO_FROM.y);

  setPlayerLook(hero, getHeroLook());
  // A figura vem ampliada (3x) e com os pés 14 px abaixo do centro.
  hero.container.setScale(1 / PIXEL_SCALE).setAlpha(0);

  const heroY = (feet: number): number => feet - 14 / PIXEL_SCALE;

  hero.container.setY(heroY(HERO_FROM.y));

  for (const { under } of crowd) {
    world.add(under);
  }
  world.add(elderShadow);
  for (const { spot, sprite } of crowd) {
    if (spot !== CHILD) {
      world.add(sprite);
    }
  }
  world.add([elder, hero.container]);
  world.add(crowd.find(({ spot }) => spot === CHILD)!.sprite);

  /** Todos os moradores tocam a mesma pose. */
  const pose = (name: "idle" | "look" | "cheer"): void => {
    crowd.forEach(({ spot, sprite }, i) => {
      sprite.play({ key: animKey(spot.sheet, name), startFrame: name === "look" ? 0 : i % 2 });
    });
  };

  // Antes de o herói chegar, todos olham para o céu.
  pose("look");
  elder.play(animKey("elder", "idle"));

  // --- Título, diálogo e frase final ---------------------------------------------------
  const title = scene.add
    .text(0, 0, t(texts.title), {
      fontFamily: "Georgia, serif",
      fontSize: fontPx(34),
      fontStyle: "bold",
      color: "#fff6d8",
      stroke: "#1d3a5c",
      strokeThickness: 6,
    })
    .setOrigin(0.5)
    .setAlpha(0);
  const closing = scene.add
    .text(0, 0, t(texts.closing), {
      fontFamily: "Georgia, serif",
      fontSize: fontPx(26),
      color: "#fff6d8",
      align: "center",
      stroke: "#1d3a5c",
      strokeThickness: 6,
    })
    .setOrigin(0.5)
    .setAlpha(0);
  const panel = scene.add.container(0, 0).setVisible(false);
  const box = scene.add
    .rectangle(0, 0, 100, PANEL.height, 0x111710, 0.94)
    .setOrigin(0, 0)
    .setStrokeStyle(2, 0xc2a76b, 1);
  const speaker = scene.add.text(22, 14, "", {
    fontFamily: "Georgia, serif",
    fontSize: fontPx(18),
    fontStyle: "bold",
    color: "#f0dfac",
  });
  const speech = scene.add.text(22, 44, "", {
    fontFamily: "Georgia, serif",
    fontSize: fontPx(18),
    color: "#f3ead0",
    lineSpacing: 5,
  });

  panel.add([box, speaker, speech]);
  root.add([title, closing, panel]);

  // Setinha sobre quem está falando.
  const marker = scene.add.triangle(0, 0, 0, 0, 8, 0, 4, 5, 0xfff0b0).setStrokeStyle(1, 0x3e2731).setVisible(false);

  world.add(marker);

  // --- Câmera: 0 = céu, 1 = praça -----------------------------------------------------
  const view = { tilt: 0 };

  const placeWorld = (): void => {
    const { width, height } = scene.scale;
    // Sempre um número inteiro: os pixels ficam todos do mesmo tamanho.
    const scale = Math.max(1, Math.ceil(Math.max(width / PLATE.width, height / PLATE.height)));
    const minX = width - PLATE.width * scale;
    const bottom = height - PLATE.height * scale;

    world
      .setScale(scale)
      .setPosition(
        Math.round(Phaser.Math.Clamp(width / 2 - FOCUS_X * scale, minX, 0)),
        Math.round(bottom * view.tilt),
      );
  };

  const layout = (): void => {
    const { width, height } = scene.scale;
    const low = height < LOW_SCREEN;
    const panelHeight = low ? 94 : PANEL.height;
    const margin = low ? 6 : PANEL.margin;
    const panelWidth = Math.min(PANEL.maxWidth, width - PANEL.margin * 2);

    placeWorld();
    title.setPosition(width / 2, height * 0.3);
    closing.setPosition(width / 2, height * 0.34).setWordWrapWidth(width - 80);
    box.setSize(panelWidth, panelHeight);
    speaker.setY(low ? 8 : 14);
    speech.setY(low ? 34 : 44);
    speech.setWordWrapWidth(panelWidth - 44);
    panel.setPosition((width - panelWidth) / 2, height - panelHeight - margin);
  };

  const tilt = (to: number, duration: number): void => {
    scene.tweens.killTweensOf(view);
    scene.tweens.add({ targets: view, tilt: to, duration, ease: "Sine.InOut", onUpdate: placeWorld });
  };

  layout();

  // --- 1) e 2) Chegada -------------------------------------------------------------------
  scene.tweens.add({ targets: root, alpha: 1, duration: 1100 });
  scene.tweens.add({ targets: title, alpha: 1, delay: 700, duration: 800, hold: 1700, yoyo: true });
  later(2300, () => tilt(1, 2800));
  later(4700, () => {
    audio.play("shrine");
    scene.tweens.add({ targets: portal, scale: 1, duration: 800, ease: "Back.Out" });
    // A vila baixa os olhos do céu para o portal.
    pose("idle");
  });
  later(5700, () => {
    updatePlayerDirection(hero, 1, 0);
    animatePlayerWalk(hero, true);
    scene.tweens.add({ targets: hero.container, alpha: 1, duration: 350 });
    scene.tweens.add({
      targets: hero.container,
      x: HERO_TO_X,
      duration: 2100,
      onComplete: () => {
        animatePlayerWalk(hero, false);
        closePortal();
        later(500, startTalk);
      },
    });
  });

  function closePortal(): void {
    scene.tweens.killTweensOf(portal);
    scene.tweens.add({ targets: portal, scale: 0, duration: 500, ease: "Back.In" });
  }

  /** Enter durante a chegada: vai direto para a conversa. */
  function skipArrival(): void {
    clearTimers();
    scene.tweens.killTweensOf([hero.container, portal, title, root]);
    root.setAlpha(1);
    title.setAlpha(0);
    portal.setScale(0);
    hero.container.setAlpha(1).setX(HERO_TO_X);
    updatePlayerDirection(hero, 1, 0);
    animatePlayerWalk(hero, false);
    pose("idle");
    tilt(1, 500);
    startTalk();
  }

  // --- 3) Conversa ---------------------------------------------------------------------------
  function startTalk(): void {
    if (phase !== "arrival") {
      return;
    }

    phase = "talk";
    panel.setVisible(true).setAlpha(0);
    scene.tweens.add({ targets: panel, alpha: 1, duration: 300 });
    scene.tweens.add({ targets: marker, scaleY: 0.7, duration: 420, yoyo: true, repeat: -1 });
    nextLine();
  }

  function nextLine(): void {
    lineTimer?.remove();
    lineIndex += 1;

    const line = texts.lines[lineIndex];

    if (!line) {
      startParty();
      return;
    }

    const text = t(line.text);
    const who = line.who as keyof typeof texts.speakers;
    const at = {
      elder: { x: ELDER_X + 2, y: ROW - 30 },
      child: { x: CHILD.x, y: CHILD.y - 24 },
      hero: { x: HERO_TO_X, y: ROW - 27 },
    }[who];

    audio.play("tick");
    speaker.setText(t(texts.speakers[who]));
    speech.setText(text);
    marker.setPosition(at.x, at.y).setVisible(true);

    // A criança aponta o rosto para o céu ao perguntar do sol.
    const child = crowd.find(({ spot }) => spot === CHILD)!.sprite;

    child.play(animKey("villager-child", who === "child" ? "look" : "idle"));

    // Tempo de leitura: cresce com o tamanho da fala.
    lineTimer = later(1900 + text.length * 58, nextLine);
  }

  // --- 4) Comemoração e céu --------------------------------------------------------------------
  function startParty(): void {
    phase = "party";
    marker.setVisible(false);
    scene.tweens.killTweensOf(marker);
    scene.tweens.add({ targets: panel, alpha: 0, duration: 250, onComplete: () => panel.setVisible(false) });

    audio.play("fragment");
    updatePlayerDirection(hero, 0, 1);
    pose("cheer");
    elder.setTexture("elder-raise").setOrigin(0.5, 29 / 30).play(animKey("elder-raise", "raise"));

    for (const { spot, sprite } of crowd) {
      scene.tweens.add({
        targets: sprite,
        y: spot.y - (spot === CHILD ? 7 : 4),
        duration: 210,
        delay: spot.delay,
        yoyo: true,
        repeat: 9,
        ease: "Quad.Out",
      });
    }

    // Pétalas levadas pelo vento.
    const colors = [0xf6757a, 0xffffff, 0xfee761, 0xffc0d0];

    for (let i = 0; i < 90; i++) {
      later(i * 60, () => {
        const petal = scene.add.rectangle(
          Phaser.Math.Between(20, PLATE.width),
          Phaser.Math.Between(40, 120),
          2,
          i % 3 ? 1 : 2,
          colors[i % colors.length],
        );

        world.add(petal);
        scene.tweens.add({
          targets: petal,
          x: petal.x - Phaser.Math.Between(40, 90),
          y: petal.y + Phaser.Math.Between(80, 140),
          duration: Phaser.Math.Between(2600, 4200),
          onComplete: () => petal.destroy(),
        });
        scene.tweens.add({ targets: petal, scaleX: 0.5, duration: 260, yoyo: true, repeat: -1 });
      });
    }

    later(3200, startClosing);
  }

  function startClosing(): void {
    if (phase !== "party") {
      return;
    }

    phase = "closing";
    flyBirds(60);
    tilt(0, 3000);
    scene.tweens.add({ targets: closing, alpha: 1, delay: 1900, duration: 900 });
    later(6600, () => finish(1200));
  }

  // --- Fim ----------------------------------------------------------------------------------------
  function clearTimers(): void {
    timers.forEach((timer) => timer.remove());
    timers.clear();
  }

  function cleanup(): void {
    phase = "ended";
    clearTimers();
    smoke.remove();

    const targets: object[] = [root, view, panel, title, closing, marker, ...clouds];

    world.each((child: Phaser.GameObjects.GameObject) => targets.push(child));
    scene.tweens.killTweensOf(targets);
    // O palco guarda tudo: destruí-lo leva os filhos junto.
    root.destroy(true);
  }

  function finish(ms: number): void {
    if (phase === "ended") {
      return;
    }

    phase = "ended";
    clearTimers();
    scene.tweens.killTweensOf(root);
    scene.tweens.add({
      targets: root,
      alpha: 0,
      duration: ms,
      onComplete: () => {
        cleanup();
        options.onDone();
      },
    });
  }

  return {
    advance: () => {
      if (phase === "arrival") {
        skipArrival();
      } else if (phase === "talk") {
        nextLine();
      } else if (phase === "party") {
        clearTimers();
        startClosing();
      } else if (phase === "closing") {
        finish(500);
      }
    },
    layout,
    destroy: cleanup,
  };
}
