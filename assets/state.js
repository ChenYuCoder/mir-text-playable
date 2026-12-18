/* 存档：新号创建、旧档清洗、localStorage 读写 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var C = root.MIR_CONFIG;
  var U = MIR.util;

  function createPlayer() {
    var p = {
      version: C.SAVE_VERSION,
      name: C.START.name,
      level: 1,
      exp: 0,
      gold: C.START.gold,
      hp: 0,
      potions: { small: C.START.potions.small, mid: C.START.potions.mid, large: C.START.potions.large },
      equip: { weapon: null, armor: null, helm: null, neck: null },
      bag: [],
      mapId: C.MAPS[0].id,
      monsters: [],
      metrics: { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0 }
    };
    p.hp = MIR.stats.totalStats(p).hp;
    p.monsters = MIR.maps.generateMonsters(C.MAPS[0]);
    return p;
  }

  function normalizeState(raw) {
    var p = createPlayer();
    if (!raw || typeof raw !== 'object') return p;
    /* v3~v5 可迁移到 v6；更早版本仍按旧规则重置 */
    if (raw.version !== 3 && raw.version !== 4 && raw.version !== 5 && raw.version !== C.SAVE_VERSION) return p;
    var rawVersion = raw.version;

    p.version = C.SAVE_VERSION;
    p.name = typeof raw.name === 'string' && raw.name ? raw.name.slice(0, 12) : p.name;
    p.level = Math.max(1, U.toInt(raw.level, 1));
    var needed = C.FORMULA.levelExp(p.level);
    p.exp = U.clamp(U.toInt(raw.exp, 0), 0, Math.max(0, needed - 1));
    p.gold = U.clamp(U.toInt(raw.gold, C.START.gold), 0, 999999999);

    var potions = raw.potions || {};
    Object.keys(C.POTIONS).forEach(function (k) {
      p.potions[k] = U.clamp(U.toInt(potions[k], 0), 0, 9999);
    });

    Object.keys(C.SLOTS).forEach(function (slot) {
      p.equip[slot] = MIR.items.normalizeItem(raw.equip && raw.equip[slot]);
    });

    p.bag = [];
    if (Array.isArray(raw.bag)) {
      raw.bag.slice(0, C.BAG_CAP).forEach(function (it) {
        var item = MIR.items.normalizeItem(it);
        if (item) p.bag.push(item);
      });
    }

    var map = MIR.maps.mapById(raw.mapId);
    p.mapId = map ? map.id : C.MAPS[0].id;

    p.monsters = [];
    if (rawVersion === C.SAVE_VERSION && Array.isArray(raw.monsters)) {
      raw.monsters.slice(0, C.MONSTER.COUNT).forEach(function (m) {
        var monster = MIR.maps.normalizeMonster(m);
        if (monster) p.monsters.push(monster);
      });
    }
    if (p.monsters.length === 0) {
      /* 旧档迁移后按新规则重生成当前怪单，避免沿用旧缩放口径 */
      p.monsters = MIR.maps.generateMonsters(MIR.maps.mapById(p.mapId));
    }

    var max = MIR.stats.totalStats(p).hp;
    p.hp = U.clamp(U.toInt(raw.hp, max), 1, max);

    var m = raw.metrics || {};
    p.metrics = {
      playMs: U.clamp(U.toInt(m.playMs, 0), 0, 999999999),
      battles: U.clamp(U.toInt(m.battles, 0), 0, 999999999),
      kills: U.clamp(U.toInt(m.kills, 0), 0, 999999999),
      deaths: U.clamp(U.toInt(m.deaths, 0), 0, 999999999),
      drops: U.clamp(U.toInt(m.drops, 0), 0, 999999999)
    };
    return p;
  }

  function loadPlayer() { return loadResult().player; }

  /* 读取存档并给出结果：fresh 首次进入；reset 旧版本失效；oldVersion 旧档版本 */
  function loadResult() {
    var raw = null;
    try { raw = localStorage.getItem(C.STORAGE.SAVE_KEY); } catch (err) { raw = null; }
    if (!raw) return { player: createPlayer(), fresh: true, reset: false, oldVersion: null };
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || (parsed.version !== 3 && parsed.version !== 4 && parsed.version !== 5 && parsed.version !== C.SAVE_VERSION)) {
        return { player: createPlayer(), fresh: false, reset: true, oldVersion: parsed ? parsed.version : null };
      }
      return {
        player: normalizeState(parsed),
        fresh: false,
        reset: false,
        migrated: parsed.version !== C.SAVE_VERSION,
        oldVersion: parsed.version
      };
    } catch (err) {
      return { player: createPlayer(), fresh: true, reset: false, oldVersion: null };
    }
  }

  function savePlayer(player) {
    localStorage.setItem(C.STORAGE.SAVE_KEY, JSON.stringify(player));
  }

  MIR.state = {
    createPlayer: createPlayer,
    normalizeState: normalizeState,
    loadPlayer: loadPlayer,
    loadResult: loadResult,
    savePlayer: savePlayer
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
