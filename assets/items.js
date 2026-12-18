/* 装备与掉落：生成、强化属性、出售、背包比较与批量处理 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var U = MIR.util;
  var F = C.FORMULA;

  var QUALITY_ORDER = ['white', 'green', 'blue', 'purple', 'yellow'];

  function pickQuality(tierKey) { return F.rollQuality(tierKey); }

  /* 在指定品质下限之上随机抽一个品质（用于 boss 保底极品） */
  function pickQualityAtLeast(tierKey, minQuality, random) {
    var weights = C.DROP.QUALITY_WEIGHTS[tierKey] || {};
    var minIdx = QUALITY_ORDER.indexOf(minQuality);
    var pool = QUALITY_ORDER.filter(function (k, i) { return i >= minIdx && (weights[k] || 0) > 0; });
    if (!pool.length) return minQuality;
    var total = 0;
    pool.forEach(function (k) { total += weights[k]; });
    var r = (random || Math.random)() * total;
    for (var i = 0; i < pool.length; i++) {
      r -= weights[pool[i]];
      if (r < 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function createItem(monsterPower, tierKey, mapIndex, forcedQuality) {
    var qKey = forcedQuality || pickQuality(tierKey);
    var q = C.QUALITY[qKey];
    var map = C.MAPS[mapIndex] || C.MAPS[0];
    var series = C.SERIES[map.setKey];
    var slotKey = U.pick(Object.keys(C.SLOTS));
    var budget = F.itemBudget(monsterPower, q.mult);
    var base = F.itemBase(budget, slotKey, qKey, map.setKey);
    return {
      id: U.uid('it'),
      name: series.slots[slotKey],
      slot: slotKey,
      slotLabel: C.SLOTS[slotKey].label,
      type: C.SLOTS[slotKey].type,
      series: map.setKey,
      seriesName: series.name,
      quality: qKey,
      qualityLabel: q.label,
      base: base,
      enhance: 0,
      value: F.itemValue(budget),
      sourcePower: monsterPower
    };
  }

  function rollDrops(monsterPower, tierKey, mapIndex) {
    var count = F.rollDropCount(tierKey);
    var items = [];
    for (var i = 0; i < count; i++) items.push(createItem(monsterPower, tierKey, mapIndex));
    /* boss 保底：若整批没有达到保底品质的极品，把第 1 件重造为保底品质以上 */
    var guarantee = C.DROP.GUARANTEE && C.DROP.GUARANTEE[tierKey];
    if (guarantee && items.length) {
      var minIdx = QUALITY_ORDER.indexOf(guarantee);
      var hasHigh = items.some(function (it) { return QUALITY_ORDER.indexOf(it.quality) >= minIdx; });
      if (!hasHigh) {
        items[0] = createItem(monsterPower, tierKey, mapIndex,
          pickQualityAtLeast(tierKey, guarantee));
      }
    }
    return items;
  }

  function rollPotionDrops(tierKey) { return F.rollPotionDrops(tierKey); }

  function itemStats(item) { return F.itemStats(item); }
  function itemPower(item) { return F.powerOf(itemStats(item)); }
  function sellPrice(item) { return F.sellPrice(item); }

  function sellItem(player, itemId) {
    var idx = -1;
    for (var i = 0; i < player.bag.length; i++) {
      if (player.bag[i].id === itemId) { idx = i; break; }
    }
    if (idx < 0) return { ok: false, reason: 'missing' };
    var item = player.bag[idx];
    player.bag.splice(idx, 1);
    var price = sellPrice(item);
    player.gold += price;
    return { ok: true, item: item, price: price };
  }

  function bagCompare(player, item) {
    var equipped = player.equip[item.slot];
    var power = itemPower(item);
    var equippedPower = equipped ? itemPower(equipped) : 0;
    return {
      power: power,
      equippedPower: equippedPower,
      hasEquipped: !!equipped,
      better: power > equippedPower,
      diff: power - equippedPower
    };
  }

  function worseItems(player) {
    return player.bag.filter(function (item) {
      var equipped = player.equip[item.slot];
      return !!equipped && itemPower(item) < itemPower(equipped);
    });
  }

  function bulkSellWorse(player) {
    var items = worseItems(player);
    if (!items.length) return { ok: false, reason: 'none', count: 0, total: 0 };
    var ids = {};
    var total = 0;
    items.forEach(function (item) {
      ids[item.id] = true;
      total += sellPrice(item);
    });
    player.bag = player.bag.filter(function (item) { return !ids[item.id]; });
    player.gold += total;
    return { ok: true, count: items.length, total: total, items: items };
  }

  function equipItem(player, itemId) {
    var idx = -1;
    for (var i = 0; i < player.bag.length; i++) {
      if (player.bag[i].id === itemId) { idx = i; break; }
    }
    if (idx < 0) return { ok: false, reason: 'missing' };
    var item = player.bag[idx];
    var old = player.equip[item.slot];
    player.bag.splice(idx, 1);
    if (old) player.bag.push(old);
    player.equip[item.slot] = item;
    MIR.stats.clampHp(player);
    return { ok: true, item: item, replaced: old || null };
  }

  function unequipSlot(player, slot) {
    var item = player.equip[slot];
    if (!item) return { ok: false, reason: 'empty' };
    if (player.bag.length >= C.BAG_CAP) return { ok: false, reason: 'bagfull' };
    player.equip[slot] = null;
    player.bag.push(item);
    MIR.stats.clampHp(player);
    return { ok: true, item: item };
  }

  function baseItemName(seriesKey, slot) {
    return C.SERIES[seriesKey].slots[slot];
  }

  /* 旧存档里的名称带“·品质”后缀，读取时统一去掉，品质只靠颜色区分 */
  function stripQualitySuffix(name) {
    Object.keys(C.QUALITY).forEach(function (k) {
      name = name.replace(new RegExp('·' + C.QUALITY[k].label + '$'), '');
    });
    return name;
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var qKey = raw.quality === 'gold' ? 'yellow' : raw.quality;
    if (!C.SLOTS[raw.slot] || !C.QUALITY[qKey] || !C.SERIES[raw.series]) return null;
    var base = raw.base || {};
    var baseName = baseItemName(raw.series, raw.slot);
    var isNeck = raw.slot === 'neck';
    /* v7 起按部位分工：项链只有幸运，攻防血一律清洗；其余部位不带幸运 */
    return {
      id: typeof raw.id === 'string' ? raw.id : U.uid('it'),
      name: typeof raw.name === 'string' ? stripQualitySuffix(raw.name) : baseName,
      slot: raw.slot,
      slotLabel: C.SLOTS[raw.slot].label,
      type: C.SLOTS[raw.slot].type,
      series: raw.series,
      seriesName: C.SERIES[raw.series].name,
      quality: qKey,
      qualityLabel: C.QUALITY[qKey].label,
      base: {
        atk: isNeck ? 0 : U.clamp(U.toInt(base.atk, 0), 0, 99999),
        def: isNeck ? 0 : U.clamp(U.toInt(base.def, 0), 0, 99999),
        hp: isNeck ? 0 : U.clamp(U.toInt(base.hp, 0), 0, 99999),
        luck: isNeck ? F.neckLuck(raw.series, qKey) : 0
      },
      enhance: raw.slot === 'neck' ? 0 : U.clamp(U.toInt(raw.enhance, 0), 0, C.ENHANCE.CAP),
      value: U.clamp(U.toInt(raw.value, 1), 1, 999999),
      sourcePower: U.clamp(U.toInt(raw.sourcePower, 0), 0, 999999)
    };
  }

  MIR.items = {
    createItem: createItem,
    rollDrops: rollDrops,
    rollPotionDrops: rollPotionDrops,
    itemStats: itemStats,
    itemPower: itemPower,
    sellPrice: sellPrice,
    sellItem: sellItem,
    bagCompare: bagCompare,
    worseItems: worseItems,
    bulkSellWorse: bulkSellWorse,
    equipItem: equipItem,
    unequipSlot: unequipSlot,
    normalizeItem: normalizeItem
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
