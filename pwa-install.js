/*! 📲 앱으로 설치 — 정식 WebAPK 설치 배너 (선행 웹앱 공통)
 *
 * 브라우저가 beforeinstallprompt 를 보내면(= 설치 가능한 PWA) 화면 아래에
 * 작은 「📲 앱으로 설치」 배너를 띄웁니다. 누르면 브라우저의 네이티브 설치
 * 창이 열려, 크롬 마크가 붙은 단순 바로가기가 아니라 홈 화면 정식 앱
 * (WebAPK)으로 설치됩니다. 한 번 닫으면 다시 뜨지 않습니다.
 *
 * 의존성 없음 · 2KB · 모든 페이지에서 그대로 재사용.
 */
(function () {
  "use strict";
  if (window.__pwaInstallLoaded) return;
  window.__pwaInstallLoaded = true;

  // 여섯 앱이 같은 도메인(wewinjps.github.io) 아래 경로만 다르므로,
  // 저장 키를 앱 경로별로 나눠야 한 앱에서 닫아도 다른 앱은 그대로 뜽니다.
  var KEY = "pwa-install-dismissed:" +
    (location.pathname.replace(/\/+$/, "") || "/");
  var deferred = null;   // beforeinstallprompt 이벤트 보관
  var box = null;        // 배너 엘리먼트
  var timer = null;

  var TEXT = {
    ko: { label: "앱으로 설치", close: "닫기" },
    en: { label: "Install app", close: "Close" },
    ja: { label: "アプリをインストール", close: "閉じる" },
    zh: { label: "安装应用", close: "关闭" },
    es: { label: "Instalar app", close: "Cerrar" }
  };

  function t() {
    var l = (document.documentElement.getAttribute("lang") || "ko")
      .slice(0, 2).toLowerCase();
    return TEXT[l] || TEXT.ko;
  }

  function standalone() {
    try {
      if (window.navigator.standalone === true) return true;
      if (!window.matchMedia) return false;
      var q = ["(display-mode: standalone)", "(display-mode: minimal-ui)",
               "(display-mode: fullscreen)", "(display-mode: tabbed)"];
      for (var i = 0; i < q.length; i++) {
        if (window.matchMedia(q[i]).matches) return true;
      }
    } catch (e) {}
    return false;
  }

  function get(store, key) {
    try { return window[store].getItem(key); } catch (e) { return null; }
  }
  function set(store, key, val) {
    try { window[store].setItem(key, val); } catch (e) {}
  }

  // 화면 맨 아래에 고정된 탭바가 있으면 그 높이만큼 띄워 겹치지 않게 합니다.
  // (인트로 모달이 덮고 있어도 찾도록 스택 전체를 훑습니다)
  function bottomClearance() {
    try {
      var x = Math.round(window.innerWidth / 2);
      var y = Math.round(window.innerHeight - 6);
      var stack = document.elementsFromPoint
        ? document.elementsFromPoint(x, y)
        : [document.elementFromPoint(x, y)];
      for (var k = 0; k < stack.length; k++) {
        var el = stack[k];
        for (var i = 0; el && i < 8; i++) {
          var cs = window.getComputedStyle(el);
          if (cs.position === "fixed" || cs.position === "sticky") {
            var r = el.getBoundingClientRect();
            if (r.height > 20 && r.height < 180 &&
                r.bottom >= window.innerHeight - 6 &&
                r.width > window.innerWidth * 0.4) {
              return Math.round(r.height + 10);
            }
            break;
          }
          el = el.parentElement;
        }
      }
    } catch (e) {}
    return 0;
  }

  function paint() {
    if (document.getElementById("pwainst-style")) return;
    var css = [
      ".pwainst{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));",
      "z-index:2147483000;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 28px);",
      "padding:10px 10px 10px 14px;border-radius:999px;background:rgba(17,24,39,.94);color:#fff;",
      "box-shadow:0 12px 32px rgba(15,23,42,.30),0 2px 6px rgba(15,23,42,.18);",
      "font:600 14px/1.2 -apple-system,BlinkMacSystemFont,'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;",
      "letter-spacing:-.01em;opacity:0;transform:translate(-50%,14px);",
      "transition:opacity .26s ease,transform .26s cubic-bezier(.22,.9,.28,1);",
      "-webkit-tap-highlight-color:transparent;backdrop-filter:blur(10px);",
      "-webkit-backdrop-filter:blur(10px)}",
      ".pwainst.in{opacity:1;transform:translate(-50%,0)}",
      ".pwainst button{font:inherit;color:inherit;background:none;border:0;padding:0;",
      "cursor:pointer;-webkit-tap-highlight-color:transparent}",
      ".pwainst-go{display:flex;align-items:center;gap:7px;color:#fff;padding:3px 4px}",
      ".pwainst-go .ic{font-size:16px;line-height:1}",
      ".pwainst-x{width:26px;height:26px;flex:0 0 auto;border-radius:999px;display:grid;",
      "place-items:center;background:rgba(255,255,255,.15);font-size:15px;line-height:1}",
      "@media (prefers-reduced-motion:reduce){.pwainst{transition:none;transform:translate(-50%,0)}}"
    ].join("");
    var s = document.createElement("style");
    s.id = "pwainst-style";
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function build() {
    if (box) return box;
    paint();
    var c = t();
    box = document.createElement("div");
    box.className = "pwainst";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", c.label);

    var go = document.createElement("button");
    go.type = "button";
    go.className = "pwainst-go";
    var ic = document.createElement("span");
    ic.className = "ic";
    ic.setAttribute("aria-hidden", "true");
    ic.textContent = "📲";
    var lbl = document.createElement("span");
    lbl.textContent = c.label;
    go.appendChild(ic);
    go.appendChild(lbl);
    go.addEventListener("click", prompt);

    var x = document.createElement("button");
    x.type = "button";
    x.className = "pwainst-x";
    x.setAttribute("aria-label", c.close);
    x.innerHTML = "&times;";
    x.addEventListener("click", function () {
      set("localStorage", KEY, "1");   // 한 번 닫으면 계속 숨김
      close();
    });

    box.appendChild(go);
    box.appendChild(x);
    (document.body || document.documentElement).appendChild(box);
    return box;
  }

  function show() {
    if (!deferred || standalone()) return;
    if (get("localStorage", KEY) === "1") return;
    if (get("sessionStorage", KEY) === "1") return;
    var el = build();
    lift(el);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.classList.add("in"); });
    });
  }

  // 고정 탭바 높이는 페이지가 다 그려진 뒤에 확정되므로,
  // 처음 몇 초 동안 다시 재어 위치를 맞춥니다.
  function lift(el) {
    var tries = 0;
    (function tick() {
      if (!el || !el.parentNode) return;
      var pad = bottomClearance();
      el.style.bottom = pad
        ? "calc(" + pad + "px + env(safe-area-inset-bottom))" : "";
      if (++tries < 10) setTimeout(tick, 500);
    })();
  }

  function close() {
    if (!box) return;
    var el = box;
    box = null;
    el.classList.remove("in");
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 260);
  }

  function prompt() {
    var ev = deferred;
    if (!ev) return;
    deferred = null;
    close();
    try {
      ev.prompt();
    } catch (e) {
      return;
    }
    if (ev.userChoice && ev.userChoice.then) {
      ev.userChoice.then(function (choice) {
        if (choice && choice.outcome === "accepted") {
          set("localStorage", KEY, "1");
        } else {
          set("sessionStorage", KEY, "1");  // 이번 방문에서는 다시 띄우지 않음
        }
      }).catch(function () {});
    }
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();          // 브라우저 기본 미니 배너 대신 우리 배너 사용
    deferred = e;
    clearTimeout(timer);
    timer = setTimeout(show, 800);  // 페이지가 자리 잡은 뒤 살짝 늦게
  });

  window.addEventListener("appinstalled", function () {
    set("localStorage", KEY, "1");
    close();
  });

  // 바깥에서 상태를 확인/테스트할 수 있게 최소한만 노출
  window.__pwaInstall = {
    show: show,
    prompt: prompt,
    get available() { return !!deferred; },
    get visible() { return !!box; },
    state: function () {
      return {
        deferred: !!deferred,
        shown: !!box,
        dismissed: get("localStorage", KEY) === "1",
        seen: get("sessionStorage", KEY) === "1",
        standalone: standalone(),
        key: KEY
      };
    }
  };
})();
