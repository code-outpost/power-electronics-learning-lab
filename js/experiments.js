/* 可操作实验台 UI：参数滑块/下拉、实时读数、高分屏 Canvas 绘图
   依赖：data/figures.js、data/figures2.js、data/experiments.js、data/experiments2.js */
(function () {
  'use strict';
  const E = window.EXPERIMENTS || { items: {}, order: [] };
  const FIG = window.FIGURES || { html: () => '' };
  const KEY = 'pe-exp-params-v1';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => Number(v).toFixed(d === undefined ? 2 : d);
  let P = {};
  try { P = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { P = {}; }
  function saveP() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }
  function params(id) {
    const it = E.items[id]; if (!it) return {};
    if (!P[id]) P[id] = {};
    (it.params || []).forEach(x => { if (P[id][x.k] === undefined) P[id][x.k] = x.def; });
    return P[id];
  }
  function reset(id) { delete P[id]; saveP(); }
  const colors = () => {
    const cs = getComputedStyle(document.documentElement), g = k => cs.getPropertyValue(k).trim();
    return {
      accent: g('--accent') || '#1a6fd4', teal: g('--teal') || '#0d9488',
      muted: g('--muted') || '#64748b', red: g('--red') || '#c0392b',
      grid: g('--border2') || '#cfd9e6', text: g('--text') || '#1b2733',
      panel: g('--surface2') || '#f8fafc'
    };
  };

  /* ---------- 通用 Canvas 绘图工具 U（与实验数据 draw(c,W,H,p,U) 约定一致） ---------- */
  const U = {
    get C() { return colors(); },
    axes() {
      const args = Array.from(arguments);
      let c = U._c;
      if (args[0] && typeof args[0].save === 'function') c = args.shift();
      const [x, y, w, h, xl, yl, xmin, xmax, ymin, ymax, title] = args;
      const C = colors();
      c.save();
      c.fillStyle = C.panel; c.strokeStyle = C.grid; c.lineWidth = 1;
      c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 4) : c.rect(x, y, w, h); c.fill(); c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
      c.beginPath(); c.moveTo(x + w - 5, y + h - 4); c.lineTo(x + w, y + h); c.lineTo(x + w - 5, y + h + 4); c.stroke();
      c.beginPath(); c.moveTo(x - 4, y + 5); c.lineTo(x, y); c.lineTo(x + 4, y + 5); c.stroke();
      if (title) { c.fillStyle = C.text; c.font = '600 12px -apple-system,Segoe UI,Microsoft YaHei,sans-serif'; c.textAlign = 'center'; c.fillText(title, x + w / 2, y - 6); }
      if (xl) { c.fillStyle = C.muted; c.font = '11px -apple-system,Segoe UI,Microsoft YaHei,sans-serif'; c.textAlign = 'right'; c.fillText(xl, x + w, y + h + 15); }
      if (yl) { c.fillStyle = C.muted; c.font = '11px -apple-system,Segoe UI,Microsoft YaHei,sans-serif'; c.textAlign = 'left'; c.fillText(yl, x, y - 6); }
      c.restore();
      const X = v => x + (v - xmin) / (xmax - xmin || 1) * w;
      const Y = v => y + h - (v - ymin) / (ymax - ymin || 1) * h;
      return { x0: x, y0: y, w, h, xmin, xmax, ymin, ymax, X, Y, title };
    },
    plot(c, fn, x0, x1, X, Y, color, width, dash) {
      const C = colors(); c.save(); c.strokeStyle = color || C.accent; c.lineWidth = width || 2;
      if (dash) c.setLineDash(dash); c.beginPath();
      let started = false;
      const N = 240;
      for (let i = 0; i <= N; i++) {
        const t = x0 + (x1 - x0) * i / N, v = fn(t);
        if (!isFinite(v)) { started = false; continue; }
        const px = X(t), py = Y(v);
        if (!started) { c.moveTo(px, py); started = true; } else c.lineTo(px, py);
      }
      c.stroke(); c.restore();
    },
    bar(c, x1, x2, y0, y1, color, ghost) {
      const C = colors(); c.save();
      c.fillStyle = ghost ? 'transparent' : (color || C.accent);
      c.globalAlpha = ghost ? 1 : 0.85;
      if (ghost) { c.strokeStyle = color || C.muted; c.setLineDash([4, 3]); c.lineWidth = 1.5; c.strokeRect(x1, Math.min(y0, y1), x2 - x1, Math.abs(y1 - y0)); }
      else c.fillRect(x1, Math.min(y0, y1), Math.max(1, x2 - x1), Math.abs(y1 - y0));
      c.restore();
    },
    hline(c, A, v, color, dash) {
      const C = colors(), y = A.Y(v); c.save(); c.strokeStyle = color || C.muted; c.lineWidth = 1.4;
      if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(A.x0, y); c.lineTo(A.x0 + A.w, y); c.stroke(); c.restore();
    },
    vline(c, x, A, color, dash) {
      const C = colors(); c.save(); c.strokeStyle = color || C.muted; c.lineWidth = 1.4;
      if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(x, A.y0); c.lineTo(x, A.y0 + A.h); c.stroke(); c.restore();
    },
    dot(c, x, y, color, r) {
      const C = colors(); c.save(); c.fillStyle = color || C.accent; c.beginPath(); c.arc(x, y, r || 4, 0, Math.PI * 2); c.fill(); c.restore();
    },
    circle(c, x, y, r, color) {
      const C = colors(); c.save(); c.strokeStyle = color || C.grid; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.restore();
    },
    arrow(c, x1, y1, x2, y2, color) {
      const C = colors(), a = Math.atan2(y2 - y1, x2 - x1), l = 7;
      c.save(); c.strokeStyle = color || C.accent; c.fillStyle = color || C.accent; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.beginPath(); c.moveTo(x2, y2);
      c.lineTo(x2 - l * Math.cos(a - .45), y2 - l * Math.sin(a - .45));
      c.lineTo(x2 - l * Math.cos(a + .45), y2 - l * Math.sin(a + .45));
      c.closePath(); c.fill(); c.restore();
    },
    txt(c, x, y, s, color, align, size) {
      const C = colors(); c.save(); c.fillStyle = color || C.text;
      c.font = (size || 11) + 'px -apple-system,Segoe UI,Microsoft YaHei,sans-serif';
      c.textAlign = align || 'left'; c.fillText(String(s), x, y); c.restore();
    }
  };

  /* ---------- 读数与绘图 ---------- */
  function refresh(canvasId, readoutId, labelPrefix, expId) {
    const it = E.items[expId]; if (!it) return;
    const p = params(expId), cv = document.getElementById(canvasId);
    if (cv && it.draw) {
      const W = Math.max(300, cv.clientWidth || 680), H = Math.max(260, cv.clientHeight || 340);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      }
      const c = cv.getContext('2d'); U._c = c; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      try { it.draw(c, W, H, p, U); }
      catch (err) { console.error('实验绘制失败: ' + expId, err); U.txt(c, 20, 30, '绘图出错：' + err.message, U.C.red, 'left', 12); }
    }
    const ro = document.getElementById(readoutId);
    if (ro) {
      try {
        ro.innerHTML = it.readout(p).map(r => '<div class="exp-r"><span>' + esc(r.k) + '</span><b>' + esc(r.v) + '</b></div>').join('');
      } catch (err) { ro.innerHTML = '<div class="exp-r"><span>读数出错</span><b>' + esc(err.message) + '</b></div>'; }
    }
    (it.params || []).forEach(x => {
      const el = document.getElementById(labelPrefix + x.k);
      if (el) el.textContent = formatVal(p[x.k], x);
    });
  }
  function formatVal(v, x) {
    if (x.type === 'select') { const o = (x.opts || []).find(q => String(q.v) === String(v)); return o ? o.t : v; }
    const step = String(x.step || '1');
    const dec = step.indexOf('.') >= 0 ? step.split('.')[1].length : 0;
    return num(v, dec) + (x.unit ? ' ' + x.unit : '');
  }

  /* ---------- 单个实验面板（可用于独立页或教材章节内嵌） ---------- */
  function panel(id, compact) {
    const it = E.items[id]; if (!it) return '<div class="card">实验「' + esc(id) + '」未找到</div>';
    const p = params(id), tag = 'ex_' + id + '_', cid = tag + 'cv', rid = tag + 'ro';
    const ctls = (it.params || []).map(x => {
      if (x.type === 'select') return '<div class="exp-ctl"><label>' + esc(x.label) + '</label>' +
        '<select data-exp-param="' + x.k + '" data-exp-id="' + id + '">' +
        (x.opts || []).map(o => '<option value="' + o.v + '" ' + (String(p[x.k]) === String(o.v) ? 'selected' : '') + '>' + esc(o.t) + '</option>').join('') +
        '</select></div>';
      return '<div class="exp-ctl"><label>' + esc(x.label) + '<b id="' + tag + x.k + '">' + formatVal(p[x.k], x) + '</b></label>' +
        '<input type="range" data-exp-param="' + x.k + '" data-exp-id="' + id + '" min="' + x.min + '" max="' + x.max + '" step="' + x.step + '" value="' + p[x.k] + '"></div>';
    }).join('');
    const btns = (it.buttons || []).map(b => '<button class="btn sm ghost" data-exp-btn="' + b.id + '" data-exp-id="' + id + '">' + esc(b.label) + '</button>').join('');
    const figs = (it.figs || []).filter(fid => FIG.get(fid));
    return '<div class="exp-panel" data-exp-panel="' + id + '">' +
      (compact ? '' : '<div class="exp-head"><div><span class="tag blue">' + esc(it.tag || '交互实验') + '</span> <span class="tag">' + esc(it.book || '') + '</span>' +
        '<h3>' + esc(it.title) + '</h3><p>' + esc(it.desc || '') + '</p></div>' +
        '<button class="btn sm ghost" data-exp-reset="' + id + '">参数复位</button></div>') +
      '<div class="exp-bench"><div class="exp-stage"><canvas class="exp-canvas" id="' + cid + '"></canvas>' +
      '<div class="exp-note"><b>怎么读这张图：</b>' + esc(typeof it.note === 'function' ? it.note(p) : (it.note || '')) + '</div></div>' +
      '<div class="exp-side"><div class="card"><h4>实时读数</h4><div class="exp-readout" id="' + rid + '"></div></div>' +
      '<div class="card"><h4>动手调参数 ' + btns + '</h4>' + ctls + '</div></div></div>' +
      '<div class="card exp-steps"><h4>操作步骤</h4><ol>' + (it.steps || []).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol></div>' +
      (figs.length ? '<details class="exp-figs"><summary>配套教学图解（' + figs.length + ' 张，点击展开）</summary>' +
        '<div class="exp-fig-grid">' + figs.map(fid => FIG.html(fid)).join('') + '</div></details>' : '') +
      '</div>';
  }

  /* ---------- 实验台首页 ---------- */
  const GROUPS = [
    { t: '电路与信号基础', ids: ['exp-ohm', 'exp-thevenin', 'exp-rc', 'exp-rlc', 'exp-phasor', 'exp-aliasing', 'exp-dft', 'exp-pf'] },
    { t: '自动控制与整定', ids: ['exp-2nd', 'exp-pid', 'exp-bode'] },
    { t: '变流器与并网控制', ids: ['exp-svpwm', 'exp-clarke', 'exp-vsg'] },
    { t: '变压器与整机环境', ids: ['exp-transformer', 'exp-gridswitch', 'exp-dts', 'exp-cable', 'exp-ipvlan'] },
    { t: '测试用例与设备操作', ids: ['exp-lvrt', 'exp-mppt'] }
  ];
  function view(current) {
    const id = (current && E.items[current]) ? current : GROUPS[0].ids[0];
    const tabs = GROUPS.map(g => '<div class="exp-group"><div class="exp-group-t">' + esc(g.t) + '</div>' +
      g.ids.filter(x => E.items[x]).map(x => '<button class="exp-tab ' + (x === id ? 'active' : '') + '" data-act="experiment" data-id="' + x + '">' + esc(E.items[x].title) + '</button>').join('') + '</div>').join('');
    return '<div class="page-head"><span class="eyebrow">可操作实验台 · ' + E.order.length + ' 个实验</span><h1>拖参数，做实验，看判据</h1>' +
      '<p>每一个实验都对应真实教材章节与台架工况：调滑块 → 观察波形/频谱/相量/读数 → 按步骤验证判据 → 对照「怎么读这张图」与注意事项。参数自动保存在本机。</p></div>' +
      '<div class="exp-tabs">' + tabs + '</div>' + panel(id);
  }

  /* ---------- 事件绑定（一次） ---------- */
  function drawAll(root) {
    root.querySelectorAll('[data-exp-panel]').forEach(el => {
      const id = el.dataset.expPanel;
      refresh('ex_' + id + '_cv', 'ex_' + id + '_ro', 'ex_' + id + '_', id);
    });
  }
  function bind(root) {
    if (!root || root._expBound) return;
    root._expBound = true;
    root.addEventListener('input', e => {
      const t = e.target; if (t.dataset.expParam === undefined || t.type !== 'range') return;
      const id = t.dataset.expId; P[id] = P[id] || {}; P[id][t.dataset.expParam] = Number(t.value); saveP();
      refresh('ex_' + id + '_cv', 'ex_' + id + '_ro', 'ex_' + id + '_', id);
    });
    root.addEventListener('change', e => {
      const t = e.target; if (t.dataset.expParam === undefined || t.type === 'range') return;
      const id = t.dataset.expId; P[id] = P[id] || {};
      P[id][t.dataset.expParam] = t.tagName === 'SELECT' ? (isNaN(Number(t.value)) ? t.value : Number(t.value)) : Number(t.value);
      saveP(); refresh('ex_' + id + '_cv', 'ex_' + id + '_ro', 'ex_' + id + '_', id);
    });
    root.addEventListener('click', e => {
      const rs = e.target.closest('[data-exp-reset]');
      if (rs) { reset(rs.dataset.expReset); if (window.PERENDER) window.PERENDER(true); return; }
      const bt = e.target.closest('[data-exp-btn]');
      if (bt) {
        const id = bt.dataset.expId, it = E.items[id]; if (!it) return;
        if (bt.dataset.expBtn === 'trigger') { P[id] = P[id] || {}; P[id].t = 0; saveP(); }
        refresh('ex_' + id + '_cv', 'ex_' + id + '_ro', 'ex_' + id + '_', id);
      }
    });
  }

  window.EXPERIMENTS_UI = { U, view, panel, bind, drawAll, params, reset };
})();
