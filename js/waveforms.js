/* 参数化波形实验室 —— Canvas 2D，纯前端无依赖 */
(function () {
  'use strict';
  const W = 1000;

  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function palette() {
    return {
      grid: css('--border'), axis: css('--muted'), text: css('--muted'),
      bg: css('--surface2'), panel: css('--surface'),
      c1: css('--accent'), c2: css('--teal'), c3: css('--warn'), c4: css('--red'),
      soft: css('--accent-soft')
    };
  }
  function setup(cv, h) {
    // 按设备像素比提升位图分辨率，桌面高分屏不再发虚；绘制坐标系仍为 0..W / 0..h
    const dpr = Math.min(2, (window.devicePixelRatio || 1));
    cv.width = W * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const C = palette();
    c.fillStyle = C.bg; c.fillRect(0, 0, W, h);
    c.font = '12px -apple-system, "Microsoft YaHei", sans-serif';
    return { c, C };
  }
  function panel(ctx, C, x, y, w, h, title, xmin, xmax, ymin, ymax, xlab) {
    ctx.fillStyle = C.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
    // grid
    ctx.setLineDash([3, 4]); ctx.strokeStyle = C.grid;
    for (let i = 1; i < 8; i++) { const gx = x + w * i / 8; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
    for (let i = 1; i < 4; i++) { const gy = y + h * i / 4; ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
    ctx.setLineDash([]);
    // zero axis
    const yz = y + (ymax - 0) / (ymax - ymin) * h;
    if (yz > y && yz < y + h) { ctx.strokeStyle = C.axis; ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(x, yz); ctx.lineTo(x + w, yz); ctx.stroke(); ctx.globalAlpha = 1; }
    // labels
    ctx.fillStyle = C.text; ctx.font = '11px Consolas,monospace';
    ctx.fillText(fmt(ymax), x + 5, y + 37);
    ctx.fillText(fmt(ymin), x + 5, y + h - 7);
    if (xlab) { ctx.textAlign = 'right'; ctx.fillText(xlab, x + w - 8, y + h - 7); ctx.textAlign = 'left'; }
    const p = {
      X: v => x + (v - xmin) / (xmax - xmin) * w,
      Y: v => y + (ymax - v) / (ymax - ymin) * h,
      x, y, w, h, title
    };
    return p;
  }
  /* 标题统一在全部曲线画完后叠加，避免被波形压住 */
  function titles(ctx, C, ...ps) {
    ps.forEach(p => {
      if (!p) return;
      ctx.fillStyle = C.panel; ctx.globalAlpha = .93;
      ctx.fillRect(p.x + 1, p.y + 1, Math.min(p.w - 2, 420), 25);
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.text; ctx.font = 'bold 13px -apple-system,"Microsoft YaHei",sans-serif';
      ctx.fillText(p.title, p.x + 10, p.y + 18);
    });
  }
  function fmt(v) { if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + 'k'; return Math.abs(v) < 10 ? (+v.toFixed(2)) + '' : Math.round(v) + ''; }
  function plot(ctx, p, fn, xmin, xmax, color, lw, dash, steps) {
    steps = steps || 1600;
    ctx.strokeStyle = color; ctx.lineWidth = lw || 2;
    ctx.setLineDash(dash || []); ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const v = xmin + (xmax - xmin) * i / steps;
      const val = fn(v);
      const px = p.X(v), py = p.Y(val);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
  }
  function fillUnder(ctx, p, fn, xmin, xmax, color, steps) {
    steps = steps || 900;
    ctx.fillStyle = color; ctx.globalAlpha = .16; ctx.beginPath();
    ctx.moveTo(p.X(xmin), p.Y(0));
    for (let i = 0; i <= steps; i++) { const v = xmin + (xmax - xmin) * i / steps; ctx.lineTo(p.X(v), p.Y(fn(v))); }
    ctx.lineTo(p.X(xmax), p.Y(0)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
  function vline(ctx, p, v, color, dash) {
    ctx.strokeStyle = color; ctx.setLineDash(dash || [4, 3]); ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.moveTo(p.X(v), p.y + 28); ctx.lineTo(p.X(v), p.y + p.h); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  function label(ctx, p, v, yv, text, color) {
    const x = Math.min(p.X(v) + 4, p.x + p.w - 190), y = p.Y(yv) - 6;
    ctx.globalAlpha = .88; ctx.fillStyle = css('--panel');
    ctx.fillRect(x - 3, y - 13, text.length * 7.4 + 8, 18); ctx.globalAlpha = 1;
    ctx.fillStyle = color; ctx.font = 'bold 11px -apple-system,"Microsoft YaHei",sans-serif';
    ctx.fillText(text, x, y);
  }
  const deg = d => d * Math.PI / 180;
  const R2D = 180 / Math.PI;

  /* ============ 1. 三相桥式全控整流 ============ */
  function rectifier(cv, p) {
    const { c, C } = setup(cv, 500);
    const a = deg(p.alpha), g = deg(p.gamma), U2 = p.U2;
    const Um = Math.SQRT2 * U2, ULm = Math.sqrt(6) * U2;
    const X0 = 0, X1 = 2 * Math.PI;
    const ua = t => Um * Math.sin(t), ub = t => Um * Math.sin(t - 2 * Math.PI / 3), uc = t => Um * Math.sin(t + 2 * Math.PI / 3);
    // 6 脉波：第 k 段线电压 ULm·cos(t − 60° − k·60°)，换相边界在 30° + α + k·60°
    const T3 = Math.PI / 3;
    function seg(t) {
      const k = Math.floor((t - Math.PI / 6 - a) / T3);
      return ULm * Math.cos(t - Math.PI / 3 - k * T3);
    }
    function ud(t) {
      const q = t - Math.PI / 6 - a;
      const k = Math.floor(q / T3);
      let v = seg(t);
      const local = q - k * T3;
      if (g > 0 && local < g) {
        const oldv = ULm * Math.cos(t - Math.PI / 3 - (k - 1) * T3);
        v = (v + oldv) / 2;   // 换相期间电压为两相线电压平均值 → 出现缺口
      }
      return v;
    }
    const ymax = ULm * 1.12, ymin = -ULm * 1.12;
    const p1 = panel(c, C, 20, 16, W - 40, 268, '三相相电压 与 整流输出 u_d（6 脉波）', X0, X1, ymin, ymax, 'ωt / 电角度 0 → 360°');
    plot(c, p1, ua, X0, X1, C.axis, 1.1, [5, 4], 900);
    plot(c, p1, ub, X0, X1, C.axis, 1.1, [5, 4], 900);
    plot(c, p1, uc, X0, X1, C.axis, 1.1, [5, 4], 900);
    // 平均电压线
    const Ud = 2.34 * U2 * Math.cos(a);
    c.strokeStyle = C.c2; c.setLineDash([7, 5]); c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(p1.x, p1.Y(Ud)); c.lineTo(p1.x + p1.w, p1.Y(Ud)); c.stroke(); c.setLineDash([]);
    fillUnder(c, p1, ud, X0, X1, C.c1);
    plot(c, p1, ud, X0, X1, C.c1, 2.6, null, 2600);
    // 标 α 与 γ
    const t0 = Math.PI / 6 + a;
    vline(c, p1, t0, C.c3, [3, 3]);
    if (g > 0) { c.fillStyle = C.c3; c.globalAlpha = .14; c.fillRect(p1.X(t0), p1.y, Math.max(2, p1.X(t0 + g) - p1.X(t0)), p1.h); c.globalAlpha = 1; }
    label(c, p1, t0, ymax * .4, '触发延迟 α = ' + p.alpha + '°', C.c3);

    const p2 = panel(c, C, 20, 296, W - 40, 140, '网侧电流 i_a（近似方波，滞后 α）', X0, X1, -1.35, 1.35, 'i_a / I_d');
    // 更规整：正半周导通 120°，负半周导通 120°
    const ia2 = t => { const s = ((t - a - Math.PI / 6) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return s < 2 * Math.PI / 3 ? 1 : (s < Math.PI ? 0 : (s < 5 * Math.PI / 3 ? -1 : 0)); };
    plot(c, p2, ia2, X0, X1, C.c2, 2.4, null, 2600);
    c.fillStyle = C.text; c.font = '12px -apple-system,"Microsoft YaHei",sans-serif';
    c.fillText('位移因数 cos φ₁ ≈ cos α = ' + Math.cos(a).toFixed(3) + '　基波因数 ν ≈ 0.955　→　λ = ν·cos φ₁ = ' + (0.955 * Math.cos(a)).toFixed(3), 32, 458);
    titles(c, C, p1, p2);
    return null;
  }
  function rectRead(p) {
    const a = deg(p.alpha);
    return [
      { k: 'U_d = 2.34 U₂ cos α', v: (2.34 * p.U2 * Math.cos(a)).toFixed(1) + ' V' },
      { k: '线电压峰值 √6 U₂', v: (Math.sqrt(6) * p.U2).toFixed(1) + ' V' },
      { k: '位移因数 cos α', v: Math.cos(a).toFixed(3) },
      { k: '功率因数 λ≈0.955cos α', v: (0.955 * Math.cos(a)).toFixed(3) },
      { k: '脉波数 / 特征谐波', v: '6 / 5,7,11,13…' },
      { k: '换相重叠角 γ', v: p.gamma + '°' + (p.gamma > 0 ? '（U_d 下降、出现缺口）' : '') },
      { k: '工作区', v: p.alpha < 90 ? '整流 (α<90°)' : 'U_d≈0，过渡区' }
    ];
  }
  function rectNote(p) {
    return '<b>看什么：</b>拖动 α，注意 u_d 每一段的起点整体右移、平均电压按 cos α 下降，但网侧电流方波也同步右移 —— 这就是「位移因数 cos α」的图形来源。' +
      'α 接近 90° 时 u_d 正负面积趋于抵消。打开 γ 能看到换相期间电压被「拉到两相平均值」形成的缺口，这正是电网电压 notch 与换相失败的根源。' +
      '<br><b>岗位连接：</b>回馈式交流源/电子负载把能量送回电网用的是 α>90° 的有源逆变；PCS 网侧则把这套相控换成高频 PWM 整流，实现正弦电流与单位功率因数。';
  }

  /* ============ 2. 三相桥 180° 导电逆变 ============ */
  function inverter(cv, p) {
    const { c, C } = setup(cv, 500);
    const Ud = p.Ud, X0 = 0, X1 = 2 * Math.PI;
    const S = (t, off) => { const s = ((t - off) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return s < Math.PI ? 1 : 0; };
    const sa = t => S(t, 0), sb = t => S(t, 2 * Math.PI / 3), sc = t => S(t, 4 * Math.PI / 3);
    const n = t => (sa(t) + sb(t) + sc(t)) / 3;
    const uUN = t => Ud * (sa(t) - n(t));
    const uUV = t => Ud * (sa(t) - sb(t));
    const p1 = panel(c, C, 20, 16, W - 40, 210, '相电压 u_UN（阶梯波 ±U_d/3、±2U_d/3）', X0, X1, -Ud * .8, Ud * .8, 'ωt 0 → 360°');
    plot(c, p1, uUN, X0, X1, C.c1, 2.6, null, 2800);
    plot(c, p1, t => (2 / Math.PI) * Ud * Math.sin(t), X0, X1, C.c3, 1.5, [6, 4], 900);
    label(c, p1, 4.6, Ud * .45, '虚线=基波 0.637 U_d', C.c3);
    const p2 = panel(c, C, 20, 238, W - 40, 210, '线电压 u_UV（120° 宽方波 ±U_d）', X0, X1, -Ud * 1.25, Ud * 1.25, 'ωt 0 → 360°');
    plot(c, p2, uUV, X0, X1, C.c2, 2.6, null, 2800);
    plot(c, p2, t => (2 * Math.sqrt(3) / Math.PI) * Ud * Math.sin(t + Math.PI / 6), X0, X1, C.c3, 1.5, [6, 4], 900);
    label(c, p2, 4.6, Ud * .8, '虚线=基波 1.103 U_d', C.c3);
    c.fillStyle = C.text; c.font = '12px -apple-system,"Microsoft YaHei",sans-serif';
    c.fillText('同一相上下管互补各导通 180°，每隔 60° 换相一次；任一时刻 3 个管导通。线电压不含 3 次及 3 的倍数次谐波。', 32, 468);
    titles(c, C, p1, p2);
  }
  function invRead(p) {
    return [
      { k: '相电压基波幅值', v: (0.637 * p.Ud).toFixed(1) + ' V' },
      { k: '线电压基波幅值', v: (1.103 * p.Ud).toFixed(1) + ' V' },
      { k: '线电压基波有效值', v: (0.780 * p.Ud).toFixed(1) + ' V' },
      { k: '线电压谐波次数', v: '6k±1 → 5,7,11,13…' },
      { k: '每管开关频率', v: '= 输出基波频率（180° 导电）' },
      { k: '直流电压利用率', v: '1.103（方波基准）' }
    ];
  }
  function invNote() {
    return '<b>看什么：</b>相电压是阶梯波、线电压是 120° 方波，且线电压中 3 次谐波自动抵消（共模）。虚线基波说明「方波逆变的电压利用率很高但不能调压」—— 想同时调幅调频就必须用第7章的 PWM。' +
      '<br><b>岗位连接：</b>PCS 离网 V/f 模式要自建电压频率，本质就是给这个桥加闭环与调制；并网 P/Q 模式则控制注入电流。三电平 NPC 把 ±U_d 的台阶细分成更多电平，降低 dv/dt 与 THD。';
  }

  /* ============ 3. Buck / Boost 斩波 ============ */
  function chopper(cv, p) {
    const { c, C } = setup(cv, 540);
    const D = p.D, E = p.E, fs = p.fs * 1000, L = p.L * 1e-6, R = p.R;
    const isBoost = Number(p.topology) === 1;
    const Uo = isBoost ? E / (1 - D) : D * E;
    const Io = Uo / R;
    const IL = isBoost ? Io / (1 - D) : Io;
    const diL = isBoost ? E * D / (fs * L) : (E - Uo) * D / (fs * L);
    const ccm = IL > diL / 2;
    const T = 1 / fs, X0 = 0, X1 = 3 * T;
    const phase = t => ((t % T) + T) % T / T;
    const gate = ph => ph < D ? 1 : 0;
    const uL = ph => {
      if (isBoost) return gate(ph) ? E : E - Uo;
      return gate(ph) ? E - Uo : -Uo;
    };
    // 电感电流三角波（CCM 近似；DCM 时截断到 0）
    function iL(ph) {
      const i0 = IL - diL / 2;
      let v = i0 + (gate(ph) ? diL * ph / D : diL * (1 - (ph - D) / (1 - D)));
      return Math.max(0, v);
    }
    const maxI = Math.max(IL + diL / 2, 1) * 1.35;
    const maxV = Math.max(E, Math.abs(E - Uo), Uo) * 1.2;
    const p1 = panel(c, C, 20, 14, W - 40, 116, '开关驱动 u_GS（PWM，定频调宽）', X0, X1, -.25, 1.25, '3 个开关周期');
    plot(c, p1, t => gate(phase(t)), X0, X1, C.c1, 2.4, null, 3000);
    const p2 = panel(c, C, 20, 140, W - 40, 140, '电感电压 u_L（伏秒平衡：正面积 = 负面积）', X0, X1, -maxV, maxV, '');
    fillUnder(c, p2, t => uL(phase(t)), X0, X1, C.c3);
    plot(c, p2, t => uL(phase(t)), X0, X1, C.c3, 2.3, null, 3000);
    const p3 = panel(c, C, 20, 290, W - 40, 150, '电感电流 i_L（三角纹波）', X0, X1, -maxI * .05, maxI, '');
    plot(c, p3, t => iL(phase(t)), X0, X1, C.c2, 2.5, null, 3000);
    c.strokeStyle = C.c1; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(p3.x, p3.Y(IL)); c.lineTo(p3.x + p3.w, p3.Y(IL)); c.stroke(); c.setLineDash([]);
    label(c, p3, X1 * .72, IL, 'I_L 平均', C.c1);
    c.fillStyle = C.text; c.font = '12px -apple-system,"Microsoft YaHei",sans-serif';
    c.fillText('U_o = ' + Uo.toFixed(1) + ' V　|　Δi_L = ' + diL.toFixed(2) + ' A　|　I_L = ' + IL.toFixed(2) + ' A　|　' + (ccm ? 'CCM 电流连续' : 'DCM 电流断续（电压比将偏离理想值）'), 32, 468);
    c.fillText('占空比 D = ' + D.toFixed(2) + '　f_s = ' + p.fs + ' kHz　L = ' + p.L + ' µH　R = ' + p.R + ' Ω　拓扑：' + (isBoost ? 'Boost 升压' : 'Buck 降压'), 32, 490);
    titles(c, C, p1, p2, p3);
  }
  function chopRead(p) {
    const D = p.D, E = p.E, fs = p.fs * 1000, L = p.L * 1e-6, R = p.R;
    const boost = Number(p.topology) === 1;
    const Uo = boost ? E / (1 - D) : D * E;
    const Io = Uo / R, IL = boost ? Io / (1 - D) : Io;
    const diL = boost ? E * D / (fs * L) : (E - Uo) * D / (fs * L);
    return [
      { k: 'U_o / E（电压比）', v: (Uo / E).toFixed(3) + '　U_o = ' + Uo.toFixed(1) + ' V' },
      { k: '输出电流 I_o', v: Io.toFixed(2) + ' A' },
      { k: '电感平均电流 I_L', v: IL.toFixed(2) + ' A' },
      { k: '电感纹波 Δi_L', v: diL.toFixed(2) + ' A' },
      { k: '工作模式', v: IL > diL / 2 ? 'CCM（连续）' : 'DCM（断续）' },
      { k: '输出纹波估算 ΔU_o', v: (diL / (8 * fs * (p.C || 100) * 1e-6)).toFixed(3) + ' V (C=' + (p.C || 100) + 'µF)' }
    ];
  }
  function chopNote(p) {
    return '<b>看什么：</b>拖动 D，观察 u_L 的正负伏秒面积始终平衡（稳态的必要条件），i_L 的斜率随 D 与拓扑改变。把 L 调小或 R 调大（轻载）会进入 <b>DCM</b>，此时电流出现零区间，理想电压比不再成立、环路增益变化。' +
      '<br><b>岗位连接：</b>光伏 MPPT 前级多为 Boost / 交错 Boost（输入电流连续便于采样）；储能电池侧常用双向 Buck-Boost。用直流源模拟 PV 的 IV 曲线时，被测控制器就是靠调这个 D 去移动工作点追 MPP —— 源的闭环带宽会直接影响动态 MPPT 效率结果。';
  }

  /* ============ 4. SPWM ============ */
  function spwm(cv, p) {
    const { c, C } = setup(cv, 540);
    const m = p.m, N = Math.round(p.N), Ud = p.Ud, bip = Number(p.mode) === 0;
    const X0 = 0, X1 = 2 * Math.PI;
    const ur = t => m * Math.sin(t);
    // 三角载波：N 个周期，峰值对齐 t=0
    const uc = t => { const s = (t / (2 * Math.PI) * N) % 1; return s < .5 ? 4 * s - 1 : 3 - 4 * s; };
    function out(t) {
      const s = ur(t) - uc(t);
      if (bip) return s > 0 ? 1 : -1;
      return ur(t) >= 0 ? (s > 0 ? 1 : 0) : (s < 0 ? -1 : 0);
    }
    const p1 = panel(c, C, 20, 14, W - 40, 210, '调制波 u_r 与三角载波 u_c（交点 = 开关时刻）', X0, X1, -1.3, 1.3, '一个调制波周期 / 0→360°');
    plot(c, p1, uc, X0, X1, C.c3, 1.4, null, 4000);
    plot(c, p1, ur, X0, X1, C.c1, 2.6, null, 1400);
    label(c, p1, 1.0, .8, 'u_r = m·sin（m=' + m.toFixed(2) + '）', C.c1);
    const p2 = panel(c, C, 20, 234, W - 40, 210, (bip ? '双极性' : '单极性') + ' SPWM 输出（等幅不等宽脉冲）', X0, X1, -Ud * 1.25, Ud * 1.25, '');
    fillUnder(c, p2, t => out(t) * (bip ? Ud : Ud), X0, X1, C.c1);
    plot(c, p2, t => out(t) * Ud, X0, X1, C.c2, 2.0, null, 5000);
    const base = bip ? m * Ud / 2 : m * Ud;
    plot(c, p2, t => base * Math.sin(t), X0, X1, C.c4, 1.8, [7, 5], 1200);
    label(c, p2, 3.7, Ud * .8, '虚线=基波 ' + base.toFixed(0) + ' V', C.c4);
    c.fillStyle = C.text; c.font = '12px -apple-system,"Microsoft YaHei",sans-serif';
    c.fillText('面积等效原理：脉冲面积 ∝ 该时刻正弦幅值 → 惯性环节（L、C、电机）上得到近似正弦响应。载波比 N = ' + N + '，调制度 m = ' + m.toFixed(2) + (m > 1 ? '（⚠ 过调制区，出现低次谐波）' : ''), 32, 470);
    c.fillText('谐波集中在 f_c 及其倍频附近：f_h ≈ k·f_c ± j·f_r；远离基波 → 滤波容易、数采抗混叠设计要覆盖到载波边带。', 32, 492);
    titles(c, C, p1, p2);
  }
  function spwmRead(p) {
    const bip = Number(p.mode) === 0;
    const base = bip ? p.m * p.Ud / 2 : p.m * p.Ud;
    return [
      { k: '调制度 m / 载波比 N', v: p.m.toFixed(2) + ' / ' + Math.round(p.N) },
      { k: '相电压(桥臂)基波幅值', v: base.toFixed(1) + ' V' },
      { k: '线电压基波幅值(双极性)', v: (0.866 * p.m * p.Ud).toFixed(1) + ' V' },
      { k: '直流电压利用率', v: (0.866 * p.m).toFixed(3) + (p.m > 1 ? ' ⚠ 过调制' : '（线性区）') },
      { k: 'SVPWM 可提升', v: '+15.47%（2/√3）' },
      { k: '载波边带', v: 'f_h ≈ k·' + Math.round(p.N) + '·f_r ± j·f_r' }
    ];
  }
  function spwmNote() {
    return '<b>看什么：</b>调 m 改变调制波幅值 → 脉冲宽度跟着变但幅度不变，这就是「等幅不等宽」。调 N 改变一个周期内脉冲个数。切到单极性看输出只在 0/+U_d（或 0/−U_d）间跳，等效开关频率翻倍、谐波更小。m>1 时调制波超出载波峰值，出现「丢脉冲」的过调制。' +
      '<br><b>岗位连接：</b>并网电流 THD、死区补偿验证、开关频率与数采采样率配合都在这里。<b>AD 采样常对齐到载波峰值/谷值</b>，避开开关瞬间的 dv/dt 尖峰并采到电感电流平均值 —— 数采精度出现系统性偏差时先查这个时序。';
  }

  /* ============ 5. 相控交流调压 ============ */
  function acreg(cv, p) {
    const { c, C } = setup(cv, 500);
    const a = deg(p.alpha), phi = deg(p.phi), U1 = p.U1, Um = Math.SQRT2 * U1;
    const eff = Math.max(a, phi); // α < φ 时失控
    const X0 = 0, X1 = 2 * Math.PI;
    const us = t => Um * Math.sin(t);
    function uo(t) {
      const s = (t % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const half = s % Math.PI;
      return half >= eff ? us(s) : 0;
    }
    function gate(t) {
      const s = (t % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const half = s % Math.PI;
      return (half >= eff && half < eff + .16) ? 1 : 0;
    }
    const p1 = panel(c, C, 20, 14, W - 40, 260, '电源电压 与 相控调压输出 u_o（阴影为导通区）', X0, X1, -Um * 1.15, Um * 1.15, 'ωt 0 → 360°');
    plot(c, p1, us, X0, X1, C.axis, 1.3, [5, 4], 1200);
    fillUnder(c, p1, uo, X0, X1, C.c1);
    plot(c, p1, uo, X0, X1, C.c1, 2.6, null, 2600);
    vline(c, p1, eff, C.c3); label(c, p1, eff, Um * .78, 'α = ' + p.alpha + '°', C.c3);
    const p2 = panel(c, C, 20, 284, W - 40, 120, '晶闸管触发脉冲', X0, X1, -.25, 1.3, '');
    plot(c, p2, gate, X0, X1, C.c2, 2.3, null, 3000);
    const Uo = U1 * Math.sqrt(Math.max(0, (Math.PI - eff) / Math.PI + Math.sin(2 * eff) / (2 * Math.PI)));
    c.fillStyle = C.text; c.font = '12px -apple-system,"Microsoft YaHei",sans-serif';
    c.fillText('输出有效值 U_o ≈ ' + Uo.toFixed(1) + ' V（电阻负载公式）　|　负载阻抗角 φ = ' + p.phi + '°' + (p.alpha < p.phi ? '　⚠ α < φ，调压失效，输出仍为完整正弦' : ''), 32, 430);
    c.fillText('相控：位移因数随 α 恶化、低次谐波大；斩控（交流 PWM）：功率因数高、谐波小、响应快。', 32, 452);
    titles(c, C, p1, p2);
  }
  function acregRead(p) {
    const eff = Math.max(deg(p.alpha), deg(p.phi));
    const Uo = p.U1 * Math.sqrt(Math.max(0, (Math.PI - eff) / Math.PI + Math.sin(2 * eff) / (2 * Math.PI)));
    return [
      { k: '输出有效值 U_o', v: Uo.toFixed(1) + ' V' },
      { k: '有效触发角', v: (eff * R2D).toFixed(0) + '°' + (p.alpha < p.phi ? '（受 φ 限制）' : '') },
      { k: 'U_o / U₁', v: (Uo / p.U1).toFixed(3) },
      { k: '负载阻抗角 φ', v: p.phi + '°' },
      { k: '失控判据', v: p.alpha < p.phi ? 'α < φ：失控' : 'α ≥ φ：可控' },
      { k: '谐波特征', v: '含 3,5,7… 低次谐波；位移因数滞后' }
    ];
  }
  function acregNote() {
    return '<b>看什么：</b>α 增大 → 每半周导通区间变窄、输出有效值下降，但波形被「切」出缺口，位移因数变差、低次谐波上升。把负载阻抗角 φ 调大并让 α<φ，会看到控制失效。' +
      '<br><b>岗位连接：</b>交流源做的电压暂降/骤升、相位跳变、谐波注入，本质是更精细、可编程的「交流扰动」。理解相控调压的谐波与位移因数，有助于判断注入扰动里含哪些分量，以及控制器锁相与功率计算在这些分量下是否还准（LVRT/HVRT、闪变、三相不平衡用例）。';
  }

  const L = (key, label, min, max, step, def, unit) => ({ key, label, min, max, step, def, unit });
  window.WF = {
    labs: [
      {
        id: 'rectifier', name: '三相桥全控整流', chapter: 'ch3',
        params: [ L('alpha', '触发延迟角 α', 0, 90, 1, 30, '°'), L('U2', '二次侧相电压 U₂', 100, 400, 10, 220, 'V'), L('gamma', '换相重叠角 γ（示意）', 0, 30, 1, 0, '°') ],
        draw: rectifier, readout: rectRead, note: rectNote,
        intro: '第3章最重要的波形。6 脉波、每 60° 换相、U_d = 2.34 U₂ cos α。'
      },
      {
        id: 'inverter', name: '三相桥 180° 逆变', chapter: 'ch4',
        params: [ L('Ud', '直流母线电压 U_d', 100, 1000, 20, 600, 'V') ],
        draw: inverter, readout: invRead, note: invNote,
        intro: '第4章：电压型逆变，阶梯相电压 + 120° 线电压方波。'
      },
      {
        id: 'chopper', name: 'Buck / Boost 斩波', chapter: 'ch5',
        params: [ L('topology', '拓扑', 0, 1, 1, 0, ''), L('D', '占空比 D', .05, .95, .01, .5, ''), L('E', '输入电压 E', 50, 600, 10, 200, 'V'), L('fs', '开关频率 f_s', 5, 100, 5, 20, 'kHz'), L('L', '电感 L', 10, 2000, 10, 500, 'µH'), L('R', '负载电阻 R', 1, 100, 1, 20, 'Ω') ],
        draw: chopper, readout: chopRead, note: chopNote,
        intro: '第5章：伏秒平衡、电感纹波、CCM/DCM 边界。'
      },
      {
        id: 'spwm', name: 'SPWM 调制', chapter: 'ch7',
        params: [ L('mode', '调制方式', 0, 1, 1, 0, ''), L('m', '调制度 m', .1, 1.4, .02, .8, ''), L('N', '载波比 N', 6, 40, 1, 15, ''), L('Ud', '直流母线电压 U_d', 100, 1000, 20, 600, 'V') ],
        draw: spwm, readout: spwmRead, note: spwmNote,
        intro: '第7章：面积等效原理，m 与 N 如何改变脉冲与基波。'
      },
      {
        id: 'ac-reg', name: '相控交流调压', chapter: 'ch6',
        params: [ L('alpha', '触发角 α', 0, 180, 1, 60, '°'), L('phi', '负载阻抗角 φ', 0, 80, 1, 0, '°'), L('U1', '电源电压 U₁', 50, 400, 10, 220, 'V') ],
        draw: acreg, readout: acregRead, note: acregNote,
        intro: '第6章：α 与阻抗角 φ 的约束、输出有效值。'
      }
    ],
    selectParams: {
      topology: { label: '拓扑', options: [{ v: 0, t: 'Buck 降压' }, { v: 1, t: 'Boost 升压' }] },
      mode: { label: '调制方式', options: [{ v: 0, t: '双极性 SPWM' }, { v: 1, t: '单极性 SPWM' }] }
    }
  };
})();
