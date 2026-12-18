/* 传奇 · 文字版 —— 全局可调配置
 * 所有数值、比例、价格、掉落规则与公式都集中在本文件。
 * 其他模块只读取 CONFIG / CONFIG.FORMULA，不再散落硬编码数字。
 * 改玩法：优先改这里；改公式：改 CONFIG.FORMULA。 */
(function (root, factory) {
  var CONFIG = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  root.MIR_CONFIG = CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CONFIG = {
    /* ---------------- 存档 / 容量 ---------------- */
    SAVE_VERSION: 8,        // v8：云端存档 + 账号体系 + bossKills。本地仅存 token，游戏数据在服务端
    BAG_CAP: 30,
    STORAGE: {
      SAVE_KEY: 'mir_text_save_v1', // 仅用于识别/清理旧版本本地存档（v8 起不再读写游戏数据）
      THEME_KEY: 'mir-theme',       // 主题偏好随存档上云，本地键仅作未登录时的临时记忆
      SOUND_KEY: 'mir-sound',       // 声音偏好随存档上云，本地键仅作未登录时的临时记忆
      TOKEN_KEY: 'mir_token'        // 本地唯一持久数据：登录令牌
    },

    /* ---------------- 新号初始值 ---------------- */
    START: {
      name: '沙巴克勇士',
      gold: 300,
      potions: { small: 3, mid: 0, large: 0 }
    },

    /* ---------------- 界面阈值 ---------------- */
    UI: {
      HP_LOW_RATIO: 0.35,   // 低于该血量比例进入“重伤”提示
      TOAST_MS: 1900,
      SAVE_FLASH_MS: 600,
      PLAY_TICK_MS: 5000,   // 游玩时长累计与静默存档间隔
      NAME_MAX: 12          // 角色名最大长度
    },

    /* ---------------- 等级成长（无等级上限） ---------------- */
    LEVEL: {
      BASE: { atk: 16, def: 8, hp: 110 },     // Lv.1 三属性
      GROWTH: { atk: 2.5, def: 2, hp: 11 },   // 每级增量
      EXP_BASE: 200,                           // 升级经验 = EXP_BASE + EXP_COEF × 等级^EXP_POWER
      EXP_COEF: 80,
      EXP_POWER: 1.5
    },

    /* ---------------- 战力公式权重 ----------------
     * 三属性权重与怪物 STAT_RATIO 互为逆运算，保证「战力还原度≈100%」，
     * 于是战力比能直接预测胜负。幸运按每点 5 战力计入装备价值（仅项链）。 */
    POWER: { ATK: 2, DEF: 2, HP: 1, LUCK: 5 },

    /* ---------------- 战斗 ---------------- */
    BATTLE: {
      MIN_DAMAGE: 1,          // 保底伤害
      ROLL_MIN: 0.85,         // 攻/防各自 85%~100% 波动
      ROLL_MAX: 1.0,
      DEF_CAP_RATIO: 0.55,    // 有效防御 = min(防御, 攻击×该系数)；降低以减少磨血、缩短回合
      MAX_ROUNDS: 40,         // 超过回合上限判撤退
      DEFEAT_KEEP_HP: 1,    // 战败保留血量
      DEFEAT_GOLD_LOSS: 0.1,
      DIFFICULTY: [
        { max: 0.78, key: 'easy', label: '轻松' },
        { max: 0.98, key: 'even', label: '势均力敌' },
        { max: 1.22, key: 'risky', label: '凶险' },
        { max: Infinity, key: 'dead', label: '必死' }
      ]
    },

    /* ---------------- 击杀收益 ---------------- */
    REWARD: {
      GOLD_PER_POWER: 0.5,
      /* 怪物经验 = 地图基础经验 × 等级系数 × 品质系数 */
      EXP_LEVEL_RATE: 0.03,   // 等级系数 = 1 + 0.03 × (怪物等级 − 1)
      EXP_QUALITY: { white: 1, blue: 1.7, red: 2.8 }
    },

    /* ---------------- 进入难度（只改变品质刷新概率，不改怪物属性，保证战力比可信） ----------------
     * 稀有怪本身战力/经验/掉落更高：简单偏白怪=稳妥，困难偏蓝红=高风险高收益。 */
    DIFFICULTY_MODE: {
      DEFAULT: 'normal',
      MODES: [
        { key: 'easy',   label: '简单', tag: '白怪为主 · 稳妥刷级', mult: { white: 1.45, blue: 0.72, red: 0.40 } },
        { key: 'normal', label: '普通', tag: '标准概率 · 均衡',     mult: { white: 1.00, blue: 1.00, red: 1.00 } },
        { key: 'hard',   label: '困难', tag: '稀有怪多 · 高收益',   mult: { white: 0.58, blue: 1.18, red: 1.75 } }
      ]
    },

    /* ---------------- 怪物 ---------------- */
    MONSTER: {
      COUNT: 6,             // 每张图怪物数量
      GUARANTEE_ELITE: true, // 全是白怪时强制补一只精英
      MIN_STAT: 1,
      TIER_FACTOR: {        // 怪物品质 → 相对地图基准战力的倍率区间
        white: [0.82, 1.05],
        blue: [1.15, 1.32],
        red: [1.6, 1.85]
      },
      STAT_RATIO: {         // 基准战力 → 怪物三属性；与 POWER 权重互为逆运算，战力还原度≈100%
        atk: 0.17,
        def: 0.11,
        hp: 0.42
      },
      SCALE: {              // 生成后统一缩放（1 = 不缩放）
        atk: 1,
        def: 1,
        hp: 1
      }
    },

    /* ---------------- 装备稀有度 ---------------- */
    QUALITY: {
      white: { key: 'white', label: '普通', mult: 1.0 },
      green: { key: 'green', label: '精良', mult: 1.3 },
      blue: { key: 'blue', label: '稀有', mult: 1.75 },
      purple: { key: 'purple', label: '史诗', mult: 2.05 },
      yellow: { key: 'yellow', label: '传说', mult: 2.35 }
    },

    /* ---------------- 掉落 ---------------- */
    DROP: {
      /* 怪物品质 → 装备稀有度概率（百分比，总和 100） */
      QUALITY_WEIGHTS: {
        white: { white: 60, green: 28, blue: 10, purple: 2, yellow: 0 },
        blue: { white: 18, green: 38, blue: 32, purple: 10, yellow: 2 },
        red: { white: 0, green: 8, blue: 28, purple: 38, yellow: 26 }
      },
      /* 怪物品质 → 装备件数 */
      COUNT: {
        white: { base: 0, chance: 0.55, chanceCount: 1 },
        blue: { base: 1, extraChance: 0.25, extraCount: 1 },
        red: { base: 3, extraChance: 0.4, extraCount: 1 }
      },
      /* boss 保底：红怪掉落的装备中至少含 1 件该品质及以上的极品 */
      GUARANTEE: { red: 'purple' },
      /* 怪物品质 → 血瓶掉落（count 件，chance 概率） */
      POTIONS: {
        white: { small: { count: 1, chance: 0.6 } },
        blue: { small: { count: 1, chance: 1 }, mid: { count: 1, chance: 0.35 } },
        red: { mid: { count: 1, chance: 1 }, large: { count: 1, chance: 0.8 } }
      }
    },

    /* ---------------- 装备生成 ----------------
     * 传奇式部位分工：武器=攻击，衣服=防御，头盔=血量，项链=纯幸运。 */
    ITEM: {
      BUDGET_FACTOR: 0.055,   // 掉落预算 = 怪物战力 × 该系数 × 品质倍率
      BUDGET_MIN: 2,
      VALUE_MULT: 2.5,        // 基础售价 = 预算 × 该系数
      SLOT_MULT: {            // 各部位对预算的分配（一项为主，项链无攻防）
        weapon: { atk: 1.6 },
        armor: { def: 1.0 },
        helm: { hp: 1.4 },
        neck: {}
      },
      NECK_LUCK: {            // 同一套内按稀有度递增的幸运档位（白→黄 1~5）
        white: 1,
        green: 2,
        blue: 3,
        purple: 4,
        yellow: 5
      },
      SERIES_LUCK_STEP: 5     // 每升一套，项链幸运整体 +5：新手 1~5、沃玛 6~10、祖玛 11~15 …
    },

    /* ---------------- 强化 / 出售 ---------------- */
    ENHANCE: {
      CAP: 15,
      PER_LEVEL: 0.08,        // 每级属性 +8%
      COST_BASE: 60,
      COST_STEP: 40,          // 强化费 = COST_BASE + COST_STEP × 当前等级
      SELL_BONUS: 0.15,       // 每级强化出售价 +15%
      /* 目标等级 +1 ~ +15 的成功率；失败降 1 级、金币照扣、装备不碎 */
      RATES: [1, 1, 1, 0.95, 0.92, 0.88, 0.84, 0.8, 0.74, 0.68, 0.6, 0.52, 0.45, 0.38, 0.32]
    },

    /* ---------------- 客栈 ---------------- */
    REST: { BASE: 30, PER_LEVEL: 10 },

    /* ---------------- 血瓶 ---------------- */
    POTIONS: {
      small: { key: 'small', name: '小血瓶', heal: 120, price: 40 },
      mid: { key: 'mid', name: '中血瓶', heal: 300, price: 100 },
      large: { key: 'large', name: '大血瓶', heal: 700, price: 240 }
    },

    /* ---------------- 装备部位 ---------------- */
    SLOTS: {
      weapon: { key: 'weapon', label: '武器', type: '攻击型' },
      armor: { key: 'armor', label: '衣服', type: '防御型' },
      helm: { key: 'helm', label: '头盔', type: '生命型' },
      neck: { key: 'neck', label: '项链', type: '均衡型' }
    },

    /* ---------------- 七套装备 ---------------- */
    SERIES: {
      newbie: { key: 'newbie', name: '新手套', slots: { weapon: '新手木剑', armor: '新手布衣', helm: '新手布帽', neck: '新手项链' } },
      woma: { key: 'woma', name: '沃玛套', slots: { weapon: '沃玛战刃', armor: '沃玛战衣', helm: '沃玛头盔', neck: '沃玛项链' } },
      zuma: { key: 'zuma', name: '祖玛套', slots: { weapon: '祖玛战刃', armor: '祖玛重甲', helm: '祖玛头盔', neck: '祖玛项链' } },
      chiyue: { key: 'chiyue', name: '赤月套', slots: { weapon: '赤月战刃', armor: '赤月战甲', helm: '赤月头盔', neck: '赤月项链' } },
      zhanshen: { key: 'zhanshen', name: '战神套', slots: { weapon: '战神之刃', armor: '战神盔甲', helm: '战神头盔', neck: '战神项链' } },
      leiting: { key: 'leiting', name: '雷霆套', slots: { weapon: '雷霆之怒', armor: '雷霆战甲', helm: '雷霆战盔', neck: '雷霆项链' } },
      huolong: { key: 'huolong', name: '火龙套', slots: { weapon: '火龙之刃', armor: '火龙战甲', helm: '火龙战盔', neck: '火龙项链' } }
    },

    /* ---------------- 地图（顺序即推进顺序） ---------------- */
    MAPS: [
      {
        id: 'yinxing', name: '银杏山谷', setName: '新手套', setKey: 'newbie',
        base: 120, refLevel: 'Lv.1~2', minLevel: 1, refresh: 20,
        mobLevel: [1, 2], expBase: 30,
        weights: { white: 60, blue: 32, red: 8 },
        monsters: [
          { name: '多钩猫', type: '野兽' }, { name: '钉耙猫', type: '野兽' },
          { name: '毒蜘蛛', type: '野兽' }, { name: '狼', type: '野兽' },
          { name: '半兽人', type: '人形' }, { name: '强盗', type: '人形' }
        ],
        boss: { name: '半兽勇士', type: '人形' }
      },
      {
        id: 'womaTemple', name: '沃玛神殿', setName: '沃玛套', setKey: 'woma',
        base: 220, refLevel: 'Lv.3~6', minLevel: 3, refresh: 35,
        mobLevel: [3, 6], expBase: 37,
        weights: { white: 54, blue: 34, red: 12 },
        monsters: [
          { name: '沃玛护卫', type: '人形' }, { name: '沃玛战士', type: '人形' },
          { name: '沃玛骷髅', type: '亡灵' }, { name: '怨灵', type: '亡灵' }
        ],
        boss: { name: '沃玛教主', type: '人形' }
      },
      {
        id: 'zuma', name: '祖玛寺庙', setName: '祖玛套', setKey: 'zuma',
        base: 430, refLevel: 'Lv.7~10', minLevel: 7, refresh: 60,
        mobLevel: [7, 10], expBase: 48,
        weights: { white: 48, blue: 36, red: 16 },
        monsters: [
          { name: '祖玛卫士', type: '人形' }, { name: '祖玛弓箭手', type: '人形' },
          { name: '祖玛骷髅', type: '亡灵' }
        ],
        boss: { name: '祖玛教主', type: '恶魔' }
      },
      {
        id: 'chiyue', name: '赤月峡谷', setName: '赤月套', setKey: 'chiyue',
        base: 800, refLevel: 'Lv.11~15', minLevel: 11, refresh: 115,
        mobLevel: [11, 15], expBase: 62,
        weights: { white: 42, blue: 38, red: 20 },
        monsters: [
          { name: '血巨人', type: '恶魔' }, { name: '赤月蜘蛛', type: '恶魔' },
          { name: '暗黑骷髅', type: '亡灵' }
        ],
        boss: { name: '赤月恶魔', type: '恶魔' }
      },
      {
        id: 'cangyue', name: '苍月岛', setName: '战神套', setKey: 'zhanshen',
        base: 1500, refLevel: 'Lv.16~20', minLevel: 16, refresh: 220,
        mobLevel: [16, 20], expBase: 83,
        weights: { white: 36, blue: 39, red: 25 },
        monsters: [
          { name: '月魔蜘蛛', type: '野兽' }, { name: '苍月狼', type: '野兽' },
          { name: '骷髅船长', type: '亡灵' }
        ],
        boss: { name: '苍月岛主', type: '亡灵' }
      },
      {
        id: 'molong', name: '魔龙城', setName: '雷霆套', setKey: 'leiting',
        base: 2800, refLevel: 'Lv.21~25', minLevel: 21, refresh: 410,
        mobLevel: [21, 25], expBase: 108,
        weights: { white: 30, blue: 40, red: 30 },
        monsters: [
          { name: '魔龙力士', type: '恶魔' }, { name: '魔龙战将', type: '恶魔' },
          { name: '魔龙弓箭手', type: '人形' }
        ],
        boss: { name: '魔龙教主', type: '恶魔' }
      },
      {
        id: 'huolong', name: '火龙神殿', setName: '火龙套', setKey: 'huolong',
        base: 5000, refLevel: 'Lv.26~30', minLevel: 26, refresh: 740,
        mobLevel: [26, 30], expBase: 140,
        weights: { white: 25, blue: 40, red: 35 },
        monsters: [
          { name: '火龙卫士', type: '人形' }, { name: '火龙祭司', type: '人形' },
          { name: '火焰魔像', type: '恶魔' }
        ],
        boss: { name: '火龙神', type: '恶魔' }
      }
    ]
  };

  /* ================= 公式区：所有换算只在这里出现 ================= */
  var F = {};

  /* 等级 → 基础三属性 */
  F.baseStats = function (level) {
    var b = CONFIG.LEVEL.BASE;
    var g = CONFIG.LEVEL.GROWTH;
    var n = Math.max(0, level - 1);
    return {
      atk: b.atk + n * g.atk,
      def: b.def + n * g.def,
      hp: b.hp + n * g.hp
    };
  };

  /* 属性 → 战力（玩家与怪物共用；怪物幸运恒为 0） */
  F.powerOf = function (stats) {
    var w = CONFIG.POWER;
    return Math.floor((stats.atk || 0) * w.ATK + (stats.def || 0) * w.DEF
      + (stats.hp || 0) * w.HP + (stats.luck || 0) * (w.LUCK || 0));
  };

  /* 等级 → 升到下一级所需经验（无上限） */
  F.levelExp = function (level) {
    var L = CONFIG.LEVEL;
    return Math.round(L.EXP_BASE + L.EXP_COEF * Math.pow(level, L.EXP_POWER));
  };

  /* 强化等级 → 属性倍率 */
  F.enhanceMult = function (enhance) {
    return 1 + (enhance || 0) * CONFIG.ENHANCE.PER_LEVEL;
  };

  /* 单件装备 → 含强化的三属性 + 幸运（只有项链有幸运，幸运不受强化影响） */
  F.itemStats = function (item) {
    if (!item) return { atk: 0, def: 0, hp: 0, luck: 0 };
    var mult = F.enhanceMult(item.enhance);
    var b = item.base || {};
    return {
      atk: Math.round((b.atk || 0) * mult),
      def: Math.round((b.def || 0) * mult),
      hp: Math.round((b.hp || 0) * mult),
      luck: item.slot === 'neck' ? (b.luck || 0) : 0
    };
  };

  /* 目标战力 → 怪物三属性（攻击/防御/血量按固定占比） */
  F.monsterStats = function (power) {
    var r = CONFIG.MONSTER.STAT_RATIO;
    var min = CONFIG.MONSTER.MIN_STAT;
    return {
      atk: Math.max(min, Math.round(power * r.atk)),
      def: Math.max(min, Math.round(power * r.def)),
      hp: Math.max(min, Math.round(power * r.hp))
    };
  };

  /* 怪物战力 / 我的战力 → 难度档 */
  F.difficulty = function (monsterPower, selfPower) {
    var ratio = selfPower > 0 ? monsterPower / selfPower : 99;
    var list = CONFIG.BATTLE.DIFFICULTY;
    for (var i = 0; i < list.length; i++) {
      if (ratio <= list[i].max) return { key: list[i].key, label: list[i].label };
    }
    var last = list[list.length - 1];
    return { key: last.key, label: last.label };
  };

  /* 幸运上限 = 套装数 × 每套档距（7 套 × 5 = 35），与项链最高幸运一致 */
  F.luckCap = function () {
    return Object.keys(CONFIG.SERIES).length * CONFIG.ITEM.SERIES_LUCK_STEP;
  };

  /* 项链幸运 = 套装次序 × 每套档距 + 品质档位：
   * 新手 1~5、沃玛 6~10、祖玛 11~15、赤月 16~20、战神 21~25、雷霆 26~30、火龙 31~35 */
  F.neckLuck = function (seriesKey, qualityKey) {
    var idx = Object.keys(CONFIG.SERIES).indexOf(seriesKey);
    var q = CONFIG.ITEM.NECK_LUCK[qualityKey] || CONFIG.ITEM.NECK_LUCK.white;
    return (idx < 0 ? 0 : idx) * CONFIG.ITEM.SERIES_LUCK_STEP + q;
  };

  /* 幸运 → 攻击发挥下限：把 85%~100% 的波动区间按满幸运等分，
   * 满幸运(luckCap)达到刀刀上限；幸运只抬下限，不放大攻击数值 */
  F.luckFloor = function (luck) {
    var b = CONFIG.BATTLE;
    var cap = F.luckCap();
    var l = Math.max(0, Math.min(cap, Number(luck) || 0));
    return Math.min(b.ROLL_MAX, b.ROLL_MIN + (b.ROLL_MAX - b.ROLL_MIN) * l / cap);
  };

  /* 每点幸运抬高的下限百分比（用于规则文案） */
  F.luckPerPointPct = function () {
    var b = CONFIG.BATTLE;
    return (b.ROLL_MAX - b.ROLL_MIN) * 100 / F.luckCap();
  };

  /* 攻击 / 防御 / 幸运 → 伤害区间下界（未随机；有效防御按攻击封顶） */
  F.damageBase = function (atk, def, luck) {
    var b = CONFIG.BATTLE;
    var lo = F.luckFloor(luck);
    var effDef = Math.min(def, atk * b.DEF_CAP_RATIO);
    return Math.max(b.MIN_DAMAGE, Math.round(atk * lo - effDef * b.ROLL_MAX));
  };

  /* 攻击 / 防御 / 幸运 → 一次伤害
   * 传奇式：幸运只抬攻击发挥下限，不放大攻击数值；防御单独波动，random 可注入 */
  F.rollDamage = function (atk, def, luck, random) {
    var rnd = random || Math.random;
    var b = CONFIG.BATTLE;
    var lo = F.luckFloor(luck);
    var effDef = Math.min(def, atk * b.DEF_CAP_RATIO);
    var atkRoll = atk * (lo + rnd() * (b.ROLL_MAX - lo));
    var defRoll = effDef * (b.ROLL_MIN + rnd() * (b.ROLL_MAX - b.ROLL_MIN));
    return Math.max(b.MIN_DAMAGE, Math.round(atkRoll - defRoll));
  };

  /* 怪物战力 × 品质倍率 → 掉落预算 */
  F.itemBudget = function (monsterPower, qualityMult) {
    return Math.max(CONFIG.ITEM.BUDGET_MIN, Math.round(monsterPower * CONFIG.ITEM.BUDGET_FACTOR * qualityMult));
  };

  /* 预算 → 部位基础属性；项链额外带幸运，其他部位不掉幸运 */
  F.itemBase = function (budget, slotKey, qualityKey, seriesKey) {
    var mult = CONFIG.ITEM.SLOT_MULT[slotKey] || {};
    var base = { atk: 0, def: 0, hp: 0, luck: 0 };
    Object.keys(mult).forEach(function (k) {
      base[k] = Math.max(1, Math.round(budget * mult[k]));
    });
    if (slotKey === 'neck') {
      base.luck = F.neckLuck(seriesKey, qualityKey);
    }
    return base;
  };

  /* 预算 → 基础售价 */
  F.itemValue = function (budget) {
    return Math.round(budget * CONFIG.ITEM.VALUE_MULT);
  };

  /* 客栈费用 */
  F.restCost = function (level) {
    return CONFIG.REST.BASE + level * CONFIG.REST.PER_LEVEL;
  };

  /* 强化费用 */
  F.enhanceCost = function (enhance) {
    return CONFIG.ENHANCE.COST_BASE + CONFIG.ENHANCE.COST_STEP * (enhance || 0);
  };

  /* 出售价（强化越多卖得越多） */
  F.sellPrice = function (item) {
    var base = item.value || 0;
    return Math.max(1, Math.round(base * (1 + CONFIG.ENHANCE.SELL_BONUS * (item.enhance || 0))));
  };

  /* 击杀经验：地图基础经验 × 等级系数 × 品质系数 */
  F.monsterExp = function (baseExp, monsterLevel, tier) {
    var r = CONFIG.REWARD;
    var levelCoeff = 1 + r.EXP_LEVEL_RATE * Math.max(0, monsterLevel - 1);
    var qualityCoeff = r.EXP_QUALITY[tier] || 1;
    return Math.max(1, Math.round(baseExp * levelCoeff * qualityCoeff));
  };
  F.goldReward = function (monsterPower) {
    return Math.floor(monsterPower * CONFIG.REWARD.GOLD_PER_POWER);
  };
  F.defeatGoldLoss = function (gold) {
    return Math.floor(gold * CONFIG.BATTLE.DEFEAT_GOLD_LOSS);
  };

  /* 进入难度模式（无效 key 回落到 normal） */
  F.difficultyMode = function (key) {
    var list = CONFIG.DIFFICULTY_MODE.MODES;
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    for (var j = 0; j < list.length; j++) if (list[j].key === CONFIG.DIFFICULTY_MODE.DEFAULT) return list[j];
    return list[0];
  };

  /* 地图 × 难度 → 白/蓝/红刷新占比（百分比，已归一化到 100）
   * 基准权重 × 难度倍率 → 钳制非负 → 归一化；用于抽取与 UI 预览，口径完全一致。 */
  F.tierWeights = function (map, modeKey) {
    var base = (map && map.weights) || { white: 100, blue: 0, red: 0 };
    var mult = F.difficultyMode(modeKey).mult;
    var w = {
      white: Math.max(0, (base.white || 0) * mult.white),
      blue: Math.max(0, (base.blue || 0) * mult.blue),
      red: Math.max(0, (base.red || 0) * mult.red)
    };
    var total = w.white + w.blue + w.red;
    if (total <= 0) return { white: 100, blue: 0, red: 0 };
    return {
      white: w.white / total * 100,
      blue: w.blue / total * 100,
      red: w.red / total * 100
    };
  };

  /* 怪物品质抽取（按地图 × 难度的归一化权重） */
  F.rollTier = function (map, modeKey, random) {
    var rnd = random || Math.random;
    var w = F.tierWeights(map, modeKey);
    var r = rnd() * 100;
    if (r < w.white) return 'white';
    if (r < w.white + w.blue) return 'blue';
    return 'red';
  };

  /* 怪物品质 → 装备稀有度抽取 */
  F.rollQuality = function (tierKey, random) {
    var rnd = random || Math.random;
    var w = CONFIG.DROP.QUALITY_WEIGHTS[tierKey];
    var keys = Object.keys(CONFIG.QUALITY);
    var total = 0;
    keys.forEach(function (k) { total += (w[k] || 0); });
    var r = rnd() * total;
    for (var i = 0; i < keys.length; i++) {
      r -= (w[keys[i]] || 0);
      if (r < 0) return keys[i];
    }
    return keys[keys.length - 1];
  };

  /* 当前强化等级 → 下一级成功率（0~1） */
  F.enhanceRate = function (currentLevel) {
    var rates = CONFIG.ENHANCE.RATES;
    if (currentLevel >= CONFIG.ENHANCE.CAP) return 0;
    return rates[currentLevel] || 0;
  };

  /* 怪物品质 → 装备掉落件数 */
  F.rollDropCount = function (tierKey, random) {
    var rnd = random || Math.random;
    var rule = CONFIG.DROP.COUNT[tierKey] || { base: 0 };
    var count = rule.base || 0;
    if (rule.chance && rnd() < rule.chance) count += rule.chanceCount || 0;
    if (rule.extraChance && rnd() < rule.extraChance) count += rule.extraCount || 0;
    return count;
  };

  /* 怪物品质 → 血瓶掉落 */
  F.rollPotionDrops = function (tierKey, random) {
    var rnd = random || Math.random;
    var rules = CONFIG.DROP.POTIONS[tierKey] || {};
    var out = { small: 0, mid: 0, large: 0 };
    Object.keys(rules).forEach(function (key) {
      var rule = rules[key];
      if (rnd() < rule.chance) out[key] += rule.count;
    });
    return out;
  };

  CONFIG.FORMULA = F;
  return CONFIG;
});
