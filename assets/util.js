/* 通用工具：随机、数值清洗、ID、格式化 */
(function (root) {
  'use strict';
  var MIR = root.MIR = root.MIR || {};
  var uidCounter = 0;

  MIR.util = {
    clamp: function (v, min, max) { return Math.max(min, Math.min(max, v)); },
    toInt: function (v, fallback) {
      var n = Number(v);
      return isFinite(n) ? Math.floor(n) : fallback;
    },
    rand: function (min, max) { return min + Math.random() * (max - min); },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    uid: function (prefix) {
      uidCounter += 1;
      return prefix + '_' + Date.now().toString(36) + '_' + uidCounter + '_' + Math.floor(Math.random() * 1e4);
    },
    fmt: function (n) { return Number(n || 0).toLocaleString('en-US'); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
