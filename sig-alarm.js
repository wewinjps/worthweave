/* ============================================================
   SIG-ALARM v2 — 앱별 시그니처 알림음 10종 · 음량 · 진동/무음
   · 전체 일괄 모드 / 세부 항목별 모드
   각 앱 폴더의 sig-<key>-01.mp3 … 10.mp3 를 재생한다.
   window.SIG_CFG 로 앱 설정을 받고, window.AppSignature 로 옛 API 도 제공.
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.SIG_CFG || {};
  var KEY = CFG.key || "app";
  var SOUNDS = CFG.sounds || [];
  var EVENTS = CFG.events || [];
  var ACCENT = CFG.accent || "";

  var LS = {
    mode: "sig2." + KEY + ".mode",
    master: "sig2." + KEY + ".master",
    ev: function (id) { return "sig2." + KEY + ".e." + id; },
    legacy: "sig_sound_" + KEY,
    ver: "sig2." + KEY + ".ver"
  };

  var METHODS = ["sound", "vibrate", "both", "silent"];
  var PATTERNS = [
    [40], [26, 54, 26], [70], [18, 40, 18], [90], [45, 45], [30, 40, 90], [55], [24, 34, 24, 34], [80]
  ];

  /* ---------------- text ---------------- */
  var T = {
    alarm: ["알림 · 소리", "Alerts & sound", "通知・サウンド", "通知・声音", "Avisos y sonido"],
    subtitle: ["이 앱의 알림음을 직접 고릅니다", "Choose how this app alerts you", "このアプリの通知音を選べます", "选择此应用的提示音", "Elige cómo avisa esta app"],
    modeAll: ["전체 일괄", "All together", "一括", "统一设置", "Todo junto"],
    modeDetail: ["세부 항목별", "Per item", "項目別", "逐项设置", "Por elemento"],
    method: ["알림 방식", "Alert type", "通知方法", "通知方式", "Tipo de aviso"],
    sound: ["소리", "Sound", "音", "声音", "Sonido"],
    vibrate: ["진동", "Vibrate", "バイブ", "振动", "Vibrar"],
    both: ["소리+진동", "Sound + vibrate", "音+バイブ", "声音+振动", "Sonido + vibrar"],
    silent: ["무음", "Silent", "サイレント", "静音", "Silencio"],
    volume: ["음량", "Volume", "音量", "音量", "Volumen"],
    tone: ["알림음", "Tone", "通知音", "提示音", "Tono"],
    preview: ["미리듣기", "Preview", "試聴", "试听", "Escuchar"],
    allNote: ["모든 알림에 한꺼번에 적용됩니다.", "Applies to every alert at once.", "すべての通知に一括で適用されます。", "将统一应用到所有通知。", "Se aplica a todos los avisos a la vez."],
    detailNote: ["항목마다 따로 정할 수 있습니다. 건드리지 않은 항목은 위 전체 설정을 그대로 따릅니다.", "Set each item its own way. Untouched items follow the all setting.", "項目ごとに設定できます。触れていない項目は一括設定に従います。", "可为每项单独设置，未改动的项目沿用统一设置。", "Ajusta cada elemento. Los no modificados siguen el ajuste general."],
    reset: ["초기화", "Reset", "リセット", "重置", "Restablecer"],
    inherit: ["전체 설정 따름", "Follows all setting", "一括設定に従う", "沿用统一设置", "Sigue el ajuste general"],
    custom: ["개별 설정", "Custom", "個別設定", "单独设置", "Ajuste propio"],
    saved: ["이 기기에 저장됩니다", "Saved on this device", "この端末に保存されます", "保存在本机", "Se guarda en este dispositivo"],
    test: ["진동 테스트", "Test vibration", "バイブを試す", "测试振动", "Probar vibración"],
    off: ["무음 — 소리도 진동도 없습니다", "Silent — no sound, no vibration", "サイレント — 音もバイブもなし", "静音 — 无声音无振动", "Silencio — sin sonido ni vibración"],
    on: ["소리 켜짐", "Sound on", "音オン", "声音开", "Sonido activo"],
    muted: ["무음", "Muted", "ミュート", "已静音", "Silenciado"]
  };

  var SNAMES = CFG.soundNames || {};

  function uiLang() {
    var l = (document.documentElement.getAttribute("lang") || "ko").slice(0, 2).toLowerCase();
    return ["ko", "en", "ja", "zh", "es"].indexOf(l) < 0 ? "ko" : l;
  }
  var LI = { ko: 0, en: 1, ja: 2, zh: 3, es: 4 };
  function t(row) { return row[LI[uiLang()] != null ? LI[uiLang()] : 0]; }
  function evLabel(ev) {
    var l = uiLang();
    if (l === "ko") return ev.ko || ev.en || ev.id;
    return ev[l] || ev.en || ev.ko || ev.id;
  }
  function sName(n) {
    var s = null;
    for (var i = 0; i < SOUNDS.length; i++) if (SOUNDS[i].n === n) s = SOUNDS[i];
    if (!s) return n + "번";
    var l = uiLang();
    return (l === "ko" ? s.ko : (s[l] || s.en || s.ko)) || (n + "번");
  }
  function methodLabel(m) {
    return m === "vibrate" ? t(T.vibrate) : m === "both" ? t(T.both) : m === "silent" ? t(T.silent) : t(T.sound);
  }

  /* ---------------- storage ---------------- */
  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function ss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function jget(k, d) {
    var raw = ls(k, null);
    if (raw == null) return d;
    try { var o = JSON.parse(raw); return (o && typeof o === "object") ? o : d; } catch (e) { return d; }
  }
  function jset(k, o) { try { ss(k, JSON.stringify(o)); } catch (e) {} }

  function clamp(n, a, b) { n = +n; if (isNaN(n)) n = a; return Math.min(b, Math.max(a, n)); }
  function norm(p) {
    p = p || {};
    return {
      s: clamp(p.s || 1, 1, SOUNDS.length || 10),
      v: clamp(p.v == null ? 72 : p.v, 0, 100),
      m: METHODS.indexOf(p.m) >= 0 ? p.m : "sound"
    };
  }
  function master() {
    var m = norm(jget(LS.master, {}));
    // 옛 스위치(무음/켜짐)와 호환
    if (ls(LS.legacy, null) === "0" && ls(LS.master, null) == null) m.m = "silent";
    return m;
  }
  function setMaster(patch) {
    var m = master(), k;
    for (k in patch) if (patch.hasOwnProperty(k)) m[k] = patch[k];
    m = norm(m);
    jset(LS.master, m);
    ss(LS.legacy, m.m === "silent" ? "0" : "1");
    if (mode() === "all") { /* nothing else */ }
    paintFooter();
    return m;
  }
  function mode() { return ls(LS.mode, "all") === "detail" ? "detail" : "all"; }
  function setMode(m) { ss(LS.mode, m === "detail" ? "detail" : "all"); }
  function evSet(id) { var o = jget(LS.ev(id), null); return o ? norm(o) : null; }
  function evSave(id, patch) {
    var cur = evSet(id) || effective(id), k;
    for (k in patch) if (patch.hasOwnProperty(k)) cur[k] = patch[k];
    cur = norm(cur);
    jset(LS.ev(id), cur);
    return cur;
  }
  function evClear(id) { try { localStorage.removeItem(LS.ev(id)); } catch (e) {} }
  function effective(id) {
    var e = evSet(id);
    return e || master();
  }

  /* ---------------- sound ---------------- */
  var pool = {}, audio = null, unlocked = false;
  function srcOf(n) {
    var s = null;
    for (var i = 0; i < SOUNDS.length; i++) if (SOUNDS[i].n === n) s = SOUNDS[i];
    var f = (s && s.file) || ("sig-" + KEY + "-" + (n < 10 ? "0" + n : "" + n) + ".mp3");
    return f;
  }
  function getAudio(n) {
    var src = srcOf(n);
    if (!pool[src]) {
      try { pool[src] = new Audio(src); pool[src].preload = "auto"; } catch (e) { pool[src] = null; }
    }
    return pool[src];
  }
  function playSound(n, vol) {
    var a = getAudio(n);
    if (!a) return;
    try {
      a.pause();
      a.currentTime = 0;
      a.volume = clamp(vol, 0, 100) / 100;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function vibrate(n) {
    try {
      if (navigator.vibrate) navigator.vibrate(PATTERNS[(n - 1) % PATTERNS.length]);
    } catch (e) {}
  }
  function fire(cfg) {
    if (!cfg || cfg.m === "silent") return;
    if (cfg.m === "sound" || cfg.m === "both") playSound(cfg.s, cfg.v);
    if (cfg.m === "vibrate" || cfg.m === "both") vibrate(cfg.s);
  }
  function play(id) {
    var cfg;
    if (id && typeof id === "object") cfg = norm(id);
    else if (mode() === "detail") cfg = effective(id || (EVENTS[0] && EVENTS[0].id));
    else cfg = master();
    fire(cfg);
  }
  function preview(cfg) { fire(norm(cfg)); }

  /* ---------------- sticker (옛 시그니처 마스코트) ---------------- */
  var stage, useEl, titleEl, textEl, timer;
  function svg(kind) {
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#sig-' + KEY + '-' +
      (kind === "cheer" ? "cheer" : "idle") + '"></use></svg>';
  }
  function react(id, msg, titleText) {
    if (!stage) return;
    var kind = (id === "think" || id === "idle") ? "idle" : "cheer";
    if (useEl) useEl.setAttribute("href", "#sig-" + KEY + "-" + kind);
    if (titleEl) titleEl.textContent = titleText || "";
    if (textEl) textEl.textContent = msg || "";
    stage.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(function () { stage.classList.remove("on"); }, 2100);
    var evId = null;
    if (typeof id === "string") {
      if (id.indexOf("sig:") === 0) evId = id.slice(4);
      else for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) evId = id;
    }
    play(evId || (EVENTS[0] && EVENTS[0].id));
  }

  /* ---------------- footer quick toggle ---------------- */
  function paintFooter() {
    var b = document.getElementById("sigSoundBtn");
    if (!b) return;
    var m = master();
    b.textContent = m.m === "silent" ? "🔕 " + t(T.muted) : "🔔 " + t(T.on);
    b.setAttribute("aria-pressed", m.m === "silent" ? "false" : "true");
  }
  function toggleSound() {
    var m = master();
    if (m.m === "silent") setMaster({ m: m.prev || "sound" });
    else { var p = m.m; setMaster({ m: "silent" }); var mm = master(); mm.prev = p; jset(LS.master, mm); }
    if (master().m !== "silent") play();
    if (window.SIG) window.SIG.render();
  }
  function addFooterBtn() {
    var foot = document.querySelector("#ccsRoot .ccs-foot");
    if (!foot || document.getElementById("sigSoundBtn")) return;
    var sep = document.createElement("span");
    sep.className = "ccs-sep"; sep.textContent = "·";
    var b = document.createElement("button");
    b.type = "button"; b.id = "sigSoundBtn"; b.className = "sig-sound";
    b.addEventListener("click", toggleSound);
    foot.appendChild(sep); foot.appendChild(b);
    paintFooter();
  }
  function decorate() {
    var list = document.querySelectorAll("#ccsRoot .ccs-av, #ccsRoot .ccs-hico");
    for (var i = 0; i < list.length; i++) {
      if (!list[i].querySelector("svg")) list[i].innerHTML = svg("idle");
    }
  }

  /* ---------------- styles ---------------- */
  function injectStyle() {
    if (document.getElementById("sigAlarmStyle")) return;
    var st = document.createElement("style");
    st.id = "sigAlarmStyle";
    st.textContent = [
      '.sa-root{--sa-ac:' + (ACCENT || 'var(--sy-accent, #123A2E)') + ';color:var(--ink,#14211B);font-family:inherit}',
      '.sa-root .sa-head{display:flex;align-items:baseline;gap:8px;margin:14px 0 6px}',
      '.sa-root .sa-head b{font-size:13.5px;font-weight:800;letter-spacing:-.02em}',
      '.sa-root .sa-head span{font-size:10.5px;opacity:.55;line-height:1.35}',
      '.sa-root .sa-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--ink,#111) 7%,transparent);margin:6px 0 10px}',
      '.sa-root .sa-seg button{appearance:none;border:0;background:transparent;color:inherit;font:inherit;font-size:11.5px;font-weight:700;padding:8px 4px;border-radius:9px;cursor:pointer;opacity:.62;white-space:nowrap}',
      '.sa-root .sa-seg button.on{background:var(--card,#fff);opacity:1;box-shadow:0 2px 8px rgba(10,20,16,.12)}',
      '.sa-root .sa-card{border:1px solid color-mix(in srgb,var(--ink,#111) 11%,transparent);border-radius:14px;padding:10px 11px;margin-bottom:8px;background:color-mix(in srgb,var(--card,#fff) 96%,var(--sa-ac) 4%)}',
      '.sa-root .sa-lb{font-size:10px;font-weight:800;letter-spacing:.02em;opacity:.52;margin:0 0 5px}',
      '.sa-root .sa-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:9px}',
      '.sa-root .sa-chips button{appearance:none;border:1px solid color-mix(in srgb,var(--ink,#111) 12%,transparent);background:var(--card,#fff);color:inherit;font:inherit;font-size:10.5px;font-weight:700;padding:7px 2px;border-radius:9px;cursor:pointer;line-height:1.15;word-break:keep-all}',
      '.sa-root .sa-chips button.on{background:var(--sa-ac);border-color:var(--sa-ac);color:#fff}',
      '.sa-root .sa-vol{display:flex;align-items:center;gap:8px}',
      '.sa-root .sa-vol input{flex:1 1 auto;min-width:0;appearance:none;-webkit-appearance:none;height:6px;border-radius:99px;margin:9px 0;background:linear-gradient(90deg,var(--sa-ac) var(--p,72%),color-mix(in srgb,var(--ink,#111) 14%,transparent) var(--p,72%))}',
      '.sa-root .sa-vol input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:17px;height:17px;border-radius:50%;background:#fff;border:3px solid var(--sa-ac);box-shadow:0 2px 6px rgba(10,20,16,.25);cursor:pointer}',
      '.sa-root .sa-vol input::-moz-range-thumb{width:15px;height:15px;border-radius:50%;background:#fff;border:3px solid var(--sa-ac);cursor:pointer}',
      '.sa-root .sa-vol input:focus-visible{outline:2px solid var(--sa-ac);outline-offset:4px}',
      '.sa-root .sa-vol b{font-size:10.5px;font-variant-numeric:tabular-nums;opacity:.7;min-width:30px;text-align:right}',
      '.sa-root .sa-tone{display:flex;gap:6px;align-items:center;margin-top:8px}',
      '.sa-root .sa-tone select{flex:1 1 auto;min-width:0;font:inherit;font-size:11.5px;font-weight:600;padding:7px 8px;border-radius:9px;border:1px solid color-mix(in srgb,var(--ink,#111) 14%,transparent);background:var(--card,#fff);color:inherit}',
      '.sa-root .sa-play{flex:0 0 auto;appearance:none;border:1px solid color-mix(in srgb,var(--ink,#111) 14%,transparent);background:var(--card,#fff);color:var(--sa-ac);font:inherit;font-size:11px;font-weight:800;padding:7px 10px;border-radius:9px;cursor:pointer;white-space:nowrap}',
      '.sa-root .sa-play:active{transform:scale(.95)}',
      '.sa-root .sa-evhead{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:7px}',
      '.sa-root .sa-evhead b{font-size:12px;font-weight:800;line-height:1.25}',
      '.sa-root .sa-evhead i{display:block;font-style:normal;font-size:9px;font-weight:700;opacity:.5;margin-top:1px}',
      '.sa-root .sa-reset{appearance:none;border:0;background:transparent;color:var(--sa-ac);font:inherit;font-size:9.5px;font-weight:800;cursor:pointer;padding:2px 0;white-space:nowrap}',
      '.sa-root .sa-note{font-size:10px;line-height:1.5;opacity:.55;margin:8px 0 2px}',
      '.sa-root .sa-tag{display:inline-block;font-size:8.5px;font-weight:800;letter-spacing:.02em;padding:2px 5px;border-radius:5px;background:color-mix(in srgb,var(--sa-ac) 12%,transparent);color:var(--sa-ac);margin-left:5px;vertical-align:1px}',
      '.sa-root .sa-off{font-size:10px;font-weight:700;color:var(--sa-ac);margin:6px 0 0}'
    ].join("\n");
    document.head.appendChild(st);
  }

  /* ---------------- settings UI ---------------- */
  var host = null;

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function chips(cur, onPick, compact) {
    var box = el("div", "sa-chips");
    var defs = [["sound", T.sound], ["vibrate", T.vibrate], ["both", T.both], ["silent", T.silent]];
    defs.forEach(function (d) {
      var b = el("button", cur === d[0] ? "on" : "", t(d[1]));
      b.type = "button";
      b.setAttribute("aria-pressed", cur === d[0] ? "true" : "false");
      b.addEventListener("click", function () { onPick(d[0]); });
      box.appendChild(b);
    });
    return box;
  }

  function volumeRow(cfg, onVol) {
    var row = el("div", "sa-vol");
    var r = el("input");
    r.type = "range"; r.min = 0; r.max = 100; r.step = 5; r.value = cfg.v;
    r.style.setProperty("--p", cfg.v + "%");
    r.setAttribute("aria-label", t(T.volume));
    var lab = el("b", null, cfg.v + "%");
    r.addEventListener("input", function () {
      lab.textContent = r.value + "%";
      r.style.setProperty("--p", r.value + "%");
      onVol(+r.value, false);
    });
    r.addEventListener("change", function () { onVol(+r.value, true); });
    row.appendChild(r); row.appendChild(lab);
    return row;
  }

  function toneRow(cfg, onTone) {
    var row = el("div", "sa-tone");
    var sel = el("select");
    sel.setAttribute("aria-label", t(T.tone));
    SOUNDS.forEach(function (s) {
      var o = el("option", null, s.n + ". " + sName(s.n));
      o.value = s.n;
      if (s.n === cfg.s) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () { onTone(+sel.value, false); });
    var b = el("button", "sa-play", "▶ " + t(T.preview));
    b.type = "button";
    b.addEventListener("click", function () { onTone(+sel.value, true); });
    row.appendChild(sel); row.appendChild(b);
    return row;
  }

  function renderAll(body) {
    var m = master();
    var card = el("div", "sa-card");
    card.appendChild(el("p", "sa-lb", t(T.method)));
    card.appendChild(chips(m.m, function (v) {
      setMaster({ m: v });
      if (v === "vibrate" || v === "both") vibrate(m.s);
      if (v === "sound" || v === "both") playSound(m.s, m.v);
      render();
    }));
    card.appendChild(el("p", "sa-lb", t(T.volume)));
    card.appendChild(volumeRow(m, function (v, done) {
      setMaster({ v: v });
      if (done) { var mm = master(); if (mm.m !== "silent") playSound(mm.s, mm.v); }
    }));
    card.appendChild(el("p", "sa-lb", t(T.tone) + " · " + sName(m.s)));
    card.appendChild(toneRow(m, function (n, done) {
      setMaster({ s: n });
      if (done) { var mm = master(); if (mm.m !== "silent") playSound(mm.s, mm.v); }
      render();
    }));
    if (m.m === "silent") card.appendChild(el("p", "sa-off", "🔕 " + t(T.off)));
    body.appendChild(card);
    body.appendChild(el("p", "sa-note", t(T.allNote)));
  }

  function renderDetail(body) {
    var m = master();
    body.appendChild(el("p", "sa-note", t(T.detailNote)));
    EVENTS.forEach(function (ev) {
      var own = evSet(ev.id);
      var cfg = own || m;
      var card = el("div", "sa-card");
      var head = el("div", "sa-evhead");
      var tt = el("div");
      var b = el("b", null, evLabel(ev));
      if (own) { var tag = el("span", "sa-tag", t(T.custom)); b.appendChild(tag); }
      else { var tag2 = el("span", "sa-tag", t(T.inherit)); b.appendChild(tag2); }
      tt.appendChild(b);
      var i = el("i", null, methodLabel(cfg.m) + " · " + sName(cfg.s) + " · " + cfg.v + "%");
      tt.appendChild(i);
      head.appendChild(tt);
      if (own) {
        var rb = el("button", "sa-reset", t(T.reset));
        rb.type = "button";
        rb.addEventListener("click", function () { evClear(ev.id); render(); });
        head.appendChild(rb);
      }
      card.appendChild(head);
      card.appendChild(chips(cfg.m, function (v) {
        evSave(ev.id, { m: v });
        if (v === "vibrate" || v === "both") vibrate(cfg.s);
        if (v === "sound" || v === "both") playSound(cfg.s, cfg.v);
        render();
      }));
      card.appendChild(volumeRow(cfg, function (v, done) {
        evSave(ev.id, { v: v });
        if (done) { var c = effective(ev.id); if (c.m !== "silent") playSound(c.s, c.v); }
      }));
      card.appendChild(toneRow(cfg, function (n, done) {
        evSave(ev.id, { s: n });
        if (done) { var c = effective(ev.id); if (c.m !== "silent") playSound(c.s, c.v); }
        render();
      }));
      body.appendChild(card);
    });
  }

  function render() {
    if (!host) return;
    host.innerHTML = "";
    var head = el("div", "sa-head");
    head.appendChild(el("b", null, t(T.alarm)));
    head.appendChild(el("span", null, t(T.subtitle)));
    host.appendChild(head);

    var seg = el("div", "sa-seg");
    seg.setAttribute("role", "tablist");
    [["all", t(T.modeAll)], ["detail", t(T.modeDetail)]].forEach(function (d) {
      var b = el("button", mode() === d[0] ? "on" : "", d[1]);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", mode() === d[0] ? "true" : "false");
      b.addEventListener("click", function () { setMode(d[0]); render(); });
      seg.appendChild(b);
    });
    host.appendChild(seg);

    var body = el("div", "sa-body");
    if (mode() === "detail") renderDetail(body);
    else renderAll(body);
    host.appendChild(body);
  }

  function mount(node) {
    if (!node) return;
    injectStyle();
    host = node;
    host.classList.add("sa-root");
    if (!host.id) host.id = "sigAlarm";
    render();
  }

  /* ---------------- boot ---------------- */
  function boot() {
    stage = document.getElementById("sigStage");
    useEl = document.getElementById("sigUse");
    titleEl = document.getElementById("sigTitle");
    textEl = document.getElementById("sigText");
    // 옛 단일 오디오 요소는 새 재생기와 겹치지 않게 조용히 둔다
    var old = document.getElementById("sigAudio");
    if (old) { try { old.pause(); old.removeAttribute("src"); } catch (e) {} }

    ss(LS.ver, "2");

    document.addEventListener("pointerdown", function () { unlocked = true; }, { once: true });

    document.addEventListener("click", function (e) {
      var tgt = e.target;
      if (!tgt || !tgt.closest) return;
      for (var i = 0; i < EVENTS.length; i++) {
        var a = EVENTS[i];
        if (!a.sel) continue;
        try {
          if (tgt.closest(a.sel)) { react(a.id, a.text, a.title); return; }
        } catch (er) {}
      }
    }, true);

    var log = document.getElementById("ccsLog");
    if (log && window.MutationObserver) {
      new MutationObserver(decorate).observe(log, { childList: true, subtree: true });
    }
    decorate();
    addFooterBtn();

    document.addEventListener("syui:lang", function () { render(); paintFooter(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* ---------------- public API ---------------- */
  window.SIG = {
    key: KEY,
    mount: mount,
    render: render,
    play: play,
    preview: preview,
    react: react,
    chime: play,
    toggleSound: toggleSound,
    soundOn: function () { return master().m !== "silent"; },
    setSound: function (on) { setMaster({ m: on ? "sound" : "silent" }); render(); },
    master: master,
    setMaster: function (p) { setMaster(p); render(); },
    mode: mode,
    setMode: function (m) { setMode(m); render(); },
    events: EVENTS,
    sounds: SOUNDS,
    effective: effective,
    evSet: evSet,
    evSave: function (id, p) { var r = evSave(id, p); render(); return r; },
    evClear: function (id) { evClear(id); render(); },
    t: t, T: T, uiLang: uiLang, evLabel: evLabel, sName: sName
  };
  // 옛 인터페이스 유지
  window.AppSignature = {
    react: react,
    chime: play,
    toggleSound: toggleSound,
    mascot: svg,
    key: KEY,
    soundOn: function () { return master().m !== "silent"; },
    events: EVENTS,
    SIG: window.SIG
  };
})();
