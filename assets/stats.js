/* 角色属性与等级：基础属性、装备加成、战力、经验 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var U = MIR.util;
  var F = C.FORMULA;

  function itemStats(item) { return F.itemStats(item); }
  function itemPower(item) { return F.powerOf(itemStats(item)); }

  function totalStats(player) {
    var base = F.baseStats(player.level);
    var out = { atk: base.atk, def: base.def, hp: base.hp, luck: 0 };
    Object.keys(C.SLOTS).forEach(function (slot) {
      var it = player.equip && player.equip[slot];
      if (!it) return;
      var s = itemStats(it);
      out.atk += s.atk; out.def += s.def; out.hp += s.hp; out.luck += s.luck || 0;
    });
    return out;
  }

  function playerPower(player) { return F.powerOf(totalStats(player)); }

  function expInfo(player) {
    return { needed: F.levelExp(player.level), current: player.exp };
  }

  function clampHp(player) {
    var max = totalStats(player).hp;
    player.hp = U.clamp(Math.round(player.hp), 1, max);
    return player.hp;
  }

  function grantExp(player, amount) {
    var from = player.level;
    player.exp += amount;
    var ups = 0;
    while (player.exp >= F.levelExp(player.level)) {
      player.exp -= F.levelExp(player.level);
      player.level += 1;
      ups += 1;
    }
    if (ups > 0) {
      player.hp = totalStats(player).hp;
    }
    return { from: from, to: player.level, ups: ups };
  }

  MIR.stats = {
    totalStats: totalStats,
    playerPower: playerPower,
    itemStats: itemStats,
    itemPower: itemPower,
    expInfo: expInfo,
    grantExp: grantExp,
    clampHp: clampHp
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
