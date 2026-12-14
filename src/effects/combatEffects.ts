// Efeitos visuais de combate: corte da espada, soco, impacto,
// números de dano, explosão ao derrotar um inimigo, espinhos de gelo e
// colunas de fogo.
// Todos os efeitos se destroem sozinhos ao terminar a animação.

import { PIXEL_SCALE } from "../sprites/pixelSprites";
import Phaser from "phaser";
import { addTriangle } from "../utils/shapes";
import { fontPx, isColorblindMode } from "../systems/preferences";

/**
 * Cores dos avisos de ataque. O vermelho some no verde da floresta para quem
 * tem daltonismo vermelho-verde: no modo daltônico o aviso fica amarelo,
 * com contorno branco grosso (e, no círculo, um anel de alvo no meio).
 */
function getWarningStyle(): {
  fill: number;
  fillAlpha: number;
  stroke: number;
  strokeWidth: number;
} {
  return isColorblindMode()
    ? { fill: 0xffd23f, fillAlpha: 0.2, stroke: 0xffffff, strokeWidth: 4 }
    : { fill: 0xff3b5c, fillAlpha: 0.12, stroke: 0xff3b5c, strokeWidth: 3 };
}

/** Arco de corte na frente do herói, na direção em que ele olha. */
export function createSlashEffect(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  facingX: number,
  facingY: number,
): void {
  const slash = scene.add.graphics();

  slash.lineStyle(5, 0xf5df92, 0.95);

  const points: Phaser.Math.Vector2[] = [];

  for (let i = 0; i <= 12; i++) {
    // Mesmo arco que a espada acerta (±75°), um pouco maior que antes.
    const angle = -1.3 + (2.6 * i) / 12;

    points.push(
      new Phaser.Math.Vector2(Math.cos(angle) * 36, Math.sin(angle) * 36),
    );
  }

  slash.strokePoints(points, false);
  slash.setPosition(originX + facingX * 30, originY + facingY * 30);
  slash.setRotation(Math.atan2(facingY, facingX));
  slash.setDepth(originY + 120);

  scene.tweens.add({
    targets: slash,
    alpha: 0,
    scaleX: 1.4,
    scaleY: 1.4,
    duration: 150,
    ease: "Cubic.Out",
    onComplete: () => slash.destroy(),
  });
}

/**
 * Impacto do soco na frente do herói: um anel pequeno que se abre e
 * linhas de velocidade na direção do golpe.
 */
export function createPunchEffect(
  scene: Phaser.Scene,
  originX: number,
  originY: number,
  facingX: number,
  facingY: number,
): void {
  const x = originX + facingX * 30;
  const y = originY - 4 + facingY * 30;
  const angle = Math.atan2(facingY, facingX);

  const ring = scene.add
    .circle(x, y, 9)
    .setStrokeStyle(3, 0xfff1c4, 0.95)
    .setDepth(originY + 120);

  scene.tweens.add({
    targets: ring,
    scale: 1.9,
    alpha: 0,
    duration: 160,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });

  // Três riscos atrás do anel, na direção do soco.
  for (const offset of [-7, 0, 7]) {
    const line = scene.add
      .rectangle(
        x - facingX * 12 - facingY * offset,
        y - facingY * 12 + facingX * offset,
        offset === 0 ? 16 : 10,
        2,
        0xfff1c4,
        0.85,
      )
      .setRotation(angle)
      .setDepth(originY + 120);

    scene.tweens.add({
      targets: line,
      x: line.x + facingX * 10,
      y: line.y + facingY * 10,
      alpha: 0,
      duration: 140,
      onComplete: () => line.destroy(),
    });
  }
}

/** Clarão com partículas no ponto de impacto. */
export function createImpactEffect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
  particleCount = 6,
  spread = 24,
): void {
  const flash = scene.add.circle(x, y, 7, color, 0.75);

  flash.setDepth(y + 120);

  scene.tweens.add({
    targets: flash,
    scale: 2.4,
    alpha: 0,
    duration: 220,
    ease: "Cubic.Out",
    onComplete: () => flash.destroy(),
  });

  for (let i = 0; i < particleCount; i++) {
    const angle = (Math.PI * 2 * i) / particleCount;
    const distance = spread * (0.65 + (i % 3) * 0.2);

    const particle = scene.add.circle(x, y, 2 + (i % 2), color, 0.95);

    particle.setDepth(y + 125);

    scene.tweens.add({
      targets: particle,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      alpha: 0,
      scale: 0.2,
      duration: 260,
      ease: "Cubic.Out",
      onComplete: () => particle.destroy(),
    });
  }
}

/**
 * Número que sobe e desaparece: dano ("-25") ou cura ("+40", com sign "+").
 */
export function showDamageNumber(
  scene: Phaser.Scene,
  x: number,
  y: number,
  amount: number,
  color: string,
  sign: "-" | "+" = "-",
  /** Texto depois do número (ex.: " XP"). */
  suffix = "",
): void {
  const damageText = scene.add.text(x, y - 24, `${sign}${amount}${suffix}`, {
    fontFamily: "Georgia, serif",
    fontSize: fontPx(17),
    fontStyle: "bold",
    color,
    stroke: "#160d1c",
    strokeThickness: 4,
  });

  damageText.setOrigin(0.5);
  damageText.setDepth(y + 150);

  scene.tweens.add({
    targets: damageText,
    y: y - 58,
    alpha: 0,
    duration: 650,
    ease: "Cubic.Out",
    onComplete: () => damageText.destroy(),
  });
}

/**
 * Aviso de golpe em área: círculo vermelho pulsando no chão.
 * Some sozinho depois de `duration` milissegundos.
 */
export function createSlamWarning(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  duration: number,
  /** true = o aviso "enche" de dentro para fora (em vez de um disco chapado). */
  fillUp = false,
): void {
  const style = getWarningStyle();

  if (fillUp) {
    const ring = scene.add
      .circle(x, y, radius, style.fill, 0.08)
      .setStrokeStyle(2, style.stroke, 0.9)
      .setDepth(y - 5);
    const core = scene.add.circle(x, y, radius, style.fill, 0.32).setDepth(y - 4).setScale(0.05);
    const parts: Phaser.GameObjects.Arc[] = [ring, core];

    scene.tweens.add({ targets: core, scale: 1, duration, ease: "Quad.In" });
    scene.tweens.add({ targets: ring, alpha: { from: 0.55, to: 1 }, duration: duration / 6, yoyo: true, repeat: 2 });
    scene.time.delayedCall(duration, () => parts.forEach((part) => part.destroy()));

    return;
  }

  const warning = scene.add
    .circle(x, y, radius, style.fill, style.fillAlpha)
    .setStrokeStyle(style.strokeWidth, style.stroke, 0.85)
    .setDepth(y - 5);
  const parts: Phaser.GameObjects.Arc[] = [warning];

  // Modo daltônico: anel de alvo no meio (a forma também avisa, não só a cor).
  if (isColorblindMode()) {
    parts.push(
      scene.add
        .circle(x, y, radius * 0.5)
        .setStrokeStyle(3, 0xffffff, 0.85)
        .setDepth(y - 5),
    );
  }

  scene.tweens.add({
    targets: parts,
    alpha: { from: 0.5, to: 1 },
    duration: duration / 4,
    yoyo: true,
    repeat: 1,
  });

  scene.time.delayedCall(duration, () => parts.forEach((part) => part.destroy()));
}

/**
 * Aviso de investida: faixa vermelha no chão, saindo de (x, y) na direção
 * `angle` (em radianos). Some sozinha depois de `duration` milissegundos.
 */
export function createChargeWarning(
  scene: Phaser.Scene,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  duration: number,
): void {
  const style = getWarningStyle();
  const warning = scene.add
    .rectangle(x, y, length, width, style.fill, style.fillAlpha + 0.02)
    .setOrigin(0, 0.5)
    .setStrokeStyle(style.strokeWidth - 1, style.stroke, 0.8)
    .setRotation(angle)
    .setDepth(y - 5);

  scene.tweens.add({
    targets: warning,
    alpha: { from: 0.5, to: 1 },
    duration: duration / 4,
    yoyo: true,
    repeat: 1,
  });

  scene.time.delayedCall(duration, () => warning.destroy());
}

/** Onda de choque de um golpe no chão, com poeira. */
export function createShockwave(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
): void {
  const ring = scene.add
    .circle(x, y, radius)
    .setStrokeStyle(5, 0xd9c8ff, 0.9)
    .setScale(0.2)
    .setDepth(y + 150);

  scene.tweens.add({
    targets: ring,
    scale: 1,
    alpha: 0,
    duration: 380,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });

  createImpactEffect(scene, x, y + 10, 0x9e98ad, 12, radius * 0.8);
}

/** Anel e partículas quando um inimigo é derrotado. */
export function createDeathBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
): void {
  const ring = scene.add.circle(x, y, 18, color, 0.75);

  ring.setDepth(y + 160);

  scene.tweens.add({
    targets: ring,
    scale: 4,
    alpha: 0,
    duration: 650,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });

  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 * i) / 18;
    const distance = 42 + (i % 3) * 13;
    const particleColor = i % 2 === 0 ? color : 0xff5267;

    const particle = scene.add.circle(x, y, 3 + (i % 3), particleColor, 1);

    particle.setDepth(y + 170);

    scene.tweens.add({
      targets: particle,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      alpha: 0,
      scale: 0.15,
      duration: 700 + (i % 4) * 70,
      ease: "Cubic.Out",
      onComplete: () => particle.destroy(),
    });
  }
}

/** Espinho de gelo que brota do chão e se desfaz (ataque do Colosso). */
export function createIceSpike(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
): void {
  // Com o desenho em pixel art: o espinho brota do chão e some derretendo.
  if (scene.textures.exists("ice-spike") && scene.anims.exists("ice-spike:erupt")) {
    const sprite = scene.add
      .sprite(x, y + 8, "ice-spike", 0)
      .setOrigin(0.5, 27 / 30)
      .setScale(PIXEL_SCALE)
      .setDepth(y + 40);

    sprite.play("ice-spike:erupt");
    createIceChips(scene, x, y, 7, radius * 1.2);

    scene.tweens.add({
      targets: sprite,
      alpha: 0,
      delay: 650,
      duration: 350,
      onComplete: () => sprite.destroy(),
    });
    return;
  }

  const spike = scene.add.container(x, y).setDepth(y + 40);

  spike.add([
    scene.add.ellipse(0, 4, radius * 1.8, radius * 0.7, 0x8fc4e8, 0.6),
    scene.add.triangle(-9, 0, -7, 4, 7, 4, 0, -34, 0x9fd8ff),
    scene.add.triangle(9, 2, -6, 4, 6, 4, 0, -26, 0xbfe6ff),
    scene.add.triangle(0, -2, -8, 4, 8, 4, 0, -46, 0xe8f7ff),
  ]);

  spike.setScale(1, 0);

  scene.tweens.add({
    targets: spike,
    scaleY: 1,
    duration: 90,
    ease: "Back.Out",
    onComplete: () => {
      scene.tweens.add({
        targets: spike,
        alpha: 0,
        delay: 350,
        duration: 300,
        onComplete: () => spike.destroy(),
      });
    },
  });
}

/** Profundidade dos efeitos que ficam colados no chão: abaixo de qualquer personagem. */
const GROUND_FX_DEPTH = 3;

/** Cacos de gelo (quadradinhos) que voam para cima e caem. */
export function createIceChips(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count = 8,
  spread = 40,
): void {
  for (let i = 0; i < count; i++) {
    const side = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const size = i % 3 === 0 ? 6 : 3;
    const chip = scene.add
      .rectangle(x, y, size, size, i % 2 === 0 ? 0xffffff : 0x46e6ff)
      .setDepth(y - 2);
    const dx = Math.cos(side) * spread * (0.5 + Math.random() * 0.7);
    const rise = 18 + Math.random() * 30;

    scene.tweens.add({ targets: chip, x: x + dx, duration: 480, ease: "Sine.Out" });
    scene.tweens.add({
      targets: chip,
      y: { value: y - rise, duration: 210, ease: "Quad.Out" },
      alpha: { value: 0, delay: 300, duration: 220 },
      onComplete: () => chip.destroy(),
    });
    scene.tweens.add({ targets: chip, y: y + 4, delay: 210, duration: 270, ease: "Quad.In" });
  }
}

/** Rachaduras no chão feitas de quadradinhos de 3 px (como o resto da arte): escuras por baixo, brilho de gelo por cima. */
export function createGroundCracks(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  count = 8,
): void {
  const g = scene.add.graphics().setDepth(GROUND_FX_DEPTH);
  const snap = (v: number) => Math.round(v / 3) * 3;

  for (let i = 0; i < count; i++) {
    let angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    let cx = x;
    let cy = y;
    const length = radius * (0.5 + Math.random() * 0.5);

    for (let d = 0; d < length; d += 3) {
      angle += (Math.random() - 0.5) * 0.9;
      cx += Math.cos(angle) * 3;
      cy += Math.sin(angle) * 3 * 0.6; // o chão é visto de cima: achata
      const px = snap(cx);
      const py = snap(cy);

      g.fillStyle(0x181425, 1).fillRect(px - 3, py, 9, 6);
    }
  }

  // Segunda passada: o brilho por cima do escuro.
  for (let i = 0; i < count; i++) {
    let angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    let cx = x;
    let cy = y;
    const length = radius * (0.5 + Math.random() * 0.5);

    for (let d = 0; d < length; d += 3) {
      angle += (Math.random() - 0.5) * 0.9;
      cx += Math.cos(angle) * 3;
      cy += Math.sin(angle) * 3 * 0.6;
      g.fillStyle(d % 9 === 0 ? 0xffffff : 0x46e6ff, 1).fillRect(snap(cx), snap(cy), 6, 3);
    }
  }

  scene.tweens.add({
    targets: g,
    alpha: 0,
    delay: 900,
    duration: 600,
    onComplete: () => g.destroy(),
  });
}

/** Anel de gelo achatado que se abre pelo chão (fica sempre embaixo dos personagens). */
export function createGroundRing(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
): void {
  const ring = scene.add
    .ellipse(x, y, radius * 2, radius * 1.2)
    .setStrokeStyle(4, 0xffffff, 0.9)
    .setDepth(GROUND_FX_DEPTH + 1)
    .setScale(0.2);

  scene.tweens.add({
    targets: ring,
    scale: 1,
    alpha: 0,
    duration: 420,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });

  // Poeira de neve em quadradinhos, saindo em roda e achatada.
  for (let i = 0; i < 14; i++) {
    const angle = (Math.PI * 2 * i) / 14;
    const puff = scene.add
      .rectangle(x, y, 6, 6, i % 2 ? 0xffffff : 0xbfe6ff)
      .setDepth(GROUND_FX_DEPTH + 2);

    scene.tweens.add({
      targets: puff,
      x: x + Math.cos(angle) * radius * 0.9,
      y: y + Math.sin(angle) * radius * 0.55,
      alpha: 0,
      scale: 0.4,
      duration: 420,
      ease: "Cubic.Out",
      onComplete: () => puff.destroy(),
    });
  }
}

/** Coluna de fogo que sobe do chão e se desfaz (ataque do Arauto de Ignis), em quadrados de pixel. */
export function createFireColumn(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
): void {
  const column = scene.add.container(x, y).setDepth(y + 40);
  const px = PIXEL_SCALE;
  const rows = 22;
  const colors = [0xc8321e, 0xff5a1f, 0xff8a2a, 0xffb347, 0xfff0b0];

  // Poça incandescente na base.
  column.add(scene.add.ellipse(0, 2, radius * 2, radius * 0.8, 0xff5a1f, 0.55));

  // A chama: de baixo para cima, cada linha mais estreita e mais clara.
  for (let r = 0; r < rows; r++) {
    const t = r / rows;
    const half = Math.max(1, Math.round(((1 - t * 0.9) * radius * 0.75) / px));

    for (let i = -half; i <= half; i++) {
      // Bordas esfarrapadas: alguns quadrados faltam.
      if (Math.abs(i) === half && (r * 7 + i * 3) % 3 === 0) continue;

      const core = Math.abs(i) / half;
      const level = Math.min(colors.length - 1, Math.floor((1 - core) * 2.2 + t * 2));

      column.add(scene.add.rectangle(i * px, 4 - r * px, px, px, colors[Math.max(0, level)]));
    }
  }

  // Faíscas soltas no alto.
  for (let k = 0; k < 6; k++) {
    column.add(scene.add.rectangle((Math.random() - 0.5) * radius * 1.4, -rows * px * (0.6 + Math.random() * 0.5), px, px, 0xffd36b));
  }

  column.setScale(0.7, 0);

  scene.tweens.add({
    targets: column,
    scaleX: 1,
    scaleY: 1,
    duration: 120,
    ease: "Back.Out",
    onComplete: () => {
      scene.tweens.add({
        targets: column,
        alpha: 0,
        scaleY: 1.25,
        delay: 250,
        duration: 350,
        onComplete: () => column.destroy(),
      });
    },
  });
}

/**
 * Aviso de cone (ex.: sopro de fogo): um leque vermelho no chão, saindo de
 * (x, y) na direção `angle`, com alcance `range` e meia-abertura `arc`
 * (radianos). Some sozinho depois de `duration` milissegundos.
 */
export function createConeWarning(
  scene: Phaser.Scene,
  x: number,
  y: number,
  angle: number,
  range: number,
  arc: number,
  duration: number,
): void {
  const cone = scene.add.graphics().setDepth(y - 5);

  cone.fillStyle(0xff3b5c, 0.16);
  cone.lineStyle(3, 0xff3b5c, 0.8);
  cone.beginPath();
  cone.moveTo(x, y);
  cone.arc(x, y, range, angle - arc, angle + arc);
  cone.closePath();
  cone.fillPath();
  cone.strokePath();

  scene.tweens.add({
    targets: cone,
    alpha: { from: 0.5, to: 1 },
    duration: duration / 4,
    yoyo: true,
    repeat: 1,
  });

  scene.time.delayedCall(duration, () => cone.destroy());
}

/**
 * Herói subiu de nível: anel dourado, faíscas subindo e o aviso
 * (`label`, já no idioma certo) acima da cabeça.
 */
export function createLevelUpEffect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
): void {
  const ring = scene.add
    .circle(x, y + 6, 46)
    .setStrokeStyle(4, 0xffd36b, 0.95)
    .setScale(0.2)
    .setDepth(y + 160);

  scene.tweens.add({
    targets: ring,
    scale: 1.3,
    alpha: 0,
    duration: 700,
    ease: "Cubic.Out",
    onComplete: () => ring.destroy(),
  });

  for (let i = 0; i < 14; i++) {
    const spark = scene.add
      .circle(
        x + Phaser.Math.Between(-22, 22),
        y + Phaser.Math.Between(-4, 16),
        Phaser.Math.Between(2, 3),
        0xffe7a3,
        0.95,
      )
      .setDepth(y + 160);

    scene.tweens.add({
      targets: spark,
      y: spark.y - Phaser.Math.Between(50, 90),
      alpha: 0,
      delay: i * 30,
      duration: 800,
      ease: "Sine.Out",
      onComplete: () => spark.destroy(),
    });
  }

  const text = scene.add
    .text(x, y - 40, label, {
      fontFamily: "Georgia, serif",
      fontSize: fontPx(18),
      fontStyle: "bold",
      color: "#ffd36b",
      stroke: "#160d1c",
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(y + 170);

  scene.tweens.add({
    targets: text,
    y: y - 80,
    alpha: 0,
    delay: 500,
    duration: 900,
    ease: "Cubic.In",
    onComplete: () => text.destroy(),
  });
}
