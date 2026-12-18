/* 事件绑定与启动 */
(function () {
  'use strict';
  var UI = window.UI;
  var A = UI.actions;

  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t.closest('button');
    if (btn && !btn.disabled) window.FX.click();

    if (UI.authPrompt && UI.authPrompt.isOpen()) {
      var tabBtn = t.closest('[data-auth-tab]');
      if (tabBtn) { UI.authPrompt.setMode(tabBtn.dataset.authTab); return; }
      if (t.closest('#authSubmit')) UI.authPrompt.submit();
      return;
    }

    if (UI.confirm.isOpen()) {
      if (t.closest('[data-confirm-ok]')) { UI.confirm.accept(); return; }
      if (t.closest('[data-confirm-cancel]') || t === UI.el.confirmLayer) { UI.confirm.close(); return; }
      return;
    }

    var themeBtn = t.closest('[data-theme]');
    if (themeBtn) { UI.applyTheme(themeBtn.dataset.theme); return; }

    if (t.closest('#soundBtn')) {
      window.FX.toggle();
      UI.updateSoundBtn();
      if (UI.App.state && !UI.App.awaitName) {
        if (!UI.App.state.prefs) UI.App.state.prefs = {};
        UI.App.state.prefs.sound = window.FX.isEnabled() ? 'on' : 'off';
        UI.save(true);
      }
      return;
    }

    if (t.closest('#rankBtn')) { UI.setPage('rank'); return; }
    if (t.closest('#logoutBtn')) { A.logout(); return; }
    if (t.closest('#resetBtn')) { A.reset(); return; }

    if (t.closest('[data-close-modal]')) { A.closeModal(); return; }
    if (t === UI.el.layer) { A.closeModal(); return; }

    if (t.closest('[data-return-town]')) { UI.returnTown(); return; }

    var goBtn = t.closest('[data-go]');
    if (goBtn) { UI.setPage(goBtn.dataset.go); return; }

    var rankTab = t.closest('[data-rank-tab]');
    if (rankTab) { if (UI.rankPage) UI.rankPage.switchTab(rankTab.dataset.rankTab); return; }

    var buyBtn = t.closest('[data-buy]');
    if (buyBtn) { A.buy(buyBtn.dataset.buy); return; }

    var useBtn = t.closest('[data-use]');
    if (useBtn) { A.use(useBtn.dataset.use); return; }

    if (t.closest('[data-rest]')) { A.rest(); return; }

    var enhanceBtn = t.closest('[data-enhance]');
    if (enhanceBtn) { A.enhance(enhanceBtn.dataset.enhance); return; }

    if (t.closest('[data-bulk-sell]')) { A.bulkSell(); return; }

    var modeBtn = t.closest('[data-mode]');
    if (modeBtn) { A.setMode(modeBtn.dataset.mode); return; }

    var modeRefreshBtn = t.closest('[data-mode-refresh]');
    if (modeRefreshBtn) { A.setModeAndRefresh(modeRefreshBtn.dataset.modeRefresh); return; }

    var travelBtn = t.closest('[data-travel]');
    if (travelBtn) { A.travel(travelBtn.dataset.travel); return; }

    if (t.closest('[data-refresh]')) { A.refresh(); return; }

    var challengeBtn = t.closest('[data-challenge]');
    if (challengeBtn) { A.challenge(challengeBtn.dataset.challenge); return; }

    var retryBtn = t.closest('[data-rechallenge]');
    if (retryBtn) { A.challenge(retryBtn.dataset.rechallenge); return; }

    var wearBtn = t.closest('[data-equip-drop]');
    if (wearBtn) { A.equipDrop(wearBtn.dataset.equipDrop); return; }

    var bagItem = t.closest('[data-bag-item]');
    if (bagItem) {
      var item = A.findBagItem(bagItem.dataset.bagItem);
      if (item) A.openItemModal(item, 'bag');
      return;
    }

    var slotItem = t.closest('[data-slot]');
    if (slotItem) {
      var equipped = UI.App.state.equip[slotItem.dataset.slot];
      if (equipped) A.openItemModal(equipped, 'equip');
      return;
    }

    var modalBtn = t.closest('[data-modal-action]');
    if (modalBtn) { A.modal(modalBtn.dataset.modalAction); return; }
  });

  document.addEventListener('keydown', function (e) {
    if (UI.authPrompt && UI.authPrompt.isOpen()) {
      if (e.key === 'Enter') UI.authPrompt.submit();
      return;
    }
    if (e.key !== 'Escape') return;
    if (UI.confirm.isOpen()) { UI.confirm.close(); return; }
    if (!UI.el.layer.hidden) A.closeModal();
  });

  UI.boot();
})();
