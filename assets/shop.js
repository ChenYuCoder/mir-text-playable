/* 商店与城镇服务：药店、客栈、铁匠铺强化 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var F = C.FORMULA;

  function buyPotion(player, key) {
    var def = C.POTIONS[key];
    if (!def) return { ok: false, reason: 'invalid' };
    if (player.gold < def.price) return { ok: false, reason: 'gold' };
    player.gold -= def.price;
    player.potions[key] += 1;
    return { ok: true, def: def };
  }

  function usePotion(player, key) {
    var def = C.POTIONS[key];
    if (!def) return { ok: false, reason: 'invalid' };
    if (!player.potions[key] || player.potions[key] <= 0) return { ok: false, reason: 'none' };
    var max = MIR.stats.totalStats(player).hp;
    if (player.hp >= max) return { ok: false, reason: 'full' };
    var before = player.hp;
    player.potions[key] -= 1;
    player.hp = Math.min(max, player.hp + def.heal);
    return { ok: true, healed: player.hp - before, def: def };
  }

  function restCost(player) { return F.restCost(player.level); }

  function rest(player) {
    var max = MIR.stats.totalStats(player).hp;
    if (player.hp >= max) return { ok: false, reason: 'full' };
    var cost = restCost(player);
    if (player.gold < cost) return { ok: false, reason: 'gold', cost: cost };
    player.gold -= cost;
    player.hp = max;
    return { ok: true, cost: cost };
  }

  function enhanceCost(item) { return F.enhanceCost(item.enhance); }

  function enhanceEquipped(player, slot) {
    var item = player.equip[slot];
    if (!item) return { ok: false, reason: 'empty' };
    if (slot === 'neck') return { ok: false, reason: 'neck' };
    if (item.enhance >= C.ENHANCE.CAP) return { ok: false, reason: 'cap' };
    var cost = enhanceCost(item);
    if (player.gold < cost) return { ok: false, reason: 'gold', cost: cost };
    var rate = F.enhanceRate(item.enhance);
    var before = item.enhance;
    player.gold -= cost;
    var success = Math.random() < rate;
    if (success) item.enhance += 1;
    else item.enhance = Math.max(0, item.enhance - 1);
    MIR.stats.clampHp(player);
    return {
      ok: true, success: success, rate: rate, cost: cost,
      before: before, after: item.enhance, item: item
    };
  }

  MIR.shop = {
    buyPotion: buyPotion,
    usePotion: usePotion,
    restCost: restCost,
    rest: rest,
    enhanceCost: enhanceCost,
    enhanceEquipped: enhanceEquipped
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
