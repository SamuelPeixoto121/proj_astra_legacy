// Torre em ruínas dos Picos. Por fora é uma torre redonda com uma portinha.
// Por dentro (uma "sala" abaixo do mapa) há uma escada em espiral vista de cima:
// o herói sobe e desce andando, e fica maior ao subir / menor ao descer, para
// dar a ilusão de altura. No topo, uma portinha leva ao mirante: uma plataforma
// lá no alto, com a vila bem pequena lá embaixo, o baú e um vento forte.

import Phaser from "phaser";
import { PEAKS_HEIGHT, PEAKS_WIDTH, POTION_STATS } from "../config";
import { FEET_DEPTH_OFFSET, PIXEL_SCALE } from "../sprites/pixelSprites";
import { progress } from "../systems/progress";
import { TEXTS } from "../i18n/texts";
import { GLOW_TEXTURE, makeGlowTexture } from "./forestLighting";
import type { HeroLight } from "./heroGrounding";
import { loadOpened, ROOM_CELL, roomCellOrigin, saveOpened, type VillageHooks } from "./peaksVillage";
import { STAIRS, TOP, TOWER_ROOM, stairPoint, stairSpeed } from "./peaksTowerData";

const TOWER_W = 120;
const TOWER_H = 172;
const DOOR = { x: 60, y: 168 };
const BODY = { x1: 27, x2: 93, y1: 50, y2: 168 };
const CHEST_ID = "tower";
const AUTO_SPEED = 330;
const STAIRS_CELL = 4;
const TOP_CELL = 5;
const ROOM_W = TOWER_ROOM.width * PIXEL_SCALE;
const ROOM_H = TOWER_ROOM.height * PIXEL_SCALE;

type State = "outside" | "stairs" | "top";

export const TOWER_POSITION = { x: 2304, y: 1000 } as const;

export interface PeaksTower {
  obstacles: Phaser.GameObjects.Rectangle[];
  update: (hooks: VillageHooks, body: { x: number; y: number }) => void;
  /** O herói está dentro da torre (escada ou mirante)? */
  isInside: () => boolean;
  /** Luzes que clareiam o herói lá dentro. */
  lights: () => HeroLight[];
}

export function createTower(
  scene: Phaser.Scene,
  player: () => Phaser.GameObjects.Container | undefined,
  camera: () => Phaser.Cameras.Scene2D.Camera,
): PeaksTower {
  makeGlowTexture(scene);

  const { x: tx, y: ty } = TOWER_POSITION;
  const outside = (ax: number, ay: number): { x: number; y: number } => ({
    x: tx + (ax - TOWER_W / 2) * PIXEL_SCALE,
    y: ty + (ay - TOWER_H) * PIXEL_SCALE,
  });
  const opened = loadOpened();
  const obstacles: Phaser.GameObjects.Rectangle[] = [];
  const topDepth = ty + FEET_DEPTH_OFFSET;

  scene.add.image(tx, ty, "peaks-tower", 0).setOrigin(0.5, 1).setScale(PIXEL_SCALE).setDepth(topDepth);

  // Parede da torre (a porta é por onde se entra).
  const a = outside(BODY.x1, BODY.y1);
  const b = outside(BODY.x2, BODY.y2);
  const wall = scene.add.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, b.x - a.x, b.y - a.y, 0xffffff);

  wall.setVisible(false);
  scene.physics.add.existing(wall, true);
  obstacles.push(wall);

  const door = outside(DOOR.x, DOOR.y);
  const glowAt = (x: number, y: number, tint: number, size: number, alpha: number, depth: number): Phaser.GameObjects.Image =>
    scene.add.image(x, y, GLOW_TEXTURE).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDisplaySize(size, size).setAlpha(alpha).setDepth(depth);

  // Luzes vivas por fora: janela azul, lanternas da porta e cristais.
  const windowGlow = glowAt(outside(62, 98).x, outside(62, 98).y, 0x5aa8ff, 150, 0.45, topDepth + 2);
  const lanterns = [38, 82].map((ax) => glowAt(outside(ax, 147).x, outside(ax, 147).y, 0xffc060, 110, 0.5, topDepth + 2));
  const crystals = [outside(98, 142), outside(8, 154)].map((p) => glowAt(p.x, p.y, 0x7fd0ff, 90, 0.5, topDepth + 2));

  scene.tweens.add({ targets: windowGlow, alpha: { from: 0.3, to: 0.55 }, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  scene.tweens.add({ targets: crystals, alpha: { from: 0.25, to: 0.6 }, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.InOut" });

  // --- Salas: escada e mirante ---
  const so = roomCellOrigin(STAIRS_CELL);
  const to = roomCellOrigin(TOP_CELL);
  const inStairs = (ax: number, ay: number): { x: number; y: number } => ({ x: so.x + ax * PIXEL_SCALE, y: so.y + ay * PIXEL_SCALE });
  const inTop = (ax: number, ay: number): { x: number; y: number } => ({ x: to.x + ax * PIXEL_SCALE, y: to.y + ay * PIXEL_SCALE });

  for (const o of [so, to]) {
    scene.add.rectangle(o.x + ROOM_W / 2, o.y + ROOM_H / 2, ROOM_CELL.width, ROOM_CELL.height, 0x000000).setDepth(-950);
  }

  // Escada: fundo, pilar e degraus da frente; o herói passa entre eles.
  const D = { hero: so.y + 10, pillar: so.y + 20, front: so.y + 30, heroFront: so.y + 40 };

  scene.add.image(so.x, so.y, "peaks-tower-in", 0).setOrigin(0).setScale(PIXEL_SCALE).setDepth(-900);
  scene.add.image(so.x, so.y, "peaks-tower-in", 1).setOrigin(0).setScale(PIXEL_SCALE).setDepth(D.pillar);
  scene.add.image(so.x, so.y, "peaks-tower-in", 2).setOrigin(0).setScale(PIXEL_SCALE).setDepth(D.front);

  const torches = [58, 242].map((ax) => glowAt(inStairs(ax, 26).x, inStairs(ax, 26).y, 0xffa030, 190, 0.5, -880));
  const slits = [92, 208].map((ax) => glowAt(inStairs(ax, 30).x, inStairs(ax, 30).y, 0x5aa8ff, 150, 0.4, -880));
  const doorGlow = glowAt(inStairs(150, 28).x, inStairs(150, 28).y, 0xffe9a8, 120, 0.35, D.pillar + 1);
  const exitGlow = glowAt(inStairs(150, 160).x, inStairs(150, 160).y, 0xcfe4ff, 220, 0.35, -880);

  scene.time.addEvent({ delay: 90, loop: true, callback: () => torches.forEach((t) => t.setAlpha(0.35 + Math.random() * 0.3)) });
  scene.tweens.add({ targets: [...slits, doorGlow, exitGlow], alpha: { from: 0.25, to: 0.5 }, duration: 1900, yoyo: true, repeat: -1, ease: "Sine.InOut" });

  // Mirante: o mundo lá embaixo, o parapeito por cima do herói, vento e o baú.
  const topBg = scene.add.image(to.x, to.y, "peaks-tower-top", 0).setOrigin(0).setScale(PIXEL_SCALE).setDepth(-900);
  const topFront = scene.add.image(to.x, to.y, "peaks-tower-top", 1).setOrigin(0).setScale(PIXEL_SCALE).setDepth(to.y + ROOM_H + 120);

  const chestWorld = inTop(TOP.chest.x, TOP.chest.y);
  const hatchWorld = inTop(TOP.hatch.x, TOP.hatch.y);

  const chestImage = scene.add.image(to.x, to.y, "peaks-tower-top", 3).setOrigin(0).setScale(PIXEL_SCALE).setDepth(chestWorld.y + FEET_DEPTH_OFFSET);

  const chestGlow = glowAt(chestWorld.x, chestWorld.y - 22, 0xffe08a, 100, opened.has(CHEST_ID) ? 0 : 0.45, to.y + ROOM_H + 100);
  const wind = scene.add.tileSprite(to.x, to.y, ROOM_W, ROOM_H, "peaks-tower-top", 2).setOrigin(0).setTileScale(PIXEL_SCALE).setAlpha(0.4).setDepth(to.y + ROOM_H + 130);
  const streaks = scene.add.particles(0, 0, "snowflake", {
    x: { min: to.x - 20, max: to.x + 120 },
    y: { min: to.y, max: to.y + ROOM_H },
    deathZone: { type: "onLeave", source: new Phaser.Geom.Rectangle(to.x, to.y, ROOM_W, ROOM_H) },
    lifespan: 800,
    speedX: { min: 700, max: 1000 },
    speedY: { min: 20, max: 80 },
    scaleX: { min: 5, max: 10 },
    scaleY: 0.5,
    alpha: { start: 0.8, end: 0 },
    frequency: 35,
  });

  streaks.setDepth(to.y + ROOM_H + 140);

  scene.tweens.add({ targets: chestGlow, alpha: { from: 0.3, to: 0.55 }, duration: 1500, yoyo: true, repeat: -1, ease: "Sine.InOut" });

  // Noite de tempestade lá embaixo: céu, nuvens em camadas, chuva, raios e luz dinâmica.
  const room = new Phaser.Geom.Rectangle(to.x, to.y, ROOM_W, ROOM_H);
  const sky = scene.add.image(to.x, to.y, "peaks-tower-top", 5).setOrigin(0).setScale(PIXEL_SCALE).setDepth(-910);
  const farClouds = scene.add.tileSprite(to.x, to.y, ROOM_W, ROOM_H, "peaks-tower-top", 6).setOrigin(0).setTileScale(PIXEL_SCALE).setDepth(-905);
  const nearClouds = scene.add.tileSprite(to.x, to.y, ROOM_W, ROOM_H, "peaks-tower-top", 7).setOrigin(0).setTileScale(PIXEL_SCALE).setDepth(-901);
  const bolt = scene.add.graphics().setDepth(-903).setAlpha(0);
  const litImages: Phaser.GameObjects.Image[] = [topBg, topFront, chestImage];
  let flash = 0;
  let flick = 0.6;

  const lerpColor = (c1: number, c2: number, k: number): number => {
    const ch = (c: number, sh: number): number => (c >> sh) & 255;
    const m = (sh: number): number => Math.round(ch(c1, sh) + (ch(c2, sh) - ch(c1, sh)) * k);

    return (m(16) << 16) | (m(8) << 8) | m(0);
  };
  const applyLight = (): void => {
    const body = lerpColor(0x7c88b8, 0xffffff, flash * 0.95);

    litImages.forEach((img) => img.setTint(body));
    sky.setTint(lerpColor(0xb0b8d8, 0xeef2ff, flash * 0.8));
    farClouds.setTint(lerpColor(0x9aa2c8, 0xffffff, flash));
    nearClouds.setTint(lerpColor(0xaab2d4, 0xffffff, flash * 0.9));
  };

  applyLight();

  const setFlash = (value: number): void => {
    flash = value;
    applyLight();
  };

  const strike = (): void => {
    if (state === "top") {
      const pts: [number, number][] = [[to.x + (50 + Math.random() * 200) * PIXEL_SCALE, to.y + 8]];

      while (pts[pts.length - 1][1] < to.y + ROOM_H * 0.6) {
        const [px, py] = pts[pts.length - 1];

        pts.push([px + (Math.random() - 0.5) * 70, py + 26 + Math.random() * 28]);
      }

      bolt.clear();
      for (const [w, col, al] of [[14, 0x6f9bff, 0.3], [6, 0xbfd4ff, 0.7], [2.5, 0xffffff, 1]] as const) {
        bolt.lineStyle(w, col, al).beginPath().moveTo(pts[0][0], pts[0][1]);
        pts.forEach(([px, py]) => bolt.lineTo(px, py));
        bolt.strokePath();
      }

      const [mx, my] = pts[Math.floor(pts.length / 2)];

      bolt.lineStyle(2.5, 0xffffff, 0.9).beginPath().moveTo(mx, my).lineTo(mx + 50, my + 40).lineTo(mx + 36, my + 80).strokePath();
      bolt.setAlpha(1);
      scene.tweens.add({ targets: bolt, alpha: 0, duration: 420, delay: 140 });
      scene.tweens.addCounter({ from: 1, to: 0.2, duration: 110, onUpdate: (tw) => setFlash(tw.getValue() ?? 0), onComplete: () => {
        scene.tweens.addCounter({ from: 1, to: 0, duration: 700, ease: "Quad.Out", onUpdate: (tw) => setFlash(tw.getValue() ?? 0) });
      } });
      scene.time.delayedCall(700, () => state === "top" && camera().shake(800, 0.0035));
    }

    scene.time.delayedCall(2200 + Math.random() * 5000, strike);
  };

  scene.time.delayedCall(3000, strike);
  scene.time.addEvent({ delay: 90, loop: true, callback: () => (flick = 0.45 + Math.random() * 0.4) });

  const rain = scene.add.particles(0, 0, "snowflake", {
    x: { min: to.x - 400, max: to.x + ROOM_W },
    y: { min: to.y - 60, max: to.y + 60 },
    lifespan: 800,
    speedX: { min: 420, max: 560 },
    speedY: { min: 640, max: 760 },
    scaleX: { min: 3.5, max: 6 },
    scaleY: 0.35,
    rotate: 52,
    tint: 0xaec8ff,
    alpha: { start: 0.75, end: 0.15 },
    frequency: 10,
    deathZone: { type: "onLeave", source: room },
  });

  rain.setDepth(to.y + ROOM_H + 135);

  const topCenter = inTop(TOP.cx, TOP.cy);

  // Vida no mirante: bandeira balançando, braseiros com faíscas, cristais e anel de runas pulsando.
  const topFloor = to.y + ROOM_H + 90;
  const flagPos = inTop(TOP.flag.x, TOP.flag.y + 8);
  const flag = scene.add.image(flagPos.x, flagPos.y, "peaks-tower-top", 4).setOrigin(TOP.flag.x / TOWER_ROOM.width, (TOP.flag.y + 8) / TOWER_ROOM.height).setScale(PIXEL_SCALE).setDepth(to.y + 40);

  litImages.push(flag);
  applyLight();
  flag.setPosition(to.x + TOP.flag.x * PIXEL_SCALE, to.y + (TOP.flag.y + 8) * PIXEL_SCALE);
  scene.tweens.add({ targets: flag, scaleX: { from: PIXEL_SCALE * 0.82, to: PIXEL_SCALE * 1.1 }, scaleY: { from: PIXEL_SCALE * 0.97, to: PIXEL_SCALE * 1.03 }, duration: 650, yoyo: true, repeat: -1, ease: "Sine.InOut" });

  const braziers = TOP.braziers.map((br) => {
    const p = inTop(br.x, br.y - 9);
    const glow = glowAt(p.x, p.y - 10, 0xff8a30, 220, 0.5, to.y + 50);

    scene.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.62 }, scale: { from: glow.scale * 0.92, to: glow.scale * 1.08 }, duration: 160 + Math.random() * 120, yoyo: true, repeat: -1 });

    const sparks = scene.add.particles(p.x, p.y, "snowflake", {
      x: { min: -14, max: 14 },
      lifespan: { min: 600, max: 1100 },
      speedY: { min: -90, max: -40 },
      speedX: { min: 60, max: 160 },
      scale: { min: 0.3, max: 0.8 },
      tint: [0xffd36b, 0xff8a30, 0xff5a20],
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      frequency: 60,
    });

    sparks.setDepth(to.y + 60);

    return glow;
  });

  const crystalGlows = TOP.crystals.map((cr) => glowAt(inTop(cr.x, cr.y - 8).x, inTop(cr.x, cr.y - 8).y, 0x7fd0ff, 110, 0.5, to.y + 50));
  const runes = glowAt(inTop(TOP.cx, TOP.cy + 3).x, inTop(TOP.cx, TOP.cy + 3).y, 0x7fd0ff, 330, 0.3, -898);

  runes.setDisplaySize(ROOM_W * 0.62, ROOM_H * 0.34);
  scene.tweens.add({ targets: [...crystalGlows, runes], alpha: { from: 0.15, to: 0.55 }, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  void braziers;


  // --- Cinema: barras pretas e cartão de título (a tela inteira, por cima do jogo) ---
  const screenW = (): number => scene.scale.width;
  const screenH = (): number => scene.scale.height;
  const barH = (): number => Math.round(screenH() * 0.13);
  const topBar = scene.add.rectangle(0, 0, 4000, 10, 0x000000).setOrigin(0, 1).setScrollFactor(0).setDepth(1000000).setVisible(false);
  const botBar = scene.add.rectangle(0, 0, 4000, 10, 0x000000).setOrigin(0, 0).setScrollFactor(0).setDepth(1000000).setVisible(false);
  const title = scene.add.text(0, 0, "", { fontFamily: "Georgia, serif", fontSize: "34px", color: "#f2e8c8", fontStyle: "bold" }).setOrigin(0.5).setScrollFactor(0).setDepth(1000001).setAlpha(0);
  const subtitle = scene.add.text(0, 0, "", { fontFamily: "Georgia, serif", fontSize: "15px", color: "#9ab8e8", fontStyle: "italic" }).setOrigin(0.5).setScrollFactor(0).setDepth(1000001).setAlpha(0);
  let titleShown = false;

  const cinema = (on: boolean): void => {
    topBar.setVisible(true).setSize(4000, barH());
    botBar.setVisible(true).setSize(4000, barH());
    scene.tweens.killTweensOf([topBar, botBar]);
    scene.tweens.add({ targets: topBar, y: on ? barH() : 0, duration: 700, ease: "Cubic.Out", onComplete: () => topBar.setVisible(on) });
    scene.tweens.add({ targets: botBar, y: on ? screenH() - barH() : screenH(), duration: 700, ease: "Cubic.Out", onComplete: () => botBar.setVisible(on) });
  };

  const showTitle = (hooks: VillageHooks): void => {
    title.setText(hooks.t(TEXTS.peaksStory.towerTitle)).setPosition(screenW() / 2, screenH() * 0.46);
    subtitle.setText(hooks.t(TEXTS.peaksStory.towerSub)).setPosition(screenW() / 2, screenH() * 0.46 + 34);
    scene.tweens.add({ targets: [title, subtitle], alpha: { from: 0, to: 1 }, duration: 900, hold: 1400, yoyo: true, delay: 500 });
  };

  // --- Estado ---
  let state: State = "outside";
  let t = 0;
  let busy = false;
  let hintShown = false;
  let outsideColor = 0x000000;
  let helpShown = false;
  let windShown = false;
  let nextShake = 0;
  let dir = 1;
  let waitUntil = 0;

  const setCameraOn = (cell: { x: number; y: number }): void => {
    const cam = camera();
    const bw = Math.max(ROOM_W, cam.width / cam.zoom);
    const bh = Math.max(ROOM_H, cam.height / cam.zoom);

    cam.setBounds(cell.x + ROOM_W / 2 - bw / 2, cell.y + ROOM_H / 2 - bh / 2, bw, bh);
  };

  const travel = (hooks: VillageHooks, after: () => void): void => {
    busy = true;
    hooks.hideHint();

    const cam = camera();

    cam.fadeOut(180, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      after();
      cam.fadeIn(220, 0, 0, 0);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        busy = false;
      });
    });
  };

  const placeOnStairs = (hooks: VillageHooks): void => {
    const p = stairPoint(t);
    const w = inStairs(p.x, p.y);

    hooks.teleport(w.x, w.y);
    hooks.scaleHero(p.scale);
  };

  const goTop = (hooks: VillageHooks): void =>
    travel(hooks, () => {
      state = "top";
      setCameraOn(to);
      hooks.scaleHero(1);
      hooks.freeze(false);
      hooks.teleport(inTop(TOP.spawn.x, TOP.spawn.y).x, inTop(TOP.spawn.x, TOP.spawn.y).y);
      camera().flash(900, 255, 255, 255);
      camera().shake(1200, 0.004);
      cinema(false);

      if (!windShown) {
        windShown = true;
        hooks.setStatus(hooks.t(TEXTS.peaksStory.windy));
      }
    });

  const goOutside = (hooks: VillageHooks): void =>
    travel(hooks, () => {
      state = "outside";
      camera().setBounds(0, 0, PEAKS_WIDTH, PEAKS_HEIGHT);
      camera().setBackgroundColor(outsideColor);
      hooks.setWeather(true);
      hooks.scaleHero(1);
      hooks.freeze(false);
      cinema(false);
      hooks.teleport(door.x, door.y + 50);
      (wall.body as Phaser.Physics.Arcade.StaticBody).enable = true;
    });

  // O herói passa atrás do pilar nos degraus do fundo e na frente nos da frente.
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, () => {
    const hero = player();

    if (!hero || state !== "stairs") return;

    const back = t >= 0 && Math.sin(stairPoint(t).theta) < 0;

    hero.setDepth(back ? D.hero : D.heroFront);
  });

  const update = (hooks: VillageHooks, body: { x: number; y: number }): void => {
    if (busy) {
      hooks.hideHint();
      return;
    }

    const dist = (x: number, y: number): number => Phaser.Math.Distance.Between(body.x, body.y, x, y);
    let hint: { text: string; x: number; y: number; act: () => void } | undefined;

    if (state === "outside") {
      if (dist(door.x, door.y - 6) < 80) {
        hint = {
          text: hooks.t(TEXTS.peaksStory.enter),
          x: door.x,
          y: door.y - 150,
          act: () =>
            travel(hooks, () => {
              state = "stairs";
              t = -STAIRS.doorExtra;
              dir = 1;
              waitUntil = 0;
              outsideColor = camera().backgroundColor.color;
              camera().setBackgroundColor(0x000000);
              setCameraOn(so);
              hooks.setWeather(false);
              hooks.freeze(true);
              (wall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
              placeOnStairs(hooks);
              cinema(true);

              if (!titleShown) {
                titleShown = true;
                showTitle(hooks);
              }

              if (!helpShown) {
                helpShown = true;
              }
            }),
        };
      }
    } else if (state === "stairs") {
      // Cena automática: o herói sobe (ou desce) a espiral sozinho; E pula a cena.
      const sp = stairSpeed(t);
      const p = stairPoint(t);
      const here = inStairs(p.x, p.y);

      if (waitUntil > scene.time.now) {
        hooks.stand();
        placeOnStairs(hooks);
        return;
      }

      if (waitUntil > 0) {
        waitUntil = 0;
        goTop(hooks);
        return;
      }

      t += (dir * AUTO_SPEED * scene.game.loop.delta) / 1000 / (sp.length * PIXEL_SCALE);
      hooks.walk((dir * sp.dx) / sp.length, (dir * sp.dy) / sp.length);

      if (hooks.pressedInteract()) {
        t = dir > 0 ? 1 : -STAIRS.doorExtra;
      }

      t = Math.max(-STAIRS.doorExtra, Math.min(1, t));
      placeOnStairs(hooks);

      if (dir > 0 && t >= 1) {
        // No topo: o herói para diante da portinha, que se acende, e então a abre.
        hooks.stand();
        waitUntil = scene.time.now + 700;
        scene.tweens.add({ targets: doorGlow, alpha: 0.9, duration: 500, yoyo: true });
      } else if (dir < 0 && t <= -STAIRS.doorExtra) {
        goOutside(hooks);
        return;
      } else {
        hooks.showHint(hooks.t(TEXTS.peaksStory.skip), here.x, here.y - 100);
        hintShown = true;
        return;
      }
    } else {
      // Mirante: anda livre sobre a plataforma redonda.
      const c = inTop(TOP.cx, TOP.cy);
      const nx = (body.x - c.x) / (TOP.rx * PIXEL_SCALE);
      const ny = (body.y - c.y) / (TOP.ry * PIXEL_SCALE);
      const d = Math.hypot(nx, ny);

      if (d > 1) {
        hooks.teleport(c.x + (nx / d) * TOP.rx * PIXEL_SCALE * 0.98, c.y + (ny / d) * TOP.ry * PIXEL_SCALE * 0.98);
      }

      wind.tilePositionX += (scene.game.loop.delta / 1000) * 90;
      farClouds.tilePositionX += (scene.game.loop.delta / 1000) * 6;
      nearClouds.tilePositionX += (scene.game.loop.delta / 1000) * 16;

      if (scene.time.now > nextShake) {
        nextShake = scene.time.now + 2500 + Math.random() * 3000;
        camera().shake(700, 0.0018);
      }

      if (dist(hatchWorld.x, hatchWorld.y + 6) < 70) {
        hint = {
          text: hooks.t(TEXTS.peaksStory.hatchDown),
          x: hatchWorld.x,
          y: hatchWorld.y - 80,
          act: () =>
            travel(hooks, () => {
              state = "stairs";
              t = 1;
              dir = -1;
              waitUntil = 0;
              cinema(true);
              setCameraOn(so);
              hooks.freeze(true);
              placeOnStairs(hooks);
            }),
        };
      } else if (dist(chestWorld.x, chestWorld.y + 8) < 64) {
        hint = {
          text: hooks.t(TEXTS.peaksStory.open),
          x: chestWorld.x,
          y: chestWorld.y - 70,
          act: () => {
            if (opened.has(CHEST_ID)) {
              hooks.setStatus(hooks.t(TEXTS.peaksStory.chestEmpty));
              return;
            }

            opened.add(CHEST_ID);
            saveOpened(opened);
            chestGlow.setAlpha(0);

            if (progress.potions < POTION_STATS.max) progress.potions += 1;

            hooks.giveXp(150, chestWorld.x, chestWorld.y);
            hooks.setStatus(TEXTS.peaksStory.chestXp(150, hooks.language()));
          },
        };
      }
    }

    if (hint) {
      hooks.showHint(hint.text, hint.x, hint.y);
      hintShown = true;

      if (hooks.pressedInteract()) {
        hooks.hideHint();
        hint.act();
      }
    } else if (hintShown) {
      hooks.hideHint();
      hintShown = false;
    }
  };

  const lights = (): HeroLight[] => {
    if (state === "stairs") {
      return [58, 242].map((ax) => ({ x: inStairs(ax, 26).x, y: inStairs(ax, 26).y, color: 0xffa030, radius: 260, strength: 0.8 }));
    }

    if (state === "top") {
      const out: HeroLight[] = TOP.braziers.map((br) => ({ x: inTop(br.x, br.y - 9).x, y: inTop(br.x, br.y - 9).y, color: 0xff9a40, radius: 330, strength: flick }));

      if (flash > 0.05) out.push({ x: topCenter.x, y: topCenter.y - 120, color: 0xbcd0ff, radius: 1100, strength: flash });

      return out;
    }

    return [];
  };

  return { obstacles, update, isInside: () => state !== "outside", lights };
}
