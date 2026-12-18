/* 地图与怪物：地图查询、怪单生成、难度、进入与刷新费用 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var U = MIR.util;
  var F = C.FORMULA;

  function mapById(id) {
    for (var i = 0; i < C.MAPS.length; i++) if (C.MAPS[i].id === id) return C.MAPS[i];
    return null;
  }

  function mapIndexById(id) {
    for (var i = 0; i < C.MAPS.length; i++) if (C.MAPS[i].id === id) return i;
    return 0;
  }

  function monsterFromPower(power, map, tier) {
    var st = F.monsterStats(power);
    var scale = C.MONSTER.SCALE;
    st = {
      atk: Math.max(C.MONSTER.MIN_STAT, Math.round(st.atk * scale.atk)),
      def: Math.max(C.MONSTER.MIN_STAT, Math.round(st.def * scale.def)),
      hp: Math.max(C.MONSTER.MIN_STAT, Math.round(st.hp * scale.hp))
    };
    var source = tier === 'red' ? map.boss : U.pick(map.monsters);
    var range = map.mobLevel || [1, 1];
    var level = Math.floor(U.rand(range[0], range[1] + 1));
    var actualPower = F.powerOf(st);
    return {
      id: U.uid('m'),
      name: source.name,
      type: source.type,
      tier: tier,
      level: level,
      atk: st.atk,
      def: st.def,
      hp: st.hp,
      power: actualPower
    };
  }

  function normalizeMode(modeKey) {
    return F.difficultyMode(modeKey).key;
  }

  function createMonster(map, forcedTier, modeKey) {
    var tier = forcedTier || F.rollTier(map, modeKey);
    var factor = C.MONSTER.TIER_FACTOR[tier];
    var power = Math.round(map.base * U.rand(factor[0], factor[1]));
    return monsterFromPower(power, map, tier);
  }

  function generateMonsters(map, modeKey) {
    var mode = normalizeMode(modeKey);
    var list = [];
    for (var i = 0; i < C.MONSTER.COUNT; i++) list.push(createMonster(map, null, mode));
    if (C.MONSTER.GUARANTEE_ELITE) {
      var hasElite = list.some(function (m) { return m.tier !== 'white'; });
      if (!hasElite) list[0] = createMonster(map, 'blue', mode);
    }
    return list;
  }

  /* 地图 × 难度 → 刷新占比预览（百分比，取整用于展示） */
  function tierWeightsOf(map, modeKey) {
    return F.tierWeights(map, modeKey);
  }

  function difficulty(monsterPower, selfPower) { return F.difficulty(monsterPower, selfPower); }

  function recommendPowerOf(map) {
    return map && map.base ? map.base : 0;
  }

  function travelTo(player, mapId, modeKey) {
    var map = mapById(mapId);
    if (!map) return { ok: false, reason: 'invalid' };
    if (player.gold < map.refresh) return { ok: false, reason: 'gold', cost: map.refresh };
    player.gold -= map.refresh;
    player.mapId = map.id;
    var mode = normalizeMode(modeKey || player.difficulty);
    player.difficulty = mode;
    player.monsters = generateMonsters(map, mode);
    return { ok: true, map: map, cost: map.refresh, mode: mode };
  }

  function refreshMonsters(player) {
    var map = mapById(player.mapId);
    if (!map) return { ok: false, reason: 'invalid' };
    if (player.gold < map.refresh) return { ok: false, reason: 'gold', cost: map.refresh };
    player.gold -= map.refresh;
    var mode = normalizeMode(player.difficulty);
    player.difficulty = mode;
    player.monsters = generateMonsters(map, mode);
    return { ok: true, map: map, cost: map.refresh, mode: mode };
  }

  function findMonster(player, monsterId) {
    for (var i = 0; i < player.monsters.length; i++) {
      if (player.monsters[i].id === monsterId) return player.monsters[i];
    }
    return null;
  }

  function normalizeMonster(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var tier = raw.tier;
    if (tier !== 'white' && tier !== 'blue' && tier !== 'red') return null;
    var atk = U.toInt(raw.atk, 0);
    var def = U.toInt(raw.def, 0);
    var hp = U.toInt(raw.hp, 0);
    if (atk < 1 || def < 1 || hp < 1) return null;
    return {
      id: typeof raw.id === 'string' ? raw.id : U.uid('m'),
      name: typeof raw.name === 'string' ? raw.name : '无名怪物',
      type: typeof raw.type === 'string' ? raw.type : '野兽',
      tier: tier,
      level: U.clamp(U.toInt(raw.level, 1), 1, 999),
      atk: atk,
      def: def,
      hp: hp,
      power: F.powerOf({ atk: atk, def: def, hp: hp })
    };
  }

  MIR.maps = {
    mapById: mapById,
    mapIndexById: mapIndexById,
    createMonster: createMonster,
    generateMonsters: generateMonsters,
    tierWeightsOf: tierWeightsOf,
    difficulty: difficulty,
    recommendPowerOf: recommendPowerOf,
    travelTo: travelTo,
    refreshMonsters: refreshMonsters,
    findMonster: findMonster,
    normalizeMonster: normalizeMonster
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
