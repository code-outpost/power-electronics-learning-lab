/* 教学图解库（一）：SVG 矢量图生成框架 + 电路/相量/暂态/谐振/三相/谐波/测量
   用法：FIGURES.html('fig-id') 返回带图注的响应式 SVG；FIGURES.get(id) 返回元数据 */
(function () {
  const F = window.FIGURES = window.FIGURES || {};
  F.items = F.items || {};
  const H = 250;
  const E = (t, a, s) => '<' + t + Object.keys(a).map(k => ' ' + k + '="' + a[k] + '"').join('') + '>' + (s || '') + '</' + t + '>';
  const txt = (x, y, s, c, anc, sz) => E('text', { x, y, class: 'f-' + (c || 'txt'), 'text-anchor': anc || 'start', 'font-size': sz || 11 }, s);
  const ln = (x1, y1, x2, y2, c, w, dash) => E('line', { x1, y1, x2, y2, class: 'f-' + (c || 'wire'), 'stroke-width': w || 1.8, ...(dash ? { 'stroke-dasharray': dash } : {}) });
  const path = (d, c, w, dash, fill) => E('path', { d, class: 'f-' + (c || 'wire'), 'stroke-width': w || 1.8, ...(dash ? { 'stroke-dasharray': dash } : {}), ...(fill ? { fill } : { fill: 'none' }) });
  const rect = (x, y, w, h, c, r) => E('rect', { x, y, width: w, height: h, rx: r || 4, class: 'f-' + (c || 'box') });
  const circ = (x, y, r, c, fill) => E('circle', { cx: x, cy: y, r, class: 'f-' + (c || 'wire'), fill: fill || 'none', 'stroke-width': 1.8 });
  const poly = (pts, c, fill, w) => E('polygon', { points: pts, class: 'f-' + (c || 'wire'), fill: fill || 'none', 'stroke-width': w || 1.6 });
  const arrow = (x1, y1, x2, y2, c) => {
    const a = Math.atan2(y2 - y1, x2 - x1), l = 7;
    return ln(x1, y1, x2, y2, c, 1.8) + poly(
      x2 + ',' + y2 + ' ' + (x2 - l * Math.cos(a - .45)) + ',' + (y2 - l * Math.sin(a - .45)) + ' ' + (x2 - l * Math.cos(a + .45)) + ',' + (y2 - l * Math.sin(a + .45)), c, 'var(--' + (c === 'accent' ? 'accent' : c === 'teal' ? 'teal' : 'text') + ')');
  };
  const box = (x, y, w, h, t, sub, c) => rect(x, y, w, h, c || 'box', 7) +
    txt(x + w / 2, y + (sub ? h / 2 - 2 : h / 2 + 4), t, 'txt', 'middle', 12) +
    (sub ? txt(x + w / 2, y + h / 2 + 14, sub, 'muted', 'middle', 10) : '');
  const dot = (x, y, c) => circ(x, y, 3.2, c || 'wire', 'var(--' + (c === 'accent' ? 'accent' : 'text') + ')');
  const grid = (x0, y0, w, h, dx, dy) => {
    let s = rect(x0, y0, w, h, 'panel', 3);
    for (let x = x0 + dx; x < x0 + w - 2; x += dx) s += ln(x, y0, x, y0 + h, 'grid', .7);
    for (let y = y0 + dy; y < y0 + h - 2; y += dy) s += ln(x0, y, x0 + w, y, 'grid', .7);
    return s;
  };
  // 水平元件（在 y 线上从 x1 到 x2）
  const hres = (x1, x2, y, lab) => { const m = (x1 + x2) / 2, w = Math.min(46, (x2 - x1) * .55);
    return ln(x1, y, m - w / 2, y) + rect(m - w / 2, y - 8, w, 16, 'box', 1) + ln(m + w / 2, y, x2, y) + (lab ? txt(m, y - 13, lab, 'txt', 'middle') : ''); };
  const hcap = (x1, x2, y, lab) => { const m = (x1 + x2) / 2;
    return ln(x1, y, m - 5, y) + ln(m - 5, y - 11, m - 5, y + 11, 'accent', 2.2) + ln(m + 5, y - 11, m + 5, y + 11, 'accent', 2.2) + ln(m + 5, y, x2, y) + (lab ? txt(m, y - 17, lab, 'accent', 'middle') : ''); };
  const hind = (x1, x2, y, lab) => { const m = (x1 + x2) / 2, w = 32;
    let s = ln(x1, y, m - w / 2, y);
    for (let i = 0; i < 4; i++) s += E('path', { d: 'M' + (m - w / 2 + i * 8) + ' ' + y + ' a4 4 0 0 1 8 0', class: 'f-accent', 'stroke-width': 1.8, fill: 'none' });
    return s + ln(m + w / 2, y, x2, y) + (lab ? txt(m, y - 13, lab, 'accent', 'middle') : ''); };
  // 竖直元件（在 x 线上从 y1 到 y2）
  const vres = (x, y1, y2, lab) => { const m = (y1 + y2) / 2, h = Math.min(44, (y2 - y1) * .5);
    return ln(x, y1, x, m - h / 2) + rect(x - 8, m - h / 2, 16, h, 'box', 1) + ln(x, m + h / 2, x, y2) + (lab ? txt(x + 13, m + 3, lab, 'txt') : ''); };
  const vcap = (x, y1, y2, lab) => { const m = (y1 + y2) / 2;
    return ln(x, y1, x, m - 5) + ln(x - 11, m - 5, x + 11, m - 5, 'accent', 2.2) + ln(x - 11, m + 5, x + 11, m + 5, 'accent', 2.2) + ln(x, m + 5, x, y2) + (lab ? txt(x + 15, m + 3, lab, 'accent') : ''); };
  const vind = (x, y1, y2, lab) => { const m = (y1 + y2) / 2, h = 32;
    let s = ln(x, y1, x, m - h / 2);
    for (let i = 0; i < 4; i++) s += E('path', { d: 'M' + x + ' ' + (m - h / 2 + i * 8) + ' a4 4 0 0 1 0 8', class: 'f-accent', 'stroke-width': 1.8, fill: 'none' });
    return s + ln(x, m + h / 2, x, y2) + (lab ? txt(x + 13, m + 3, lab, 'accent') : ''); };
  const vsrc = (x, y1, y2, lab) => { const m = (y1 + y2) / 2;
    return ln(x, y1, x, m - 14) + circ(x, m, 14, 'wire') + ln(x, m + 14, x, y2) +
      txt(x, m - 2, '+', 'txt', 'middle', 11) + txt(x, m + 10, '−', 'txt', 'middle', 11) + (lab ? txt(x - 19, m + 3, lab, 'txt', 'end') : ''); };
  const isrc = (x, y1, y2, lab) => { const m = (y1 + y2) / 2;
    return ln(x, y1, x, m - 13) + circ(x, m, 13, 'wire') + arrow(x - 6, m + 6, x + 6, m - 6, 'accent') + ln(x, m + 13, x, y2) + (lab ? txt(x + 19, m + 3, lab, 'txt') : ''); };
  const axes = (x, y, w, h, xl, yl) => rect(x, y, w, h, 'panel', 3) +
    arrow(x, y + h, x + w + 8, y + h, 'muted') + arrow(x, y + h, x, y - 8, 'muted') +
    txt(x + w + 10, y + h + 4, xl, 'muted', 'end') + txt(x - 4, y - 10, yl, 'muted');
  const plot = (fn, x0, x1, X, Y, c, n, dash) => {
    const N = n || 160; let d = '';
    for (let i = 0; i <= N; i++) { const t = x0 + (x1 - x0) * i / N, v = fn(t);
      if (!isFinite(v)) continue; d += (d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1); }
    return path(d, c || 'accent', 2.2, dash);
  };
  F._h = { E, txt, ln, path, rect, circ, poly, arrow, box, dot, grid, axes, plot, H, hres, hcap, hind, vres, vcap, vind, vsrc, isrc };
  const add = (id, title, caption, body, h) => { F.items[id] = { title, caption, svg: '<svg class="fig-svg" viewBox="0 0 640 ' + (h || H) + '" role="img" aria-label="' + title + '">' + body + '</svg>' }; };
  F.get = id => F.items[id] || null;
  F.html = id => { const it = F.items[id]; if (!it) return '';
    return '<figure class="fig"><div class="fig-head">' + it.title + '</div>' + it.svg +
      '<figcaption>' + it.caption + '</figcaption></figure>'; };

  /* ---------- 1. 参考方向 + KCL/KVL ---------- */
  add('f-kcl', '参考方向、KCL 与 KVL',
    '电流参考方向可任意假定，算出负值说明实际方向相反；KCL 看结点「流入=流出」，KVL 看回路「电压降代数和=0」。',
    box(30, 40, 100, 50, '电流源 Iₛ', '4 A', 'box') + ln(130, 65, 250, 65) + dot(250, 65) +
    ln(250, 65, 250, 30) + dot(250, 30) + hres(250, 400, 30, 'R₁=2Ω') + dot(400, 30) +
    vres(400, 30, 190, 'R₂=6Ω') + dot(400, 190) + hres(250, 400, 190, 'R₃=3Ω') + dot(250, 190) +
    vres(250, 190, 65, 'U') + ln(250, 190, 130, 190) + ln(130, 190, 130, 115) + ln(130, 115, 130, 90) +
    ln(130, 90, 30, 90) + ln(30, 90, 30, 65) +
    arrow(160, 61, 220, 61, 'accent') + txt(190, 55, 'Iₛ', 'accent', 'middle') +
    arrow(285, 26, 355, 26, 'teal') + txt(320, 20, 'I₁', 'teal', 'middle') +
    arrow(406, 60, 406, 120, 'teal') + txt(432, 92, 'I₂', 'teal') +
    arrow(360, 194, 290, 194, 'teal') + txt(325, 210, 'I₃', 'teal', 'middle') +
    txt(250, 145, '+', 'txt') + txt(250, 165, '−', 'txt') + txt(215, 145, 'U', 'txt', 'end') +
    txt(30, 226, '结点 A：Iₛ = I₁ + I₂ + I₃', 'accent') +
    txt(310, 226, '回路：沿顺时针 Σu = 0', 'teal'));
  /* ---------- 2. 戴维宁等效与最大功率 ---------- */
  add('f-thevenin', '戴维宁等效与最大功率传输',
    '任何线性有源二端网络对外都可等效为 U_oc 串联 R_eq；当 R_L = R_eq 时负载获得最大功率 P_max = U_oc²/(4R_eq)。',
    rect(24, 36, 200, 150, 'panel', 6) + txt(124, 56, '线性有源二端网络', 'muted', 'middle') +
    isrc(70, 72, 166, 'Iₛ') + vres(70, 72, 120, '') + ln(70, 120, 175, 120) + hres(175, 210, 120, '') +
    vres(210, 120, 166, 'R₀') + ln(70, 166, 210, 166) + ln(210, 120, 224, 120) + ln(210, 166, 224, 166) +
    arrow(250, 111, 310, 111, 'accent') + txt(280, 100, '等效', 'accent', 'middle') +
    vsrc(370, 55, 175, 'U_oc') + ln(370, 55, 445, 55) + hres(445, 520, 55, 'R_eq') + ln(520, 55, 560, 55) +
    vres(560, 55, 175, 'R_L') + ln(560, 175, 370, 175) +
    grid(24, 200, 250, 42, 25, 42) +
    plot(m => 4 * m / Math.pow(1 + m, 2), 0, 4, m => 24 + m / 4 * 250, p => 240 - p * 34, 'teal', 120) +
    dot(24 + 250, 240 - 34, 'accent') + txt(274, 200, 'R_L/R_eq', 'muted', 'end') + txt(30, 196, 'P/P_max', 'muted') +
    txt(300, 212, 'R_L = R_eq', 'accent') + txt(300, 232, 'P_max = U_oc² / (4R_eq)', 'teal') +
    txt(300, 246, '台架：源内阻/线阻与负载匹配、CT 负载容量核对', 'muted'));
  /* ---------- 3. Y-Δ 变换 ---------- */
  add('f-ydelta', 'Y 形与 Δ 形电阻网络等效变换',
    'Y→Δ：R_ab = R_a + R_b + R_aR_b/R_c；Δ→Y：R_a = R_abR_ac/(R_ab+R_bc+R_c)。常用于三相星/三角负载互换与电桥化简。',
    // Y
    dot(110, 50) + dot(60, 155) + dot(160, 155) + dot(110, 108) +
    ln(110, 50, 110, 78) + vres(110, 78, 108, 'R_a') +
    ln(110, 108, 88, 138) + ln(88, 138, 60, 155) +
    ln(110, 108, 132, 138) + ln(132, 138, 160, 155) +
    txt(110, 34, 'A', 'txt', 'middle') + txt(44, 172, 'B', 'txt') + txt(164, 172, 'C', 'txt') +
    txt(110, 196, 'Y 形（星形）', 'accent', 'middle', 12) +
    arrow(215, 110, 275, 110, 'muted') + txt(245, 100, '等效', 'muted', 'middle') +
    // Δ
    dot(360, 50) + dot(310, 165) + dot(460, 165) +
    ln(360, 50, 340, 78) + ln(340, 128, 310, 165) + vres(340, 78, 128, 'R_ab') +
    ln(360, 50, 420, 78) + ln(420, 128, 460, 165) + vres(420, 78, 128, 'R_ac') +
    hres(310, 460, 165, 'R_bc') +
    txt(360, 34, 'A', 'txt', 'middle') + txt(294, 182, 'B', 'txt') + txt(466, 182, 'C', 'txt') +
    txt(385, 196, 'Δ 形（三角形）', 'teal', 'middle', 12) +
    txt(24, 228, '对称时：R_Δ = 3R_Y，R_Y = R_Δ / 3', 'accent') +
    txt(330, 228, '三相变压器 Dyn11：高压 Δ、低压 Y 且带中性点', 'muted'));
  /* ---------- 4. RC 一阶阶跃 ---------- */
  add('f-rc-step', 'RC 一阶电路与三要素法',
    'u_C(t) = u_C(∞) + [u_C(0⁺) − u_C(∞)]e^(−t/τ)，τ = R_eq·C。经过 1τ 完成 63.2%，3τ 完成 95%，5τ 认为稳态。',
    vsrc(70, 45, 185, 'U_s') + ln(70, 45, 175, 45) + hres(175, 285, 45, 'R') +
    ln(285, 45, 355, 45) + vcap(355, 45, 185, 'C') + ln(355, 185, 70, 185) +
    ln(285, 45, 355, 45) + dot(285, 45) + ln(285, 45, 285, 110) +
    box(258, 110, 54, 34, '开关', '', 'box') + ln(285, 144, 285, 185) +
    txt(300, 26, 't=0 合上', 'accent') +
    // 曲线
    axes(410, 35, 200, 155, 't', 'u_C') +
    plot(t => 1 - Math.exp(-3.2 * t), 0, 1, t => 410 + t * 200, v => 190 - v * 145, 'accent', 120) +
    ln(410, 45, 610, 45, 'grid', 1, '4,3') + txt(608, 40, 'U_s', 'muted', 'end') +
    ln(410 + 200 / 3.2, 190, 410 + 200 / 3.2, 190 - .632 * 145, 'teal', 1.4, '3,2') +
    dot(410 + 200 / 3.2, 190 - .632 * 145, 'teal') +
    txt(410 + 200 / 3.2 + 4, 190 - .632 * 145, 'τ: 63.2%', 'teal') +
    txt(410, 224, '初值 u_C(0⁺)=u_C(0⁻) 连续；稳态 i_C(∞)=0', 'muted') +
    txt(24, 224, '工程：母线预充电电阻、RC 吸收、抗混叠低通都按 τ 设计', 'accent'));
  /* ---------- 5. RLC 谐振 ---------- */
  add('f-rlc', 'RLC 串联谐振与品质因数 Q',
    'ω₀ = 1/√LC；串联谐振时阻抗最小（=R）、电流最大；Q = ω₀L/R = 1/(ω₀CR)，Q 越高谐振峰越尖、带宽越窄。',
    vres(60, 45, 175, 'R') + hind(60, 210, 45, 'L') + hcap(210, 340, 45, 'C') +
    ln(340, 45, 390, 45) + vsrc(390, 45, 175, 'u') + ln(390, 175, 60, 175) +
    axes(430, 35, 185, 150, 'f / f₀', '|I|') +
    plot(t => 1 / Math.sqrt(1 + Math.pow(6 * (t - 1), 2)), .2, 1.8, t => 430 + (t - .2) / 1.6 * 185, v => 185 - v * 140, 'accent', 160) +
    ln(430 + 185 / 1.6, 185, 430 + 185 / 1.6, 45, 'teal', 1.2, '3,3') +
    txt(430 + 185 / 1.6 + 4, 55, 'f₀', 'teal') +
    ln(430 + (1 - 1 / 6) / 1.6 * 185, 185 - 140 / Math.sqrt(2), 430 + (1 + 1 / 6) / 1.6 * 185, 185 - 140 / Math.sqrt(2), 'muted', 1.2, '3,3') +
    txt(432, 210, '带宽 BW = f₀ / Q；LCL 谐振峰需阻尼', 'accent') +
    txt(24, 224, '并联谐振相反：阻抗最大；LC 滤波谐振点是并网稳定性高频坑', 'muted'));
  /* ---------- 6. 相量图与功率三角形 ---------- */
  add('f-phasor', '正弦稳态相量图、阻抗与功率三角形',
    '用复数把正弦量变成旋转矢量：R 与电压同相、L 超前 90°、C 滞后 90°；S = P + jQ = U·I*，功率因数 cosφ = P/S。',
    // 相量图
    circ(150, 135, 100, 'grid') + ln(35, 135, 275, 135, 'axis', 1) + ln(150, 20, 150, 240, 'axis', 1) +
    arrow(150, 135, 250, 135, 'accent') + txt(252, 130, 'U=R·I', 'accent') +
    arrow(150, 135, 150, 55, 'teal') + txt(154, 52, 'jωL·I', 'teal') +
    arrow(150, 135, 150, 215, 'red') + txt(154, 224, '−j/(ωC)·I', 'red') +
    arrow(150, 135, 230, 55, 'wire') + txt(232, 50, 'U_L', 'txt') +
    txt(30, 24, '① 阻抗相量：Z = R + j(X_L − X_C)', 'muted') +
    // 功率三角形
    txt(330, 24, '② 功率三角形', 'muted') +
    ln(350, 195, 550, 195, 'wire', 1.8) + ln(550, 195, 550, 85, 'teal', 1.8) + ln(350, 195, 550, 85, 'accent', 1.8) +
    txt(450, 215, 'P (W)', 'txt', 'middle') + txt(560, 140, 'Q (var)', 'teal') + txt(430, 130, 'S (VA)', 'accent', 'middle') +
    txt(458, 190, 'φ', 'muted', 'middle', 13) +
    txt(330, 232, 'S² = P² + Q²；cosφ = P/S；Q>0 感性，Q<0 容性', 'muted'));
  /* ---------- 7. 三相电路 ---------- */
  add('f-three-phase', '三相星形/三角形连接与线相关系',
    '对称星形：U_L = √3·U_P，线电压超前对应相电压 30°；三角形：U_L = U_P、I_L = √3·I_P。三相瞬时功率恒定为 3U_P I_P cosφ。',
    // 星形
    txt(30, 30, 'Y 接（星形，带中性点 N）', 'accent', 'start', 12) +
    dot(120, 120) + txt(136, 124, 'N', 'muted') +
    ln(120, 120, 120, 55) + ln(120, 120, 65, 165) + ln(120, 120, 175, 165) + ln(120, 120, 120, 205) +
    txt(120, 42, 'A', 'txt', 'middle') + txt(50, 180, 'B', 'txt') + txt(185, 180, 'C', 'txt') + txt(120, 222, 'N', 'muted', 'middle') +
    vres(120, 62, 95, 'Z_A') + txt(30, 100, 'U_AN', 'muted') +
    // 相量图
    circ(335, 135, 78, 'grid') +
    arrow(335, 135, 335, 62, 'accent') + txt(338, 56, 'U_A', 'accent') +
    arrow(335, 135, 267, 174, 'teal') + txt(248, 190, 'U_B', 'teal') +
    arrow(335, 135, 403, 174, 'red') + txt(408, 190, 'U_C', 'red') +
    arrow(335, 135, 405, 95, 'wire') + txt(410, 92, 'U_AB', 'txt') +
    txt(335, 24, '相量：U_AB = U_A − U_B', 'muted', 'middle') +
    txt(280, 232, 'U_L = √3 U_P，超前 30°', 'accent', 'middle') +
    // 功率
    txt(470, 30, '对称三相瞬时功率', 'muted', 'start', 12) +
    axes(470, 45, 145, 125, 'ωt', 'p') +
    plot(t => 3 + 3 * Math.cos(2 * t), 0, 2 * Math.PI, t => 470 + t / (2 * Math.PI) * 145, v => 165 - v / 7 * 115, 'teal', 120) +
    ln(470, 165 - 3 / 7 * 115, 615, 165 - 3 / 7 * 115, 'accent', 1.4, '4,3') +
    txt(476, 205, '恒定 = 3U_P I_P cosφ', 'teal') +
    txt(24, 240, '并网点两相式功率表用「两表法」即可得三相总有功；三表法用于不平衡', 'muted'));
  /* ---------- 8. 对称分量 ---------- */
  add('f-symcomp', '对称分量法：正序、负序、零序',
    '任意三相不对称量可分解为三组对称分量：F₁（正序 ABC）、F₂（负序 ACB）、F₀（零序同相位）。F_a = F₀+F₁+F₂，F_b = F₀+a²F₁+aF₂，F_c = F₀+aF₁+a²F₂（a=e^{j120°}）。',
    [0, 1, 2].map((g) => {
      const cx = 115 + g * 205, cy = 132, R = 62;
      let s = circ(cx, cy, R, 'grid');
      const angs = g === 0 ? [90, 210, 330] : g === 1 ? [90, 330, 210] : [90, 90, 90];
      const cols = ['accent', 'teal', 'red'];
      angs.forEach((deg, i) => {
        const r = deg * Math.PI / 180;
        s += arrow(cx, cy, cx + (R - 4) * Math.cos(r), cy - (R - 4) * Math.sin(r), cols[i]);
      });
      return s + txt(cx, 42, ['正序 F₁ (A→B→C)', '负序 F₂ (A→C→B)', '零序 F₀ (三相同相)'][g], cols[g], 'middle', 12) +
        txt(cx, 222, ['旋转方向与相序一致', '引起附加发热与 2 倍频脉动', '需中性线/接地通路'][g], 'muted', 'middle', 10);
    }).join('') +
    txt(24, 240, '台架：不平衡电压下 PLL 与 dq 电流出现 2 倍频纹波 → 需正负序分离（DSOGI）', 'accent'));
  /* ---------- 9. 傅里叶分解 ---------- */
  add('f-fourier', '非正弦周期信号的傅里叶分解',
    '方波 u(t) = (4U/π)[sinωt + (1/3)sin3ωt + (1/5)sin5ωt + …]。基波与谐波正交，有效值按平方和开方，不能算术相加。',
    axes(25, 30, 180, 145, 'ωt', 'u') +
    plot(t => Math.sign(Math.sin(t)) * .8, 0, 2 * Math.PI, t => 25 + t / (2 * Math.PI) * 180, v => 102 - v * 65, 'muted', 200) +
    txt(115, 22, '方波', 'muted', 'middle') +
    arrow(215, 102, 255, 102, 'muted') + txt(235, 92, '=', 'muted', 'middle') +
    axes(270, 30, 170, 145, 'ωt', 'u') +
    plot(t => 4 / Math.PI * Math.sin(t), 0, 2 * Math.PI, t => 270 + t / (2 * Math.PI) * 170, v => 102 - v * 42, 'accent', 140) +
    txt(355, 22, '基波 (1/1)', 'accent', 'middle') +
    txt(452, 72, '+', 'muted', 'middle', 16) +
    plot(t => 4 / Math.PI / 3 * Math.sin(3 * t), 0, 2 * Math.PI, t => 470 + t / (2 * Math.PI) * 145, v => 102 - v * 42, 'teal', 140) +
    txt(542, 22, '3 次 (1/3)', 'teal', 'middle') +
    box(25, 190, 590, 44, '', '', 'panel') +
    txt(38, 209, '叠加 1+3+5+7 次 → 逐渐逼近方波；谐波次数越高越靠近边沿（dv/dt）', 'accent') +
    txt(38, 228, 'U = √(U₀² + ΣU_h²)；THD = √(Σ_{h≥2}U_h²)/U₁；λ = P/(UI) = ν·cosφ₁', 'teal'));
  /* ---------- 10. 非正弦功率与功率因数口径 ---------- */
  add('f-harmonic-power', '非正弦下的三种功率因数口径',
    '位移因数 cosφ₁ 只看基波相角；基波因数 ν = I₁/I = 1/√(1+THD²)；总功率因数 λ = P/(UI) = ν·cosφ₁。畸变严重时 λ ≠ cosφ₁。',
    box(30, 35, 270, 165, '', '', 'panel') +
    txt(45, 56, '① 畸变使电流有效值变大', 'accent') +
    plot(t => Math.sin(t), 0, 2 * Math.PI, t => 45 + t / (2 * Math.PI) * 240, v => 115 - v * 34, 'accent', 140) +
    plot(t => .8 * Math.sin(t) + .45 * Math.sin(5 * t), 0, 2 * Math.PI, t => 45 + t / (2 * Math.PI) * 240, v => 115 - v * 34, 'teal', 180) +
    txt(45, 185, '蓝=基波  绿=含 5 次谐波的电流', 'muted') +
    box(320, 35, 290, 165, '', '', 'panel') +
    txt(335, 56, '② 功率三角形（IEEE 1459 口径）', 'accent') +
    ln(350, 175, 560, 175, 'wire', 1.8) + ln(560, 175, 560, 105, 'teal', 1.8) + ln(350, 175, 560, 105, 'accent', 1.8) +
    ln(560, 175, 590, 130, 'red', 1.6, '4,3') + ln(350, 175, 590, 130, 'muted', 1.4, '4,3') +
    txt(455, 195, 'P', 'txt', 'middle') + txt(566, 142, 'Q₁', 'teal') + txt(592, 122, 'D', 'red') + txt(450, 132, 'S', 'accent', 'middle') +
    txt(335, 222, 'S² = P² + Q₁² + D²（D=畸变功率）', 'muted') +
    txt(30, 222, '功率分析仪口径不同会导致读数不一致 → 比对前统一标准与窗口', 'teal'));
  /* ---------- 11. CT/PT 接线与误差 ---------- */
  add('f-ct-pt', 'CT / PT 测量链路：接线、比差与角差',
    'CT 二次侧严禁开路（会产生高压），PT 二次侧严禁短路；比差与角差直接叠加到功率、电能与功率因数测量误差中。',
    // CT
    txt(30, 30, '① 电流互感器 CT（一次串联）', 'accent', 'start', 12) +
    ln(40, 90, 130, 90, 'wire', 3) + circ(150, 90, 18, 'accent') + ln(170, 90, 250, 90, 'wire', 3) +
    txt(150, 60, 'N₁', 'muted', 'middle') + circ(150, 118, 12, 'accent') + txt(150, 140, 'N₂', 'muted', 'middle') +
    ln(150, 130, 150, 165) + ln(150, 165, 215, 165) + box(215, 148, 60, 34, 'A', '电流表') + ln(275, 165, 295, 165) + ln(295, 165, 295, 130) +
    rect(140, 128, 20, 12, 'wire', 1) +
    txt(30, 205, '⚠ 二次必须短接或接低阻仪表，严禁开路', 'red') +
    // PT
    txt(340, 30, '② 电压互感器 PT（一次并联）', 'teal', 'start', 12) +
    ln(360, 70, 590, 70, 'wire', 2.4) + ln(360, 130, 590, 130, 'wire', 2.4) +
    vres(440, 70, 130, '') + circ(440, 100, 16, 'teal') + txt(440, 100, 'PT', 'teal', 'middle', 9) +
    ln(470, 100, 520, 100) + box(520, 83, 60, 34, 'V', '电压表') + ln(580, 100, 590, 100) +
    // 相量误差
    txt(340, 165, '③ 角差 δ 与比差', 'muted') +
    arrow(370, 205, 500, 205, 'accent') + arrow(370, 205, 498, 190, 'teal') +
    txt(505, 205, '理想 I₁′', 'accent') + txt(505, 188, '实际 I₂′, 差 δ', 'teal') +
    txt(340, 236, '角差 0.3° ≈ 功率因数 0.8 时 0.6% 有功误差', 'muted'));
  /* ---------- 12. 变压器 T 型等效 ---------- */
  add('f-transformer-t', '变压器 T 型等效电路与参数测定',
    'R₁+X₁ 为一次漏阻抗，R₂′+X₂′ 为折算到一次的二次漏阻抗，R_m+X_m 为励磁支路；U_k% 近似等于短路阻抗标幺值，决定短路电流与压降。',
    hres(45, 125, 90, 'R₁') + hind(125, 205, 90, 'X₁') + dot(205, 90) +
    vres(205, 90, 175, 'R_m') + vcap(265, 90, 175, 'X_m') + ln(205, 90, 265, 90) + ln(205, 175, 265, 175) +
    ln(265, 90, 345, 90) + hind(345, 425, 90, 'X₂′') + hres(425, 505, 90, 'R₂′') +
    ln(505, 90, 570, 90) + vres(570, 90, 175, 'R_L′') + ln(45, 175, 570, 175) +
    vsrc(45, 90, 175, 'U₁') +
    txt(205, 60, '折算到一次侧', 'muted', 'middle') +
    box(30, 195, 275, 42, '', '', 'panel') +
    txt(42, 213, '空载试验（低压侧加压）→ 求 R_m、X_m、铁耗', 'accent') +
    txt(42, 230, '短路试验（低压侧短接）→ 求 R_k、X_k、U_k%', 'teal') +
    box(320, 195, 290, 42, '', '', 'panel') +
    txt(332, 213, 'I_k ≈ I_N / (U_k%/100)，用于开关与电缆热稳定', 'accent') +
    txt(332, 230, 'DTS 变压器柜 Uk% 越大，短路电流越小、压降越大', 'muted'));
  /* ---------- 13. 互感与同名端 ---------- */
  add('f-mutual', '互感 M 与同名端判定',
    'u₂ = ±M·di₁/dt，符号由同名端（•）与电流参考方向决定；同名端短接时磁通相助/相消可用于判定。变压器漏感与耦合系数 k = M/√(L₁L₂)。',
    hind(40, 160, 75, 'L₁') + dot(40, 75) + ln(40, 75, 40, 175) + vres(40, 115, 155, '') +
    ln(40, 175, 160, 175) + hind(220, 340, 75, 'L₂') + dot(220, 75) +
    ln(220, 75, 220, 175) + vres(220, 115, 155, 'R_L') + ln(220, 175, 340, 175) +
    arrow(100, 60, 40, 60, 'accent') + txt(70, 50, 'i₁', 'accent', 'middle') +
    arrow(280, 60, 340, 60, 'teal') + txt(310, 50, 'i₂', 'teal', 'middle') +
    ln(170, 100, 190, 100, 'red', 2) + ln(170, 130, 190, 130, 'red', 2) +
    txt(180, 90, 'M', 'red', 'middle') +
    txt(40, 205, '• 为同名端：电流同时流入（或流出）两同名端时互感助磁', 'accent') +
    txt(40, 228, '台架：CT 极性反接 → 功率方向/差动保护误判；并网相序核对同理', 'muted'));
  /* ---------- 14. 伯德图基本环节 ---------- */
  add('f-bode-basic', '典型环节的伯德图特征',
    '积分环节 −20 dB/dec、相位 −90°；一阶惯性在转折频率后 −20 dB/dec、相位滞后至 −90°；二阶振荡在 ωₙ 附近出现谐振峰，ζ 越小峰越尖。',
    [0, 1, 2].map(g => {
      const x0 = 30 + g * 205, y0 = 40, w = 180, h = 115;
      let s = grid(x0, y0, w, h, 30, 29);
      const fx = t => x0 + t * w;
      if (g === 0) s += plot(t => y0 + 25 + t * 55, 0, 1, fx, v => v, 'accent', 40);
      if (g === 1) s += plot(t => y0 + 22 + Math.log10(1 + Math.pow(10 * t, 2)) * 22, 0, 1, fx, v => v, 'teal', 80);
      if (g === 2) s += plot(t => y0 + 25 - 20 * Math.log10(Math.sqrt(Math.pow(1 - t * t, 2) + Math.pow(.35 * t, 2))) * 8, 0, 1, fx, v => v, 'red', 80);
      return s + txt(x0, 28, ['积分 1/(Ts)', '惯性 1/(Ts+1)', '二阶振荡 ζ=0.175'][g], ['accent', 'teal', 'red'][g], 'start', 11);
    }).join('') +
    txt(30, 178, '幅频（对数坐标）：斜率每变 −20 dB/dec 对应一个极点，+20 dB/dec 对应一个零点', 'accent') +
    txt(30, 202, '相频：每个一阶极点最多贡献 −90° 滞后，纯时延 e^(−τs) 额外滞后 −360fτ 度', 'teal') +
    txt(30, 228, '环路稳定的经验目标：交越频率处相位裕度 PM ≈ 45°，增益裕度 GM > 6 dB', 'muted'));
})();
