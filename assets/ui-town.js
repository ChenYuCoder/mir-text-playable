/* 比奇城：药店、铁匠铺、客栈、传送阵 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;
  var fmt = UI.fmt;

  UI.pages.town = function () {
    var state = App.state;
    var stats = window.MIR.stats.totalStats(state);
    var power = window.MIR.stats.playerPower(state);
    var max = stats.hp;
    var restFee = window.MIR.shop.restCost(state);
    var fullHp = state.hp >= max;

    var potionRows = Object.keys(C.POTIONS).map(function (key) {
      var def = C.POTIONS[key];
      var count = state.potions[key];
      var useDisabled = count <= 0 || fullHp;
      return '<div class="potion-row">' +
        '<span class="bottle ' + UI.bottleClass(key) + '"><i></i></span>' +
        '<div class="potion-name"><b>' + def.name + '</b><small>恢复 ' + def.heal + ' 点血量</small></div>' +
        '<span class="potion-price">' + def.price + ' 金币</span>' +
        '<span class="potion-own">拥有 ' + count + '</span>' +
        '<button class="btn small" data-buy="' + key + '">购买</button>' +
        '<button class="btn small ghost" data-use="' + key + '"' + (useDisabled ? ' disabled' : '') + '>使用</button>' +
      '</div>';
    }).join('');

    var smithRows = Object.keys(C.SLOTS).map(function (slot) {
      var item = state.equip[slot];
      var slotDef = C.SLOTS[slot];
      if (!item) {
        return '<div class="smith-row">' +
          '<span class="slot-label">' + slotDef.label + '</span>' +
          '<div class="smith-item"><b>未装备</b><small>去怪物地图爆一件</small></div>' +
          '<span class="smith-cost">—</span>' +
          '<button class="btn small" disabled>强化</button>' +
        '</div>';
      }
      if (slot === 'neck') {
        return '<div class="smith-row smith-neck">' +
          '<span class="slot-label">' + slotDef.label + '</span>' +
          '<div class="smith-item"><b class="q-' + item.quality + '">' + item.name + '</b>' +
            '<small>' + UI.statText(window.MIR.items.itemStats(item)) + ' · 项链不可强化</small></div>' +
          '<span class="smith-cost">仅掉落</span>' +
          '<button class="btn small" disabled>不可强化</button>' +
        '</div>';
      }
      var st = window.MIR.items.itemStats(item);
      var maxed = item.enhance >= C.ENHANCE.CAP;
      var cost = window.MIR.shop.enhanceCost(item);
      var rate = Math.round(window.MIR_CONFIG.FORMULA.enhanceRate(item.enhance) * 100);
      return '<div class="smith-row">' +
        '<span class="slot-label">' + slotDef.label + '</span>' +
        '<div class="smith-item"><b class="q-' + item.quality + '">' + item.name + ' <em>+' + item.enhance + '</em></b>' +
          '<small>' + UI.statText(st) + '</small></div>' +
        '<span class="smith-cost">' + (maxed ? '已满级'
          : '强化 ' + fmt(cost) + ' 金<small>成功率 ' + rate + '% · 失败降至 +' + Math.max(0, item.enhance - 1) + '</small>') + '</span>' +
        '<button class="btn small" data-enhance="' + slot + '"' + (maxed ? ' disabled' : '') + '>强化</button>' +
      '</div>';
    }).join('');

    var selMode = state.difficulty || C.DIFFICULTY_MODE.DEFAULT;
    var modeBtns = C.DIFFICULTY_MODE.MODES.map(function (mode) {
      return '<button class="mode-btn' + (mode.key === selMode ? ' active' : '') + '" data-mode="' + mode.key + '">' +
        '<b>' + mode.label + '</b><small>' + mode.tag + '</small></button>';
    }).join('');

    var portalRows = C.MAPS.map(function (m) {
      var diff = window.MIR.maps.difficulty(m.base, power);
      var current = m.id === state.mapId;
      var recommend = window.MIR.maps.recommendPowerOf(m);
      return '<button class="portal-row' + (current ? ' current' : '') +
          '" data-travel="' + m.id + '">' +
        '<b>' + m.name + '</b>' +
        '<small>' + m.setName + ' · 推荐战力 ' + recommend + ' · 适合 ' + m.refLevel + '</small>' +
        '<span class="portal-tiers">' + UI.tierPills(m, selMode) + '</span>' +
        '<span class="portal-cost">进入/刷新 ' + m.refresh + ' 金</span>' +
        '<em class="diff ' + diff.key + '">' + diff.label + (current ? ' · 当前' : '') + '</em>' +
      '</button>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h2 class="page-title">比奇城</h2>' +
          '<p class="page-sub">唯一的城镇。客栈、药店、铁匠铺与传送阵都在这里，出城即荒野。</p></div>' +
        '<div class="chips">' +
          '<span class="chip">血量 ' + fmt(state.hp) + ' / ' + fmt(max) + '</span>' +
          '<span class="chip">金币 ' + fmt(state.gold) + '</span>' +
          '<span class="chip">背包 ' + state.bag.length + ' / ' + C.BAG_CAP + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="town-grid">' +
        '<article class="panel inn">' +
          '<header class="panel-head"><h3>客栈</h3><span>火塘正旺</span></header>' +
          '<div class="inn-body">' +
            '<p class="scene-text">「客官，楼上雅间还空着，歇一晚再上路吧。」</p>' +
            '<div class="inn-fee"><span>住店费用</span><b>' + restFee + '</b><span>金币</span><small>（'
              + C.REST.BASE + ' + 等级×' + C.REST.PER_LEVEL + '）</small></div>' +
            '<button class="btn wide" data-rest' + (fullHp ? ' disabled' : '') + '>' + (fullHp ? '血量已满' : '休息回满') + '</button>' +
          '</div>' +
        '</article>' +
        '<article class="panel pharmacy">' +
          '<header class="panel-head"><h3>药店</h3><span>金创药 · 即时回血，满血不可使用</span></header>' +
          potionRows +
          '<p class="panel-foot">购买后立刻到账；血量低于 ' + Math.round(C.UI.HP_LOW_RATIO * 100) + '% 时建议先补给再出城。</p>' +
        '</article>' +
        '<article class="panel smith">' +
          '<header class="panel-head"><h3>铁匠铺</h3><span>每级 +' + Math.round(C.ENHANCE.PER_LEVEL * 100)
            + '% 属性 · 上限 +' + C.ENHANCE.CAP + ' · 失败降 1 级</span></header>' +
          smithRows +
          '<p class="panel-foot">强化费用 = ' + C.ENHANCE.COST_BASE + ' + ' + C.ENHANCE.COST_STEP
            + '×当前强化等级；失败金币照扣、装备不碎、强化等级 -1（最低 +0）；项链不可强化。</p>' +
        '</article>' +
        '<article class="panel portal">' +
          '<header class="panel-head"><h3>传送阵</h3><span>' + C.MAPS.length + ' 张野外地图 · '
            + C.MAPS.length + ' 套装备 · 无等级限制 · 进入与刷新同价</span></header>' +
          '<div class="mode-bar"><span class="mode-bar-label">进入难度</span>' +
            '<div class="mode-switch">' + modeBtns + '</div>' +
            '<span class="mode-bar-tip">白/蓝/红为所选难度下的刷新占比；稀有怪战力、经验与掉落更高，越难越险也越肥</span></div>' +
          '<div class="portal-grid">' + portalRows + '</div>' +
        '</article>' +
      '</div>';
  };
})();
