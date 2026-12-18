/* 角色页：属性、装备、背包、规则速查 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;
  var fmt = UI.fmt;

  UI.pages.player = function () {
    var state = App.state;
    var stats = window.MIR.stats.totalStats(state);
    var base = C.FORMULA.baseStats(state.level);
    var power = window.MIR.stats.playerPower(state);
    var info = window.MIR.stats.expInfo(state);
    var expPct = Math.min(100, info.current / info.needed * 100);

    var equipRows = Object.keys(C.SLOTS).map(function (slot) {
      var item = state.equip[slot];
      var slotDef = C.SLOTS[slot];
      if (!item) {
        return '<div class="equip-slot empty-equip">' +
          '<span class="slot-label">' + slotDef.label + '</span>' +
          '<span class="equip-main"><b>未装备</b><small>' + slotDef.type + '</small></span>' +
          '<span class="equip-stat">—</span><span class="equip-power">—</span>' +
        '</div>';
      }
      var st = window.MIR.items.itemStats(item);
      return '<button class="equip-slot bq-' + item.quality + '" data-slot="' + slot + '">' +
        '<span class="slot-label">' + slotDef.label + '</span>' +
        '<span class="equip-main"><b class="q-' + item.quality + '">' + item.name
          + (slot === 'neck' ? '' : ' <em>+' + item.enhance + '</em>') + '</b>' +
          '<small>' + slotDef.type + ' · ' + item.seriesName + '</small></span>' +
        '<span class="equip-stat">' + UI.statText(st) + '</span>' +
        '<span class="equip-power">战力 +' + window.MIR.items.itemPower(item) + '</span>' +
      '</button>';
    }).join('');

    var bagView = state.bag.slice().sort(function (a, b) {
      var ca = window.MIR.items.bagCompare(state, a);
      var cb = window.MIR.items.bagCompare(state, b);
      if (ca.better !== cb.better) return ca.better ? -1 : 1;
      return cb.power - ca.power;
    });

    var cells = bagView.map(function (item) {
      var cmp = window.MIR.items.bagCompare(state, item);
      var badge = cmp.better
        ? '<span class="better-tag" title="比当前 ' + item.slotLabel + ' 战力高 ' + cmp.diff + '">↑ 更强</span>'
        : '';
      return '<button class="bag-slot bq-' + item.quality + '" data-bag-item="' + item.id + '" title="' +
        item.slotLabel + ' · 战力 ' + cmp.power + (cmp.hasEquipped ? ' / 当前 ' + cmp.equippedPower : '') + '">' +
        '<b class="q-' + item.quality + '">' + item.name + '</b>' +
        '<small>' + item.slotLabel + ' · 战力 ' + cmp.power + (item.enhance ? ' +' + item.enhance : '') + '</small>' +
        badge +
      '</button>';
    }).join('');

    var emptyCount = Math.max(0, C.BAG_CAP - state.bag.length);
    for (var i = 0; i < emptyCount; i++) cells += '<div class="bag-slot empty"></div>';

    var quickPotions = Object.keys(C.POTIONS).map(function (key) {
      var def = C.POTIONS[key];
      var count = state.potions[key];
      var disabled = count <= 0 || state.hp >= stats.hp;
      return '<button class="btn small" data-use="' + key + '"' + (disabled ? ' disabled' : '') + '>' + def.name + ' ×' + count + '</button>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h2 class="page-title">角色 · ' + state.name + '</h2>' +
          '<p class="page-sub">战士单职业 · 无技能 · 武器攻击 / 衣服防御 / 头盔血量 / 项链幸运。</p></div>' +
        '<div class="chips">' +
          '<span class="chip">金币 ' + fmt(state.gold) + '</span>' +
          '<span class="chip">血瓶 ' + state.potions.small + ' / ' + state.potions.mid + ' / ' + state.potions.large + '</span>' +
          '<span class="chip">背包 ' + state.bag.length + ' / ' + C.BAG_CAP + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="player-grid">' +
        '<article class="panel attr-panel">' +
          '<div class="level-row">' +
            '<span class="lv-badge">Lv.' + state.level + '</span>' +
            '<div class="exp">' +
              '<div class="exp-label"><span>经验</span><b>' + info.current + ' / ' + info.needed + '</b></div>' +
              '<div class="expbar"><i style="width:' + expPct.toFixed(1) + '%"></i></div>' +
            '</div>' +
          '</div>' +
          '<div class="power-block"><span>战斗力</span><b>' + fmt(power) + '</b><small>' + UI.powerFormulaText() + '</small></div>' +
          '<div class="attr-rows">' +
            '<div><span>攻击</span><b>' + fmt(stats.atk) + '</b><small>' + base.atk + ' + ' + (stats.atk - base.atk) + '</small></div>' +
            '<div><span>防御</span><b>' + fmt(stats.def) + '</b><small>' + base.def + ' + ' + (stats.def - base.def) + '</small></div>' +
            '<div><span>血量上限</span><b>' + fmt(stats.hp) + '</b><small>' + base.hp + ' + ' + (stats.hp - base.hp) + '</small></div>' +
            '<div><span>幸运</span><b>' + fmt(stats.luck || 0) + '</b><small>仅项链 · 每点抬攻击下限约 '
              + C.FORMULA.luckPerPointPct().toFixed(2) + '%（满 ' + C.FORMULA.luckCap() + ' 刀刀上限）</small></div>' +
          '</div>' +
          '<div class="potion-quick"><span>快捷用药</span>' + quickPotions + '</div>' +
          '<p class="panel-foot">装备加成已计入三属性，换装后战力立即重算；血瓶不占背包格。</p>' +
        '</article>' +
        '<article class="panel equip-panel">' +
          '<header class="panel-head"><h3>装备</h3><span>武器 / 衣服 / 头盔 / 项链 · 点击查看详情</span></header>' +
          '<div class="equip-list">' + equipRows + '</div>' +
        '</article>' +
        '<article class="panel bag-panel">' +
          '<header class="panel-head"><h3>背包</h3><span>' + state.bag.length + ' / ' + C.BAG_CAP + ' 格 · 更强的道具会排在前面并带标记</span></header>' +
          '<div class="bag-tools">' +
            '<button class="btn small" data-bulk-sell>一键出售弱于装备的道具</button>' +
            '<span>只卖同部位战力低于已装备的物品；强化每 +1，售价 +' + Math.round(C.ENHANCE.SELL_BONUS * 100) + '%</span>' +
          '</div>' +
          '<div class="bag-grid">' + cells + '</div>' +
        '</article>' +
      '</div>';
  };
})();
