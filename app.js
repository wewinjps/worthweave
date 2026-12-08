(function () {
  "use strict";

  var I18N = window.WW_I18N || { LANGS: ["ko", "en"], T: {} };
  var LANGS = I18N.LANGS, TBL = I18N.T;
  var langState = "ko";

  /* ---------- locales & money ---------- */
  var LOC = {
    ko: { intl: "ko-KR", cur: "KRW", sym: "₩", og: "ko_KR", hl: "ko" },
    en: { intl: "en-US", cur: "USD", sym: "$", og: "en_US", hl: "en" },
    ja: { intl: "ja-JP", cur: "JPY", sym: "¥", og: "ja_JP", hl: "ja" },
    zh: { intl: "zh-CN", cur: "CNY", sym: "CN¥", og: "zh_CN", hl: "zh-Hans" },
    es: { intl: "es-ES", cur: "EUR", sym: "€", og: "es_ES", hl: "es" }
  };
  /* reference rates, per 1 USD */
  var FX = { USD: 1, KRW: 1380, JPY: 152, CNY: 7.2, EUR: 0.92 };
  var CURSYM = { KRW: "₩", USD: "$", JPY: "¥", EUR: "€", CNY: "CN¥" };
  var SYMCUR = { "₩": "KRW", "$": "USD", "¥": "JPY", "€": "EUR" };

  /* statutory minimum wages (hourly) — sources checked 2026-12 */
  var COUNTRIES = {
    KR: { cur: "KRW", hourly: 10320, monthH: 209, dayH: 8, asOf: "2026.1.1", src: { ko: "고용노동부 고시", en: "MOEL notice" } },
    US: { cur: "USD", hourly: 7.25, monthH: 173.33, dayH: 8, asOf: "2009.7.24", src: { ko: "연방 기준 · 주별 상이", en: "federal; states vary" } },
    JP: { cur: "JPY", hourly: 1177, monthH: 160, dayH: 8, asOf: "2026.10", src: { ko: "후생노동성 전국 가중평균", en: "MHLW national average" } },
    DE: { cur: "EUR", hourly: 13.90, monthH: 160, dayH: 8, asOf: "2026.1.1", src: { ko: "독일 연방 최저임금", en: "German federal rate" } },
    OTHER: { cur: "USD", hourly: 0, monthH: 173.33, dayH: 8, asOf: "", src: { ko: "", en: "" } }
  };
  var PROHIBITED = [
    "대출", "도박", "성인", "보증금", "계좌 대여", "계좌대여", "신분증 대여", "선입금", "선불", "카지노", "불법",
    "loan", "gambling", "casino", "adult", "deposit", "id rental", "prepaid",
    "カジノ", "出資", "保証金", "賭博", "贷款", "赌博", "押金", "证件"
  ];
  var TOKENS = { m5: 5, m8: 8, m9: 9, m19: 19, m60: 60, m76: 76, m100: 100, m300: 300, m1200: 1200, m1800: 1800, m2400: 2400, m6000: 6000 };

  function roundNice(v, cur) {
    if (cur === "KRW") return v >= 100000 ? Math.round(v / 1000) * 1000 : Math.round(v / 100) * 100;
    if (cur === "JPY") return v >= 100000 ? Math.round(v / 10000) * 10000 : (v >= 10000 ? Math.round(v / 1000) * 1000 : Math.round(v / 100) * 100);
    if (cur === "CNY") return v >= 1000 ? Math.round(v / 10) * 10 : Math.round(v);
    return Math.round(v);
  }
  function fmtMoneyUsd(usd) {
    var L = LOC[langState] || LOC.en;
    var v = roundNice(usd * FX[L.cur], L.cur);
    return L.sym + v.toLocaleString(L.intl, { maximumFractionDigits: 0 });
  }
  function fmtMoneyLocal(amount, fromCur) {
    var L = LOC[langState] || LOC.en;
    var usd = amount / (FX[fromCur] || 1);
    return fmtMoneyUsd(usd);
  }
  function moneyIn(amount, cur) {
    var step = cur === "KRW" ? 100 : (cur === "JPY" ? 10 : 1);
    return (CURSYM[cur] || "") + Math.round(amount / step * step).toLocaleString(LOC[langState].intl, { maximumFractionDigits: 0 });
  }
  function fxLabel() {
    var L = LOC[langState];
    if (L.cur === "USD") return "1";
    return FX[L.cur].toLocaleString(L.intl, { maximumFractionDigits: 2 });
  }

  function t(key, vars) {
    var row = TBL[key];
    if (!row) return key;
    var i = LANGS.indexOf(langState);
    var s = (i > -1 && row[i]) ? row[i] : (row[1] || row[0] || key);
    s = s.replace(/\{(m\d+|fx)\}/g, function (m, k) {
      if (k === "fx") return fxLabel();
      return fmtMoneyUsd(TOKENS[k] || 0);
    });
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function pick(o) {
    if (o == null) return "";
    if (typeof o === "string") return o;
    return langState === "ko" ? (o.ko || o.en || "") : (o.en || o.ko || "");
  }
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function num(n) { return Number(n).toLocaleString(LOC[langState].intl); }
  function setMeta(attr, name, content) {
    var n = document.querySelector('meta[' + attr + '="' + name + '"]');
    if (n) n.setAttribute("content", content);
  }

  /* ---------- storage ---------- */
  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* ---------- money / period text ---------- */
  var UNIT = {
    task: { ko: "/건", en: "/task", ja: "/件", zh: "/单" },
    hour: { ko: "/시간", en: "/hr", ja: "/時間", zh: "/小时" },
    day: { ko: "/일", en: "/day", ja: "/日", zh: "/天" },
    month: { ko: "/월", en: "/mo", ja: "/月", zh: "/月" },
    year: { ko: "/년", en: "/yr", ja: "/年", zh: "/年" }
  };
  function unitText(j) {
    if (j.per) return pick(j.per);
    var u = UNIT[j.unit] || UNIT.task;
    return u[langState] || u.en;
  }
  function payText(j) {
    if (j.amount == null) return j.pay || "";
    var sep = langState === "en" ? " " : "";
    return fmtMoneyLocal(j.amount, j.cur) + sep + unitText(j);
  }
  function periodText(p) {
    if (!p) return "";
    if (p.text) return pick(p.text);
    var n = p.n, u = p.u;
    if (langState === "ko") return n + ({ hour: "시간", day: "일", week: "주", month: "개월" }[u] || "");
    if (langState === "ja") return n + ({ hour: "時間", day: "日", week: "週間", month: "か月" }[u] || "");
    if (langState === "zh") return n + ({ hour: "小时", day: "天", week: "周", month: "个月" }[u] || "");
    return n + ({ hour: " h", day: n > 1 ? " days" : " day", week: n > 1 ? " weeks" : " week", month: n > 1 ? " months" : " month" }[u] || "");
  }
  function agoText(min) {
    if (min == null) return "";
    if (min < 1) return t("time.now");
    try {
      var rtf = new Intl.RelativeTimeFormat(LOC[langState].intl, { numeric: "auto" });
      if (min < 60) return rtf.format(-min, "minute");
      if (min < 1440) return rtf.format(-Math.round(min / 60), "hour");
      return rtf.format(-Math.round(min / 1440), "day");
    } catch (e) { return t("time.now"); }
  }
  function dateText() {
    try {
      return new Intl.DateTimeFormat(LOC[langState].intl, { year: "numeric", month: "long", day: "numeric" }).format(new Date());
    } catch (e) { return ""; }
  }
  function dateLabel(iso) {
    try {
      return new Intl.DateTimeFormat(LOC[langState].intl, { year: "numeric", month: "short", day: "numeric" }).format(new Date(iso + "T00:00:00"));
    } catch (e) { return iso; }
  }

  /* ---------- data ---------- */
  var JOBS = [
    { id: "j1", tier: 1, form: "remote", len: "micro", contract: "contract", verified: true, instant: true,
      amount: 24, cur: "USD", unit: "task", agoMin: 120,
      co: { ko: "쿠팡 리스팅 운영팀", en: "Coupang listing ops", ja: "Coupang リスティング運用", zh: "Coupang 商品运营" },
      loc: { ko: "싱가포르 · 원격", en: "Singapore · remote", ja: "シンガポール・リモート", zh: "新加坡 · 远程" },
      period: { n: 2, u: "hour" },
      title: { ko: "스킨케어 12개 리스팅 확인", en: "Verify 12 skincare listings", ja: "スキンケア12件の掲載確認", zh: "核查 12 个护肤商品链接" },
      desc: { ko: "가격·용량·판매자명을 항목별로 확인하고 스크린샷과 함께 제출합니다. 앱 안에서 완료되고, 검수 48시간 뒤 자동 승인됩니다.",
              en: "Check price, size and seller for twelve listings and submit screenshots. Finished inside the app and auto-approved after a 48-hour review." },
      req: { ko: ["스마트폰과 안정적인 네트워크", "항목별 스크린샷 제출", "한국어 또는 영어 읽기"],
             en: ["A phone and a stable connection", "Screenshots for each item", "Korean or English reading"] } },

    { id: "j2", tier: 1, form: "remote", len: "short", contract: "contract", verified: true,
      amount: 60, cur: "USD", unit: "task", agoMin: 300,
      co: { ko: "식품 수입사 라벨팀", en: "Food importer, labelling", ja: "食品輸入会社 ラベルチーム", zh: "食品进口商标检团队" },
      loc: { ko: "미국 오리건 · 원격", en: "Oregon, US · remote", ja: "米国オレゴン・リモート", zh: "美国俄勒冈 · 远程" },
      period: { n: 3, u: "day" },
      title: { ko: "식품 알레르기 표시 18건 한→영 검수", en: "Korean→English check of 18 allergen labels", ja: "食品アレルゲン表示18件の韓→英チェック", zh: "18 份食品过敏原标签韩译英校对" },
      desc: { ko: "제공된 용어집에 맞춰 표시 문구를 검수하고 수정안을 표로 제출합니다. 3일 안에 제출하면 됩니다.",
              en: "Review label wording against the supplied glossary and return corrections in a table. Due within three days." },
      req: { ko: ["한국어·영어 모두 능숙", "식품 표시 문구 경험 우대", "제공된 용어집 준수"],
             en: ["Fluent Korean and English", "Food labelling experience preferred", "Follow the glossary"] } },

    { id: "j3", tier: 1, form: "remote", len: "mid", contract: "contract", verified: true,
      amount: 180, cur: "USD", unit: "month", agoMin: 1440,
      co: { ko: "오사카 공급처 운영팀", en: "Osaka supply ops", ja: "大阪 供給元運用チーム", zh: "大阪供应运营团队" },
      loc: { ko: "일본 오사카 · 원격", en: "Osaka, Japan · remote", ja: "日本 大阪・リモート", zh: "日本大阪 · 远程" },
      period: { n: 4, u: "week" },
      title: { ko: "공급처 시트 주간 정리 (4주)", en: "Weekly supplier-sheet cleanup (4 weeks)", ja: "供給元シートの週次整理（4週間）", zh: "供应商表格每周整理（4 周）" },
      desc: { ko: "매주 화요일까지 공급처 시트를 정리하고 단가 변동을 표시합니다. 4주 연속 수행입니다.",
              en: "Tidy the supplier sheet by Tuesday each week and flag price changes. Four consecutive weeks." },
      req: { ko: ["스프레드시트 중급 이상", "매주 화요일 마감 준수", "4주 연속 수행 가능"],
             en: ["Intermediate spreadsheets", "Meet a Tuesday deadline weekly", "Available for four weeks"] } },

    { id: "j4", tier: 1, form: "hybrid", len: "micro", contract: "contract", verified: true, track: "1",
      amount: 45000, cur: "KRW", unit: "task", agoMin: 30,
      co: { ko: "그린마트 서구점", en: "GreenMart Seogu", ja: "GreenMart 西区店", zh: "GreenMart 西区店" },
      loc: { ko: "대구 서구 · 현장", en: "Daegu · on-site", ja: "大邱 西区・現場", zh: "大邱西区 · 现场" },
      period: { n: 2, u: "hour" },
      title: { ko: "매장 POP 가격표 촬영 20장", en: "Photograph 20 shelf price tags", ja: "店頭POP価格タグ20枚の撮影", zh: "拍摄 20 张卖场价签" },
      desc: { ko: "매장 진열대의 가격표 20장을 촬영해 올리고, 가격이 다른 항목 3개를 메모합니다.",
              en: "Photograph twenty shelf price tags and note three items whose price differs." },
      req: { ko: ["스마트폰 카메라", "대구 서구 방문 가능", "사진 20장 제출"],
             en: ["A phone camera", "Can visit Seogu, Daegu", "Submit 20 photos"] } },

    { id: "j5", tier: 2, form: "remote", len: "short", contract: "contract", verified: true,
      amount: 900, cur: "USD", unit: "task", agoMin: 180,
      co: { ko: "Maison Lieu", en: "Maison Lieu", ja: "Maison Lieu", zh: "Maison Lieu" },
      loc: { ko: "프랑스 리옹 · 원격", en: "Lyon, France · remote", ja: "フランス リヨン・リモート", zh: "法国里昂 · 远程" },
      period: { n: 1, u: "week" },
      title: { ko: "브랜드 라벨 리뉴얼 1주", en: "Brand label renewal, one week", ja: "ブランドラベルのリニューアル（1週間）", zh: "品牌标签改版（1 周）" },
      desc: { ko: "기존 라벨을 정리하고 인쇄 가능한 2안을 제출합니다. 화상 회의 2회가 포함됩니다.",
              en: "Rework the existing label and deliver two print-ready options. Two video calls included." },
      req: { ko: ["라벨·패키지 포트폴리오", "인쇄 사양 이해", "1주 내 2안 제출"],
             en: ["A label or packaging portfolio", "Print specification knowledge", "Two options within a week"] } },

    { id: "j6", tier: 2, form: "hybrid", len: "mid", contract: "contract", verified: true,
      amount: 6000, cur: "USD", unit: "task", agoMin: 2880,
      co: { ko: "Nordwerk GmbH", en: "Nordwerk GmbH", ja: "Nordwerk GmbH", zh: "Nordwerk GmbH" },
      loc: { ko: "독일 함부르크 · 혼합", en: "Hamburg, Germany · hybrid", ja: "ドイツ ハンブルク・ハイブリッド", zh: "德国汉堡 · 混合" },
      period: { n: 3, u: "month" },
      title: { ko: "공장 라인 개선 3개월", en: "Factory line improvement, 3 months", ja: "工場ライン改善（3か月）", zh: "工厂产线改善（3 个月）" },
      desc: { ko: "라인 병목을 측정하고 개선안을 적용합니다. 마일스톤 3단계로 예치하고 단계마다 검수합니다.",
              en: "Measure bottlenecks and apply fixes. Escrowed in three milestones, each reviewed separately." },
      req: { ko: ["제조 현장 경험 5년 이상", "월 1회 현장 방문", "독일어 또는 영어"],
             en: ["5+ years in manufacturing", "One on-site visit a month", "German or English"] } },

    { id: "j7", tier: 2, form: "remote", len: "micro", contract: "contract", verified: true,
      amount: 120, cur: "USD", unit: "task", agoMin: 60,
      co: { ko: "Midwest Trading Co.", en: "Midwest Trading Co.", ja: "Midwest Trading Co.", zh: "Midwest Trading Co." },
      loc: { ko: "미국 오하이오 · 원격", en: "Ohio, US · remote", ja: "米国オハイオ・リモート", zh: "美国俄亥俄 · 远程" },
      period: { n: 2, u: "hour" },
      title: { ko: "수입 통관 서류 긴급 검토", en: "Urgent import-clearance review", ja: "輸入通関書類の緊急レビュー", zh: "进口清关文件紧急审核" },
      desc: { ko: "오늘 안에 통관 서류를 검토하고 위험 항목 3개를 짚어 주세요. 화상 2시간입니다.",
              en: "Review the clearance papers today and flag three risk items. Two hours by video." },
      req: { ko: ["통관 실무 경험", "2시간 내 화상 가능", "오늘 중 회신"],
             en: ["Customs experience", "Available for a 2-hour call", "Reply today"] } },

    { id: "j8", tier: 3, form: "onsite", len: "micro", contract: "employ", verified: true, track: "2",
      amount: 48000, cur: "KRW", unit: "day", agoMin: 30,
      co: { ko: "대구 행사기획", en: "Daegu event planning", ja: "大邱イベント企画", zh: "大邱活动策划" },
      loc: { ko: "대구 서구 · 현장", en: "Daegu · on-site", ja: "大邱 西区・現場", zh: "大邱西区 · 现场" },
      period: { text: { ko: "오늘 18:00–22:00", en: "Today 18:00–22:00", ja: "本日 18:00–22:00", zh: "今天 18:00–22:00" } },
      title: { ko: "행사장 설치·철수 4시간", en: "Event setup and teardown, 4 hours", ja: "イベント会場の設営・撤収 4時間", zh: "会场布置与撤场 4 小时" },
      desc: { ko: "테이블과 의자를 설치하고 철수합니다. 시급 12,000원으로 현지 최저임금 이상이며, 근로계약은 사업장과 작업자 사이에 성립합니다.",
              en: "Set up and clear tables and chairs. The hourly rate is above the local minimum wage and the employment contract is between the business and the worker." },
      req: { ko: ["18:00–22:00 가능", "가벼운 육체 작업", "현장 10분 전 도착"],
             en: ["Available 18:00–22:00", "Light physical work", "Arrive 10 minutes early"] } },

    { id: "j9", tier: 3, form: "onsite", len: "short", contract: "employ", verified: true, track: "2",
      amount: 420000, cur: "KRW", unit: "task", agoMin: 240,
      per: { ko: "/5일", en: "/5 days", ja: "/5日", zh: "/5 天" },
      co: { ko: "상주 과수농가", en: "Sangju orchard", ja: "尚州 果樹農家", zh: "尚州果园" },
      loc: { ko: "경북 상주 · 현장", en: "Sangju, Korea · on-site", ja: "慶北 尚州・現場", zh: "庆北尚州 · 现场" },
      period: { n: 5, u: "day" },
      title: { ko: "사과 수확 보조 5일", en: "Apple harvest helper, 5 days", ja: "りんご収穫補助 5日間", zh: "苹果采收助理 5 天" },
      desc: { ko: "08:00–17:00, 5일간 수확과 선별을 돕습니다. 중식과 교통편을 제공합니다.",
              en: "Help with picking and grading, 08:00–17:00 for five days. Lunch and transport provided." },
      req: { ko: ["5일 연속 출근", "야외 작업 가능", "상주 인근 거주 우대"],
             en: ["Five consecutive days", "Outdoor work", "Living near Sangju preferred"] } },

    { id: "j10", tier: 3, form: "onsite", len: "mid", contract: "employ", verified: true, track: "2",
      amount: 2300000, cur: "KRW", unit: "month", agoMin: 1440,
      co: { ko: "창원 물류센터", en: "Changwon logistics hub", ja: "昌原物流センター", zh: "昌原物流中心" },
      loc: { ko: "경남 창원 · 현장", en: "Changwon, Korea · on-site", ja: "慶南 昌原・現場", zh: "庆南昌原 · 现场" },
      period: { n: 3, u: "month" },
      title: { ko: "물류센터 야간 보충 3개월", en: "Night shift at a logistics hub, 3 months", ja: "物流センター夜間補充 3か月", zh: "物流中心夜班补员 3 个月" },
      desc: { ko: "22:00–07:00, 주 5일. 3개월 계약이며 근로계약과 4대보험은 사업장에서 처리합니다.",
              en: "22:00–07:00, five days a week for three months. The employer handles the contract and social insurance." },
      req: { ko: ["야간 근무 가능", "3개월 이상 근무", "지게차 자격 우대"],
             en: ["Night work", "Three months or more", "Forklift licence preferred"] } },

    { id: "j11", tier: 3, form: "onsite", len: "micro", contract: "contract", verified: true, track: "2",
      amount: 55000, cur: "KRW", unit: "task", agoMin: 360,
      co: { ko: "지역상권 연구소", en: "Local retail institute", ja: "地域商圏研究所", zh: "本地商圈研究所" },
      loc: { ko: "충남 홍성 · 현장", en: "Hongseong, Korea · on-site", ja: "忠南 洪城・現場", zh: "忠南洪城 · 现场" },
      period: { n: 2, u: "hour" },
      title: { ko: "5일장 영상 워크스루", en: "Video walk-through of a rural market", ja: "五日市の動画ウォークスルー", zh: "五日集市场视频走查" },
      desc: { ko: "시장 입구부터 끝까지 세로 영상 10분을 촬영하고 위치와 시각을 기록합니다.",
              en: "Film a ten-minute vertical walk-through of the market and log the time and location." },
      req: { ko: ["스마트폰 촬영", "세로 영상 10분", "위치·시각 기록"],
             en: ["Phone filming", "A 10-minute vertical video", "Log time and location"] } },

    { id: "j12", tier: 4, form: "onsite", len: "mid", contract: "employ", verified: true, track: "3",
      amount: 38000000, cur: "KRW", unit: "year", agoMin: 1440,
      co: { ko: "진주 식자재 유통", en: "Jinju food distribution", ja: "晋州 食品流通", zh: "晋州食品流通" },
      loc: { ko: "경남 진주 · 현장", en: "Jinju, Korea · on-site", ja: "慶南 晋州・現場", zh: "庆南晋州 · 现场" },
      period: { text: { ko: "정규직 · 주 5일", en: "Full-time · 5 days", ja: "正社員・週5日", zh: "全职 · 每周 5 天" } },
      title: { ko: "진주 식자재 유통 정규직", en: "Full-time, food distribution (Jinju)", ja: "晋州 食品流通の正社員", zh: "晋州食品流通全职" },
      desc: { ko: "식자재 발주·입고·거래처 응대를 맡습니다. 주 5일 근무, 4대보험과 연차를 제공합니다.",
              en: "Ordering, receiving and account support for a food distributor. Five days a week with insurance and paid leave." },
      req: { ko: ["운전면허 1종", "식자재·유통 경험 우대", "진주 거주 또는 이주 가능"],
             en: ["A full driving licence", "Food or distribution experience preferred", "Living in or moving to Jinju"] } },

    { id: "j13", tier: 4, form: "onsite", len: "mid", contract: "employ", verified: true, track: "3",
      amount: 32000000, cur: "KRW", unit: "year", agoMin: 2880,
      co: { ko: "그린마트", en: "GreenMart", ja: "GreenMart", zh: "GreenMart" },
      loc: { ko: "대구 서구 · 현장", en: "Daegu · on-site", ja: "大邱 西区・現場", zh: "大邱西区 · 现场" },
      period: { text: { ko: "정규직 · 주 5일", en: "Full-time · 5 days", ja: "正社員・週5日", zh: "全职 · 每周 5 天" } },
      title: { ko: "대구 서구 매장 관리자", en: "Store manager, Daegu", ja: "大邱西区の店舗マネージャー", zh: "大邱西区门店经理" },
      desc: { ko: "매장 운영, 발주, 파트타임 근무표를 관리합니다. 주 5일 근무, 4대보험 가입입니다.",
              en: "Run the store: ordering, scheduling and part-time staff. Five days a week with social insurance." },
      req: { ko: ["매장 운영 경험 3년 이상", "주 5일 근무", "4대보험 가입 가능"],
             en: ["3+ years running a store", "Five days a week", "Eligible for social insurance"] } },

    { id: "j14", tier: 4, form: "hybrid", len: "mid", contract: "employ", verified: true, track: "3",
      amount: 24000, cur: "USD", unit: "year", agoMin: 4320,
      co: { ko: "Northstar Support", en: "Northstar Support", ja: "Northstar Support", zh: "Northstar Support" },
      loc: { ko: "필리핀 마닐라 · 혼합", en: "Manila, Philippines · hybrid", ja: "フィリピン マニラ・ハイブリッド", zh: "菲律宾马尼拉 · 混合" },
      period: { text: { ko: "정규직 · 주 40시간", en: "Full-time · 40 h", ja: "正社員・週40時間", zh: "全职 · 每周 40 小时" } },
      title: { ko: "원격 고객지원 리드 (영어)", en: "Remote support lead (English)", ja: "リモートカスタマーサポートリード（英語）", zh: "远程客服主管（英语）" },
      desc: { ko: "영어 고객지원 팀 6명을 이끕니다. 월 1회 마닐라 오피스에 방문합니다.",
              en: "Lead a six-person English support team. One visit to the Manila office each month." },
      req: { ko: ["영어 원어민 수준", "고객지원 리드 경험", "주 40시간 근무"],
             en: ["Native-level English", "Support team lead experience", "40 hours a week"] } }
  ];

  var PROMOS = [
    { n: "01", flag: { ko: "론칭 초기", en: "Launch", ja: "ローンチ初期", zh: "上线初期" },
      title: { ko: "1일 1회 무료 공고 + 첫 달 수수료 0%", en: "One free post a day + 0% fee for the first month", ja: "1日1件の無料掲載＋初月手数料0%", zh: "每天 1 条免费招聘 + 首月 0% 费用" },
      sub: { ko: "웰컴 패스 · 가입 후 30일", en: "Welcome pass · first 30 days", ja: "ウェルカムパス・登録後30日", zh: "新客通行证 · 注册后 30 天" },
      goal: { ko: "초기 유동성 확보. 공고가 없으면 작업자도 오지 않습니다.", en: "Seed liquidity: without posts, workers do not come.", ja: "初期流動性の確保。求人がなければワーカーも来ません。", zh: "获取初期流动性：没有职位，工作者也不会来。" },
      who: { ko: "신규 가입 사업장 (사업자 인증 완료)", en: "New businesses with verified registration", ja: "新規登録の事業者（事業者認証済み）", zh: "新注册且完成企业认证的企业" },
      cond: { ko: "30일 안에 최대 10건 또는 감면액 {m300} 중 먼저 도달한 쪽에서 종료. 동일 사업자번호·대표자·정산계좌의 중복 가입 불가. 작업자 본인 공고 금지.",
              en: "Ends at 10 jobs or {m300} of waived fees within 30 days, whichever comes first. One signup per business number, representative and payout account. Workers cannot post their own jobs.",
              ja: "30日以内に最大10件、または減免額{m300}のいずれかに達した時点で終了。同一の事業者番号・代表者・振込口座での重複登録は不可。ワーカー本人の掲載は禁止。",
              zh: "30 天内最多 10 条，或减免金额达到 {m300} 时结束，以先到者为准。同一企业编号、代表人和结算账户不可重复注册。工作者本人不得发布。" },
      cost: { ko: "변동비 — 성사된 거래의 수수료만 면제, 고정비 0원", en: "Variable only — fees waived on completed jobs, no fixed cost", ja: "変動費のみ — 成約した取引の手数料を免除、固定費0", zh: "仅变动成本 — 只免除成交交易的费用，无固定成本" },
      kpi: { ko: "첫 30일 공고 사업장 수 · 첫 거래 성사율 · 30일 잔존율", en: "Businesses posting in 30 days · first-job fill rate · 30-day retention", ja: "初月の掲載事業者数・初回成約率・30日継続率", zh: "首月发布企业数 · 首单成交率 · 30 天留存" } },

    { n: "02", flag: { ko: "성장기", en: "Growth", ja: "成長期", zh: "成长期" },
      title: { ko: "소상공인·사회적기업 우선 노출", en: "Priority listing for small business and social enterprise", ja: "小規模事業者・社会的企業の優先表示", zh: "小微企业与社会企业优先展示" },
      sub: { ko: "ESG 슬롯 4주 무료 체험", en: "Four weeks of free ESG placement", ja: "ESG枠4週間の無料体験", zh: "ESG 展位 4 周免费体验" },
      goal: { ko: "신뢰할 수 있는 공고를 늘리고 ESG 파트너를 확보합니다.", en: "Add trustworthy posts and build the ESG partner pool.", ja: "信頼できる求人を増やし、ESGパートナーを確保します。", zh: "增加可信职位，积累 ESG 伙伴。" },
      who: { ko: "소상공인 확인서, (예비)사회적기업, 협동조합 증빙 사업장", en: "Businesses with a small-business certificate, social enterprise status or cooperative proof", ja: "小規模事業者確認書、社会的企業（予備）認証、協同組合の証明を持つ事業者", zh: "持有小微企业证明、社会企业（预备）认证或合作社证明的企业" },
      cond: { ko: "1사업장 1회, 4주, 주 1회 노출 (정가 {m19}/주 → {m76} 상당). 최근 90일 마감률 80% 미만이거나 보수 하한을 어기면 회수. 인증서 위조 시 제재.",
              en: "Once per business, four weeks, one placement a week (worth {m76} at {m19}/week). Withdrawn if the 90-day fill rate falls below 80% or pay undercuts the floor. Forged certificates are sanctioned.",
              ja: "1事業者1回、4週間、週1回の表示（定価{m19}/週 → {m76}相当）。直近90日の充足率が80%未満、または報酬下限を下回る場合は回収。証明書の偽造は制裁対象。",
              zh: "每家企业 1 次、4 周、每周 1 次展示（原价每周 {m19}，合计约 {m76}）。近 90 天招满率低于 80% 或报酬低于下限将收回。伪造证明将被处罚。" },
      cost: { ko: "광고 재고로 지급 — 현금 0원 (기회비용 {m76})", en: "Paid in ad inventory — no cash (opportunity cost {m76})", ja: "広告在庫で支給 — 現金0（機会費用{m76}）", zh: "以广告库存支付 — 零现金（机会成本 {m76}）" },
      kpi: { ko: "인증 사업장 수 · 슬롯 공고 지원 전환율 · 파트너 재계약률", en: "Verified partners · application rate on placed jobs · renewal rate", ja: "認証事業者数・掲載求人の応募率・パートナー更新率", zh: "认证企业数 · 展位职位应聘率 · 伙伴续约率" } },

    { n: "03", flag: { ko: "락인", en: "Lock-in", ja: "定着", zh: "留存" },
      title: { ko: "스팟 알바 → 직접 채용 전환 감면", en: "Shift → direct hire fee cut", ja: "スポット→直接雇用への転換割引", zh: "临时用工转正式招聘减免" },
      sub: { ko: "채용 수수료 8% → 4%", en: "Hiring fee 8% → 4%", ja: "採用成功報酬 8% → 4%", zh: "招聘服务费 8% → 4%" },
      goal: { ko: "단기 근무를 정규 채용으로 이어 붙여 이탈을 막습니다.", en: "Turn short shifts into permanent hires and keep both sides.", ja: "短期就業を正規採用につなげ、離脱を防ぎます。", zh: "把短期工作接到正式招聘，减少流失。" },
      who: { ko: "스팟 근무 이력이 있는 사업장·작업자 조합", en: "A business and worker with a completed shift together", ja: "スポット勤務実績のある事業者とワーカーの組み合わせ", zh: "有过临时用工记录的企业与工作者" },
      cond: { ko: "스팟 완료 후 90일 안에 직접 채용 성사, 첫 달 보수 기준 8% → 4%. 1건당 1회, 근로계약서 확인. 허위 채용 신고 시 감면 환수.",
              en: "Hire within 90 days of a completed shift; 8% becomes 4% of first-month pay. Once per hire, with the employment contract checked. A fake hire reverses the discount.",
              ja: "スポット完了後90日以内の直接雇用で、初月報酬の8%→4%。1件につき1回、労働契約書を確認。虚偽の採用届は減免を返還。",
              zh: "临时工作完成后 90 天内正式录用，首月薪资的服务费由 8% 降至 4%。每单一次，需核验劳动合同。虚假录用将追回减免。" },
      cost: { ko: "변동비 — 수수료 4%p 감면, 성사 시에만 발생", en: "Variable — 4 points of fee, only when a hire is completed", ja: "変動費 — 手数料4%pの減免、成約時のみ発生", zh: "变动成本 — 减免 4 个百分点，仅成交时发生" },
      kpi: { ko: "스팟→정규 전환 건수 · 90일 내 재의뢰율 · 3개월 고용 유지율", en: "Shift-to-hire conversions · repeat requests in 90 days · 3-month retention", ja: "スポット→正規の転換数・90日以内の再依頼率・3か月定着率", zh: "临时转正数 · 90 天内复购率 · 3 个月留存" } },

    { n: "04", flag: { ko: "활성화", en: "Activation", ja: "活性化", zh: "激活" },
      title: { ko: "인앱 마이크로 태스크 첫 3건 부스트 배지", en: "First three micro-tasks: boost badge", ja: "アプリ内タスク初3件のブーストバッジ", zh: "应用内小额任务首 3 单加速徽章" },
      sub: { ko: "현금 대신 신뢰 점수와 우선 매칭", en: "Trust score and priority matching instead of cash", ja: "現金の代わりに信頼スコアと優先マッチング", zh: "以信用分和优先匹配代替现金" },
      goal: { ko: "신규 작업자에게 첫 성공 경험을 만들어 줍니다.", en: "Give a new worker a first successful run.", ja: "新規ワーカーに最初の成功体験を作ります。", zh: "让新工作者获得第一次成功体验。" },
      who: { ko: "가입 30일 이내 작업자", en: "Workers within 30 days of joining", ja: "登録30日以内のワーカー", zh: "注册 30 天内的工作者" },
      cond: { ko: "3건 완료·평점 4.5 이상·분쟁 0건. 배지 7일과 우선 매칭 1회. 자전거래·허위 완료가 적발되면 회수하고 계정을 정지.",
              en: "Three completed tasks, a 4.5+ rating and no disputes. A seven-day badge and one priority match. Self-dealing or fake completion means removal and suspension.",
              ja: "3件完了・評価4.5以上・紛争0件。7日間のバッジと優先マッチング1回。自作自演や虚偽完了が判明した場合は回収し、アカウントを停止。",
              zh: "完成 3 单、评分 4.5 以上、无纠纷。获得 7 天徽章和 1 次优先匹配。发现自买自卖或虚假完成将收回并封号。" },
      cost: { ko: "0원 — 노출과 매칭 가중치만 사용", en: "Zero — only placement and matching weight", ja: "0円 — 表示とマッチングの重みのみ", zh: "零成本 — 仅使用曝光与匹配权重" },
      kpi: { ko: "신규 작업자 3건 완료율 · 첫 30일 잔존율 · 평균 첫 응답 시간", en: "New workers reaching three tasks · 30-day retention · median first reply", ja: "新規ワーカーの3件完了率・初月継続率・初回返信の中央値", zh: "新工作者完成 3 单比例 · 首月留存 · 首次回复中位时间" } },

    { n: "05", flag: { ko: "바이럴", en: "Referral", ja: "紹介", zh: "推荐" },
      title: { ko: "양방향 추천 크레딧", en: "Two-sided referral credits", ja: "双方向の紹介クレジット", zh: "双向推荐券" },
      sub: { ko: "초대 1명당 공고권 1장", en: "One posting credit per invite", ja: "招待1人につき掲載チケット1枚", zh: "每邀请 1 人得 1 张发布券" },
      goal: { ko: "광고비 대신 크레딧으로 낮은 비용의 확산을 만듭니다.", en: "Grow cheaply with credits rather than ad spend.", ja: "広告費の代わりにクレジットで低コストの拡散を作ります。", zh: "用抵扣券代替广告费，低成本扩散。" },
      who: { ko: "거래를 1회 이상 완료한 사업장·작업자", en: "Businesses and workers with at least one completed job", ja: "取引を1回以上完了した事業者・ワーカー", zh: "完成过至少 1 单的企业与工作者" },
      cond: { ko: "초대받은 사람이 첫 거래를 완료해야 지급. 사업장은 월 5장, 작업자는 부스트 1회까지. 크레딧은 공고·부스트에만 쓰고 현금 환불 불가. 자기초대·동일 기기 적발 시 소멸.",
              en: "Paid when the invited person completes a first job. Up to five credits a month for businesses, one boost for workers. Credits apply only to posts and boosts, never cash. Self-invites or duplicate devices void them.",
              ja: "招待された人が初回取引を完了すると付与。事業者は月5枚、ワーカーはブースト1回まで。クレジットは掲載・ブーストにのみ使え、現金返金は不可。自作自演・同一端末は無効。",
              zh: "被邀请人完成首单后发放。企业每月最多 5 张，工作者 1 次加推。抵扣券仅用于发布与加推，不可折现。自邀或同设备将作废。" },
      cost: { ko: "현금 0원 — 재고 크레딧 (정가 {m5}/장)", en: "No cash — inventory credits (list price {m5} each)", ja: "現金0 — 在庫クレジット（定価{m5}/枚）", zh: "零现金 — 库存抵扣券（原价每张 {m5}）" },
      kpi: { ko: "추천 가입 전환율 · 추천 CAC · 크레딧 사용률", en: "Invite conversion · referred CAC · credit usage", ja: "紹介登録の転換率・紹介CAC・クレジット利用率", zh: "邀请转化率 · 推荐 CAC · 抵扣券使用率" } }
  ];

  /* ---------- state ---------- */
  var fStage = "all", fForm = "all", fLen = "all", query = "";
  var track = "1";
  var TRACK_TIER = { "1": "1", "2": "3", "3": "4" };
  var appliedIds = load("ww3_applied", []);
  if (!Array.isArray(appliedIds)) appliedIds = [];
  var myPosts = load("ww3_posts", []);
  if (!Array.isArray(myPosts)) myPosts = [];
  var quota = load("ww3_quota", null);
  if (!quota || quota.date !== todayKey()) quota = { date: todayKey(), used: 0, bought: "" };
  var commitments = load("ww3_commit", {});
  if (!commitments || typeof commitments !== "object") commitments = {};
  var judge = load("ww3_judge", null);
  var currentJobId = null;
  var lastFocus = null;

  function allJobs() { return myPosts.concat(JOBS); }
  function jobById(id) {
    var list = allJobs();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function haystack(j) {
    return [JSON.stringify(j.title || ""), JSON.stringify(j.co || ""), JSON.stringify(j.loc || ""), payText(j)].join(" ").toLowerCase();
  }

  /* ---------- language ---------- */
  function applyLang(l) {
    langState = LANGS.indexOf(l) > -1 ? l : "en";
    var L = LOC[langState];
    document.documentElement.setAttribute("lang", L.hl);
    $$("[data-t]").forEach(function (n) { n.innerHTML = t(n.getAttribute("data-t")); });
    $$("[data-t-ph]").forEach(function (n) { n.setAttribute("placeholder", t(n.getAttribute("data-t-ph"))); });
    $$("[data-t-alt]").forEach(function (n) { n.setAttribute("alt", t(n.getAttribute("data-t-alt"))); });
    var sel = $("#langSel"); if (sel) sel.value = langState;
    save("ww3_lang", langState);

    document.title = t("meta.title");
    setMeta("name", "description", t("meta.desc"));
    setMeta("property", "og:title", t("meta.title"));
    setMeta("property", "og:description", t("meta.desc"));
    setMeta("property", "og:locale", L.og);

    var asOf = $("#asOf");
    if (asOf) asOf.textContent = t("market.asOf", { date: dateText(), cur: L.cur });
    var orig = $("[data-t='market.original']");
    if (orig) orig.hidden = !(langState === "ja" || langState === "zh");
    var tn = $("#toast");
    if (tn) tn.classList.remove("on");

    renderFormSelects();
    buildFilters();
    renderJobs();
    renderPromos();
    renderPosts();
    renderQuota(true);
    renderCalc();
    renderFeature();
    renderJudge();
    if (currentJobId) { var j = jobById(currentJobId); if (j) openJob(j, true); }
  }

  /* ---------- filters ---------- */
  function filterDefs() {
    return [
      { name: "stage", label: "market.stage", current: fStage, opts: [
        { v: "all", label: t("market.all") }, { v: "1", label: t("stage.1") }, { v: "2", label: t("stage.2") },
        { v: "3", label: t("stage.3") }, { v: "4", label: t("stage.4") }] },
      { name: "form", label: "market.form", current: fForm, opts: [
        { v: "all", label: t("market.all") }, { v: "remote", label: t("form.remote") },
        { v: "onsite", label: t("form.onsite") }, { v: "hybrid", label: t("form.hybrid") }] },
      { name: "len", label: "market.length", current: fLen, opts: [
        { v: "all", label: t("market.all") }, { v: "micro", label: t("len.micro") },
        { v: "short", label: t("len.short") }, { v: "mid", label: t("len.mid") }] }
    ];
  }
  function buildFilters() {
    var wrap = $("#filters");
    if (!wrap) return;
    wrap.innerHTML = "";
    filterDefs().forEach(function (def) {
      var row = el("div", "frow");
      row.appendChild(el("span", "fl", t(def.label)));
      def.opts.forEach(function (o) {
        var b = el("button", "chip", o.label);
        b.type = "button";
        b.setAttribute("aria-pressed", String(o.v === def.current));
        b.addEventListener("click", function () {
          if (def.name === "stage") fStage = o.v;
          if (def.name === "form") fForm = o.v;
          if (def.name === "len") fLen = o.v;
          buildFilters(); renderJobs();
        });
        row.appendChild(b);
      });
      wrap.appendChild(row);
    });
  }

  /* ---------- jobs ---------- */
  function filteredJobs() {
    var q = query.trim().toLowerCase();
    return allJobs().filter(function (j) {
      if (fStage !== "all" && String(j.tier) !== fStage) return false;
      if (fForm !== "all" && j.form !== fForm) return false;
      if (fLen !== "all" && j.len !== fLen) return false;
      if (q && haystack(j).indexOf(q) === -1) return false;
      return true;
    });
  }

  function jobCard(j) {
    var card = el("article", "job");
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", pick(j.title));
    var tags = el("div", "job-tags");
    if (j.mine) tags.appendChild(el("span", "tag mine", t("job.mine")));
    tags.appendChild(el("span", "tag t", t("stage." + j.tier)));
    tags.appendChild(el("span", "tag", t("form." + j.form)));
    tags.appendChild(el("span", "tag", t("len." + j.len)));
    if (appliedIds.indexOf(j.id) > -1) tags.appendChild(el("span", "tag applied", t("job.applied")));
    if (commitments[j.id]) tags.appendChild(el("span", "tag t", t("m.confirmedCommit")));
    if (j.track) tags.appendChild(el("span", "tag", t("track." + j.track + "s")));
    if (j.ad) tags.appendChild(el("span", "tag mine", t(j.ad === "hero" ? "paid.top" : "paid.boost")));
    card.appendChild(tags);
    card.appendChild(el("h3", null, pick(j.title)));
    card.appendChild(el("div", "co", pick(j.co) + " · " + pick(j.loc)));
    var foot = el("div", "job-foot");
    foot.appendChild(el("span", "pay", payText(j)));
    foot.appendChild(el("span", "job-go", t("job.view") + " →"));
    card.appendChild(foot);
    function open() { openJob(j); }
    card.addEventListener("click", open);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    return card;
  }

  function renderJobs() {
    var listEl = $("#joblist");
    if (!listEl) return;
    var shown = filteredJobs();
    listEl.innerHTML = "";
    shown.forEach(function (j) { listEl.appendChild(jobCard(j)); });
    var count = $("#fCount");
    if (count) count.textContent = t("market.count", { n: shown.length });
    var empty = $("#empty");
    if (empty) empty.hidden = shown.length > 0;
  }

  /* ---------- job modal ---------- */
  function openJob(j, keepScroll) {
    var sheet = $("#sheet"), overlay = $("#overlay");
    if (!sheet || !overlay) return;
    if (!keepScroll) lastFocus = document.activeElement;
    currentJobId = j.id;
    sheet.innerHTML = "";

    var top = el("div", "sheet-top");
    var tags = el("div", "job-tags");
    if (j.mine) tags.appendChild(el("span", "tag mine", t("job.mine")));
    tags.appendChild(el("span", "tag t", t("stage." + j.tier)));
    tags.appendChild(el("span", "tag", t("form." + j.form)));
    tags.appendChild(el("span", "tag", t("len." + j.len)));
    var x = el("button", "x", "✕");
    x.type = "button";
    x.setAttribute("aria-label", t("m.close"));
    x.addEventListener("click", closeJob);
    top.appendChild(tags); top.appendChild(x);
    sheet.appendChild(top);

    var body = el("div", "sheet-body");
    var h2 = el("h2", null, pick(j.title));
    h2.id = "sheetTitle";
    body.appendChild(h2);

    var co = el("div", "co");
    co.appendChild(el("span", null, pick(j.co)));
    if (j.verified) co.appendChild(el("span", "vbadge", t("m.verified")));
    if (j.minWageOk) co.appendChild(el("span", "vbadge", t("m.minwage")));
    if (j.instant) co.appendChild(el("span", "vbadge", t("m.instant")));
    body.appendChild(co);

    var applied = appliedIds.indexOf(j.id) > -1;
    var paybox = el("div", "paybox");
    var pleft = el("div");
    pleft.appendChild(el("b", null, payText(j)));
    pleft.appendChild(el("span", null, t("m.payCur", { cur: j.cur || "USD" })));
    paybox.appendChild(pleft);
    paybox.appendChild(el("div", "esc", applied ? t("job.applied") : t("m.escrow")));
    body.appendChild(paybox);

    var kv = el("dl", "kv");
    function row(labelKey, value) {
      var d = el("div");
      d.appendChild(el("dt", null, t(labelKey)));
      d.appendChild(el("dd", null, value));
      kv.appendChild(d);
    }
    row("m.stage", t("stage." + j.tier));
    if (j.track) row("m.track", t("track." + j.track + "s"));
    row("m.form", t("form." + j.form) + " · " + t("len." + j.len));
    row("m.period", periodText(j.period) || "-");
    row("m.contract", t("contract." + (j.contract === "employ" ? "employ" : "contract")));
    row("m.place", pick(j.loc));
    row("m.postedBy", agoText(j.agoMin) || "-");
    body.appendChild(kv);

    if (j.desc && pick(j.desc)) {
      body.appendChild(el("h4", null, t("form.desc")));
      body.appendChild(el("p", "desc", pick(j.desc)));
      if ((langState === "ja" || langState === "zh") && j.desc.ko) {
        body.appendChild(el("p", "fine", t("market.original")));
      }
    }
    var reqs = (j.req && (langState === "ko" ? j.req.ko : j.req.en)) || [];
    if (reqs.length) {
      body.appendChild(el("h4", null, t("m.req")));
      var ul = el("ul", "reqs");
      reqs.forEach(function (r) { ul.appendChild(el("li", null, r)); });
      body.appendChild(ul);
    }
    body.appendChild(el("h4", null, t("m.party")));
    body.appendChild(el("div", "partybox", j.track ? t("track.note" + j.track) : t("m.partyBody")));

    var actions = el("div", "sheet-actions");
    var apply = el("button", "btn btn-primary btn-full", applied ? t("job.applied") : t("m.apply"));
    apply.type = "button";
    apply.disabled = applied;
    apply.addEventListener("click", function () {
      if (appliedIds.indexOf(j.id) === -1) appliedIds.push(j.id);
      save("ww3_applied", appliedIds);
      toast(t("toast.applied"));
      renderJobs();
      openJob(j, true);
    });
    var close = el("button", "btn btn-ghost", t("m.close"));
    close.type = "button";
    close.addEventListener("click", closeJob);
    actions.appendChild(apply); actions.appendChild(close);
    body.appendChild(actions);
    if (applied) body.appendChild(el("p", "applied-note", t("m.applied")));
    body.appendChild(commitBlock(j));

    sheet.appendChild(body);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    if (!keepScroll) { x.focus(); sheet.scrollTop = 0; }
  }

  /* ---------- commitment block (job modal) ---------- */
  function addMin(hhmm, delta) {
    var p = (hhmm || "09:00").split(":");
    var total = Number(p[0]) * 60 + Number(p[1]) + delta;
    total = ((total % 1440) + 1440) % 1440;
    return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
  }
  function stamp(ts) {
    try {
      return new Intl.DateTimeFormat(LOC[langState].intl, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
    } catch (e) { return ""; }
  }
  function commitBlock(j) {
    var box = el("div", "commitbox");
    box.appendChild(el("h4", null, t("m.commitTitle")));
    var c = commitments[j.id];
    if (c) {
      var card = el("div", "commit-card");
      var top = el("div", "cc-top");
      top.appendChild(el("b", null, t("m.confirmedCommit")));
      var chg = el("button", "reset-link", t("m.changeCommit"));
      chg.type = "button";
      chg.style.marginTop = "0";
      chg.addEventListener("click", function () {
        delete commitments[j.id];
        save("ww3_commit", commitments);
        renderJobs();
        openJob(j, true);
      });
      top.appendChild(chg);
      card.appendChild(top);
      var rows = el("div", "commit-rows");
      function r(label, val) {
        var d = el("div");
        d.appendChild(el("span", null, label));
        d.appendChild(el("strong", null, val));
        rows.appendChild(d);
      }
      r(t("m.startTime"), dateLabel(c.date) + " " + c.start);
      r(t("m.endTime"), c.end);
      r(t("m.window"), c.win);
      r(t("m.confirmedAt"), c.atLabel);
      card.appendChild(rows);
      box.appendChild(card);
      return box;
    }
    var form = el("div", "commit-form");
    function field(labelKey, type, value) {
      var w = el("div");
      w.appendChild(el("label", null, t(labelKey)));
      var inp = document.createElement("input");
      inp.type = type;
      inp.value = value;
      w.appendChild(inp);
      form.appendChild(w);
      return inp;
    }
    var d = field("m.startDate", "date", todayKey());
    var s = field("m.startTime", "time", "18:00");
    var e = field("m.endTime", "time", "22:00");
    box.appendChild(form);
    box.appendChild(el("p", "fine", t("m.checkinNote")));
    var btn = el("button", "btn btn-primary btn-sm", t("m.confirmCommit"));
    btn.type = "button";
    btn.style.marginTop = "10px";
    btn.addEventListener("click", function () {
      if (!s.value || !e.value) return;
      commitments[j.id] = {
        date: d.value, start: s.value, end: e.value,
        win: addMin(s.value, -15) + "–" + addMin(s.value, 15),
        atLabel: stamp(Date.now())
      };
      save("ww3_commit", commitments);
      toast(t("m.commitSaved"));
      renderJobs();
      openJob(j, true);
    });
    box.appendChild(btn);
    return box;
  }

  /* ---------- client decision console ---------- */
  function renderJudge() {
    var st = $("#cStatus"), v = $("#verdict"), reset = $("#judgeReset"), prompt = $("#judgePrompt");
    if (!st) return;
    $$("#judgeBtns button").forEach(function (b) { b.disabled = !!judge; });
    if (!judge) {
      st.textContent = t("console.status");
      st.className = "status";
      if (v) { v.hidden = true; v.innerHTML = ""; }
      if (reset) reset.hidden = true;
      if (prompt) prompt.hidden = false;
      return;
    }
    var map = { extend: "console.statusExtend", rework: "console.statusRework", reduce: "console.statusReduce", refund: "console.statusRefund", penalty: "console.statusPenalty" };
    var caps = { extend: "Extend", rework: "Rework", reduce: "Reduce", refund: "Refund", penalty: "Penalty" };
    var cap = caps[judge.type] || "Extend";
    st.textContent = t(map[judge.type] || "console.status");
    st.className = "status ok";
    if (v) {
      v.hidden = false;
      v.innerHTML = "";
      v.appendChild(el("b", null, t("judge." + judge.type)));
      v.appendChild(el("span", null, t("judge.v" + cap)));
      v.appendChild(el("span", "rec", t("console.record", { time: stamp(judge.at) })));
    }
    if (reset) reset.hidden = false;
    if (prompt) prompt.hidden = true;
  }

  function closeJob() {
    var overlay = $("#overlay");
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.style.overflow = "";
    currentJobId = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- hire form ---------- */
  function renderFormSelects() {
    var tier = $("#pTier"), form = $("#pForm"), len = $("#pLen"), unit = $("#pUnit"), country = $("#pCountry"), industry = $("#pIndustry");
    if (!tier) return;
    function fill(sel, opts) {
      var prev = sel.value;
      sel.innerHTML = "";
      opts.forEach(function (o) {
        var op = document.createElement("option");
        op.value = o.v; op.textContent = o.label;
        sel.appendChild(op);
      });
      if (prev) sel.value = prev;
    }
    fill(tier, [{ v: "1", label: t("stage.1") }, { v: "2", label: t("stage.2") }, { v: "3", label: t("stage.3") }, { v: "4", label: t("stage.4") }]);
    fill(form, [{ v: "remote", label: t("form.remote") }, { v: "onsite", label: t("form.onsite") }, { v: "hybrid", label: t("form.hybrid") }]);
    fill(len, [{ v: "micro", label: t("len.micro") }, { v: "short", label: t("len.short") }, { v: "mid", label: t("len.mid") }]);
    fill(unit, [{ v: "task", label: t("unit.task") }, { v: "hour", label: t("unit.hour") }, { v: "day", label: t("unit.day") }, { v: "month", label: t("unit.month") }, { v: "year", label: t("unit.year") }]);
    fill(country, [{ v: "KR", label: t("form.countryKR") }, { v: "US", label: t("form.countryUS") }, { v: "JP", label: t("form.countryJP") }, { v: "DE", label: t("form.countryDE") }, { v: "OTHER", label: t("form.countryOTHER") }]);
    fill(industry, [{ v: "1", label: t("industry.1") }, { v: "2", label: t("industry.2") }, { v: "3", label: t("industry.3") }, { v: "4", label: t("industry.4") }, { v: "5", label: t("industry.5") }, { v: "6", label: t("industry.6") }, { v: "7", label: t("industry.7") }]);
    renderTrackNote();
    updateGuard();
  }

  function countryKey() { var c = $("#pCountry"); return c ? c.value : "KR"; }
  function countryCfg() { return COUNTRIES[countryKey()] || COUNTRIES.OTHER; }
  function trackNeedsFloor() { return track === "2" || track === "3"; }
  function setTrack(n) {
    track = n;
    $$("#pTrack .trackbtn").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-track") === n)); });
    var tier = $("#pTier");
    if (tier) tier.value = TRACK_TIER[n] || "1";
    renderTrackNote();
    updateGuard();
  }
  function renderTrackNote() {
    var note = $("#pTrackNote");
    if (!note) return;
    note.textContent = t("track.note" + track);
  }
  function hourlyOf(amount, unit, taskHours, cfg) {
    if (!amount) return 0;
    if (unit === "hour") return amount;
    if (unit === "day") return amount / cfg.dayH;
    if (unit === "month") return amount / cfg.monthH;
    if (unit === "year") return amount / (cfg.monthH * 12);
    return amount / Math.max(0.25, taskHours || 2);
  }
  function guardState() {
    var cfg = countryCfg();
    var amount = Number(($("#pPay") || {}).value || 0);
    var curCode = SYMCUR[($("#pCur") || {}).value] || cfg.cur;
    var inCountry = amount * (FX[curCode] || 1) / (FX[cfg.cur] || 1);
    var unit = ($("#pUnit") || {}).value || "task";
    var th = Number(($("#pTaskHours") || {}).value || 2);
    var hourly = hourlyOf(inCountry, unit, th, cfg);
    return { cfg: cfg, amount: amount, curCode: curCode, unit: unit, hourly: hourly, hasFloor: cfg.hourly > 0, ok: !cfg.hourly || hourly >= cfg.hourly };
  }
  function updateGuard() {
    var box = $("#pGuard");
    if (!box) return;
    var g = guardState();
    var thWrap = $("#taskHoursWrap");
    if (thWrap) thWrap.hidden = g.unit !== "task";
    box.className = "guard";
    box.innerHTML = "";
    if (!trackNeedsFloor()) {
      box.className = "guard ok";
      box.appendChild(el("b", null, t("guard.track1Title")));
      box.appendChild(el("span", null, t("guard.free1")));
      return;
    }
    if (!g.hasFloor) {
      box.appendChild(el("b", null, t("guard.noFloor")));
      return;
    }
    var floor = moneyIn(g.cfg.hourly, g.cfg.cur);
    if (!g.amount) {
      box.appendChild(el("b", null, t("guard.floor", { floor: floor, date: g.cfg.asOf })));
      return;
    }
    box.className = "guard " + (g.ok ? "ok" : "low");
    box.appendChild(el("b", null, t(g.ok ? "guard.ok" : "guard.low", { hourly: moneyIn(g.hourly, g.cfg.cur), floor: floor })));
    if (!g.ok) box.appendChild(el("span", null, t("guard.lowNote")));
    else box.appendChild(el("span", null, t("guard.asOf", { date: g.cfg.asOf, src: g.cfg.src[langState] || g.cfg.src.en })));
  }
  function findProhibited(text) {
    var low = (text || "").toLowerCase();
    for (var i = 0; i < PROHIBITED.length; i++) {
      if (low.indexOf(PROHIBITED[i].toLowerCase()) > -1) return PROHIBITED[i];
    }
    return "";
  }

  function renderQuota(quiet) {
    var v = $("#qVal");
    if (v) v.textContent = quota.used > 0 ? t("quota.used") : t("quota.free");
    var box = $("#limitBox");
    if (box) box.hidden = quota.used < 1;
    if (!quiet) renderPosts();
  }

  function readForm() {
    var title = $("#pTitle").value.trim();
    var pay = $("#pPay").value;
    if (!title || !pay || Number(pay) <= 0) return null;
    var tier = $("#pTier").value;
    var g = guardState();
    return {
      id: "me-" + Date.now(),
      tier: Number(tier), form: $("#pForm").value, len: $("#pLen").value,
      contract: track === "1" ? "contract" : "employ",
      verified: false, mine: true,
      country: countryKey(), minWageOk: trackNeedsFloor() && g.hasFloor && g.ok, track: track,
      amount: Number(pay), cur: g.curCode, unit: $("#pUnit").value,
      co: { ko: "내 사업장", en: "My business", ja: "自社", zh: "我的企业" },
      loc: { ko: $("#pPlace").value.trim() || "-", en: $("#pPlace").value.trim() || "-" },
      period: { text: { ko: "공고 참조", en: "See posting", ja: "求人参照", zh: "见招聘说明" } },
      agoMin: 0,
      title: { ko: title, en: title },
      desc: { ko: $("#pDesc").value.trim(), en: $("#pDesc").value.trim() },
      req: { ko: [], en: [] }
    };
  }


  /* ---------- 도배 방지 · 10일 게시 · 3회 한도 ---------- */
  var POST_DAYS = 10, POST_MAX = 3, SIM_LIMIT = 0.62;
  var OTHER_ORGS = [
    { acct: "@mart_a", title: "주말 매장 진열 보조 2명", place: "대구 서구", org: "1234567890" },
    { acct: "@cafe_b", title: "카페 오픈 준비 홀 서빙", place: "대구 중구", org: "9876543210" },
    { acct: "@logi_c", title: "새벽 물류 상차 보조", place: "대구 북구", org: "5551234567" }
  ];
  function normKo(x) {
    return String(x || "").toLowerCase()
      .replace(/[\s\u00a0]+/g, "")
      .replace(/[·.,:;!?"'“”‘’()\[\]{}<>\-_/\\|~`^%$#@*+=]/g, "");
  }
  function hash32(x) {
    var h = 5381, s = normKo(x);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return ("0000000" + h.toString(36)).slice(-7);
  }
  function grams(x) {
    var s = normKo(x), out = {};
    if (s.length < 2) { if (s) out[s] = 1; return out; }
    for (var i = 0; i < s.length - 1; i++) { var g = s.substr(i, 2); out[g] = (out[g] || 0) + 1; }
    return out;
  }
  function similar(a, b) {
    var A = grams(a), B = grams(b), inter = 0, uni = 0, k;
    for (k in A) if (A.hasOwnProperty(k)) { uni++; if (B[k]) inter++; }
    for (k in B) if (B.hasOwnProperty(k) && !A[k]) uni++;
    return uni ? inter / uni : 0;
  }
  function fpOf(title, place) { return hash32(title + "|" + place); }
  function orgOf(biz, tel, title, place) {
    var raw = normKo(biz) + "|" + normKo(tel);
    if (normKo(biz) || normKo(tel)) return "H" + hash32(raw);
    return "N" + hash32(title + "|" + place);
  }
  function daysLeft(j) {
    if (!j || !j.expires) return null;
    var d = Math.ceil((j.expires - Date.now()) / 86400000);
    return d > 0 ? d : 0;
  }
  function dupCheck(title, place, biz, tel, strict) {
    var fp = fpOf(title, place), org = orgOf(biz, tel, title, place);
    var same = 0, mine = 0, i;
    for (i = 0; i < myPosts.length; i++) {
      if (myPosts[i].fp === fp) { same++; if (myPosts[i].org === org) mine++; }
    }
    var hit = null, best = 0, hitSameOrg = false;
    for (i = 0; i < OTHER_ORGS.length; i++) {
      var o = OTHER_ORGS[i];
      var sim = similar(title + " " + place, o.title + " " + o.place);
      var sameOrg = ("H" + hash32(o.org)) === org && (normKo(biz) || normKo(tel));
      if (sim >= SIM_LIMIT) {
        if (sameOrg && !hitSameOrg) { best = sim; hit = o; hitSameOrg = true; }
        else if (!hitSameOrg && sim > best) { best = sim; hit = o; }
      }
    }
    var verdict = "pass", why = "";
    if (same >= POST_MAX) { verdict = "three"; why = "same3"; }
    else if (mine === 0 && ((hitSameOrg && best >= SIM_LIMIT) || (strict && hit && best >= 0.90))) {
      verdict = "spam"; why = "spam";
    }
    return { fp: fp, org: org, same: same, mine: mine, hit: hit, sim: best, hitSameOrg: hitSameOrg, verdict: verdict, why: why };
  }

  function submitPost(paidKey) {
    var data = readForm();
    var err = $("#pErr");
    if (!data) { if (err) { err.hidden = false; err.textContent = t("form.err"); } $("#pTitle").focus(); return; }
    var g = guardState();
    if (trackNeedsFloor() && g.hasFloor && g.hourly < g.cfg.hourly) {
      if (err) {
        err.hidden = false;
        err.textContent = t("guard.low", { hourly: moneyIn(g.hourly, g.cfg.cur), floor: moneyIn(g.cfg.hourly, g.cfg.cur) }) + " · " + t("guard.lowNote");
      }
      $("#pPay").focus();
      return;
    }
    var bad = findProhibited(data.title.ko + " " + data.desc.ko);
    if (bad) {
      if (err) { err.hidden = false; err.textContent = t("form.filtered", { word: bad }); }
      return;
    }
    var dup = dupCheck(data.title.ko, data.loc.ko === "-" ? "" : data.loc.ko, $("#pBiz") ? $("#pBiz").value : "", $("#pTel") ? $("#pTel").value : "");
    if (dup.verdict === "three") {
      if (err) { err.hidden = false; err.textContent = t("rule.err3"); }
      return;
    }
    if (dup.verdict === "spam") {
      if (err) { err.hidden = false; err.textContent = t("rule.errSpam", { acct: dup.hit.acct, pct: Math.round(dup.sim * 100) }); }
      return;
    }
    data.fp = dup.fp;
    data.org = dup.org;
    data.expires = Date.now() + POST_DAYS * 86400000;
    if (err) { err.hidden = true; err.textContent = t("form.err"); }
    if (quota.used < 1) {
      myPosts.unshift(data);
      quota.used = 1;
      save("ww3_posts", myPosts);
      save("ww3_quota", quota);
      toast(t("toast.posted"));
      resetForm();
      renderQuota(); renderJobs();
      return;
    }
    if (!paidKey) {
      $("#limitBox").hidden = false;
      $("#limitBox").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    data.paid = paidKey;
    data.ad = paidKey === "medium" ? "medium" : (paidKey === "hero" ? "hero" : "");
    myPosts.unshift(data);
    quota.used = 2;
    quota.bought = paidKey;
    save("ww3_posts", myPosts);
    save("ww3_quota", quota);
    toast(t("toast.paid"));
    resetForm();
    renderQuota(); renderJobs();
  }

  function resetForm() {
    $("#pTitle").value = "";
    $("#pPay").value = "";
    $("#pPlace").value = "";
    $("#pDesc").value = "";
    var err = $("#pErr"); if (err) err.hidden = true;
  }

  function renderPosts() {
    var wrap = $("#myPosts");
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!myPosts.length) {
      wrap.appendChild(el("p", "post-empty", t("posts.none")));
      return;
    }
    myPosts.slice(0, 6).forEach(function (j) {
      var row = el("button", "post-item");
      row.type = "button";
      row.style.cssText = "cursor:pointer;background:none;border:0;border-bottom:1px dashed var(--line);width:100%;text-align:left";
      var tl = el("span", null, pick(j.title));
      var dl = daysLeft(j);
      if (dl != null) {
        var tag = el("i", "daysleft", dl > 0 ? t("rule.leftDays", { n: dl }) : t("rule.expired"));
        tag.style.cssText = "font-style:normal;display:block;font-size:10px;font-weight:800;color:var(--brand);margin-top:2px";
        tl.appendChild(tag);
      }
      row.appendChild(tl);
      row.appendChild(el("b", null, payText(j)));
      row.addEventListener("click", function () { openJob(j); });
      wrap.appendChild(row);
    });
  }

  function renderFeature() {
    var pay = $("#featPay");
    if (!pay) return;
    var j = jobById("j8");
    if (j) pay.textContent = payText(j);
  }

  /* ---------- promotions ---------- */
  function renderPromos() {
    var wrap = $("#promoList");
    if (!wrap) return;
    wrap.innerHTML = "";
    PROMOS.forEach(function (p) {
      var card = el("article", "promo");
      var hd = el("div", "hd");
      hd.appendChild(el("span", "num", p.n));
      hd.appendChild(el("span", "flag", pick(p.flag)));
      card.appendChild(hd);
      card.appendChild(el("h3", null, pick(p.title)));
      card.appendChild(el("p", "sub", pick(p.sub)));
      var dl = el("dl", "dl");
      [["promo.goal", p.goal], ["promo.who", p.who], ["promo.cond", p.cond], ["promo.cost", p.cost], ["promo.kpi", p.kpi]].forEach(function (pair) {
        var row = el("div");
        row.appendChild(el("dt", null, t(pair[0])));
        row.appendChild(el("dd", null, pick(pair[1])));
        dl.appendChild(row);
      });
      card.appendChild(dl);
      wrap.appendChild(card);
    });
  }

  /* ---------- calculator (values held in USD, shown localised) ---------- */
  function calcInputs() {
    return {
      posts: Number($("#rPosts").value),
      gmv: Number($("#rGmv").value),
      hires: Number($("#rHires").value),
      salary: Number($("#rSalary").value),
      refs: Number($("#rRefs").value)
    };
  }
  function renderCalc() {
    var v = calcInputs();
    $("#vPosts").textContent = num(v.posts);
    $("#vGmv").textContent = fmtMoneyUsd(v.gmv);
    $("#vHires").textContent = num(v.hires);
    $("#vSalary").textContent = fmtMoneyUsd(v.salary);
    $("#vRefs").textContent = num(v.refs);

    var welcomeRaw = v.gmv * 0.10;
    var welcome = Math.min(welcomeRaw, 300);
    var welcomeCapped = welcomeRaw > 300;
    var esg = 76;
    var convert = v.hires * v.salary * 0.04;
    var refCredit = Math.min(v.refs, 5) * 5;
    var total = welcome + esg + convert + refCredit;
    var rate = v.gmv > 0 ? (total / v.gmv * 100) : 0;

    $("#calcTotal").textContent = fmtMoneyUsd(total);
    $("#calcRate").textContent = (Math.round(rate * 10) / 10) + "%";

    var list = $("#calcBreak");
    list.innerHTML = "";
    function line(label, amount, capNote) {
      var li = el("li");
      var s = el("span", null, label);
      if (capNote) s.appendChild(el("span", "cap", t("calc.cap")));
      li.appendChild(s);
      li.appendChild(el("b", null, amount));
      list.appendChild(li);
    }
    line(t("calc.bd1"), fmtMoneyUsd(welcome), welcomeCapped);
    line(t("calc.bd2"), fmtMoneyUsd(esg));
    line(t("calc.bd3"), fmtMoneyUsd(convert));
    line(t("calc.bd4"), fmtMoneyUsd(0));
    line(t("calc.bd5"), fmtMoneyUsd(refCredit));
  }

  /* ---------- misc ---------- */
  var toastTimer = null;
  function toast(msg) {
    var node = $("#toast");
    if (!node) return;
    node.textContent = msg;
    node.classList.add("on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove("on"); }, 2600);
  }
  function scrollToId(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var header = document.querySelector(".site-header");
    var offset = (header ? header.offsetHeight : 68) + 10;
    var y = target.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  }

  function boot() {
    renderFormSelects();
    buildFilters();
    renderJobs();
    renderPromos();
    renderPosts();
    renderQuota(true);
    renderCalc();
    renderFeature();
    renderJudge();

    var saved = null;
    try {
      var qp = new URLSearchParams(window.location.search).get("lang");
      if (qp) {
        qp = qp.toLowerCase();
        if (/^(zh|zh-hans|zh-cn)/.test(qp)) qp = "zh";
        else if (/^ja/.test(qp)) qp = "ja";
        else if (/^ko/.test(qp)) qp = "ko";
        else if (/^en/.test(qp)) qp = "en";
        if (LANGS.indexOf(qp) > -1) saved = qp;
      }
    } catch (e) {}
    if (!saved) saved = load("ww3_lang", null);
    if (!saved) {
      var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
      saved = /^ko/i.test(nav) ? "ko" : (/^ja/i.test(nav) ? "ja" : (/^zh/i.test(nav) ? "zh" : "en"));
    }
    applyLang(saved);

    var sel = $("#langSel");
    if (sel) sel.addEventListener("change", function () { applyLang(sel.value); });

    $$("#pTrack .trackbtn").forEach(function (b) {
      b.addEventListener("click", function () { setTrack(b.getAttribute("data-track")); });
    });
    setTrack("1");

    $("#search").addEventListener("input", function (e) { query = e.target.value; renderJobs(); });
    $("#fReset").addEventListener("click", function () {
      fStage = fForm = fLen = "all"; query = ""; $("#search").value = "";
      buildFilters(); renderJobs();
    });

    $$(".tier").forEach(function (b) {
      b.addEventListener("click", function () {
        fStage = b.getAttribute("data-tier"); fForm = "all"; fLen = "all";
        buildFilters(); renderJobs();
        scrollToId("market");
      });
    });

    $$("[data-scroll]").forEach(function (b) {
      b.addEventListener("click", function () { scrollToId(b.getAttribute("data-scroll")); });
    });
    $$("[data-feature]").forEach(function (b) {
      b.addEventListener("click", function () {
        var j = jobById(b.getAttribute("data-feature"));
        if (j) openJob(j);
      });
    });

    $("#postForm").addEventListener("submit", function (e) { e.preventDefault(); submitPost(null); });
    ["pPay", "pTaskHours"].forEach(function (id) { var n = $("#" + id); if (n) n.addEventListener("input", updateGuard); });
    var unitSel = $("#pUnit");
    if (unitSel) unitSel.addEventListener("change", updateGuard);
    var ctrySel = $("#pCountry");
    if (ctrySel) ctrySel.addEventListener("change", function () {
      var cfg = countryCfg();
      var sym = CURSYM[cfg.cur] || "$";
      if (sym === "CN¥") sym = "$";
      $("#pCur").value = sym;
      updateGuard();
    });
    $$("[data-paid]").forEach(function (b) {
      b.addEventListener("click", function () { submitPost(b.getAttribute("data-paid")); });
    });
    var runBtn = $("#spamRun");
    if (runBtn) runBtn.addEventListener("click", function () {
      var ti = $("#sTitle").value.trim(), pl = $("#sPlace").value.trim(), og = $("#sOrg").value.trim();
      var out = $("#spamOut");
      if (!ti) { out.className = "spamout on"; out.innerHTML = "<b>" + t("spam.need") + "</b>"; return; }
      var r = dupCheck(ti, pl, og, "", true);
      var tone = r.verdict === "pass" ? "pass" : "block";
      var head = r.verdict === "pass" ? t("spam.pass") : (r.verdict === "three" ? t("spam.three") : t("spam.block"));
      var body = r.verdict === "pass"
        ? t("spam.passD", { n: r.same, max: POST_MAX })
        : (r.verdict === "three"
          ? t("spam.threeD", { n: r.same, max: POST_MAX })
          : t("spam.blockD", { acct: r.hit.acct, pct: Math.round(r.sim * 100) }));
      out.className = "spamout on " + tone;
      out.innerHTML = "<b>" + head + "</b>" + body +
        '<div class="kv"><span>' + t("spam.kvFp") + " " + r.fp + "</span><span>" + t("spam.kvOrg") + " " + r.org +
        "</span><span>" + t("spam.kvSim") + " " + Math.round(r.sim * 100) + "%</span><span>" + t("spam.kvSame") + " " + r.same + "/" + POST_MAX + "</span></div>";
    });
    $("#qReset").addEventListener("click", function () {
      quota = { date: todayKey(), used: 0, bought: "" };
      save("ww3_quota", quota);
      toast(t("toast.reset"));
      renderQuota();
    });

    ["rPosts", "rGmv", "rHires", "rSalary", "rRefs"].forEach(function (id) {
      $("#" + id).addEventListener("input", renderCalc);
    });

    var overlay = $("#overlay");
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeJob(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeJob(); });

    $$("#judgeBtns button").forEach(function (b) {
      b.addEventListener("click", function () {
        judge = { type: b.getAttribute("data-judge"), at: Date.now() };
        save("ww3_judge", judge);
        renderJudge();
      });
    });
    var jr = $("#judgeReset");
    if (jr) jr.addEventListener("click", function () {
      judge = null;
      save("ww3_judge", null);
      renderJudge();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  window.WW_APPLY_LANG = applyLang;
  window.WW_LANG = function(){ return langState; };
})();
