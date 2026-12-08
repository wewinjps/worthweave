/* SY-UI — shared settings sheet, auto language, sound (five apps) */
(function () {
  "use strict";
  var CFG = window.SYUI_CFG || {};
  var LANGS = CFG.langs || ["ko", "en", "ja", "zh", "es"];
  var NAMES = {
    ko: ["한국어", "KR"], en: ["English", "EN"], ja: ["日本語", "JP"],
    zh: ["中文", "ZH"], es: ["Español", "ES"]
  };
  var L = {
    title: ["설정", "Settings", "設定", "设置", "Ajustes"],
    lang: ["언어", "Language", "言語", "语言", "Idioma"],
    langNote: ["기기의 언어로 자동 시작합니다", "Starts in your device language", "端末の言語で自動的に始まります", "按设备语言自动开始", "Se inicia en el idioma de tu dispositivo"],
    sound: ["알림 소리", "Notification sound", "通知音", "提示音", "Sonido de aviso"],
    soundD: ["작은 소리로 응답합니다", "A soft chime answers", "小さな音で応えます", "以轻声回应", "Un tono suave responde"],
    saved: ["변경 내용은 이 기기에만 저장됩니다", "Saved on this device only", "この端末にのみ保存されます", "仅保存在本机", "Solo en este dispositivo"],
    close: ["닫기", "Close", "閉じる", "关闭", "Cerrar"]
  };
  var APP = CFG.app || "app";
  var KEY_MANUAL = "syui." + APP + ".manual";
  var KEY_AUTO = "syui." + APP + ".auto";
  var lang = "ko", sheet = null, gear = null;

  function idx(l) { var i = LANGS.indexOf(l); return i < 0 ? 0 : i; }
  function t(row, l) { return row[idx(l || lang)]; }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function ss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function detect() {
    var list = [];
    try { if (navigator.languages) list = Array.prototype.slice.call(navigator.languages); } catch (e) {}
    if (!list.length && navigator.language) list = [navigator.language];
    for (var i = 0; i < list.length; i++) {
      var v = String(list[i] || "").toLowerCase();
      if (v.indexOf("ko") === 0) return "ko";
      if (v.indexOf("ja") === 0) return "ja";
      if (v.indexOf("zh") === 0) return "zh";
      if (v.indexOf("es") === 0) return "es";
      if (v.indexOf("en") === 0) return "en";
    }
    return "en";
  }

  /* ---------- text dictionary mode ---------- */
  var orig = null;
  if (window.WeakMap) orig = new WeakMap();
  var applying = false, obsTimer = null;
  function dict() { return window.SYUI_DICT || {}; }
  function trText(s, l) {
    var d = dict();
    if (!d[s]) return null;
    var row = d[s];
    var i = idx(l) - 1;
    return i >= 0 ? (row[i] != null ? row[i] : row[0]) : null;
  }
  function eachTextNode(fn) {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        var tag = p.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "TEXTAREA" || tag === "OPTION") return NodeFilter.FILTER_REJECT;
        if (p.closest("#syuiSheet,#syuiGear")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n; while ((n = w.nextNode())) fn(n);
  }
  function applyText(l) {
    if (applying) return;
    applying = true;
    try {
      eachTextNode(function (n) {
        var raw = n.nodeValue;
        if (!raw) return;
        var s = raw.trim();
        if (!s) return;
        if (l === "ko") {
          var o = orig && orig.get(n);
          if (o != null && raw !== o) n.nodeValue = raw.replace(s, o);
          return;
        }
        var key = (orig && orig.get(n)) || s;
        var r = trText(key, l);
        if (r == null) return;
        if (orig && !orig.has(n)) orig.set(n, key);
        if (raw !== raw.replace(s, r)) n.nodeValue = raw.replace(s, r);
      });
      // placeholders / labels / titles
      Array.prototype.forEach.call(document.querySelectorAll("[placeholder],[aria-label],[title],[alt]"), function (el) {
        if (el.closest("#syuiSheet,#syuiGear")) return;
        ["placeholder", "aria-label", "title", "alt"].forEach(function (a) {
          if (!el.hasAttribute(a)) return;
          var cur = el.getAttribute(a), s = String(cur).trim();
          if (!s) return;
          var dk = "data-syui-" + a;
          if (l === "ko") {
            if (el.hasAttribute(dk)) el.setAttribute(a, el.getAttribute(dk));
            return;
          }
          var base = el.hasAttribute(dk) ? el.getAttribute(dk) : cur;
          var r = trText(String(base).trim(), l);
          if (r == null) return;
          if (!el.hasAttribute(dk)) el.setAttribute(dk, cur);
          if (cur !== r) el.setAttribute(a, r);
        });
      });
    } catch (e) {}
    applying = false;
  }
  function observe() {
    if (!window.MutationObserver) return;
    try {
      new MutationObserver(function () {
        if (lang === "ko" || applying) return;
        clearTimeout(obsTimer);
        obsTimer = setTimeout(function () { applyText(lang); }, 90);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }

  /* ---------- sound ---------- */
  function sigKey() { return CFG.soundKey || ("sig_sound_" + APP); }
  function soundOn() {
    try { if (window.SIG && typeof window.SIG.soundOn === "function") return !!window.SIG.soundOn(); } catch (e) {}
    try { if (window.AppSignature && typeof window.AppSignature.soundOn === "function") return !!window.AppSignature.soundOn(); } catch (e) {}
    return ls(sigKey(), "1") !== "0";
  }
  function setSound(on) {
    try {
      if (window.SIG && typeof window.SIG.setSound === "function") { window.SIG.setSound(!!on); paintSound(); return; }
    } catch (e) {}
    try {
      if (window.AppSignature && typeof window.AppSignature.toggleSound === "function") {
        if (!!window.AppSignature.soundOn() !== !!on) window.AppSignature.toggleSound();
      } else ss(sigKey(), on ? "1" : "0");
    } catch (e) { ss(sigKey(), on ? "1" : "0"); }
    try { document.dispatchEvent(new CustomEvent("syui:sound", { detail: { on: !!on } })); } catch (e) {}
    paintSound();
  }

  /* ---------- UI ---------- */
  function build() {
    if (document.getElementById("syuiGear")) return;
    gear = document.createElement("button");
    gear.id = "syuiGear"; gear.type = "button";
    gear.setAttribute("aria-label", "설정 / Settings");
    gear.setAttribute("aria-haspopup", "dialog");
    gear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.06a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.06a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.06a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.02.66.42 1.24 1.03 1.5H21a2 2 0 1 1 0 4h-.06a1.7 1.7 0 0 0-1.54 1.5z"/></svg>';
    gear.addEventListener("click", open);
    document.body.appendChild(gear);

    sheet = document.createElement("div");
    sheet.id = "syuiSheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML =
      '<div class="syui-bg" data-syui-close></div>' +
      '<div class="syui-panel">' +
      '<div class="syui-grab"></div>' +
      '<div class="syui-head"><h3 id="syuiTitle"></h3>' +
      '<button class="syui-x" type="button" data-syui-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<p class="syui-label" id="syuiLangLabel"></p>' +
      '<div class="syui-langs" id="syuiLangs" role="radiogroup"></div>' +
      '<p class="syui-note" id="syuiLangNote"></p>' +
      '<div id="syuiAlarm"></div>' +
      '<p class="syui-note" id="syuiSaved"></p>' +
      "</div>";
    document.body.appendChild(sheet);
    Array.prototype.forEach.call(sheet.querySelectorAll("[data-syui-close]"), function (n) {
      n.addEventListener("click", close);
    });
    var sw = document.getElementById("syuiSw");
    if (sw) sw.addEventListener("click", function () { setSound(!soundOn()); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sheet.classList.contains("on")) close();
    });
    paintStatic();
    paintLangs();
  }
  function paintStatic() {
    var q = function (id) { return document.getElementById(id); };
    if (!q("syuiTitle")) return;
    q("syuiTitle").textContent = t(L.title);
    q("syuiLangLabel").textContent = t(L.lang);
    q("syuiLangNote").textContent = t(L.langNote);
    if (q("syuiSoundT")) q("syuiSoundT").textContent = t(L.sound);
    if (q("syuiSoundD")) q("syuiSoundD").textContent = t(L.soundD);
    q("syuiSaved").textContent = t(L.saved);
    if (q("syuiSw")) q("syuiSw").setAttribute("aria-label", t(L.sound));
    paintSound();
  }
  function paintSound() {
    var sw = document.getElementById("syuiSw");
    if (sw) sw.setAttribute("aria-checked", soundOn() ? "true" : "false");
  }
  function paintLangs() {
    var box = document.getElementById("syuiLangs");
    if (!box) return;
    box.innerHTML = "";
    LANGS.forEach(function (l) {
      var nm = NAMES[l] || [l, l.toUpperCase()];
      var b = document.createElement("button");
      b.type = "button"; b.className = "syui-lang"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", l === lang ? "true" : "false");
      b.innerHTML = '<span class="nm">' + nm[0] + '<small>' + nm[1] + '</small></span>' +
        '<span class="tick"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6"/></svg></span>';
      b.addEventListener("click", function () { setLang(l, true); });
      box.appendChild(b);
    });
  }
  function open() {
    build();
    sheet.classList.add("on"); document.body.classList.add("syui-lock");
    paintStatic(); paintLangs();
    if (window.SIG) { try { window.SIG.mount(document.getElementById("syuiAlarm")); } catch (e) {} }
  }
  function close() { if (sheet) sheet.classList.remove("on"); document.body.classList.remove("syui-lock"); }

  /* ---------- language ---------- */
  function setLang(l, manual) {
    if (LANGS.indexOf(l) < 0) l = "en";
    lang = l;
    if (manual) ss(KEY_MANUAL, "1");
    try { document.documentElement.setAttribute("lang", l === "zh" ? "zh-CN" : l); } catch (e) {}
    if (CFG.mode === "text") applyText(l);
    else if (typeof CFG.set === "function") { try { CFG.set(l); } catch (e) {} }
    observe();
    paintLangs(); paintStatic();
    try { document.dispatchEvent(new CustomEvent("syui:lang", { detail: { lang: l } })); } catch (e) {}
  }
  function current() {
    if (CFG.mode === "text") return lang;
    try { var v = typeof CFG.get === "function" ? CFG.get() : ""; if (LANGS.indexOf(v) > -1) return v; } catch (e) {}
    return "en";
  }

  function boot() {
    build();
    if (window.SIG) { try { window.SIG.mount(document.getElementById("syuiAlarm")); } catch (e) {} }
    var saved = current();
    var manual = ls(KEY_MANUAL, "") === "1";
    if (!manual) {
      var auto = detect();
      var ran = ls(KEY_AUTO, "0") === "1";
      if (!ran || saved == null) {
        ss(KEY_AUTO, "1");
        lang = auto;
        setLang(auto, false);
        observe();
        return;
      }
    }
    lang = saved && LANGS.indexOf(saved) > -1 ? saved : "ko";
    if (CFG.mode === "text") applyText(lang);
    observe();
    paintStatic(); paintLangs();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.SYUI = { open: open, close: close, setLang: setLang, lang: function () { return lang; }, soundOn: soundOn, setSound: setSound };
})();
