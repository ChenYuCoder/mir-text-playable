/* UI 动作：购买、用药、住店、强化、批量出售、传送、刷新、挑战、装备弹窗操作 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var fmt = UI.fmt;

  function findBagItem(id) {
    var bag = App.state.bag;
    for (var i = 0; i < bag.length; i++) if (bag[i].id === id) return bag[i];
    return null;
  }

  function openItemModal(item, source) {
    App.modalCtx = { item: item, source: source };
    UI.modal.render();
    UI.el.layer.hidden = false;
  }

  function closeModal() {
    UI.el.layer.hidden = true;
    App.modalCtx = null;
  }

  function doBuy(key) {
    var res = window.MIR.shop.buyPotion(App.state, key);
    if (!res.ok) {
      UI.toast(res.reason === 'gold' ? '金币不足' : '无法购买');
      return;
    }
    UI.afterChange('购买 ' + res.def.name + ' ×1（-' + res.def.price + ' 金币）');
  }

  function doUse(key) {
    var res = window.MIR.shop.usePotion(App.state, key);
    if (!res.ok) {
      UI.toast(res.reason === 'full' ? '血量已满' : res.reason === 'none' ? '该血瓶数量不足' : '无法使用');
      return;
    }
    UI.afterChange('恢复 ' + res.healed + ' 点血量');
  }

  function doRest() {
    var res = window.MIR.shop.rest(App.state);
    if (!res.ok) {
      UI.toast(res.reason === 'full' ? '血量已满，无需休息' : '金币不足，住店需要 ' + res.cost + ' 金币');
      return;
    }
    UI.afterChange('休息完毕，血量回满（-' + res.cost + ' 金币）');
  }

  function doEnhance(slot) {
    var res = window.MIR.shop.enhanceEquipped(App.state, slot);
    if (!res.ok) {
      UI.toast(res.reason === 'empty' ? '该部位还没有装备'
        : res.reason === 'neck' ? '项链不可强化'
        : res.reason === 'cap' ? '已达强化上限'
        : '金币不足，需要 ' + res.cost + ' 金币');
      return;
    }
    var msg = res.success
      ? '强化成功：' + res.item.name + ' +' + res.after + '（-' + res.cost + ' 金币，成功率 ' + Math.round(res.rate * 100) + '%）'
      : '强化失败：' + res.item.name + ' 降至 +' + res.after + '（-' + res.cost + ' 金币，装备未碎）';
    UI.afterChange(msg);
    UI.toast(msg, res.success ? 'ok' : 'fail');
    if (window.FX) {
      if (res.success) window.FX.enhanceSuccess(); else window.FX.enhanceFail();
    }
    var panel = document.querySelector('.panel.smith');
    if (panel) {
      panel.classList.add(res.success ? 'forge-ok' : 'forge-fail');
      setTimeout(function () { panel.classList.remove('forge-ok', 'forge-fail'); }, 650);
    }
  }

  function doBulkSell() {
    var items = window.MIR.items.worseItems(App.state);
    if (!items.length) {
      UI.toast('背包里没有弱于当前装备的道具');
      return;
    }
    var total = items.reduce(function (sum, item) { return sum + window.MIR.items.sellPrice(item); }, 0);
    UI.confirm.open({
      text: '将出售 ' + items.length + ' 件弱于当前装备的背包装备，共可得 ' + fmt(total) + ' 金币。',
      okText: '确认出售',
      onOk: function () {
        var res = window.MIR.items.bulkSellWorse(App.state);
        if (!res.ok) { UI.toast('没有可出售的道具'); return; }
        UI.afterChange('已批量出售 ' + res.count + ' 件，+' + fmt(res.total) + ' 金币');
      }
    });
  }

  function doSetMode(modeKey) {
    var mode = window.MIR_CONFIG.FORMULA.difficultyMode(modeKey);
    App.state.difficulty = mode.key;
    UI.save();
    UI.render();
    UI.toast('进入难度：' + mode.label + '（下次进入/刷新怪单生效）');
  }

  function doTravel(mapId) {
    var res = window.MIR.maps.travelTo(App.state, mapId, App.state.difficulty);
    if (!res.ok) {
      UI.toast(res.reason === 'gold'
        ? '金币不足，进入该地图需要 ' + res.cost + ' 金币' : '无法前往该地图');
      return;
    }
    App.result = null;
    App.inField = true;
    App.page = 'map';
    UI.save();
    UI.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    UI.toast('已抵达 ' + res.map.name + ' · ' + UI.modeLabel(res.mode) + '难度（-' + res.cost + ' 金币）');
  }

  function doRefresh() {
    var res = window.MIR.maps.refreshMonsters(App.state);
    if (!res.ok) {
      UI.toast('金币不足，刷新需要 ' + res.cost + ' 金币');
      return;
    }
    App.result = null;
    UI.afterChange('怪物已刷新（-' + res.cost + ' 金币）');
  }

  function doSetModeAndRefresh(modeKey) {
    var mode = window.MIR_CONFIG.FORMULA.difficultyMode(modeKey);
    if (App.state.difficulty === mode.key) {
      UI.toast('当前已是' + mode.label + '难度');
      return;
    }
    var prev = App.state.difficulty;
    App.state.difficulty = mode.key;
    var res = window.MIR.maps.refreshMonsters(App.state);
    if (!res.ok) {
      App.state.difficulty = prev; // 金币不足：怪单没换成新难度，难度也回滚，避免显示与怪单不一致
      UI.toast('金币不足，按新难度刷新需要 ' + res.cost + ' 金币');
      return;
    }
    App.result = null;
    UI.afterChange('已切换为' + mode.label + '难度并按新概率刷新怪物（-' + res.cost + ' 金币）');
  }

  function doChallenge(monsterId) {
    var monster = window.MIR.maps.findMonster(App.state, monsterId);
    if (!monster) { UI.toast('该怪物已消失，请刷新怪单'); return; }
    App.inField = true;
    App.result = window.MIR.battle.fight(App.state, monster);
    App.page = 'battle';
    UI.save();
    UI.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.FX.playBattle(App.result, UI.qs('.battle-page'), document.getElementById('battleFx'));
  }

  function equipDrop(itemId) {
    var res = window.MIR.items.equipItem(App.state, itemId);
    if (!res.ok) {
      UI.toast(res.reason === 'missing' ? '该装备已不在背包' : '无法穿戴该装备');
      return;
    }
    UI.save();
    UI.render();
    window.FX.coin();
    UI.toast('已穿戴 ' + res.item.name + (res.replaced ? '，换下 ' + res.replaced.name : '') + '，战力 ' + window.MIR.stats.playerPower(App.state));
  }

  function modalAction(action) {
    if (!App.modalCtx) return;
    var item = App.modalCtx.item;
    if (action === 'equip') {
      var res = window.MIR.items.equipItem(App.state, item.id);
      if (!res.ok) { UI.toast('背包状态异常'); return; }
      closeModal();
      UI.afterChange('已装备 ' + res.item.name);
    } else if (action === 'sell') {
      var sold = window.MIR.items.sellItem(App.state, item.id);
      if (!sold.ok) { UI.toast('该道具已不存在'); return; }
      closeModal();
      UI.afterChange('出售 ' + sold.item.name + '，+' + fmt(sold.price) + ' 金币');
    } else if (action === 'unequip') {
      var off = window.MIR.items.unequipSlot(App.state, item.slot);
      if (!off.ok) { UI.toast(off.reason === 'bagfull' ? '背包已满，无法卸下' : '无法卸下'); return; }
      closeModal();
      UI.afterChange('已卸下 ' + off.item.name);
    }
  }

  function resetGame() {
    if (!window.confirm('确定重置进度？等级、装备、背包、金币与地图进度都会清空，且无法找回。')) return;
    var fresh = window.MIR.state.createPlayer();
    fresh.name = App.state.name;
    fresh.prefs = App.state.prefs || { theme: 'immersive', sound: 'on' };
    App.state = fresh;
    App.result = null;
    App.inField = false;
    App.page = 'home';
    UI.afterChange('进度已重置，角色回到 Lv.1');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function logout() {
    if (!window.confirm('确定退出登录？进度已保存在云端，下次登录可继续。')) return;
    window.MIR.api.logout().finally(function () {
      location.reload();
    });
  }

  UI.actions = {
    findBagItem: findBagItem,
    openItemModal: openItemModal,
    closeModal: closeModal,
    buy: doBuy,
    use: doUse,
    rest: doRest,
    enhance: doEnhance,
    bulkSell: doBulkSell,
    setMode: doSetMode,
    setModeAndRefresh: doSetModeAndRefresh,
    travel: doTravel,
    refresh: doRefresh,
    challenge: doChallenge,
    equipDrop: equipDrop,
    modal: modalAction,
    reset: resetGame,
    logout: logout
  };
})();
