/* 战斗：逐回合模拟、胜负结算、掉落与升级 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var U = MIR.util;
  var F = C.FORMULA;

  function simulateBattle(stats, hp, monster) {
    var php = hp;
    var mhp = monster.hp;
    var logs = [];
    var round = 0;
    while (php > 0 && mhp > 0 && round < C.BATTLE.MAX_ROUNDS) {
      round += 1;
      var pd = F.rollDamage(stats.atk, monster.def, stats.luck || 0);
      mhp -= pd;
      var entry = { round: round, playerDamage: pd, monsterHp: Math.max(0, mhp) };
      if (mhp > 0) {
        var md = F.rollDamage(monster.atk, stats.def, 0);
        php -= md;
        entry.monsterDamage = md;
      } else {
        entry.monsterDamage = 0;
      }
      entry.playerHp = Math.max(0, php);
      logs.push(entry);
    }
    var win = mhp <= 0;
    return {
      win: win,
      retreat: !win && php > 0,
      rounds: round,
      playerHp: php,
      logs: logs
    };
  }

  function fight(player, monster) {
    var stats = MIR.stats.totalStats(player);
    var hpBefore = player.hp;
    var sim = simulateBattle(stats, player.hp, monster);
    var mapIndex = MIR.maps.mapIndexById(player.mapId);
    var map = C.MAPS[mapIndex];
    var result = {
      monster: monster,
      hpBefore: hpBefore,
      logs: sim.logs,
      rounds: sim.rounds,
      win: sim.win,
      retreat: sim.retreat,
      expGain: 0,
      goldGain: 0,
      goldLost: 0,
      items: [],
      lostItems: 0,
      potions: { small: 0, mid: 0, large: 0 },
      levelFrom: player.level,
      levelTo: player.level,
      levelUps: 0
    };

    if (sim.win) {
      player.hp = Math.max(1, sim.playerHp);
      var expGain = F.monsterExp(map.expBase, monster.level, monster.tier);
      var goldGain = F.goldReward(monster.power);
      player.gold += goldGain;
      result.expGain = expGain;
      result.goldGain = goldGain;

      var drops = MIR.items.rollDrops(monster.power, monster.tier, mapIndex);
      drops.forEach(function (item) {
        if (player.bag.length < C.BAG_CAP) {
          player.bag.push(item);
          result.items.push(item);
        } else {
          result.lostItems += 1;
        }
      });

      var potions = MIR.items.rollPotionDrops(monster.tier);
      player.potions.small += potions.small;
      player.potions.mid += potions.mid;
      player.potions.large += potions.large;
      result.potions = potions;

      var levelInfo = MIR.stats.grantExp(player, expGain);
      result.levelFrom = levelInfo.from;
      result.levelTo = levelInfo.to;
      result.levelUps = levelInfo.ups;

      player.monsters = player.monsters.filter(function (m) { return m.id !== monster.id; });
      if (player.monsters.length === 0) {
        player.monsters = MIR.maps.generateMonsters(map);
      }
    } else if (sim.retreat) {
      player.hp = Math.max(1, sim.playerHp);
    } else {
      player.hp = C.BATTLE.DEFEAT_KEEP_HP;
      var lost = F.defeatGoldLoss(player.gold);
      player.gold = Math.max(0, player.gold - lost);
      result.goldLost = lost;
    }

    if (!player.metrics) {
      player.metrics = { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0, bossKills: 0 };
    }
    if (typeof player.metrics.bossKills !== 'number') player.metrics.bossKills = 0;
    player.metrics.battles += 1;
    if (sim.win) {
      player.metrics.kills += 1;
      player.metrics.drops += result.items.length;
      if (monster.tier === 'red') player.metrics.bossKills += 1;
    } else if (!sim.retreat) {
      player.metrics.deaths += 1;
    }

    MIR.stats.clampHp(player);
    return result;
  }

  MIR.battle = {
    simulateBattle: simulateBattle,
    fight: fight
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
