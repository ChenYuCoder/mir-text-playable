/* 战斗结算页：独立页面展示胜负、掉落与战报 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;
  var fmt = UI.fmt;

  UI.pages.battle = function () {
    var state = App.state;
    var result = App.result;
    if (!result) {
      return '<div class="empty-state tall"><b>暂无战报</b>' +
        '<p>去怪物地图挑一只怪，战斗结果会显示在这里。</p>' +
        '<button class="btn primary" data-go="map">前往怪物地图</button></div>';
    }

    var stats = window.MIR.stats.totalStats(state);
    var max = stats.hp;
    var lose = !result.win && !result.retreat;
    var title = result.win ? '胜 利' : (result.retreat ? '撤 退' : '败 北');
    var titleClass = result.win ? 'win' : (result.retreat ? 'retreat' : 'lose');
    var loss = Math.max(0, result.hpBefore - state.hp);
    var hpPct = max > 0 ? Math.min(100, Math.max(0, state.hp / max * 100)) : 0;
    var monster = result.monster;
    var sub = result.win
      ? '击杀 ' + monster.name + '（Lv.' + monster.level + ' · 战力 ' + fmt(monster.power) + '）· 共 ' + result.rounds + ' 回合 · 玩家先手'
      : (result.retreat
        ? '与 ' + monster.name + '（Lv.' + monster.level + ' · 战力 ' + fmt(monster.power) + '）周旋 ' + result.rounds + ' 回合后撤退'
        : '败给 ' + monster.name + '（Lv.' + monster.level + ' · 战力 ' + fmt(monster.power) + '）· 共 ' + result.rounds + ' 回合');

    var levelBanner = result.levelUps > 0
      ? '<div class="levelup-banner">等级提升：Lv.' + result.levelFrom + ' → Lv.' + result.levelTo + '，属性成长且血量已回满</div>'
      : '';

    var info = window.MIR.stats.expInfo(state);
    var expPct = Math.min(100, info.current / info.needed * 100);
    var expSmall = result.levelUps > 1
      ? '连升 ' + result.levelUps + ' 级'
      : result.levelUps === 1
        ? '升级 Lv.' + result.levelFrom + ' → Lv.' + result.levelTo
        : '经验 ' + info.current + ' / ' + info.needed;

    var goldValue = result.win ? '+' + fmt(result.goldGain) : (lose ? '-' + fmt(result.goldLost) : '0');
    var goldLabel = lose ? '损失金币' : '获得金币';
    var goldSmall = lose ? '失败惩罚 ' + Math.round(C.BATTLE.DEFEAT_GOLD_LOSS * 100) + '%' : '当前 ' + fmt(state.gold);

    var rack = Object.keys(C.POTIONS).map(function (key) {
      var def = C.POTIONS[key];
      var count = state.potions[key];
      var disabled = count <= 0 || state.hp >= max;
      return '<div class="rack-item' + (count <= 0 ? ' off' : '') + '">' +
        '<span class="bottle ' + UI.bottleClass(key) + '"><i></i></span>' +
        '<div><b>' + def.name + ' ×' + count + '</b><small>+' + def.heal + ' 血量</small></div>' +
        '<button class="btn small primary" data-use="' + key + '"' + (disabled ? ' disabled' : '') + '>使用</button>' +
      '</div>';
    }).join('');

    var itemCards = result.items.map(function (item) {
      var st = window.MIR.items.itemStats(item);
      var cmp = window.MIR.items.bagCompare(state, item);
      var badge = cmp.better ? '<span class="better-tag">↑ 更强</span>' : '';
      var wear = cmp.better
        ? '<button class="btn small primary" data-equip-drop="' + item.id + '">穿戴</button>' : '';
      var tip = item.slotLabel + ' · 战力 ' + cmp.power + (cmp.hasEquipped ? ' / 当前 ' + cmp.equippedPower : '');
      return '<div class="drop-card bq-' + item.quality + '" data-bag-item="' + item.id + '" title="' + tip + '">' +
        '<b class="q-' + item.quality + '">' + item.name + '</b>' +
        '<small>' + item.slotLabel + ' · ' + item.type + '</small>' +
        '<span class="drop-stat">' + UI.statText(st) + '</span>' +
        '<div class="drop-foot">' +
          '<span class="drop-power">战力 +' + window.MIR.items.itemPower(item) + '</span>' +
          wear +
        '</div>' +
        badge +
      '</div>';
    }).join('');

    var lostNote = result.lostItems > 0
      ? '<p class="drop-lost">背包已满，' + result.lostItems + ' 件装备未拾取。</p>' : '';

    var potionDrops = [];
    Object.keys(result.potions).forEach(function (k) {
      if (result.potions[k] > 0) potionDrops.push(C.POTIONS[k].name + ' ×' + result.potions[k]);
    });

    var dropsHtml;
    if (result.win) {
      dropsHtml = itemCards || '<p class="drop-empty">本次没有装备掉落。</p>';
      dropsHtml += '<div class="drop-bottle"><span class="bottle small"><i></i></span>' +
        '<div><b>血瓶掉落</b><small>' + (potionDrops.length ? potionDrops.join('，') : '无') + '</small></div></div>' +
        lostNote;
    } else {
      dropsHtml = '<p class="drop-empty">' + (lose ? '战败无掉落，怪物保留在原地图。' : '撤退无掉落，怪物保留在原地图。') + '</p>';
    }

    var logRows = result.logs.map(function (l) {
      var text = '第 ' + l.round + ' 回合 · 你造成 ' + l.playerDamage + ' 伤害，' + monster.name + '剩余 ' + fmt(l.monsterHp);
      if (l.monsterDamage > 0) {
        text += '；' + monster.name + '反击 ' + l.monsterDamage + '，你剩余 ' + fmt(l.playerHp);
      } else {
        text += '；' + monster.name + '倒下';
      }
      return '<li class="' + (l.round === result.logs.length ? 'final' : '') + '">' + text + '</li>';
    }).join('');

    var actions;
    if (result.win) {
      actions = '<button class="btn primary" data-go="map">继续寻怪</button>' +
        '<button class="btn" data-go="player">查看角色</button>' +
        '<button class="btn" data-return-town>返回比奇城</button>';
    } else {
      var canRetry = !!window.MIR.maps.findMonster(state, result.monster.id);
      actions = (canRetry ? '<button class="btn primary" data-rechallenge="' + result.monster.id + '">再次挑战</button>' : '') +
        '<button class="btn" data-return-town>返回比奇城补给</button>' +
        '<button class="btn" data-go="map">返回地图</button>';
    }

    return '<div class="battle-page">' +
      '<div class="result-banner">' +
        '<div class="result-title ' + titleClass + '">' + title + '</div>' +
        '<p class="result-sub">' + sub + '</p>' +
      '</div>' +
      levelBanner +
      '<div class="stat-grid">' +
        '<div class="stat-card dmg"><span>损失血量</span><b>' + fmt(loss) + '</b></div>' +
        '<div class="stat-card hp-left"><span>剩余血量</span><b>' + fmt(state.hp) + '<span class="unit"> / ' + fmt(max) + '</span></b>' +
          '<div class="stat-bar hp-bar"><i style="width:' + hpPct.toFixed(1) + '%"></i></div>' +
          '<small>' + (state.hp < max * C.UI.HP_LOW_RATIO ? '已进入重伤线，建议喝药' : '状态尚可') + '</small></div>' +
        '<div class="stat-card exp"><span>获得经验</span><b>+' + fmt(result.expGain) + '</b>' +
          '<div class="stat-bar exp-bar"><i style="width:' + expPct.toFixed(1) + '%"></i></div>' +
          '<small>' + expSmall + '</small></div>' +
        '<div class="stat-card gold"><span>' + goldLabel + '</span><b>' + goldValue + '</b><small>' + goldSmall + '</small></div>' +
      '</div>' +
      '<div class="panel potion-rack">' +
        '<header class="panel-head"><h3>血瓶补给</h3><span>结算页直接喝药，血量与战报实时刷新</span></header>' +
        '<div class="rack-grid">' + rack + '</div>' +
      '</div>' +
      '<div class="drop-row">' +
        '<div class="panel drop-panel">' +
          '<header class="panel-head"><h3>掉落</h3><span>' + (result.win ? '比身上同部位更好的装备可直接穿戴' : '无掉落') + '</span></header>' +
          '<div class="drop-grid">' + dropsHtml + '</div>' +
        '</div>' +
        '<div class="panel log-panel">' +
          '<header class="panel-head"><h3>战斗日志</h3><span>' + result.rounds + ' 回合</span></header>' +
          '<ol class="battle-log">' + logRows + '</ol>' +
        '</div>' +
      '</div>' +
      '<div class="battle-actions">' + actions + '</div>' +
      '<p class="footnote">失败时血量固定保留 ' + C.BATTLE.DEFEAT_KEEP_HP + ' 点、损失 '
        + Math.round(C.BATTLE.DEFEAT_GOLD_LOSS * 100) + '% 金币且无掉落；' + C.BATTLE.MAX_ROUNDS
        + ' 回合未分胜负判撤退。结算后可直接继续挑战下一只。</p>' +
      '<div class="fx-layer" id="battleFx"></div>' +
    '</div>';
  };
})();
