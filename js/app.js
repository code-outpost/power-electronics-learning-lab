/* 主应用：视图路由、搜索、进度、实验室、自测 */
(function () {
  'use strict';
  const KEY = 'pe-learning-lab-v1';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = s => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const COURSES = window.COURSES || { chapters: [] };
  const HW = window.HUAWEI;
  const DEEP = window.DEEP || {};
  const TUTORIAL = window.TUTORIAL || {};
  const ENV = window.ENV || { meta: {}, chapters: [] };
  const TEXTBOOKS = window.TEXTBOOKS || {};
  const FIGURES = window.FIGURES || { items: {}, html: () => '' };
  const EXPS = window.EXPERIMENTS || { items: {}, order: [] };
  const EXPUI = window.EXPERIMENTS_UI || null;
  const QUIZ = (window.QUIZ || []).concat(window.QUIZ_EXTRA || [], window.QUIZ_ENV || []);
  const ALLCH = BOOK.chapters.concat(COURSES.chapters, ENV.chapters);
  const chOf = id => ALLCH.find(c => c.id === id);
  const chTitle = id => (chOf(id) || {}).title || (id === 'hw' ? '华为数字能源' : id);
  const totalCards = () => ALLCH.reduce((a, c) => a + c.cards.length, 0);

  const def = {
    marked: {}, answered: {}, wrong: [], theme: 'light', fs: 16, deepOpen: {},
    tutOpen: {}, exOpen: {}, exAns: {},
    tbBook: {}, tbEx: {}, tbAns: {}, tbExp: {},
    view: 'home', lab: 'rectifier', exp: 'exp-ohm', quizFilter: 'all', quizOrder: [], quizIdx: 0, quizDone: false
  };
  let S = load();
  let labParams = {};
  window.PERENDER = (keep) => render(keep);
  let quizAnswered = false;   // 当前题是否已作答

  function load() {
    try { return Object.assign({}, def, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, def); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1800); }
  function markedCount() { return Object.values(S.marked).filter(Boolean).length; }
  function correctCount() { return Object.values(S.answered).filter(v => v === 1).length; }
  function answeredCount() { return Object.keys(S.answered).length; }

  /* ---------------- 视图 ---------------- */
  function render(keepScroll) {
    applyPrefs();
    buildNav();
    const v = S.view;
    const html = v === 'home' ? viewHome()
      : v === 'roadmap' ? viewRoadmap()
      : v === 'lab' ? viewLab()
      : v === 'calc' ? viewCalc()
      : v === 'quiz' ? viewQuiz()
      : v === 'glossary' ? viewGlossary()
      : v === 'huawei' ? viewHuawei()
      : v === 'env' ? viewEnv()
      : v === 'envtools' ? (window.ENVTOOLS ? ENVTOOLS.render() : '<div class="card">工具未加载</div>')
      : v === 'exp' ? (EXPUI ? EXPUI.view(S.exp) : '<div class="card">实验台未加载</div>')
      : v.startsWith('exp:') ? (EXPUI ? EXPUI.view(v.slice(4)) : '<div class="card">实验台未加载</div>')
      : v === 'textbooks' ? viewTextbooks()
      : v.startsWith('tb:') ? viewTextbook(v.slice(3))
      : v.startsWith('ch:') ? viewChapter(v.slice(3))
      : viewHome();
    $('#view').innerHTML = html;
    $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $$('.nav-ch').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $$('.bottom-nav button[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $('#progressPill').textContent = markedCount() + ' / ' + totalCards() + ' 已掌握';
    const sp = $('#sideProgress'); if (sp) sp.textContent = '已掌握 ' + markedCount() + ' / ' + totalCards() + ' 张卡片';
    if (v === 'lab') drawLab();
    if (v === 'calc') $$('.calc-item').forEach(bindCalc);
    if (window.ENVTOOLS && v === 'envtools') ENVTOOLS.bind($('#view'));
    if (EXPUI && (v === 'exp' || v.startsWith('exp:') || v.startsWith('tb:'))) {
      EXPUI.bind($('#view')); EXPUI.drawAll($('#view'));
    }
    if (!keepScroll) scrollTop();
  }
  function scrollTop() { try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {} document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }
  function openDrawer() { $('#sidebar').classList.add('open'); $('#drawerMask').classList.add('show'); document.body.classList.add('drawer-open'); }
  function closeDrawer() { $('#sidebar').classList.remove('open'); $('#drawerMask').classList.remove('show'); document.body.classList.remove('drawer-open'); }
  function go(v) {
    S.view = v; if (v.startsWith('exp:')) S.exp = v.slice(4);
    save(); closeDrawer();
    try { history.replaceState(null, '', '?v=' + encodeURIComponent(v)); } catch (e) {}
    render();
  }
  function applyPrefs() {
    document.documentElement.dataset.theme = S.theme;
    document.documentElement.style.fontSize = S.fs + 'px';
    $('#fsLabel').textContent = S.fs <= 14 ? '小' : S.fs >= 20 ? '大' : S.fs >= 18 ? '较大' : '标准';
  }
  function buildNav() {
    const navHtml = list => list.map(c => {
      const done = c.cards.filter((_, i) => S.marked[c.id + ':' + i]).length;
      return '<button class="nav-ch" data-view="ch:' + c.id + '"><span class="num">' + c.no + '</span><span class="ntxt">' + esc(c.title) + '</span>' +
        (done === c.cards.length ? '<span class="done">✓</span>' : done ? '<span class="done">' + done + '/' + c.cards.length + '</span>' : '') + '</button>';
    }).join('');
    $('#chapterNav').innerHTML = navHtml(BOOK.chapters);
    const cn = $('#courseNav'); if (cn) cn.innerHTML = navHtml(COURSES.chapters);
    const en = $('#envNav'); if (en && window.ENV) en.innerHTML = navHtml(ENV.chapters);
    const tn = $('#textbookNav');
    if (tn) tn.innerHTML = Object.keys(TEXTBOOKS).map((k, i) => {
      const b = TEXTBOOKS[k], read = S.tbBook[k] || 0;
      return '<button class="nav-ch ' + (S.view === 'tb:' + k || (S.view.startsWith('tb:') && S.view.split(':')[1] === k) ? 'active' : '') + '" data-view="tb:' + k + '">' +
        '<span class="num">E' + (i + 1) + '</span><span class="ntxt">' + esc(b.book.replace(/《.*?》/, '').trim() || b.book) + '</span>' +
        (read ? '<span class="done">' + read + '/' + b.chapters.length + '</span>' : '') + '</button>';
    }).join('');
  }

  /* ---------------- 首页 ---------------- */
  function viewHome() {
    const acc = answeredCount() ? Math.round(correctCount() / answeredCount() * 100) : 0;
    const st = tbStat();
    return '<div class="hero"><span class="eyebrow">离线 · 按书逐章 · 图文并茂 · 可动手操作</span>' +
      '<h1>把《电力电子技术》和六本配套书读成「可调的波形与实验」</h1>' +
      '<p>以王兆安《电力电子技术》十章为主线，配套 6 本真实教材/规范按原书目录逐章精读（邱关源《电路》、郑君里《信号与系统》、胡寿松《自动控制原理》、汤蕴璆《电机学》、张兴《PWM整流器及其控制》，以及标准用例与设备操作手册），外加华为数字能源岗位模块与整机环境搭建十大专题（含 DTS 变压器柜）。每章都有真实节次目录、逐节精讲、矢量教学图、完整例题、课后练习与可动手实验台，全部标注在数采 / SPPC2000 / 整机3仿真 / PCS / 可编程源台架上对应什么。' +
      '建议路线：<b>按真实教材目录逐章精读 → 打开配套图解看懂机理 → 在实验台拖参数复现 → 用知识卡片和速算器速查 → 用工程表和 SOP 搭环境 → 闪卡自测查漏</b>。</p>' +
      '<div class="stat-row">' +
      '<div class="stat"><b>' + st.ch + '</b><span>真实教材章</span></div>' +
      '<div class="stat"><b>' + st.sec + '</b><span>原书真实小节</span></div>' +
      '<div class="stat"><b>' + st.les + '</b><span>逐节精讲</span></div>' +
      '<div class="stat"><b>' + st.fig + '</b><span>矢量教学图</span></div>' +
      '<div class="stat"><b>' + st.exp + '</b><span>可操作实验</span></div>' +
      '<div class="stat"><b>' + ALLCH.length + '</b><span>知识模块</span></div>' +
      '<div class="stat"><b>' + QUIZ.length + '</b><span>自测题</span></div>' +
      '<div class="stat"><b>' + acc + '%</b><span>自测正确率</span></div>' +
      '</div></div>' +
      '<div class="sec-title">按真实教材逐章精读 <span class="tag blue">' + st.ch + ' 章 · ' + st.sec + ' 个真实小节 · 图文并茂 + 配套实验</span></div>' +
      '<div class="grid g3">' + Object.keys(TEXTBOOKS).map((k, i) => {
        const b = TEXTBOOKS[k], secs = b.chapters.reduce((a, c) => a + (c.sections || []).length, 0);
        return '<div class="ch-tile" data-act="tbopen" data-id="' + k + '">' +
          '<div class="tno">E' + (i + 1) + ' · 真实目录 · ' + b.chapters.length + ' 章 / ' + secs + ' 节</div>' +
          '<h4>' + esc(b.book) + '</h4><p>' + esc(b.tagline || '') + '</p>' +
          '<div class="bar"><i style="width:' + ((S.tbBook[k] || 0) / b.chapters.length * 100) + '%"></i></div></div>';
      }).join('') + '</div>' +
      '<div class="sec-title">可操作实验台 <span class="tag warn">' + st.exp + ' 个交互实验 · 拖参数出判据</span></div>' +
      '<div class="grid g4">' +
      quick('⚗', '打开实验台', 'CT 负荷 / 采样混叠 / DFT / SVPWM / VSG / DTS 柜 / LVRT…', 'exp') +
      quick('▤', '真实教材目录', '按邱关源、郑君里、胡寿松、汤蕴璆、张兴原书章节学', 'textbooks') +
      quick('∿', '波形实验室', '拖 α / D / m 看波形怎么变', 'lab') +
      quick('∑', '公式速算器', '填参数直接出结果与判据', 'calc') +
      '</div>' +
      '<div class="sec-title">教材十章速览 <span class="tag blue">点击进章</span></div>' +
      '<div class="grid g4">' + BOOK.chapters.map(tile).join('') + '</div>' +
      '<div class="sec-title">扩展课程 · 其它书的系统讲义 <span class="tag teal">每门 6 节讲义 + 完整例题 + 练习</span></div>' +
      '<div class="grid g4">' + COURSES.chapters.map(tile).join('') + '</div>' +
      '<div class="sec-title">整机环境搭建 · 原理与设计理论 <span class="tag teal">并网 / 切换 / 黑启动 / DTS 变压器柜 / 线 / 网 / IP / 隔离</span></div>' +
      '<div class="grid g4">' + ENV.chapters.map(c => {
        const done = c.cards.filter((_, i) => S.marked[c.id + ':' + i]).length;
        return '<div class="ch-tile" data-act="open" data-id="' + c.id + '">' +
          '<div class="tno">' + c.no + ' · ' + esc(c.tag) + '</div><h4>' + esc(c.title) + '</h4><p>' + esc(c.goal) + '</p>' +
          '<div class="bar"><i style="width:' + (done / c.cards.length * 100) + '%"></i></div></div>';
      }).join('') + '</div>' +
      '<div class="sec-title">快捷入口</div>' +
      '<div class="grid g4">' +
      quick('▣', '整机环境搭建', '十大专题：原理 + DTS 变压器柜 + 工程落法 + SOP', 'env') +
      quick('⊞', '搭建工具与图纸', '拓扑 / 线径 / DTS 变压器柜 / IP / 切换时序', 'envtools') +
      quick('∿', '波形实验室', '拖 α / D / m 看波形怎么变', 'lab') +
      quick('∑', '公式速算器', '填参数直接出结果与判据', 'calc') +
      quick('◈', '书单与岗位路线', '除王兆安外还要补什么', 'roadmap') +
      quick('◆', '华为数字能源', 'SmartLogger / SPPC2000 / 构网 / 测试要点', 'huawei') +
      '</div>' +
      '<div class="notice" style="margin-top:18px">' + esc(BOOK.meta.note) + '</div>';
  }
  function tile(c) {
    const done = c.cards.filter((_, i) => S.marked[c.id + ':' + i]).length;
    const pre = c.no.startsWith('E') ? '' : 'CH ';
    const tut = TUTORIAL[c.id];
    return '<div class="ch-tile" data-act="open" data-id="' + c.id + '">' +
      '<div class="tno">' + pre + c.no + ' · ' + esc(c.tag) + (tut ? ' · 含系统讲义' : '') + '</div><h4>' + esc(c.title) + '</h4>' +
      '<p>' + esc(c.goal) + '</p>' +
      '<div class="bar"><i style="width:' + (done / c.cards.length * 100) + '%"></i></div></div>';
  }
  function quick(ico, t, d, v) {
    return '<div class="ch-tile" data-act="go" data-id="' + v + '"><div class="tno">' + ico + '</div><h4>' + t + '</h4><p>' + d + '</p></div>';
  }

  /* ---------------- 系统讲义层：分节教程 / 分步例题 / 课后练习 ---------------- */
  function tutorialHtml(c) {
    const t = TUTORIAL[c.id]; if (!t) return '';
    const on = !!S.tutOpen[c.id];
    const secId = s => 'tsec-' + c.id + '-' + s.no.replace(/[^a-zA-Z0-9]/g, '_');
    const toc = (t.sections || []).map(s =>
      '<button class="toc-item" data-act="tjump" data-id="' + secId(s) + '"><b>' + esc(s.no) + '</b>' + esc(s.h) + '</button>').join('');
    const secs = (t.sections || []).map(s =>
      '<div class="tsec" id="' + secId(s) + '"><h4><span class="tno">' + esc(s.no) + '</span>' + esc(s.h) + '</h4>' +
      '<p>' + s.p + '</p>' +
      (s.ul && s.ul.length ? '<ul>' + s.ul.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '') + '</div>').join('');
    const exs = (t.examples || []).map((e, i) => {
      const key = c.id + ':' + i, open = !!S.exOpen[key];
      return '<div class="tex"><button class="tex-toggle" data-act="tex" data-id="' + key + '">' +
        '<span>▸ ' + esc(e.t) + '</span><span class="ar">' + (open ? '▲ 收起解答' : '▼ 展开分步解答') + '</span></button>' +
        (open ? '<div class="tex-body"><div class="tq"><b>题目</b>' + esc(e.q) + '</div>' +
          '<ol class="tsteps">' + (e.steps || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' +
          '<div class="tans"><b>答案：</b>' + esc(e.ans) + '</div>' +
          '<div class="tlink">' + esc(e.link || '') + '</div></div>' : '') + '</div>';
    }).join('');
    const eqs = (t.exercises || []).map((e, i) => {
      const key = c.id + ':' + i, open = !!S.exAns[key];
      return '<div class="teq"><div class="teq-q"><b>练 ' + (i + 1) + '</b>' + esc(e.q) + '</div>' +
        '<button class="btn sm ghost" data-act="exans" data-id="' + key + '">' + (open ? '收起答案' : '查看答案') + '</button>' +
        (open ? '<div class="teq-a"><b>参考答案：</b>' + esc(e.a) + '<br><span class="muted">' + esc(e.exp || '') + '</span></div>' : '') + '</div>';
    }).join('');
    return '<div class="sec-title">系统讲义 · 从零学透这一门 <span class="tag blue">' +
      (t.sections || []).length + ' 节 · ' + (t.examples || []).length + ' 道例题 · ' + (t.exercises || []).length + ' 道练习</span></div>' +
      '<button class="tut-toggle" data-act="tut" data-id="' + c.id + '"><span>▤ ' + esc(t.title) + '</span><span class="ar">' +
      (on ? '▲ 收起讲义' : '▼ 打开系统讲义') + '</span></button>' +
      (on ? '<div class="tut-body"><p class="small muted" style="margin:0 0 14px">' + esc(t.how || '') + '</p>' +
        '<div class="toc"><div class="toc-h">本节目录 · 点击跳转</div>' + toc + '</div>' +
        '<div class="tut-secwrap">' + secs + '</div>' +
        ((t.examples || []).length ? '<div class="sub-title">完整例题 · 跟着算一遍</div>' + exs : '') +
        ((t.exercises || []).length ? '<div class="sub-title">课后练习 · 先自己做再看答案</div><div class="card">' + eqs + '</div>' : '') +
        '</div>' : '');
  }

  /* ---------------- 章节加深层：精讲 / 工程表 / SOP ---------------- */
  function deepHtml(c) {
    const d = DEEP[c.id] || c.deep; if (!d) return '';
    const on = !!S.deepOpen[c.id];
    return '<div class="sec-title">精讲 · 把这一章读厚 <span class="tag teal">机理 + 台架推导</span></div>' +
      '<button class="deep-toggle" data-act="deep" data-id="' + c.id + '"><span>▤ ' + esc(d.title) + '</span><span class="ar">' + (on ? '▲ 收起' : '▼ 展开精讲') + '</span></button>' +
      (on ? '<div class="deep-body"><p class="small muted" style="margin-bottom:14px">' + esc(d.intro || '') + '</p>' +
        (d.sections || []).map(s => '<div class="dsec"><h4>' + esc(s.h) + '</h4><p>' + esc(s.p) + '</p>' +
          (s.ul && s.ul.length ? '<ul>' + s.ul.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div>').join('') +
        (d.bench ? '<div class="bench"><b>台架判据：</b>' + esc(d.bench) + '</div>' : '') + '</div>' : '');
  }
  function tablesHtml(c) {
    if (!c.tables || !c.tables.length) return '';
    return '<div class="sec-title">工程表 / 可直接抄用 <span class="tag blue">' + c.tables.length + ' 张</span></div>' +
      c.tables.map(t => '<div style="margin-bottom:16px"><div class="small" style="font-weight:700;margin:0 0 7px">' + esc(t.title) + '</div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + t.head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
        t.rows.map(r => '<tr>' + r.map(x => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>').join('');
  }
  function stepsHtml(c) {
    if (!c.steps || !c.steps.length) return '';
    return '<div class="sec-title">搭建 SOP / 步骤 <span class="tag teal">' + c.steps.length + ' 步</span></div>' +
      '<div class="card"><ol class="step-list">' + c.steps.map(s => '<li><b>' + esc(s.t) + '</b>　' + esc(s.d) + '</li>').join('') + '</ol></div>';
  }

  /* ---------------- 章节 ---------------- */
  function viewChapter(id) {
    const c = chOf(id); if (!c) return viewHome();
    const idx = ALLCH.indexOf(c);
    const done = c.cards.filter((_, i) => S.marked[c.id + ':' + i]).length;
    const lab = WF.labs.find(l => l.chapter === id);
    const typeName = { concept: '概念', compare: '对比', note: '要点', practice: '岗位注解' };
    return '<div class="ch-header"><h1><span class="ch-no">' + (c.no.startsWith('T') ? c.no : 'CH ' + c.no) + '</span>' + esc(c.title) + '</h1>' +
      '<div><span class="tag blue">' + esc(c.tag) + '</span> <span class="tag teal">' + done + ' / ' + c.cards.length + ' 已掌握</span>' +
      (lab ? ' <span class="tag warn">含可调波形</span>' : '') + '</div>' +
      '<div class="ch-meta"><div><b>学完要能</b>' + esc(c.goal) + '</div><div class="job"><b>在你的岗位上</b>' + esc(c.job) + '</div></div></div>' +
      tutorialHtml(c) +
      (lab ? '<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
        '<div><h3 style="margin:0 0 4px">∿ ' + esc(lab.name) + '</h3><div class="small muted">' + esc(lab.intro) + '</div></div>' +
        '<button class="btn primary" data-act="openlab" data-id="' + lab.id + '">打开波形实验室 →</button></div>' : '') +
      deepHtml(c) +
      '<div class="sec-title">知识卡片 · 速查 <span class="tag">标「已掌握」计入进度</span></div>' +
      '<div class="grid g2">' + c.cards.map((k, i) => {
        const key = c.id + ':' + i, on = !!S.marked[key];
        return '<div class="kcard"><div class="kt"><span class="ctype">' + (typeName[k.type] || '要点') + '</span>' + esc(k.title) + '</div>' +
          '<div class="kb">' + k.body + '</div>' +
          '<div class="kfoot"><button class="mark-btn ' + (on ? 'on' : '') + '" data-act="mark" data-id="' + key + '">' + (on ? '✓ 已掌握' : '标记已掌握') + '</button></div></div>';
      }).join('') + '</div>' +
      (c.formulas.length ? '<div class="sec-title">关键公式</div><div class="grid g2">' + c.formulas.map(f =>
        '<div class="card"><h3>' + esc(f.name) + '</h3><code class="formula">' + esc(f.expr) + '</code><p class="formula-note">' + esc(f.note) + '</p></div>').join('') + '</div>' : '') +
      '<div class="sec-title">易错点 / 坑</div><div class="card">' + c.pitfalls.map((p, i) =>
        '<div class="pit"><span class="pn">⚠ ' + (i + 1) + '</span><span>' + esc(p) + '</span></div>').join('') + '</div>' +
      '<div class="sec-title">本章术语</div><div class="card"><div class="terms">' + c.terms.map(t => '<span class="term">' + esc(t) + '</span>').join('') + '</div></div>' +
      tablesHtml(c) + stepsHtml(c) +
      '<div class="ch-nav">' +
      (idx > 0 ? '<button class="btn" data-act="chapter" data-id="' + ALLCH[idx - 1].id + '">← ' + esc(ALLCH[idx - 1].title) + '</button>' : '<span></span>') +
      (idx < ALLCH.length - 1 ? '<button class="btn" data-act="chapter" data-id="' + ALLCH[idx + 1].id + '">' + esc(ALLCH[idx + 1].title) + ' →</button>' : '<span></span>') +
      '</div>';
  }

  /* ---------------- 真实教材逐章精读：按原书目录组织 + 图解 + 可操作实验 ---------------- */
  function tbStat() {
    let ch = 0, sec = 0, les = 0, ex = 0, eq = 0;
    Object.values(TEXTBOOKS).forEach(b => b.chapters.forEach(c => {
      ch++; sec += (c.sections || []).length; les += (c.lessons || []).length;
      if (c.example) ex++; eq += (c.exercises || []).length;
    }));
    return { ch, sec, les, ex, eq, fig: Object.keys(FIGURES.items || {}).length, exp: EXPS.order.length };
  }
  function viewTextbooks() {
    const st = tbStat();
    return '<div class="page-head"><span class="eyebrow">按真实教材目录逐章精读</span><h1>不再「讲个大概」，按书一节一节学透</h1>' +
      '<p>每本书严格按原版教材章节目次重排：先列真实小节目录，再逐节讲清机理与公式、标出对应你岗位的用法，配矢量教学图、完整例题、课后练习与可动手实验台。共 ' +
      st.ch + ' 章、' + st.sec + ' 个真实小节、' + st.les + ' 节讲解、' + st.ex + ' 道例题、' + st.eq + ' 道练习、' + st.fig + ' 张图解、' + st.exp + ' 个可操作实验。</p></div>' +
      Object.keys(TEXTBOOKS).map((k, i) => {
        const b = TEXTBOOKS[k], read = S.tbBook[k] || 0;
        const secs = b.chapters.reduce((a, c) => a + (c.sections || []).length, 0);
        const exps = [...new Set(b.chapters.map(c => c.exp).filter(Boolean))];
        return '<div class="tb-book"><div class="tb-book-head"><div><span class="tag blue">E' + (i + 1) + '</span> ' +
          '<span class="tag teal">' + b.chapters.length + ' 章 · ' + secs + ' 真实小节</span> ' +
          (read ? '<span class="tag">已读到第 ' + (read + 1) + ' 章</span>' : '') +
          '<h3>' + esc(b.book) + '</h3><div class="small muted">' + esc([b.author, b.pub].filter(Boolean).join(' · ')) + '</div>' +
          '<p>' + esc(b.tagline || '') + '</p></div>' +
          '<button class="btn primary" data-act="tbopen" data-id="' + k + '">开始逐章精读 →</button></div>' +
          '<div class="small" style="background:var(--accent-soft);border-radius:8px;padding:9px 12px;line-height:1.8">' + esc(b.how || '') + '</div>' +
          '<div class="tb-chgrid">' + b.chapters.map((c, j) =>
            '<button class="tb-chbtn ' + (c.level === '精读' ? 'key' : '') + '" data-act="tbchapter" data-id="' + k + ':' + j + '">' +
            '<span class="tb-ch-no">' + esc(c.no) + '</span><b>' + esc(c.title) + '</b>' +
            '<small>' + (c.sections || []).length + ' 节 · ' + (c.level || '通读') + (c.exp ? ' · 含实验' : '') + '</small></button>').join('') + '</div>' +
          (exps.length ? '<div class="small muted" style="margin-top:9px">配套实验：' + exps.map(x => '<button class="link-btn" data-act="experiment" data-id="' + x + '">' + esc((EXPS.items[x] || {}).title || x) + '</button>').join(' · ') + '</div>' : '') +
          '</div>';
      }).join('');
  }
  function viewTextbook(key) {
    const parts = key.split(':'), bid = parts[0];
    const b = TEXTBOOKS[bid]; if (!b) return viewTextbooks();
    const idx = parts[1] !== undefined ? Math.max(0, Math.min(b.chapters.length - 1, Number(parts[1]) || 0)) : (S.tbBook[bid] || 0);
    if (idx > (S.tbBook[bid] || 0)) { S.tbBook[bid] = idx; save(); }
    const c = b.chapters[idx], bIdx = Object.keys(TEXTBOOKS).indexOf(bid);
    const figIds = (c.figs || []).filter(f => FIGURES.get(f));
    const exKey = bid + ':' + idx, exOpen = !!S.tbEx[exKey];
    const ex = c.example;
    const expId = c.exp && EXPS.items[c.exp] ? c.exp : (b.chapters.find(x => x.exp && EXPS.items[x.exp]) || {}).exp;
    return '<div class="tb-top"><button class="link-btn" data-act="go" data-id="textbooks">← 返回全部真实教材</button>' +
      '<span class="tag blue">E' + (bIdx + 1) + ' · ' + esc(b.book) + '</span></div>' +
      '<div class="ch-header"><h1><span class="ch-no">' + esc(c.no) + '</span>' + esc(c.title) + '</h1>' +
      '<div><span class="tag ' + (c.level === '精读' ? 'blue' : 'teal') + '">' + esc(c.level || '通读') + '</span> ' +
      '<span class="tag">第 ' + (idx + 1) + ' / ' + b.chapters.length + ' 章</span> ' +
      '<span class="tag teal">' + (c.sections || []).length + ' 个真实小节</span></div>' +
      '<div class="ch-meta"><div><b>本章讲什么</b>' + esc(c.summary || '') + '</div>' +
      '<div class="job"><b>对应你的岗位</b>' + esc(c.job || '') + '</div></div></div>' +
      /* 目录树：全书章节快速跳转 */
      '<details class="tb-tree"' + (parts[1] === undefined ? ' open' : '') + '><summary>《' + esc(b.book) + '》完整目录（' + b.chapters.length + ' 章）· 点击跳转</summary>' +
      '<div class="tb-chgrid">' + b.chapters.map((x, j) =>
        '<button class="tb-chbtn ' + (j === idx ? 'active' : '') + ' ' + (x.level === '精读' ? 'key' : '') + '" data-act="tbchapter" data-id="' + bid + ':' + j + '">' +
        '<span class="tb-ch-no">' + esc(x.no) + '</span><b>' + esc(x.title) + '</b>' +
        '<small>' + (x.sections || []).length + ' 节 · ' + (x.level || '通读') + '</small></button>').join('') + '</div></details>' +
      /* 真实节次目录 */
      '<div class="sec-title">原书节次目录 <span class="tag">' + (c.sections || []).length + ' 节</span></div>' +
      '<div class="card tb-sections">' + (c.sections || []).map((s, k) => '<div class="tb-secitem"><span>' + (k + 1) + '</span>' + esc(s) + '</div>').join('') + '</div>' +
      /* 逐节精讲 */
      ((c.lessons || []).length ? '<div class="sec-title">逐节精讲 · 按原书顺序读懂 <span class="tag blue">' + c.lessons.length + ' 节</span></div>' +
        '<div class="tut-body">' + c.lessons.map(l =>
          '<div class="tsec"><h4>' + esc(l.h) + '</h4><p>' + (l.p || '') + '</p>' +
          (l.formula ? '<div class="teq-formula">' + esc(l.formula) + '</div>' : '') +
          (l.warn ? '<div class="tb-warn">⚠ ' + esc(l.warn) + '</div>' : '') + '</div>').join('') + '</div>' : '') +
      /* 教学图解 */
      (figIds.length ? '<div class="sec-title">配套教学图解 <span class="tag teal">' + figIds.length + ' 张</span></div>' +
        '<div class="tb-figgrid">' + figIds.map(f => FIGURES.html(f)).join('') + '</div>' : '') +
      /* 可操作实验 */
      (expId ? '<div class="sec-title">动手做一遍 · 配套可操作实验 <span class="tag warn">' + esc(EXPS.items[expId].title) + '</span></div>' +
        '<div class="card" style="padding:0;border:0;background:transparent;box-shadow:none">' + EXPUI.panel(expId, true) + '</div>' : '') +
      /* 完整例题 */
      (ex ? '<div class="sec-title">完整例题 · 跟着算一遍</div>' +
        '<div class="tex"><button class="tex-toggle" data-act="tbex" data-id="' + exKey + '"><span>▸ ' + esc(ex.t || '本章例题') + '</span>' +
        '<span class="ar">' + (exOpen ? '▲ 收起解答' : '▼ 展开分步解答') + '</span></button>' +
        (exOpen ? '<div class="tex-body"><div class="tq"><b>题目</b>' + esc(ex.q) + '</div>' +
          '<ol class="tsteps">' + (ex.steps || []).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
          '<div class="tans"><b>答案：</b>' + esc(ex.ans) + '</div></div>' : '') + '</div>' : '') +
      /* 课后练习 */
      ((c.exercises || []).length ? '<div class="sec-title">课后练习 · 先自己做再看答案 <span class="tag">' + c.exercises.length + ' 题</span></div>' +
        '<div class="card">' + c.exercises.map((e, j) => {
          const k = exKey + ':' + j, on = !!S.tbAns[k];
          return '<div class="teq"><div class="teq-q"><b>练 ' + (j + 1) + '</b>' + esc(e.q) + '</div>' +
            '<button class="btn sm ghost" data-act="tbans" data-id="' + k + '">' + (on ? '收起答案' : '查看答案') + '</button>' +
            (on ? '<div class="teq-a"><b>参考答案：</b>' + esc(e.a) + '<br><span class="muted">' + esc(e.exp || '') + '</span></div>' : '') + '</div>';
        }).join('') + '</div>' : '') +
      ((c.terms || []).length ? '<div class="sec-title">本章术语</div><div class="card"><div class="terms">' +
        c.terms.map(t => '<span class="term">' + esc(t) + '</span>').join('') + '</div></div>' : '') +
      '<div class="ch-nav">' +
      (idx > 0 ? '<button class="btn" data-act="tbchapter" data-id="' + bid + ':' + (idx - 1) + '">← ' + esc(b.chapters[idx - 1].no + ' ' + b.chapters[idx - 1].title) + '</button>' : '<span></span>') +
      (idx < b.chapters.length - 1 ? '<button class="btn" data-act="tbchapter" data-id="' + bid + ':' + (idx + 1) + '">' + esc(b.chapters[idx + 1].no + ' ' + b.chapters[idx + 1].title) + ' →</button>' : '<span></span>') +
      '</div>';
  }

  /* ---------------- 书单路线 ---------------- */
  function viewRoadmap() {
    return '<div class="page-head"><span class="eyebrow">学习路线</span><h1>除了王兆安，还要学什么</h1>' +
      '<p>' + esc(ROADMAP.intro.body) + '</p></div>' +
      ROADMAP.stages.map(st =>
        '<div class="stage"><div class="stage-head"><span class="dot" style="background:' + st.color + '"></span><div><h2>' + esc(st.name) + '</h2><p>' + esc(st.desc) + '</p></div></div>' +
        '<div class="grid g2">' + st.items.map(it =>
          '<div class="book-item"><h4>' + esc(it.name) + '</h4>' +
          '<div style="margin-bottom:8px"><span class="tag ' + (it.level === '案头必备' || it.level === '核心' || it.level === '优先补' ? 'blue' : it.level === '强烈建议' ? 'teal' : '') + '">' + esc(it.level) + '</span> <span class="tag">' + esc(it.hours) + '</span></div>' +
          '<div class="kv"><b>读什么</b>' + esc(it.why) + '</div>' +
          '<div class="kv" style="color:var(--muted)"><b>对应你</b>' + esc(it.job) + '</div></div>').join('') + '</div></div>').join('') +
      '<div class="sec-title">知识点 → 岗位用例 映射表</div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>书里的概念</th><th>台架上在哪出现</th><th>测试关注点</th></tr></thead><tbody>' +
      ROADMAP.mapping.map(m => '<tr><td>' + esc(m.concept) + '</td><td>' + esc(m.where) + '</td><td>' + esc(m.test) + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<div class="notice" style="margin-top:16px">优先级建议：先把第1层四块地基里的「电路（三相+非正弦谐波）」「DSP（采样定理+FFT）」「自控（频域+稳定裕度）」补上，它们直接决定你能否解释数采与环路现象；标准规范（第3层）建议按当前台架项目逐条做成自己的判据表，收益比通读教材更快。</div>';
  }

  /* ---------------- 波形实验室 ---------------- */
  function lab() { return WF.labs.find(l => l.id === S.lab) || WF.labs[0]; }
  function labValues() {
    const l = lab(); const p = {};
    l.params.forEach(x => p[x.key] = labParams[x.key] !== undefined ? labParams[x.key] : x.def);
    return p;
  }
  function viewLab() {
    const l = lab();
    if (Object.keys(labParams).length === 0) l.params.forEach(x => labParams[x.key] = x.def);
    return '<div class="page-head"><span class="eyebrow">波形实验室</span><h1>拖参数，看波形</h1>' +
      '<p>把书里静态的插图变成可调的：α、D、m、N 一变，波形与读数立刻跟着变。这是建立直觉最快的一步。</p></div>' +
      '<div class="tabs">' + WF.labs.map(x => '<button class="tab ' + (x.id === l.id ? 'active' : '') + '" data-act="labtab" data-id="' + x.id + '">' + esc(x.name) + '</button>').join('') + '</div>' +
      '<div class="lab-layout"><div class="canvas-card"><canvas id="labCanvas"></canvas>' +
      '<div class="lab-note" id="labNote"></div></div>' +
      '<div><div class="card"><h3>参数 <button class="btn ghost sm" style="float:right" data-act="labreset">复位</button></h3>' +
      l.params.map(x => {
        const sel = WF.selectParams[x.key];
        if (sel) return '<div class="ctl"><label>' + sel.label + '</label><select data-p="' + x.key + '" style="width:100%;height:34px;border:1px solid var(--border);border-radius:7px;background:var(--surface2);color:var(--text);padding:0 8px">' +
          sel.options.map(o => '<option value="' + o.v + '" ' + (Number(labParams[x.key]) === o.v ? 'selected' : '') + '>' + o.t + '</option>').join('') + '</select></div>';
        return '<div class="ctl"><label>' + esc(x.label) + '<span id="pv_' + x.key + '">' + labParams[x.key] + esc(x.unit) + '</span></label>' +
          '<input type="range" data-p="' + x.key + '" min="' + x.min + '" max="' + x.max + '" step="' + x.step + '" value="' + labParams[x.key] + '"></div>';
      }).join('') + '</div>' +
      '<div class="card"><h3>实时读数</h3><div class="readout" id="labReadout"></div>' +
      '<button class="btn sm" data-act="tochapter" data-id="' + l.chapter + '">查看对应章节 →</button></div></div></div>';
  }
  function drawLab() {
    const cv = $('#labCanvas'); if (!cv) return;
    const l = lab(), p = labValues();
    try { l.draw(cv, p); } catch (e) { console.error('波形绘制失败', e); }
    $('#labReadout').innerHTML = l.readout(p).map(r => '<div class="r"><span class="muted">' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>').join('');
    $('#labNote').innerHTML = '<b>怎么读这张图</b><br>' + l.note(p);
    l.params.forEach(x => { const el = $('#pv_' + x.key); if (el) el.textContent = p[x.key] + x.unit; });
  }

  /* ---------------- 公式速算 ---------------- */
  function viewCalc() {
    return '<div class="page-head"><span class="eyebrow">公式速算</span><h1>填参数，出结果</h1>' +
      '<p>把教材公式变成可填的计算器，边算边核对量纲与判据。改任一输入即时重算。</p></div>' +
      '<div class="calc-grid">' + CALCS.map(c =>
        '<div class="calc-item" data-calc="' + c.id + '"><h4>' + esc(c.name) + ' <span class="tag">' + (chOf(c.ch) ? 'CH ' + chOf(c.ch).no : '') + '</span></h4>' +
        '<div class="fx">' + esc(c.fx) + '</div>' +
        '<div class="fields">' + c.fields.map(f =>
          '<div class="field"><label>' + esc(f.label) + (f.unit ? ' (' + esc(f.unit) + ')' : '') + '</label><input type="number" step="any" data-k="' + f.key + '" value="' + f.def + '"></div>').join('') + '</div>' +
        '<div class="result">—</div><div class="calc-note">' + esc(c.note) + '</div></div>').join('') + '</div>';
  }
  function bindCalc(el) {
    const c = CALCS.find(x => x.id === el.dataset.calc); if (!c) return;
    const run = () => {
      const v = {}; el.querySelectorAll('input').forEach(i => v[i.dataset.k] = i.value);
      let out; try { out = c.calc(v); } catch (e) { out = '输入有误：' + e.message; }
      el.querySelector('.result').textContent = out;
    };
    el.querySelectorAll('input').forEach(i => i.addEventListener('input', run));
    run();
  }

  /* ---------------- 闪卡自测 ---------------- */
  function quizPool() {
    let list = QUIZ.slice();
    if (S.quizFilter === 'wrong') list = list.filter(q => S.wrong.includes(q.id));
    else if (S.quizFilter.startsWith('ch:')) list = list.filter(q => q.ch === S.quizFilter.slice(3));
    return list;
  }
  function ensureOrder() {
    const pool = quizPool();
    if (!S.quizOrder.length || S.quizOrder.length !== pool.length || S.quizOrder.some(id => !pool.find(q => q.id === id))) {
      S.quizOrder = pool.map(q => q.id); S.quizIdx = 0; save();
    }
  }
  function viewQuiz() {
    ensureOrder();
    const pool = quizPool();
    if (!pool.length) return '<div class="page-head"><h1>闪卡自测</h1></div><div class="card">当前筛选下没有题目。<button class="btn" data-act="qfilter" data-id="all">查看全部题目</button></div>';
    const q = pool.find(x => x.id === S.quizOrder[S.quizIdx]) || pool[0];
    quizAnswered = false;
    const acc = answeredCount() ? Math.round(correctCount() / answeredCount() * 100) : 0;
    const filters = '<option value="all">全部题目</option><option value="wrong">只看错题</option>' +
      '<optgroup label="教材章节">' + BOOK.chapters.map(c => '<option value="ch:' + c.id + '">CH ' + c.no + ' ' + esc(c.title) + '</option>').join('') + '</optgroup>' +
      '<optgroup label="扩展课程">' + COURSES.chapters.map(c => '<option value="ch:' + c.id + '">' + c.no + ' ' + esc(c.title) + '</option>').join('') + '</optgroup>' +
      '<optgroup label="整机环境专题">' + ENV.chapters.map(c => '<option value="ch:' + c.id + '">' + c.no + ' ' + esc(c.title) + '</option>').join('') + '</optgroup>' +
      '<option value="ch:hw">华为数字能源</option>';
    return '<div class="page-head"><span class="eyebrow">闪卡自测</span><h1>用题目查漏</h1><p>答完立刻给解析；错题自动进「只看错题」，进度保存在本机。</p></div>' +
      '<div class="quiz-wrap"><div class="qhead"><div class="qstat">' +
      '<span>已答 <b>' + answeredCount() + '/' + QUIZ.length + '</b></span><span>正确率 <b>' + acc + '%</b></span><span>错题 <b>' + S.wrong.length + '</b></span></div>' +
      '<select id="qFilter" style="height:34px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);padding:0 8px;font-size:.8rem">' +
      filters.replace('value="' + S.quizFilter + '"', 'value="' + S.quizFilter + '" selected') + '</select></div>' +
      '<div class="qbar"><i style="width:' + (S.quizIdx / pool.length * 100) + '%"></i></div>' +
      '<div class="card"><div class="small muted" style="margin-bottom:8px">第 ' + (S.quizIdx + 1) + ' / ' + pool.length + ' 题 · ' + esc(chTitle(q.ch)) + ' · 难度 ' + '★'.repeat(q.level) + '</div>' +
      '<h3 style="font-size:1.02rem;line-height:1.7">' + esc(q.q) + '</h3>' +
      '<div class="qopts">' + q.opts.map((o, i) => '<button class="qopt" data-act="answer" data-i="' + i + '">' + String.fromCharCode(65 + i) + '. ' + esc(o) + '</button>').join('') + '</div>' +
      '<div id="qExp"></div>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:14px">' +
      '<button class="btn sm" data-act="qprev">← 上一题</button>' +
      '<div><button class="btn sm ghost" data-act="qshuffle" style="margin-right:6px">打乱顺序</button><button class="btn primary sm" data-act="qnext">下一题 →</button></div></div></div>' +
      (S.wrong.length ? '<div class="card"><h3>错题本 <span class="tag warn">' + S.wrong.length + '</span></h3>' +
        S.wrong.map(id => { const w = QUIZ.find(x => x.id === id); return w ? '<div class="wrong-item"><b>' + esc(chTitle(w.ch)) + ' </b> ' + esc(w.q) + ' <span class="muted">→ ' + esc(w.opts[w.a]) + '</span></div>' : ''; }).join('') + '</div>' : '') +
      '</div>';
  }
  function answer(i, btn) {
    const pool = quizPool(), q = pool.find(x => x.id === S.quizOrder[S.quizIdx]) || pool[0];
    if (quizAnswered) return;
    quizAnswered = true;
    const ok = i === q.a;
    S.answered[q.id] = ok ? 1 : 0;
    if (!ok && !S.wrong.includes(q.id)) S.wrong.push(q.id);
    if (ok) S.wrong = S.wrong.filter(id => id !== q.id);
    save();
    $$('.qopt').forEach((b, k) => { b.classList.add('disabled'); if (k === q.a) b.classList.add('correct'); });
    if (!ok) btn.classList.add('wrong');
    $('#qExp').innerHTML = '<div class="qexp"><b>' + (ok ? '✓ 正确' : '✗ 正确答案：' + String.fromCharCode(65 + q.a)) + '</b><br>' + esc(q.exp) + '</div>';
    $('#progressPill').textContent = markedCount() + ' / ' + totalCards() + ' 已掌握';
  }
  function qnext(step) {
    const pool = quizPool();
    S.quizIdx = Math.max(0, Math.min(pool.length - 1, S.quizIdx + step));
    save(); render();
  }

  /* ---------------- 术语速查 ---------------- */
  function viewGlossary() {
    return '<div class="page-head"><span class="eyebrow">术语速查</span><h1>中英术语与关键名词</h1>' +
      '<p>按章节汇总，方便看英文手册、IEEE/IEC 资料和厂商文档时对齐叫法。</p></div>' +
      '<div class="grid g2">' + ALLCH.map(c =>
        '<div class="card"><h3>' + (c.no.startsWith('T') ? c.no : 'CH ' + c.no) + ' ' + esc(c.title) + '</h3><div class="terms">' + c.terms.map(t => '<span class="term">' + esc(t) + '</span>').join('') + '</div></div>').join('') +
        (HW ? '<div class="card"><h3>华为数字能源 · 产品与专有术语</h3><div class="terms">' +
          HW.hierarchy.map(h => h.name).concat(['Monitoring Bus', 'STA / CCO', 'SSLD', 'SCLD', 'SSCF', 'SmartPID2000', 'VSG', 'POD', 'IRIG-B', 'GOOSE', 'SmartPVMS', 'FusionSolar Agent'])
            .map(t => '<span class="term">' + esc(t) + '</span>').join('') + '</div></div>' : '') +
        '</div>';
  }

  /* ---------------- 华为数字能源 ---------------- */
  function viewHuawei() {
    if (!HW) return '<div class="card">模块数据未加载</div>';
    const srcTag = s => '<span class="tag ' + (s.indexOf('新闻稿') >= 0 ? 'warn' : s.indexOf('彩页') >= 0 || s.indexOf('手册') >= 0 ? 'teal' : 'blue') + '">' + esc(s) + '</span>';
    return '<div class="page-head"><span class="eyebrow">岗位专属</span><h1>华为数字能源 · 岗位知识</h1>' +
      '<p>' + esc(HW.meta.subtitle) + '。全部基于官方公开手册 / 彩页 / 白皮书整理，按「方案 → 变流 → 子阵 → 数采 → 站控 → 储能」分层。</p></div>' +
      '<div class="notice">' + esc(HW.meta.disclaimer) + '</div>' +
      '<div class="sec-title">产品层级与公开规格 <span class="tag blue">按信号链排列</span></div>' +
      '<div class="grid g2">' + HW.hierarchy.map(h =>
        '<div class="card"><div style="margin-bottom:6px"><span class="tag blue">' + esc(h.layer) + '</span> ' + srcTag(h.src) + '</div>' +
        '<h3>' + esc(h.name) + '</h3><div class="small muted" style="margin:-4px 0 10px">' + esc(h.en) + '</div>' +
        '<div class="kb small" style="line-height:1.8">' + esc(h.role) + '</div>' +
        '<div style="margin:12px 0 10px">' + h.specs.map(s => '<div style="font-size:.79rem;line-height:1.7;padding:4px 0;border-bottom:1px dashed var(--border)"><b>' + esc(s[0]) + '</b><br><span class="muted">' + esc(s[1]) + '</span></div>').join('') + '</div>' +
        '<div class="small" style="background:var(--teal-soft);color:var(--teal);border-radius:8px;padding:9px 11px;line-height:1.7"><b>测试关注：</b>' + esc(h.test) + '</div></div>').join('') + '</div>' +
      '<div class="sec-title">技术主题卡片</div>' +
      '<div class="grid g2">' + HW.topics.map(t =>
        '<div class="kcard"><div class="kt"><span class="ctype">' + esc(t.tag) + '</span>' + esc(t.title) + '</div>' +
        '<div class="kb">' + t.body + '</div>' +
        '<ul style="font-size:.81rem;line-height:1.8;padding-left:19px;margin:10px 0">' + t.points.map(p => '<li>' + p + '</li>').join('') + '</ul>' +
        '<div class="small" style="background:var(--accent-soft);border-radius:8px;padding:9px 11px;line-height:1.7">' + t.test + '</div>' +
        '<div style="margin-top:9px">' + srcTag(t.src) + '</div></div>').join('') + '</div>' +
      '<div class="sec-title">可量化测试要点（直接做判据表） <span class="tag teal">' + HW.testpoints.length + ' 项</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>测试项</th><th>公开规格</th><th>来源</th><th>测试关注</th></tr></thead><tbody>' +
      HW.testpoints.map(tp => '<tr><td>' + esc(tp[0]) + '</td><td>' + esc(tp[1]) + '</td><td>' + esc(tp[2]) + '</td><td>' + esc(tp[3]) + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<div class="sec-title">台架排查清单</div>' +
      '<div class="card">' + HW.checklist.map((c, i) => '<div class="pit"><span class="pn">' + (i + 1) + '</span><span>' + esc(c) + '</span></div>').join('') + '</div>' +
      '<div class="sec-title">资料来源</div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>资料</th><th>出处</th><th>用途</th></tr></thead><tbody>' +
      HW.sources.map(s => '<tr><td>' + esc(s[0]) + '</td><td>' + esc(s[1]) + '</td><td>' + esc(s[2]) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  /* ---------------- 整机环境搭建总览 ---------------- */
  function viewEnv() {
    const tabs = ENV.chapters;
    const etile = c => {
      const done = c.cards.filter((_, i) => S.marked[c.id + ':' + i]).length;
      return '<div class="ch-tile" data-act="open" data-id="' + c.id + '">' +
        '<div class="tno">' + c.no + ' · ' + esc(c.tag) + '</div><h4>' + esc(c.title) + '</h4>' +
        '<p>' + esc(c.goal) + '</p>' +
        '<div class="bar"><i style="width:' + (done / c.cards.length * 100) + '%"></i></div></div>';
    };
    return '<div class="env-banner"><span class="eyebrow">整机3仿真环境 · 原理 + 设计理论 + 工程落法</span>' +
      '<h1>从看懂工况，到能把环境搭起来</h1><p>' + esc(ENV.meta.subtitle) + '。共 ' + tabs.length + ' 个专题：T1~T5 讲原理与工况，T6~T9 讲线怎么选、网怎么布、IP 怎么分、网怎么隔，<b>T10 专门讲你现场的 DTS 变压器柜</b>并附完整搭建 SOP 与验收清单。</p></div>' +
      '<div class="notice">' + esc(ENV.meta.disclaimer) + '</div>' +
      '<div class="sec-title">原理与工况（T1~T5） <span class="tag blue">点击进专题</span></div>' +
      '<div class="grid g3">' + tabs.filter(c => ['t1', 't2', 't3', 't4', 't5'].includes(c.id)).map(etile).join('') + '</div>' +
      '<div class="sec-title">工程落法（T6~T9） <span class="tag teal">线 / 网 / IP / 隔离</span></div>' +
      '<div class="grid g3">' + tabs.filter(c => ['t6', 't7', 't8', 't9'].includes(c.id)).map(etile).join('') + '</div>' +
      '<div class="sec-title">一次核心 · 你现场的 DTS 柜（T10） <span class="tag blue">变压器柜</span></div>' +
      '<div class="grid g3">' + tabs.filter(c => c.id === 't10').map(etile).join('') + '</div>' +
      '<div class="sec-title">建议学习路线</div>' +
      '<div class="grid g3">' +
      quick('①', '先建体系', 'T1 分层架构 → T2 并网 → T3 切换 → T4 黑启动 → T5 接口', 'env') +
      quick('②', '再落工程', 'T6 线径与机柜 → T7 网线 → T8 IP → T9 隔离与 SOP', 'env') +
      quick('③', '吃透 DTS 变压器柜', 'T10 选型、组别、Uk%、涌流、保护、布局与验收', 'ch:t10') +
      '</div>' +
      '<div class="sec-title">专题里的「精讲 / 工程表 / SOP」怎么用</div>' +
      '<div class="card"><div class="small" style="line-height:1.9">每个专题除了知识卡片、公式、易错点与术语，还带三层加深内容：<b>精讲长文</b>（机理与台架推导，默认折叠，点标题展开）、<b>工程表</b>（U 位、线缆表、网线表、IP/VLAN 表、协议端口、验收清单，可直接抄成你现场的表）、<b>搭建 SOP / 步骤</b>（按顺序可执行的流程）。搜索框能直接搜到这些表里的条目。</div></div>' +
      '<div class="sec-title">配套工具与自测</div><div class="grid g3">' +
      quick('⊞', '搭建工具与图纸', '拓扑 / 线径 / DTS 变压器柜 / IP / 切换时序', 'envtools') +
      quick('∿', '波形实验室', '整流、斩波、SPWM 参数化波形', 'lab') +
      quick('✓', '闪卡自测', '筛选「整机环境专题」查漏', 'quiz') +
      '</div>';
  }

  /* ---------------- 搜索 ---------------- */
  function search(q) {
    const box = $('#searchResults');
    q = q.trim().toLowerCase();
    if (!q) { box.classList.add('hidden'); return; }
    const out = [];
    ALLCH.forEach(c => {
      if ((c.title + c.goal + c.job + c.tag).toLowerCase().includes(q)) out.push({ t: 'CH ' + c.no + ' ' + c.title, s: c.goal, v: 'ch:' + c.id });
      c.cards.forEach(k => { if ((k.title + strip(k.body)).toLowerCase().includes(q)) out.push({ t: k.title, s: strip(k.body).slice(0, 100), v: 'ch:' + c.id, tag: 'CH ' + c.no }); });
      c.formulas.forEach(f => { if ((f.name + f.expr + f.note).toLowerCase().includes(q)) out.push({ t: f.name, s: f.expr, v: 'calc', tag: '公式' }); });
      c.pitfalls.forEach(p => { if (p.toLowerCase().includes(q)) out.push({ t: '易错点：' + p.slice(0, 28) + '…', s: p, v: 'ch:' + c.id, tag: 'CH ' + c.no }); });
      c.terms.forEach(t => { if (t.toLowerCase().includes(q)) out.push({ t: t, s: '术语 · CH ' + c.no + ' ' + c.title, v: 'glossary', tag: '术语' }); });
      const tut = TUTORIAL[c.id];
      if (tut) {
        (tut.sections || []).forEach(s => {
          if ((s.no + ' ' + s.h + ' ' + strip(s.p) + ' ' + (s.ul || []).join('')).toLowerCase().includes(q))
            out.push({ t: '讲义 ' + s.no + ' ' + s.h, s: strip(s.p).slice(0, 100), v: 'ch:' + c.id, tag: '系统讲义' });
        });
        (tut.examples || []).forEach(e => {
          if ((e.t + e.q + e.ans).toLowerCase().includes(q))
            out.push({ t: e.t, s: e.q.slice(0, 100), v: 'ch:' + c.id, tag: '例题' });
        });
        (tut.exercises || []).forEach(e => {
          if ((e.q + e.a).toLowerCase().includes(q))
            out.push({ t: '练习：' + e.q.slice(0, 42), s: e.a, v: 'ch:' + c.id, tag: '练习' });
        });
      }
      const d = DEEP[c.id] || c.deep;
      if (d && ((d.title || '') + (d.intro || '') + (d.sections || []).map(s => s.h + s.p + (s.ul || []).join('')).join('')).toLowerCase().includes(q))
        out.push({ t: '精讲：' + (d.title || ''), s: (d.intro || '').slice(0, 100), v: 'ch:' + c.id, tag: '精讲' });
      (c.tables || []).forEach(t => {
        if ((t.title + t.head.join('') + t.rows.map(r => r.join('')).join('')).toLowerCase().includes(q))
          out.push({ t: t.title, s: '工程表 · ' + c.title + ' · ' + t.head.join(' / '), v: 'ch:' + c.id, tag: '工程表' });
      });
      (c.steps || []).forEach(s => { if ((s.t + s.d).toLowerCase().includes(q)) out.push({ t: 'SOP：' + s.t, s: s.d, v: 'ch:' + c.id, tag: '步骤' }); });
    });
    Object.keys(TEXTBOOKS).forEach(bid => {
      const b = TEXTBOOKS[bid];
      if ((b.book + ' ' + (b.tagline || '')).toLowerCase().includes(q)) out.push({ t: b.book, s: b.tagline || '', v: 'tb:' + bid, tag: '真实教材' });
      b.chapters.forEach((c, j) => {
        const v = 'tb:' + bid + ':' + j, tag = 'E' + (Object.keys(TEXTBOOKS).indexOf(bid) + 1) + ' ' + c.no;
        if ((c.no + c.title + (c.summary || '') + (c.job || '')).toLowerCase().includes(q))
          out.push({ t: tag + ' ' + c.title, s: (c.summary || '').slice(0, 100), v, tag: '教材目录' });
        (c.sections || []).forEach(s => { if (s.toLowerCase().includes(q)) out.push({ t: s, s: tag + ' ' + c.title, v, tag: '原书节次' }); });
        (c.lessons || []).forEach(l => {
          if ((l.h + strip(l.p || '') + (l.formula || '') + (l.warn || '')).toLowerCase().includes(q))
            out.push({ t: l.h, s: strip(l.p || '').slice(0, 100), v, tag: '逐节精讲' });
        });
        if (c.example && (c.example.t + c.example.q + c.example.ans).toLowerCase().includes(q))
          out.push({ t: '例题：' + (c.example.t || c.title), s: c.example.q.slice(0, 100), v, tag: '教材例题' });
        (c.exercises || []).forEach(e => {
          if ((e.q + e.a).toLowerCase().includes(q)) out.push({ t: '练习：' + e.q.slice(0, 42), s: e.a, v, tag: '教材练习' });
        });
      });
    });
    Object.keys(FIGURES.items || {}).forEach(fid => {
      const it = FIGURES.items[fid];
      if ((it.title + ' ' + it.caption).toLowerCase().includes(q)) out.push({ t: '图解：' + it.title, s: it.caption.slice(0, 100), v: 'textbooks', tag: '教学图解' });
    });
    EXPS.order.forEach(eid => {
      const it = EXPS.items[eid]; if (!it) return;
      if ((it.title + ' ' + (it.desc || '') + ' ' + (it.tag || '') + ' ' + (it.book || '')).toLowerCase().includes(q))
        out.push({ t: '实验：' + it.title, s: (it.desc || '').slice(0, 100), v: 'exp:' + eid, tag: '可操作实验' });
    });
    if (ENV.meta && (ENV.meta.subtitle || '').toLowerCase().includes(q)) out.push({ t: '整机环境搭建 · 总览', s: ENV.meta.subtitle, v: 'env', tag: '专题' });
    if (q.length >= 2 && ['拓扑', '网线', 'ip', 'vlan', '线缆', '机柜', '时序', '隔离', 'sop', '搭建工具'].some(k => k.includes(q) || q.includes(k)))
      out.push({ t: '搭建工具与图纸', s: '整机拓扑 / 线径速算 / IP 规划 / U 位 / 切换时序', v: 'envtools', tag: '工具' });
    QUIZ.forEach(x => { if ((x.q + x.exp).toLowerCase().includes(q)) out.push({ t: x.q.slice(0, 46), s: '自测题 · ' + chTitle(x.ch), v: 'quiz', tag: '题目' }); });
    ROADMAP.stages.forEach(st => st.items.forEach(it => { if ((it.name + it.why + it.job).toLowerCase().includes(q)) out.push({ t: it.name.slice(0, 50), s: it.job.slice(0, 90), v: 'roadmap', tag: '书单' }); }));
    if (HW) {
      HW.hierarchy.forEach(h => { if ((h.name + h.en + h.role + h.test + h.specs.map(s => s.join('')).join('')).toLowerCase().includes(q)) out.push({ t: h.name, s: h.role.slice(0, 100), v: 'huawei', tag: '华为产品' }); });
      HW.topics.forEach(t => { if ((t.title + strip(t.body) + t.points.join('') + t.test).toLowerCase().includes(q)) out.push({ t: t.title, s: strip(t.body).slice(0, 100), v: 'huawei', tag: '华为主题' }); });
      HW.testpoints.forEach(tp => { if (tp.join('').toLowerCase().includes(q)) out.push({ t: tp[0], s: tp[1] + ' · ' + tp[2], v: 'huawei', tag: '测试要点' }); });
    }
    box.innerHTML = out.length ? out.slice(0, 30).map(o =>
      '<div class="sr-item" data-act="go" data-id="' + o.v + '"><b>' + esc(o.t) + '</b> <span class="tag">' + esc(o.tag || '') + '</span><small>' + esc(o.s) + '</small></div>').join('')
      : '<div class="sr-empty">没找到，换个关键词试试（如 换相、SPWM、MPPT、死区、采样）</div>';
    box.classList.remove('hidden');
  }

  /* ---------------- 事件 ---------------- */
  function init() {
    $('#brandHome').addEventListener('click', () => go('home'));
    $('#themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); applyPrefs(); toast('已切换到' + (S.theme === 'dark' ? '深色' : '浅色') + '主题'); if (S.view === 'lab') drawLab(); if (EXPUI) EXPUI.drawAll($('#view')); });
    $('#fsPlus').addEventListener('click', () => { S.fs = Math.min(22, S.fs + 2); save(); applyPrefs(); });
    $('#fsMinus').addEventListener('click', () => { S.fs = Math.max(12, S.fs - 2); save(); applyPrefs(); });
    $('#resetBtn').addEventListener('click', () => { if (confirm('确定重置所有学习进度（标记、答题记录、错题本）吗？')) { S = Object.assign({}, def); localStorage.removeItem(KEY); save(); render(); toast('进度已重置'); } });
    let st;
    $('#searchInput').addEventListener('input', e => { clearTimeout(st); st = setTimeout(() => search(e.target.value), 120); });
    $('#searchInput').addEventListener('keydown', e => { if (e.key === 'Escape') { $('#searchInput').value = ''; $('#searchResults').classList.add('hidden'); } });
    $('#searchResults').addEventListener('click', e => {
      const it = e.target.closest('.sr-item');
      if (!it) return;
      go(it.dataset.id);
      $('#searchResults').classList.add('hidden');
    });
    document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) $('#searchResults').classList.add('hidden'); });

    $('#sidebar').addEventListener('click', e => {
      const g = e.target.closest('.nav-label');
      if (g) { g.parentElement.classList.toggle('collapsed'); return; }
      const b = e.target.closest('[data-view]');
      if (b) { go(b.dataset.view); const act = b.closest('.nav-group'); if (act) act.classList.remove('collapsed'); }
    });
    $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.contains('open') ? closeDrawer() : openDrawer());
    $('#moreBtn').addEventListener('click', openDrawer);
    $('#drawerMask').addEventListener('click', closeDrawer);
    $('#bottomNav').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) go(b.dataset.view); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeDrawer(); $('#searchResults').classList.add('hidden'); }
      if (window.innerWidth > 820 && S.view.startsWith('ch:') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
        const i = ALLCH.findIndex(c => c.id === S.view.slice(3));
        if (e.key === 'ArrowLeft' && i > 0) go('ch:' + ALLCH[i - 1].id);
        if (e.key === 'ArrowRight' && i < ALLCH.length - 1) go('ch:' + ALLCH[i + 1].id);
      }
    });
    const topBtn = $('#toTop');
    topBtn.addEventListener('click', scrollTop);
    window.addEventListener('scroll', () => topBtn.classList.toggle('show', window.scrollY > 420), { passive: true });

    $('#view').addEventListener('click', e => {
      const t = e.target.closest('[data-act]'); if (!t) return;
      const a = t.dataset.act, id = t.dataset.id;
      if (a === 'go' || a === 'open') go(a === 'open' ? 'ch:' + id : id);
      else if (a === 'chapter') go('ch:' + id);
      else if (a === 'experiment') { S.exp = id; go('exp:' + id); }
      else if (a === 'tbopen') go('tb:' + id);
      else if (a === 'tbchapter') go('tb:' + id);
      else if (a === 'tbex') { S.tbEx[id] = !S.tbEx[id]; save(); render(true); return; }
      else if (a === 'tbans') { S.tbAns[id] = !S.tbAns[id]; save(); render(true); return; }
      else if (a === 'deep') { S.deepOpen[id] = !S.deepOpen[id]; save(); render(true); return; }
      else if (a === 'tut') { S.tutOpen[id] = !S.tutOpen[id]; save(); render(true); return; }
      else if (a === 'tex') { S.exOpen[id] = !S.exOpen[id]; save(); render(true); return; }
      else if (a === 'exans') { S.exAns[id] = !S.exAns[id]; save(); render(true); return; }
      else if (a === 'tjump') {
        const el = document.getElementById(id);
        if (el) { const y = el.getBoundingClientRect().top + window.scrollY - 76; window.scrollTo({ top: y, behavior: 'smooth' }); }
        return;
      }
      else if (a === 'openlab') { S.lab = id; go('lab'); }
      else if (a === 'labtab') { S.lab = id; labParams = {}; const l = lab(); l.params.forEach(x => labParams[x.key] = x.def); save(); render(); }
      else if (a === 'labreset') { labParams = {}; const l = lab(); l.params.forEach(x => labParams[x.key] = x.def); render(); toast('参数已复位'); }
      else if (a === 'tochapter') go('ch:' + id);
      else if (a === 'mark') {
        S.marked[id] = !S.marked[id]; save();
        t.classList.toggle('on', !!S.marked[id]); t.textContent = S.marked[id] ? '✓ 已掌握' : '标记已掌握';
        $('#progressPill').textContent = markedCount() + ' / ' + totalCards() + ' 已掌握'; buildNav();
      }
      else if (a === 'answer') answer(Number(t.dataset.i), t);
      else if (a === 'qnext') qnext(1);
      else if (a === 'qprev') qnext(-1);
      else if (a === 'qshuffle') {
        const ids = quizPool().map(q => q.id);
        for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t2 = ids[i]; ids[i] = ids[j]; ids[j] = t2; }
        S.quizOrder = ids; S.quizIdx = 0; save(); render(); toast('已打乱顺序');
      }
      else if (a === 'qfilter') { S.quizFilter = id; S.quizOrder = []; save(); render(); }
      $('#searchResults').classList.add('hidden');
    });
    $('#view').addEventListener('change', e => {
      if (e.target.id === 'qFilter') { S.quizFilter = e.target.value; S.quizOrder = []; save(); render(); return; }
      if (e.target.dataset.p !== undefined) {
        labParams[e.target.dataset.p] = e.target.tagName === 'SELECT' ? Number(e.target.value) : Number(e.target.value);
        drawLab();
      }
    });
    $('#view').addEventListener('input', e => {
      if (e.target.type === 'range' && e.target.dataset.p !== undefined) {
        labParams[e.target.dataset.p] = Number(e.target.value); drawLab();
      }
    });
    window.addEventListener('resize', () => { if (window.innerWidth > 820) closeDrawer(); if (S.view === 'lab') drawLab(); if (EXPUI) EXPUI.drawAll($('#view')); });
    // 支持 ?v=视图&lab=波形 直达（纯前端，不影响离线使用）
    const qs = new URLSearchParams(location.search);
    if (qs.get('v')) S.view = qs.get('v');
    if (qs.get('lab')) { S.lab = qs.get('lab'); labParams = {}; }
    if (qs.get('ch')) S.view = 'ch:' + qs.get('ch');
    if (qs.get('theme') === 'dark' || qs.get('theme') === 'light') S.theme = qs.get('theme');
    render();
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
