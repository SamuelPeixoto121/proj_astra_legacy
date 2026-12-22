// Gera todos os sprites em pixel art do jogo.
//
// Rodar na pasta do projeto:  npm run sprites
//
// Saída:
// - public/sprites/*.png       folhas de sprites (cada linha = uma animação)
// - src/sprites/manifest.json  tamanho dos quadros e as animações de cada folha
//
// Tudo é desenhado por código (paleta Endesga 32, em palette.ts), então a
// mesma execução sempre gera as mesmas imagens.
import fs from "node:fs";
import path from "node:path";
import { PixelCanvas } from "./canvas.ts";
import {
  ARMOR_LOOKS, WEAPON_LOOKS, heroAnims, spiderAnims, kaelAnims, elderAnims,
  type Anim,
} from "./animations.ts";
import { emberAnims } from "./ember.ts";
import { spectreAnims } from "./spectre.ts";
import { crystalAnims, elderRaiseAnims } from "./ceremony.ts";
import { dragonKnightAnims, dragonKnightRageAnims, dragonKnightSword, dragonKnightArm } from "./dragonKnight.ts";
import { heraldAnims, heraldRageAnims } from "./herald.ts";
import * as props from "./props.ts";
import * as frost from "./frost.ts";
import { iceKnightAnims } from "./knight.ts";
import { emberGuardAnims } from "./citadel.ts";
import { colossusAnims } from "./colossus.ts";
import { iceSpikeAnims, iceShard } from "./iceFx.ts";
import { wolfAnims } from "./wolf.ts";
import { tree, smallTree, bush, rock } from "./procedural.ts";
import * as ui from "./ui.ts";
import * as decor from "./decor.ts";
import * as ruins from "./ruins.ts";
import * as magic from "./magic.ts";
import * as forestTorch from "./forestTorch.ts";
import * as pond from "./pond.ts";
import * as swamp from "./swamp.ts";
import * as peaks from "./peaks.ts";
import * as volcano from "./volcano.ts";
import * as graveyard from "./graveyard.ts";
import * as citadel from "./citadel.ts";
import * as hoard from "./hoard.ts";
import * as ignis from "./ignis.ts";
import { HOARD_GOLD_PILES } from "../../src/config.ts";
import * as village from "./peaksVillage.ts";
import * as dawnvale from "./dawnvale.ts";
import * as towerArt from "./peaksTower.ts";
import * as towerInside from "./peaksTowerInside.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT_DIR = path.join(ROOT, "public/sprites");
const MANIFEST = path.join(ROOT, "src/sprites/manifest.json");

type SheetInfo = {
  file: string;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  anims: Record<string, { row: number; frames: number; fps: number; loop: boolean }>;
};

const manifest: Record<string, SheetInfo> = {};
const LOOPING = new Set(["idle", "walk", "guard", "guardwalk", "dormant", "cast", "summon", "fan", "charge", "burn", "raise", "shine", "spin", "dizzy", "cheer", "fly"]);

/** Junta as animações numa folha: uma linha por animação. */
function saveAnimSheet(key: string, anims: Anim[]): void {
  const w = anims[0].frames[0].width, h = anims[0].frames[0].height;
  const columns = Math.max(...anims.map((a) => a.frames.length));
  const sheet = new PixelCanvas(w * columns, h * anims.length);
  const info: SheetInfo = { file: `sprites/${key}.png`, frameWidth: w, frameHeight: h, columns, anims: {} };
  anims.forEach((a, row) => {
    a.frames.forEach((f, i) => sheet.draw(f, i * w, row * h));
    const base = a.name.split("-")[0];
    info.anims[a.name] = { row, frames: a.frames.length, fps: a.fps, loop: LOOPING.has(base) };
  });
  sheet.savePng(path.join(OUT_DIR, `${key}.png`));
  manifest[key] = info;
}

/** Folha de quadros soltos (sem animação), alinhados pela base. */
function saveFrameSheet(key: string, frames: PixelCanvas[]): void {
  const w = Math.max(...frames.map((f) => f.width));
  const h = Math.max(...frames.map((f) => f.height));
  const sheet = new PixelCanvas(w * frames.length, h);
  frames.forEach((f, i) => sheet.draw(f, i * w + Math.floor((w - f.width) / 2), h - f.height));
  sheet.savePng(path.join(OUT_DIR, `${key}.png`));
  manifest[key] = { file: `sprites/${key}.png`, frameWidth: w, frameHeight: h, columns: frames.length, anims: {} };
}

/**
 * Inclina a copa para a direita: as linhas acima de `pivot` andam até
 * `amount` pixels (o topo anda mais); o tronco e a sombra ficam parados.
 */
function lean(src: PixelCanvas, amount: number, pivot: number): PixelCanvas {
  const out = new PixelCanvas(src.width, src.height);
  for (let y = 0; y < src.height; y++) {
    const dx = y < pivot ? Math.round((amount * (pivot - y)) / pivot) : 0;
    for (let x = 0; x < src.width; x++) out.set(x + dx, y, src.get(x, y));
  }
  return out;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });

// Herói: uma folha para cada combinação de armadura e arma.
for (const armor of Object.keys(ARMOR_LOOKS)) {
  for (const weapon of Object.keys(WEAPON_LOOKS)) {
    saveAnimSheet(`hero-${armor}-${weapon}`, heroAnims(ARMOR_LOOKS[armor], WEAPON_LOOKS[weapon]));
  }
}

for (const look of ["gray", "snow", "dark", "wild"]) saveAnimSheet(look === "gray" ? "wolf" : `wolf-${look}`, wolfAnims(look));
saveAnimSheet("spider", spiderAnims());
saveAnimSheet("ember", emberAnims());
saveAnimSheet("spectre", spectreAnims());
saveAnimSheet("dragon-knight", dragonKnightAnims());
saveAnimSheet("dragon-knight-rage", dragonKnightRageAnims());
saveFrameSheet("dragon-knight-sword", [dragonKnightSword()]);
saveFrameSheet("dragon-knight-arm", [dragonKnightArm()]);
saveAnimSheet("herald", heraldAnims());
saveAnimSheet("herald-rage", heraldRageAnims());
saveAnimSheet("ice-knight", iceKnightAnims());
saveAnimSheet("ember-guard", emberGuardAnims());
saveAnimSheet("frost-colossus", colossusAnims());
saveAnimSheet("ice-spike", iceSpikeAnims());
saveAnimSheet("frost-spirit", frost.spiritAnims());
saveAnimSheet("frost-shard", [{ name: "idle", fps: 1, frames: [iceShard()] }]);
saveAnimSheet("kael", kaelAnims());
saveAnimSheet("elder", elderAnims());
saveAnimSheet("ceremony-crystals", crystalAnims());
saveAnimSheet("elder-raise", elderRaiseAnims());

// Ícones na mesma ordem de ITEM_ICON_FRAMES (src/sprites/pixelSprites.ts).
saveFrameSheet("items", [
  props.ironSword(), props.corruptedBlade(), props.glacialBlade(),
  props.travelerTunic(), props.stoneArmor(), props.emberMantle(),
  props.swampAmulet(), props.dragonHeart(), props.potion(),
]);
saveFrameSheet("shrine", [props.shrine(false), props.shrine(true)]);
// Árvores: cada uma em 3 inclinações (0, 2 e 3 pixels no topo), para
// balançarem com o vento. Quadro = árvore * 3 + inclinação.
saveFrameSheet(
  "forest-trees",
  // Quadros 0-11: árvores redondas; 12-17: pinheiros (ver TREE_KINDS no jogo).
  [tree(1), tree(2), smallTree(3), smallTree(4), decor.pine(5), decor.pine(6, 30)].flatMap((t) => {
    const padded = new PixelCanvas(32, 40);
    padded.draw(t, Math.floor((32 - t.width) / 2), 40 - t.height);
    return [0, 2, 3].map((amount) => lean(padded, amount, 31));
  }),
);

// Mata baixa da Floresta (ordem = DECOR_FRAMES em src/world/forestDecor.ts).
saveFrameSheet("forest-decor", [
  bush(11), bush(12), decor.flowerBush(13), decor.flowerBush(14),
  decor.fern(1), decor.fern(2), decor.fern(3),
  rock(21), rock(22), decor.stump(), decor.mushrooms(),
  decor.reeds(1), decor.reeds(2),
]);

// Copas escuras do primeiro plano: canto grande (em cima) e pequeno (embaixo).
saveFrameSheet("forest-canopy-top", [decor.canopyCorner(96, 54, 3)]);
saveFrameSheet("forest-canopy-bottom", [decor.canopyCorner(70, 34, 8)]);

// Ruínas do Santuário (Ato 2): chão + muralha do mapa inteiro (1400x1000 =
// 467x334 pixels da arte), objetos e a Sentinela de Pedra.
saveFrameSheet("ruins-ground", [ruins.ruinsGround(467, 334, 233)]);
saveFrameSheet("ruins-columns", [
  ruins.ruinsColumn(false, 3), ruins.ruinsColumn(false, 4), ruins.ruinsColumn(true, 5), ruins.ruinsColumn(true, 6),
]);
saveFrameSheet("ruins-rubble", [ruins.ruinsRubble(21), ruins.ruinsRubble(22), ruins.ruinsRubble(23), ruins.ruinsRubble(24)]);
saveFrameSheet("ruins-heaps", [
  ruins.ruinsHeap(31), ruins.ruinsHeap(32), ruins.ruinsHeap(33), ruins.ruinsFallenColumn(41), ruins.ruinsFallenColumn(42),
]);
saveFrameSheet("ruins-altar", [ruins.ruinsAltar()]);
saveAnimSheet("ruins-brazier", [{ name: "burn", fps: 7, frames: [0, 1, 2, 3].map(ruins.ruinsBrazier) }]);
saveFrameSheet("ruins-brazier-unlit", [ruins.ruinsBrazierUnlit()]);
saveAnimSheet("ruins-sconce", [{ name: "burn", fps: 6, frames: [0, 1, 2, 3].map(ruins.ruinsSconce) }]);
saveFrameSheet("pond-fish", [0, 1, 2].map(pond.pondFish));
saveFrameSheet("forest-torch-unlit", [forestTorch.forestTorchUnlit()]);
saveAnimSheet("forest-torch", [{ name: "burn", fps: 7, frames: [0, 1, 2, 3].map(forestTorch.forestTorchLit) }]);
saveAnimSheet("sentinel", ruins.sentinelAnims());

// Pântano Sombrio (Ato 3): chão do mapa inteiro, árvores mortas, mato, pedras,
// estátua de bruxa, tocha e os inimigos.
saveFrameSheet("peaks-ground", [peaks.peaksGround()]);
saveFrameSheet("peaks-houses", village.HOUSE_KINDS.map((k) => village.house(k)));
saveFrameSheet("peaks-rooms", village.allRooms());
saveFrameSheet("peaks-props", village.propFrames());
saveFrameSheet("peaks-tower", [towerArt.tower()]);
saveFrameSheet("peaks-tower-in", towerInside.towerStairs());
saveFrameSheet("peaks-tower-top", towerInside.towerTop());
saveFrameSheet("peaks-pines", [0, 1, 2, 3, 4, 5, 6, 7].map((i) => peaks.pine(i + 1, i)));
saveFrameSheet("peaks-frozen", [0, 1, 2].map((i) => peaks.frozenTree(i + 1, i)));
saveFrameSheet("peaks-crystals", [0, 1, 2, 3].map((i) => peaks.crystal(i)));
saveFrameSheet("peaks-rocks", [0, 1, 2, 3].map((i) => peaks.rock(i + 1)));
saveFrameSheet("peaks-bushes", [1, 2, 3].map((i) => peaks.frostBush(i)));
saveFrameSheet("peaks-stump", [peaks.stump()]);
saveFrameSheet("peaks-mounds", [1, 2, 3].map((i) => peaks.mound(i)));
saveFrameSheet("volcano-ground", [volcano.volcanoGround()]);
saveFrameSheet("volcano-rocks", [[0, 0], [1, 0], [2, 0], [3, 1], [4, 1], [5, 2]].map(([i, sz]) => volcano.rock(i + 1, sz)));
saveFrameSheet("volcano-crystals", [0, 1, 2, 3].map((i) => volcano.crystal(i)));
saveFrameSheet("volcano-trees", [0, 1, 2, 3].map((i) => volcano.burnedTree(i + 1)));
saveFrameSheet("volcano-columns", [0, 1, 2].map((i) => volcano.column(i + 1)));
saveFrameSheet("volcano-stumps", [0, 1].map((i) => volcano.stump(i + 1)));
saveFrameSheet("volcano-mounds", [0, 1, 2].map((i) => volcano.mound(i + 1)));
saveFrameSheet("volcano-bones", [0, 1].map((i) => volcano.bones(i)));
saveFrameSheet("volcano-fungus", [0, 1, 2].map((i) => volcano.fungus(i)));
saveFrameSheet("volcano-obsidian", [0, 1, 2].map((i) => volcano.obsidian(i)));
saveFrameSheet("volcano-vent", [volcano.vent()]);
saveFrameSheet("graveyard-ground", [graveyard.graveyardGround()]);
saveFrameSheet("graveyard-tombs", [0, 1, 2, 3, 4].map((i) => graveyard.tombstone(i)));
saveFrameSheet("graveyard-bones", [0, 1, 2].map((i) => graveyard.boneMound(i)));
saveFrameSheet("graveyard-trees", [1, 2, 3, 4].map((i) => graveyard.deadTree(i)));
saveFrameSheet("graveyard-pillars", [0, 1].map((i) => graveyard.pillar(i)));
saveFrameSheet("graveyard-blooms", [0, 1, 2].map((i) => graveyard.ghostBloom(i)));
saveFrameSheet("graveyard-dragon", [graveyard.dragonSkeleton()]);
saveFrameSheet("citadel-ground", [citadel.citadelGround()]);
saveFrameSheet("citadel-houses", [0, 1, 2, 3].map((i) => citadel.house(i)));
saveFrameSheet("citadel-walls", [0, 1, 2, 3].map((i) => citadel.wallPiece(i)));
saveFrameSheet("citadel-rubble", [0, 1, 2, 3].map((i) => citadel.rubble(i)));
saveFrameSheet("citadel-pillars", [0, 1].map((i) => citadel.pillar(i)));
saveFrameSheet("citadel-fountain", [citadel.fountain()]);
saveFrameSheet("citadel-statue", [citadel.statue()]);
saveFrameSheet("citadel-props", [0, 1, 2, 3].map((i) => citadel.prop(i)));
saveFrameSheet("citadel-castle", [citadel.castleFacade()]);
saveFrameSheet("citadel-wall", [citadel.cityWall()]);
saveAnimSheet("citadel-fire", [{ name: "burn", fps: 9, frames: [0, 1, 2, 3, 4, 5].map((i) => citadel.fireFrame(i, 6)) }]);
saveAnimSheet("citadel-lamp", [{ name: "burn", fps: 7, frames: [0, 1, 2, 3].map((i) => citadel.lampFrame(i, 4)) }]);
saveFrameSheet("citadel-notes", [0, 1, 2, 3].map((i) => citadel.note(i)));
saveFrameSheet("citadel-remains", [0, 1, 2].map((i) => citadel.remains(i)));
saveAnimSheet("citadel-banner", [{ name: "idle", fps: 3, frames: [0, 1, 2, 3].map((i) => citadel.bannerFrame(i)) }]);
saveFrameSheet("citadel-fallen-statue", [citadel.fallenStatue()]);
saveFrameSheet("citadel-barricade", [citadel.barricade()]);
saveFrameSheet("hoard-ground", [hoard.hoardGround()]);
saveFrameSheet("hoard-walls", [hoard.hoardWalls()]);
saveFrameSheet("hoard-gold", HOARD_GOLD_PILES.map((_, i) => hoard.goldPile(i)));
saveFrameSheet("hoard-throne", [hoard.throne()]);
saveAnimSheet("hoard-torch", [{ name: "burn", fps: 8, frames: [0, 1, 2, 3].map((i) => hoard.torchFrame(i)) }]);
saveFrameSheet("hoard-debris", [0, 1, 2].map((i) => hoard.debris(i)));
saveFrameSheet("hoard-shards", [0, 1, 2, 3, 4].map((i) => hoard.shard(i)));
// Cada peça do corpo tem um par "-out" (silhueta escura) que o jogo desenha
// por baixo de tudo: o dragão fica com um contorno só, sem emendas.
const ignisParts: [string, PixelCanvas[]][] = [
  ["ignis-trunk", [0, 1, 2].map((i) => ignis.trunkSegment(i))],
  ["ignis-head", [ignis.head(false), ignis.head(true)]],
  ["ignis-tail", [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ignis.tailSegment(i))],
  ["ignis-thigh", [ignis.thigh()]],
  ["ignis-shin", [ignis.shin()]],
];
for (const [key, frames] of ignisParts) {
  saveFrameSheet(key, frames);
  saveFrameSheet(`${key}-out`, frames.map((f) => ignis.silhouette(f)));
}
saveFrameSheet("ignis-wing-folded", [ignis.wingFolded()]);
saveFrameSheet("ignis-wing-open", Array.from({ length: ignis.WING_FRAMES }, (_, i) => ignis.wingOpen(i)));
saveFrameSheet("graveyard-torch-unlit", [graveyard.graveTorchUnlit()]);
saveAnimSheet("graveyard-torch", [{ name: "burn", fps: 7, frames: [0, 1, 2, 3].map(graveyard.graveTorchLit) }]);
saveFrameSheet("swamp-ground", [swamp.swampGround()]);
saveFrameSheet("swamp-trees", swamp.deadTrees());
saveFrameSheet("swamp-bushes", [swamp.bush(1), swamp.bush(2), swamp.bush(3)]);
saveFrameSheet("swamp-reeds", [swamp.reeds(1), swamp.reeds(2), swamp.reeds(3), swamp.reeds(4)]);
saveFrameSheet("swamp-rocks", [swamp.rock(1), swamp.rock(2), swamp.rock(3)]);
saveFrameSheet("swamp-mushroom", [swamp.mushroom()]);
saveFrameSheet("swamp-stump", [swamp.stump()]);
saveFrameSheet("swamp-skull", [swamp.skull()]);
saveFrameSheet("swamp-statue", [swamp.witchStatue()]);
saveFrameSheet("swamp-lurker", [swamp.lurker(), swamp.lurkerBlink()]);
saveAnimSheet("swamp-torch", [{ name: "burn", fps: 7, frames: [0, 1, 2, 3].map(swamp.torchFrame) }]);
saveAnimSheet("wisp", swamp.wispAnims());
saveAnimSheet("wisp-cinder", citadel.cinderWispAnims(swamp.wispAnims()));
saveAnimSheet("witch", swamp.witchAnims());

// Vila da Alvorada ao amanhecer (cena do final do jogo).
saveFrameSheet("dawnvale", [dawnvale.villagePlate()]);
saveFrameSheet("dawnvale-night", [dawnvale.villagePlate(true)]);
saveAnimSheet("campfire", [{ name: "burn", fps: 8, frames: [0, 1, 2, 3].map(dawnvale.campfireFrame) }]);
saveFrameSheet("hero-statue", [dawnvale.heroStatue(heroAnims(ARMOR_LOOKS.stone, WEAPON_LOOKS.iron)[0].frames[0])]);
saveFrameSheet("dawnvale-clouds", [0, 1, 2].map((i) => dawnvale.cloud(i)));
saveAnimSheet("dawnvale-bird", [{ name: "fly", fps: 5, frames: dawnvale.birdFrames() }]);
for (const kind of dawnvale.VILLAGERS) saveAnimSheet(`villager-${kind}`, dawnvale.villagerAnims(kind));

// Fragmento Astral (cristal que brilha) e portais (um por cor: portal-light,
// portal-fire, portal-astral; ver PORTAL_COLORS em src/world/portal.ts).
saveAnimSheet("astral-fragment", [{ name: "shine", fps: 6, frames: [0, 1, 2, 3, 4].map(magic.fragmentFrame) }]);
for (const [kind, look] of Object.entries(magic.PORTAL_LOOKS)) {
  saveAnimSheet(`portal-${kind}`, [{
    name: "spin", fps: 8,
    frames: Array.from({ length: magic.PORTAL_FRAMES }, (_, i) => magic.portalFrame(look, i)),
  }]);
}

// Interface do inventário (molduras esticáveis: ver UI_SLICES em ui.ts).
saveFrameSheet("ui-frame", [ui.uiFrame()]);
saveFrameSheet("ui-box", [ui.uiBox()]);
saveFrameSheet("ui-slot", [ui.uiSlot()]);
saveFrameSheet("ui-close", [ui.uiClose()]);
saveFrameSheet("ui-pedestal", [ui.uiPedestal()]);

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`${Object.keys(manifest).length} folhas de sprites geradas em public/sprites/`);
