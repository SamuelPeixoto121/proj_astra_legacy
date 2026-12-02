// Tabela de balanceamento dos chefes: quantos golpes o herói precisa para
// vencer cada chefe e quantos golpes do chefe ele aguenta, na primeira
// jogada e no Novo Jogo+.
//
// Uso (na pasta do projeto):  npm run balance
//
// Os números vêm direto de src/config.ts (o Node 24 lê TypeScript), então a
// tabela acompanha qualquer ajuste feito lá. As fórmulas espelham as do jogo:
// - nível: systems/leveling.ts;
// - dano do herói: systems/equipment.ts (arma × bônus do nível);
// - dano recebido: AreaScene.damagePlayer (dano × armadura × Novo Jogo+);
// - vida dos chefes: systems/difficulty.ts (scaleEnemyHealth).

import {
  ARMOR_STATS,
  DRAGON_KNIGHT_STATS,
  FROST_BOSS_STATS,
  HERALD_STATS,
  IGNIS_PHASES,
  IGNIS_STATS,
  KAEL_STATS,
  LEGACY_SAVE_XP,
  LEVEL_STATS,
  NEW_GAME_PLUS,
  PLAYER_STATS,
  SENTINEL_STATS,
  WEAPON_STATS,
  WITCH_STATS,
} from "../src/config.ts";

/**
 * Chefes na ordem da história e os itens que o herói já tem ao enfrentá-lo
 * (cada chefe deixa um item: ver placeItem nas cenas).
 */
const BOSSES = [
  { name: "Kael", stats: KAEL_STATS, items: ["ironSword", "travelerTunic"] },
  { name: "Sentinela", stats: SENTINEL_STATS, items: ["corruptedBlade"] },
  { name: "Feiticeira", stats: WITCH_STATS, items: ["stoneArmor"] },
  { name: "Colosso", stats: FROST_BOSS_STATS, items: ["swampAmulet"] },
  { name: "Arauto", stats: HERALD_STATS, items: ["glacialBlade"] },
  { name: "Cav. Dracônico", stats: DRAGON_KNIGHT_STATS, items: ["emberMantle"] },
  { name: "Ignis", stats: { ...IGNIS_STATS, ...IGNIS_PHASES }, items: ["dragonHeart"] },
];

/** Quantas voltas do Novo Jogo+ mostrar (0 = primeira jogada). */
const CYCLES = [0, 1, 2];

// --- Fórmulas (iguais às do jogo) --------------------------------------------

function levelForXp(xp) {
  const { totalXp } = LEVEL_STATS;
  let level = 1;

  while (level < totalXp.length && xp >= totalXp[level]) {
    level += 1;
  }

  return level;
}

const maxHealth = (level) =>
  PLAYER_STATS.maxHealth + LEVEL_STATS.healthPerLevel * (level - 1);

const damageMultiplier = (level) => 1 + LEVEL_STATS.damagePerLevel * (level - 1);

/** Arma com mais dano por segundo e armadura que mais protege, dentre as que tem. */
function bestGear(owned) {
  const weapons = owned.filter((id) => id in WEAPON_STATS).map((id) => ({ id, ...WEAPON_STATS[id] }));
  const armors = owned.filter((id) => id in ARMOR_STATS).map((id) => ({ id, ...ARMOR_STATS[id] }));

  weapons.sort((a, b) => b.attackDamage / b.attackCooldown - a.attackDamage / a.attackCooldown);
  armors.sort((a, b) => a.damageTaken - b.damageTaken);

  return { weapon: weapons[0], armor: armors[0] };
}

/** Maior dano de um golpe do chefe (qualquer atributo terminado em "damage"). */
function biggestHit(stats) {
  return Math.max(
    ...Object.entries(stats)
      .filter(([key]) => /damage$/i.test(key))
      .map(([, value]) => value),
  );
}

// --- Tabela ------------------------------------------------------------------

// XP que o herói tem ao chegar em cada chefe, na primeira jogada:
// LEGACY_SAVE_XP guarda o XP depois de cada chefe (contando os inimigos
// comuns do caminho), do último para o primeiro; tira-se o XP do próprio chefe.
const xpAfterBoss = [...LEGACY_SAVE_XP].reverse().map((entry) => entry.xp);

const fights = BOSSES.map((boss, index) => ({
  boss,
  xpBefore: xpAfterBoss[index] - boss.stats.xp,
  owned: BOSSES.slice(0, index + 1).flatMap((each) => each.items),
}));
const allItems = BOSSES.flatMap((each) => each.items);

const rows = [];

for (const cycle of CYCLES) {
  const healthScale = 1 + NEW_GAME_PLUS.healthPerCycle * cycle;
  const damageScale = 1 + NEW_GAME_PLUS.damagePerCycle * cycle;

  fights.forEach(({ boss, xpBefore, owned: ownedNow }, index) => {
    // No Novo Jogo+ o herói já tem tudo e está no nível máximo.
    const xpAtFight = cycle > 0 ? Infinity : xpBefore;
    const level = levelForXp(xpAtFight);
    const gear = bestGear(cycle > 0 ? allItems : ownedNow);

    const heroDamage = Math.round(gear.weapon.attackDamage * damageMultiplier(level));
    const bossHealth = Math.round(boss.stats.maxHealth * healthScale);
    const hitsToWin = Math.ceil(bossHealth / heroDamage);
    const secondsOfSwinging = (hitsToWin * gear.weapon.attackCooldown) / 1000;

    const hit = biggestHit(boss.stats);
    const hitTaken = Math.max(1, Math.round(hit * gear.armor.damageTaken * damageScale));
    const heroHealth = maxHealth(level);
    const hitsToLose = Math.ceil(heroHealth / hitTaken);

    rows.push({
      "NG+": cycle,
      Chefe: boss.name,
      Nível: level,
      "Vida herói": heroHealth,
      Arma: gear.weapon.id,
      Dano: heroDamage,
      "Vida chefe": bossHealth,
      "Golpes p/ vencer": hitsToWin,
      "Tempo golpeando (s)": secondsOfSwinging.toFixed(1),
      "Maior golpe": hitTaken,
      Armadura: gear.armor.id,
      "Golpes p/ perder": hitsToLose,
    });
  });
}

console.log("\nBalanceamento dos chefes (números de src/config.ts)\n");
console.table(rows);
console.log(
  [
    "Golpes p/ vencer: acertos do herói para zerar a vida do chefe.",
    "Tempo golpeando: só o tempo entre golpes (sem esquivas), o mínimo da luta.",
    "Golpes p/ perder: quantos do maior golpe do chefe o herói aguenta (sem poções).",
    "Nível na 1ª jogada: XP de quem derrotou todos os inimigos do caminho (LEGACY_SAVE_XP).",
  ].join("\n"),
);
