/* 可操作交互实验台（一）：电路 / 信号与数采 / 自控基础
   结构：EXPERIMENTS.items[id] = { title, book, tag, desc, figs, steps, params, readout(p), draw(ctx,W,H,p), note(p) } */
window.EXPERIMENTS = window.EXPERIMENTS || {};
(function () {
  const E = window.EXPERIMENTS;
  E.order = E.order || [];
  E.items = E.items || {};
  const add = (o) => { E.items[o.id] = o; E.order.push(o.id); };
  const num = (v, d) => Number(v).toFixed(d === undefined ? 2 : d);
  const P = (k, label, min, max, step, def, unit) => ({ k, label, min, max, step, def, unit: unit || '' });
  const SEL = (k, label, opts, def) => ({ k, label, opts, def, type: 'select' });

  /* 1. 欧姆定律与 CT 二次负荷 */
  add({
    id: 'exp-ohm', title: 'CT 二次负荷与导线截面校核', book: 'E1 第 1/2/10 章', tag: '电路 · 接线',
    desc: '改变导线截面、长度与仪表内阻，实时算出 CT 二次总负荷、比差风险与最小截面。这正是数采精度链条的第一关。',
    figs: ['f-ct-pt'],
    steps: ['填写 CT 额定负荷（铭牌 VA）与二次额定电流', '调导线截面与单程长度，观察导线电阻占比', '调仪表/继保内阻，核对总负荷是否超额定', '若超限，加大截面或缩短距离，直到总负荷留 10% 裕度'],
    params: [P('va', 'CT 额定负荷', 2.5, 30, 2.5, 10, 'VA'), P('i2', '二次额定电流', 1, 5, 1, 5, 'A'),
      P('len', '单程线长', 5, 100, 5, 25, 'm'), P('wire', '导线截面', 1, 10, 0.5, 2.5, 'mm²'), P('rm', '仪表+继保内阻', 0, 0.5, 0.02, 0.15, 'Ω')],
    readout(p) {
      const rw = 0.0175 * 2 * p.len / p.wire, zt = rw + p.rm, zmax = p.va / (p.i2 * p.i2);
      const smin = 0.0175 * 2 * p.len / Math.max(0.001, zmax - p.rm);
      const sStd = [1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50].find(v => v >= smin) || 50;
      return [
        { k: '导线电阻(来回)', v: num(rw, 3) + ' Ω' }, { k: '总负荷 Z', v: num(zt, 3) + ' Ω' },
        { k: 'CT 允许 Z_max', v: num(zmax, 3) + ' Ω' }, { k: '负荷率', v: num(zt / zmax * 100, 1) + ' %' },
        { k: '最小导线截面', v: (smin > 0 ? num(smin, 2) + ' → 选 ' + sStd : '仪表已超') + (smin > 0 ? ' mm²' : '') },
        { k: '结论', v: zt <= zmax * 0.9 ? '合格（有裕度）' : zt <= zmax ? '临界（建议加粗）' : '超差：铁心饱和风险' }
      ];
    },
    draw(c, W, H, p, U) {
      const rw = 0.0175 * 2 * p.len / p.wire, zt = rw + p.rm, zmax = p.va / (p.i2 * p.i2);
      const A = U.axes(30, 26, W - 60, H - 70, '', 'Ω', 0, Math.max(zmax * 1.3, zt * 1.3), '负荷对比');
      const y0 = A.Y(0), y1 = A.Y(zmax), y2 = A.Y(zt), yr = A.Y(rw);
      U.bar(c, A.X(0.7), A.X(1.5), y0, yr, U.C.teal);
      U.bar(c, A.X(0.7), A.X(1.5), yr, y2, U.C.accent);
      U.bar(c, A.X(2.2), A.X(3.0), y0, y1, U.C.muted, true);
      U.txt(c, A.X(1.1), yr - 6, '导线 ' + num(rw, 3), U.C.teal, 'center');
      U.txt(c, A.X(1.1), y2 - 15, '仪表 ' + num(p.rm, 3), U.C.accent, 'center');
      U.txt(c, A.X(2.6), y1 - 7, '允许 ' + num(zmax, 3), U.C.muted, 'center');
      U.txt(c, 30, H - 22, zt <= zmax * 0.9 ? '✓ 总负荷在额定 90% 以内，比差角差可控' : '⚠ 接近或超过额定负荷，CT 将饱和、比差角差超标', zt <= zmax * 0.9 ? U.C.teal : U.C.red);
    },
    note: () => 'CT 二次严禁开路；导线按来回总长计算，且接触电阻（端子氧化/压接不良）未计入，实测需再加裕度。'
  });

  /* 2. 戴维宁等效与最大功率 */
  add({
    id: 'exp-thevenin', title: '戴维宁等效与最大功率传输', book: 'E1 第 2/4 章', tag: '电路 · 等效',
    desc: '拖动 U_oc、R_eq 与 R_L，看负载功率与效率的反向关系：最大功率点效率只有 50%，功率回路不能套用匹配。',
    figs: ['f-thevenin'],
    steps: ['设等效开路电压 U_oc 与内阻 R_eq', '拖 R_L 找功率峰值（R_L = R_eq）', '观察此时效率为何只有 50%', '把 R_L 调到远大于 R_eq，比较功率与效率的取舍'],
    params: [P('uoc', '开路电压 U_oc', 2, 48, 1, 12, 'V'), P('req', '等效内阻 R_eq', 1, 20, 0.5, 5, 'Ω'), P('rl', '负载 R_L', 0.5, 40, 0.5, 5, 'Ω')],
    readout(p) {
      const i = p.uoc / (p.req + p.rl), ul = i * p.rl, pl = ul * i, pmax = p.uoc * p.uoc / (4 * p.req);
      return [
        { k: '负载电流 I', v: num(i, 3) + ' A' }, { k: '负载电压 U_L', v: num(ul, 2) + ' V' },
        { k: '负载功率 P_L', v: num(pl, 2) + ' W' }, { k: '最大功率 P_max', v: num(pmax, 2) + ' W' },
        { k: '相对最大功率', v: num(pl / pmax * 100, 1) + ' %' }, { k: '效率 η', v: num(p.rl / (p.req + p.rl) * 100, 1) + ' %' }
      ];
    },
    draw(c, W, H, p, U) {
      const pmax = p.uoc * p.uoc / (4 * p.req);
      const A = U.axes(36, 26, W - 70, H - 72, 'R_L (Ω)', 'P / P_max', 0, Math.max(p.req * 4, 20), 0, 1.05, '负载功率与效率');
      U.plot(c, x => 4 * (x / p.req) / Math.pow(1 + x / p.req, 2), 0, A.xmax, A.X, A.Y, U.C.accent, 2.4);
      U.plot(c, x => x / (p.req + x), 0, A.xmax, A.X, A.Y, U.C.teal, 1.8, [5, 4]);
      U.vline(c, A.X(p.req), A, U.C.red, [4, 3]);
      U.dot(c, A.X(p.rl), A.Y(4 * (p.rl / p.req) / Math.pow(1 + p.rl / p.req, 2)), U.C.accent, 5);
      U.txt(c, A.X(p.req) + 5, A.Y(.98), 'R_L=R_eq (P_max, η=50%)', U.C.red);
      U.txt(c, 36, H - 20, '蓝实线=功率/最大功率；绿虚线=效率；红虚线=匹配点', U.C.muted);
    },
    note: () => '传感器取能/射频追求匹配；功率传输（源→线缆→PCS）应尽量降低源与线路阻抗，避免 50% 损耗。'
  });

  /* 3. RC 一阶阶跃 */
  add({
    id: 'exp-rc', title: 'RC 一阶阶跃与三要素法', book: 'E1 第 6/7 章 · E2 第 2 章', tag: '电路 · 暂态',
    desc: '调 R、C、U_s 与观察时刻 t，看电容充电曲线与 63.2% 时间常数；按「充电/放电」切换验证三要素。',
    figs: ['f-rc-step'],
    steps: ['选充电或放电模式，设 R、C 与阶跃幅值', '点「触发阶跃」重置时间轴', '拖观察时刻 t 到 1τ，核对 u_C=63.2%·U_s', '拖到 3τ、5τ 看 95%、99.3% 稳态判据'],
    buttons: [{ id: 'trigger', label: '触发阶跃' }],
    params: [SEL('mode', '模式', [{ v: 0, t: '充电 0→U_s' }, { v: 1, t: '放电 U_s→0' }], 0),
      P('r', '电阻 R', 1, 100, 1, 10, 'kΩ'), P('cap', '电容 C', 1, 470, 1, 100, 'µF'), P('us', '阶跃幅值 U_s', 1, 24, 1, 10, 'V'), P('t', '观察时刻 t', 0, 1, 0.01, 0.32, '×τ')],
    readout(p) {
      const tau = p.r * 1e3 * p.cap * 1e-6, x = p.t;
      const v = p.mode == 0 ? p.us * (1 - Math.exp(-x)) : p.us * Math.exp(-x);
      return [
        { k: '时间常数 τ = RC', v: num(tau * 1e3, 1) + ' ms' }, { k: '观察时刻 t', v: num(x, 2) + ' τ = ' + num(tau * x * 1e3, 1) + ' ms' },
        { k: 'u_C(t)', v: num(v, 2) + ' V' }, { k: 'u_R(t)', v: num(p.us - v, 2) + ' V' },
        { k: '1τ 完成度', v: (p.mode == 0 ? '63.2%' : '36.8% 剩余') }, { k: '3τ / 5τ', v: '95.0% / 99.3%' }
      ];
    },
    draw(c, W, H, p, U) {
      const A = U.axes(36, 26, W - 70, H - 72, 't / τ', 'u (V)', 0, 5, 0, p.us * 1.08, 'RC 暂态响应');
      const f = x => p.mode == 0 ? p.us * (1 - Math.exp(-x)) : p.us * Math.exp(-x);
      U.plot(c, f, 0, 5, A.X, A.Y, U.C.accent, 2.4);
      U.plot(c, x => p.us - f(x), 0, 5, A.X, A.Y, U.C.teal, 1.6, [5, 3]);
      [1, 3, 5].forEach(k => U.vline(c, A.X(k), A, U.C.grid, [3, 3]));
      U.dot(c, A.X(p.t), A.Y(f(p.t)), U.C.red, 5);
      U.txt(c, A.X(1) + 4, A.Y(p.us * .63) - 8, 'τ: ' + (p.mode == 0 ? '63.2%' : '36.8%'), U.C.red);
      U.txt(c, 36, H - 20, '蓝实线=u_C，绿虚线=u_R；u_C(0⁺)=u_C(0⁻) 连续，u_R 可突变', U.C.muted);
    },
    note: () => '母线预充电、RC 吸收、抗混叠低通都按 τ 设计；示波器探头 10× 的电容与电阻会改变高阻 RC 的 τ。'
  });

  /* 4. RLC / LCL 谐振 */
  add({
    id: 'exp-rlc', title: 'RLC 谐振与 LCL 阻尼设计', book: 'E1 第 11 章 · E5 第 6 章', tag: '电路 · 谐振',
    desc: '调 L、C、R 与开关频率，实时看谐振频率、Q 值与幅频尖峰，判断 LCL 是否落在 10f₁ ~ f_sw/2 合理区间。',
    figs: ['f-rlc', 'f-lcl'],
    steps: ['设 L₁、L₂、C 与开关频率 f_sw', '观察谐振峰 f_res 与 Q', '调 R（或等效阻尼）压低尖峰', '检查 f_res 是否落在 500 Hz ~ f_sw/2 且避开控制带宽'],
    params: [P('l1', '变流器侧 L₁', 50, 1000, 10, 300, 'µH'), P('l2', '电网侧 L₂', 20, 500, 10, 100, 'µH'),
      P('cap', '滤波电容 C', 5, 100, 1, 30, 'µF'), P('r', '等效阻尼 R', 0.1, 5, 0.1, 0.5, 'Ω'), P('fsw', '开关频率 f_sw', 4, 20, 1, 10, 'kHz')],
    readout(p) {
      const L1 = p.l1 * 1e-6, L2 = p.l2 * 1e-6, C = p.cap * 1e-6, f = Math.sqrt((L1 + L2) / (L1 * L2 * C)) / (2 * Math.PI);
      const w = 2 * Math.PI * f, Q = w * (L1 + L2) / p.r, bw = f / Q;
      const ok = f > 500 && f < p.fsw * 1000 / 2;
      return [
        { k: '谐振频率 f_res', v: num(f, 0) + ' Hz' }, { k: '合理区间', v: '500 ~ ' + (p.fsw * 500) + ' Hz' },
        { k: '品质因数 Q', v: num(Q, 1) }, { k: '带宽 BW', v: num(bw, 0) + ' Hz' },
        { k: '建议串阻 R_d', v: num(1 / (3 * w * C), 2) + ' Ω' }, { k: '区间判定', v: ok ? '✓ 在合理区间（仍需阻尼）' : '⚠ 越界：调整 L/C 或 f_sw' }
      ];
    },
    draw(c, W, H, p, U) {
      const L1 = p.l1 * 1e-6, L2 = p.l2 * 1e-6, C = p.cap * 1e-6;
      const fr = Math.sqrt((L1 + L2) / (L1 * L2 * C)) / (2 * Math.PI);
      const A = U.axes(36, 26, W - 70, H - 72, 'f / f_res', '|H|', 0.1, 2.2, 0, 1.1, 'LCL 幅频响应（阻尼对比）');
      const Hf = (x, z) => 1 / Math.sqrt(Math.pow(1 - x * x, 2) + Math.pow(z * x, 2));
      U.plot(c, x => Math.min(1.15, Hf(x, .15)), .1, 2.2, A.X, A.Y, U.C.red, 2.2);
      // 电容串阻 R_d 时二阶归一化阻尼比 ζ = R_d·C·ω_res/2，对应 Hf 的 z = 2ζ = R_d·C·ω_res
      const ze = 2 * Math.PI * fr * p.r * C;
      U.plot(c, x => Math.min(1.15, Hf(x, Math.max(.15, ze))), .1, 2.2, A.X, A.Y, U.C.teal, 2.2);
      U.vline(c, A.X(1), A, U.C.accent, [4, 3]);
      U.txt(c, A.X(1) + 5, A.Y(1.02), 'f_res=' + num(fr, 0) + ' Hz', U.C.accent);
      U.txt(c, 36, H - 20, '红=弱阻尼尖峰（危险）；绿=当前 R 阻尼；增大 R 或加有源阻尼可压峰', U.C.muted);
    },
    note: () => '弱电网下电网等效电感增大使 f_res 下移，可能撞进控制带宽，须做 SCR 扫掠复测；有源阻尼（电容电流反馈）无额外损耗。'
  });

  /* 5. 三相相量与功率 */
  add({
    id: 'exp-phasor', title: '三相相量、功率与两表法', book: 'E1 第 8/9/12 章', tag: '电路 · 三相',
    desc: '调线电压、电流、功率因数角与 B 相不平衡度，看相量图、P/Q/S/λ 与两表法读数如何变化。',
    figs: ['f-three-phase', 'f-phasor'],
    steps: ['设对称线电压与线电流、功率因数角 φ', '调 B 相幅值不平衡度，观察相量不再闭合', '对比 P/Q/S 与两表法 W₁+W₂', '把 φ 由负（容性）调到正（感性），看 Q 符号与功率因数'],
    params: [P('ul', '线电压 U_L', 220, 690, 10, 400, 'V'), P('i', '线电流 I_L', 10, 300, 5, 100, 'A'),
      P('phi', '功率因数角 φ', -60, 60, 1, 30, '°'), P('unb', 'B 相幅值偏差', 0, 30, 1, 0, '%')],
    readout(p) {
      // 以相电压 U_ph = U_L/√3 计算各相复功率，线电压不可直接当相电压
      const a = p.phi * Math.PI / 180, up = p.ul / Math.sqrt(3), ib = p.i * (1 - p.unb / 100);
      const P3 = up * (p.i * Math.cos(a) + ib * Math.cos(a) + p.i * Math.cos(a));
      const Q3 = up * (p.i * Math.sin(a) + ib * Math.sin(a) + p.i * Math.sin(a));
      const S = Math.sqrt(P3 * P3 + Q3 * Q3), lam = Math.abs(P3) / Math.max(S, 1e-9);
      // 三线制两表法（对称时 W1+W2 = P = √3·U_L·I_L·cosφ）
      const w1 = p.ul * p.i * Math.cos(a - Math.PI / 6), w2 = p.ul * p.i * Math.cos(a + Math.PI / 6);
      return [
        { k: '三相有功 P', v: num(P3 / 1000, 2) + ' kW' }, { k: '三相无功 Q', v: num(Q3 / 1000, 2) + ' kvar' },
        { k: '复功率模长 |S|', v: num(S / 1000, 2) + ' kVA' }, { k: '总功率因数 λ', v: num(lam, 3) },
        { k: '两表法 W₁', v: num(w1 / 1000, 2) + ' kW' }, { k: '两表法 W₂', v: num(w2 / 1000, 2) + ' kW' },
        { k: 'W₁+W₂（对称）', v: num((w1 + w2) / 1000, 2) + ' kW' }, { k: '不平衡说明', v: p.unb > 0 ? 'B 相偏小，须三表求和' : '对称，两表法=三表法' }
      ];
    },
    draw(c, W, H, p, U) {
      const cx = 120, cy = 125, R = 78, a = p.phi * Math.PI / 180;
      U.circle(c, cx, cy, R, U.C.grid);
      [0, -2 * Math.PI / 3, 2 * Math.PI / 3].forEach((ang, i) => {
        const r = R * (i === 1 ? 1 - p.unb / 100 : 1);
        U.arrow(c, cx, cy, cx + r * Math.cos(ang), cy - r * Math.sin(ang), [U.C.accent, U.C.teal, U.C.red][i]);
        U.txt(c, cx + (r + 14) * Math.cos(ang), cy - (r + 14) * Math.sin(ang), ['U_A', 'U_B', 'U_C'][i], [U.C.accent, U.C.teal, U.C.red][i], 'center');
      });
      const ia = -a; // 感性 φ>0 时 I_A 滞后 U_A 一个 φ；容性 φ<0 时超前
      U.arrow(c, cx, cy, cx + 52 * Math.cos(ia), cy - 52 * Math.sin(ia), U.C.muted);
      U.txt(c, cx + 64 * Math.cos(ia), cy - 64 * Math.sin(ia), 'I_A', U.C.muted, 'center');
      const up = p.ul / Math.sqrt(3), ibF = 1 - p.unb / 100;
      const inst = t => {
        const ua = up * Math.cos(t), ub = up * Math.cos(t - 2 * Math.PI / 3), uc = up * Math.cos(t + 2 * Math.PI / 3);
        const ia2 = p.i * Math.cos(t - a), ib2 = p.i * ibF * Math.cos(t - 2 * Math.PI / 3 - a), ic2 = p.i * Math.cos(t + 2 * Math.PI / 3 - a);
        return (ua * ia2 + ub * ib2 + uc * ic2) / 1000; // kW
      };
      const avg = up * (p.i + p.i * ibF + p.i) * Math.cos(a) / 1000;
      const span = Math.max(Math.abs(avg) * 0.4, 10);
      const A = U.axes(250, 30, W - 285, H - 78, 'ωt', 'p(t) kW', 0, 2 * Math.PI, avg - span, avg + span, '三相瞬时功率');
      U.plot(c, t => avg, 0, 2 * Math.PI, A.X, A.Y, U.C.accent, 2.4);
      U.plot(c, inst, 0, 2 * Math.PI, A.X, A.Y, U.C.teal, 1.8);
      U.txt(c, 30, H - 18, '蓝=平均有功（水平线）；绿=瞬时总功率，对称时为常数、不平衡时出现 2 倍频脉动', U.C.muted);
    },
    note: () => '三相三线制两表法在平衡时 W₁+W₂=P；不平衡时须三表逐相求和。φ 符号约定先行确认，否则 Q 正负会打架。'
  });

  /* 6. 采样与混叠 */
  add({
    id: 'exp-aliasing', title: '采样定理与混叠折叠', book: 'E2 第 3/5 章', tag: '数采 · 采样',
    desc: '调采样率 f_s 与信号频率，看高于 f_s/2 的分量如何折回低频，以及抗混叠滤波器的必要性。',
    figs: ['f-aliasing'],
    steps: ['设基波 50 Hz 与一个高频干扰分量', '把 f_s 调低，观察高频折回成假低频', '提高 f_s 或使高频低于 f_s/2，观察混叠消失', '记录抗混叠截止频率要求（< f_s/2）'],
    params: [P('fs', '采样率 f_s', 500, 20000, 100, 2000, 'Hz'), P('f1', '基波频率 f₁', 50, 50, 1, 50, 'Hz'), P('fh', '高频分量 f_h', 100, 5000, 50, 1850, 'Hz'), P('ah', '高频幅值', 0.1, 1, 0.1, 0.6, '×基波')],
    readout(p) {
      const nyq = p.fs / 2, aliased = p.fh > nyq;
      let fold = p.fh % p.fs; if (fold > nyq) fold = p.fs - fold;
      return [
        { k: '奈奎斯特频率', v: num(nyq, 0) + ' Hz' }, { k: '基波是否可采', v: p.f1 < nyq ? '✓ 满足' : '✗ 不满足' },
        { k: '高频分量', v: p.fh + ' Hz' }, { k: '折回后表观频率', v: num(fold, 0) + ' Hz' },
        { k: '是否混叠', v: aliased ? '⚠ 是：产生假信号' : '✓ 无混叠' },
        { k: '建议抗混叠截止', v: '< ' + num(nyq, 0) + ' Hz' }
      ];
    },
    draw(c, W, H, p, U) {
      const nyq = p.fs / 2, fold = p.fh > nyq ? (p.fh % p.fs > nyq ? p.fs - (p.fh % p.fs) : p.fh % p.fs) : p.fh;
      const A = U.axes(36, 26, W - 70, H - 72, '频率 (Hz)', '幅度', 0, Math.max(p.fh * 1.15, p.fs * 1.05), 0, 1.15, '频谱折叠示意');
      U.vline(c, A.X(nyq), A, U.C.red, [4, 3]);
      U.txt(c, A.X(nyq) + 5, A.Y(1.1), 'f_s/2=' + num(nyq, 0) + ' Hz', U.C.red);
      U.vline(c, A.X(p.f1), A, U.C.accent); U.txt(c, A.X(p.f1) + 4, A.Y(1.0), '50 Hz', U.C.accent);
      U.vline(c, A.X(p.fh), A, U.C.teal); U.txt(c, A.X(p.fh) - 4, A.Y(p.ah) - 8, '真实 ' + p.fh + ' Hz', U.C.teal, 'right');
      if (p.fh > nyq) {
        U.vline(c, A.X(fold), A, U.C.red, [3, 2]);
        U.txt(c, A.X(fold) + 4, A.Y(p.ah * .65), '折回假信号 ' + num(fold, 0) + ' Hz', U.C.red);
        U.arrow(c, A.X(p.fh), A.Y(p.ah * .3), A.X(fold), A.Y(p.ah * .3), U.C.red);
      }
      U.txt(c, 36, H - 20, '抗混叠低通必须放在 ADC 之前：把 f > f_s/2 的分量衰减到 ADC 噪声本底以下', U.C.muted);
    },
    note: () => '采样率不足时高频折回低频且不可逆，软件无法恢复。工程常取 f_s=(4~10)f_max 并配模拟抗混叠滤波器。'
  });

  /* 7. DFT 与窗函数 */
  add({
    id: 'exp-dft', title: 'DFT 频谱、分辨率与窗函数泄漏', book: 'E2 第 9 章 · E1 第 13 章', tag: '数采 · 算法',
    desc: '真实计算 N 点 DFT：调采样点数、窗函数与是否整周期同步，观察频谱泄漏、幅值误差与 THD。',
    figs: ['f-dft-leak', 'f-window'],
    steps: ['选整周期同步或非整周期，观察基波谱线', '切换窗函数（矩形 / Hanning / 平顶窗）对比泄漏与幅值精度', '调采样点数 N，看 Δf=f_s/N 如何变化', '加入 5 次谐波，验证 THD 计算'],
    params: [P('fs', '采样率 f_s', 2000, 20000, 1000, 10000, 'Hz'), P('n', '采样点数 N', 200, 4000, 100, 2000, '点'),
      SEL('win', '窗函数', [{ v: 0, t: '矩形窗' }, { v: 1, t: 'Hanning' }, { v: 2, t: '平顶窗' }], 0),
      SEL('sync', '采样模式', [{ v: 0, t: '整周期同步' }, { v: 1, t: '非整周期（泄漏）' }], 0),
      P('h5', '5 次谐波幅值', 0, 0.5, 0.05, 0.2, '×基波')],
    readout(p) {
      const df = p.fs / p.n, N = p.n, w = p.win;
      // sync=0「整周期同步」→ 50 Hz 恰落在整数谱线；sync=1「非整周期」→ 偏移 0.37 谱线产生泄漏
      const x = [], f1 = p.sync === 0 ? 50 : 50 + df * 0.37;
      for (let i = 0; i < N; i++) {
        const t = i / p.fs, ww = w == 0 ? 1 : w == 1 ? .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)) : .2156 - .52083 * Math.cos(2 * Math.PI * i / (N - 1)) + .2971 * Math.cos(4 * Math.PI * i / (N - 1)) - .0948 * Math.cos(6 * Math.PI * i / (N - 1)) + .0108 * Math.cos(8 * Math.PI * i / (N - 1));
        x.push(ww * (Math.sin(2 * Math.PI * f1 * t) + p.h5 * Math.sin(2 * Math.PI * 5 * f1 * t)));
      }
      const coh = w == 0 ? 1 : w == 1 ? .5 : .2156;
      let a1 = 0; for (let k = 0; k < Math.min(N / 2, Math.ceil(70 / df)); k++) {
        if (Math.abs(k * df - f1) <= df * 2.2) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const ph = 2 * Math.PI * k * i / N; re += x[i] * Math.cos(ph); im -= x[i] * Math.sin(ph); } a1 = Math.max(a1, 2 * Math.hypot(re, im) / N / coh); }
      }
      return [
        { k: '频率分辨率 Δf', v: num(df, 2) + ' Hz' }, { k: '窗长 T_w', v: num(N / p.fs * 1000, 1) + ' ms' },
        { k: '基波频率', v: num(f1, 2) + ' Hz' }, { k: '基波幅值（加窗校正）', v: num(a1, 3) + '（真值 1.000）' },
        { k: '幅值误差', v: num((a1 - 1) * 100, 2) + ' %' }, { k: '理论 THD（5 次）', v: num(p.h5 * 100, 1) + ' %' },
        { k: '同步状态', v: p.sync === 0 ? '✓ 整周期，无泄漏' : '⚠ 非整周期，能量泄漏' }
      ];
    },
    draw(c, W, H, p, U) {
      const df = p.fs / p.n, N = p.n, w = p.win, f1 = p.sync === 0 ? 50 : 50 + df * 0.37;
      const x = [], kmax = Math.min(180, Math.floor(N / 2));
      for (let i = 0; i < N; i++) {
        const t = i / p.fs, ww = w == 0 ? 1 : w == 1 ? .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)) : .2156 - .52083 * Math.cos(2 * Math.PI * i / (N - 1)) + .2971 * Math.cos(4 * Math.PI * i / (N - 1)) - .0948 * Math.cos(6 * Math.PI * i / (N - 1)) + .0108 * Math.cos(8 * Math.PI * i / (N - 1));
        x.push(ww * (Math.sin(2 * Math.PI * f1 * t) + p.h5 * Math.sin(2 * Math.PI * 5 * f1 * t)));
      }
      const coh = w == 0 ? 1 : w == 1 ? .5 : .2156;
      const A = U.axes(36, 26, W - 70, H - 72, '频率 (Hz)', '幅值', 0, Math.min(600, kmax * df), 0, 1.15, 'N 点 DFT 幅值谱');
      for (let k = 1; k <= kmax; k++) {
        const f = k * df; if (f > A.xmax) break;
        let re = 0, im = 0; for (let i = 0; i < N; i++) { const ph = 2 * Math.PI * k * i / N; re += x[i] * Math.cos(ph); im -= x[i] * Math.sin(ph); }
        const amp = 2 * Math.hypot(re, im) / N / coh;
        U.bar(c, A.X(f) - 1.4, A.X(f) + 1.4, A.Y(0), A.Y(Math.min(1.1, amp)), f > 140 ? U.C.teal : U.C.accent);
      }
      U.txt(c, 36, H - 20, '整周期时谐波落在整数谱线；非整周期能量向相邻频点扩散（泄漏），平顶窗幅值最准、矩形窗分辨率最高', U.C.muted);
    },
    note: () => '补零只加密谱线显示，不提高真实分辨率；提高分辨率必须增加真实采样时长 T_w。'
  });

  /* 8. 二阶系统阶跃 */
  add({
    id: 'exp-2nd', title: '二阶系统阶跃与阻尼比 ζ', book: 'E3 第 3 章 · E1 第 14 章', tag: '自控 · 时域',
    desc: '调阻尼比 ζ 与自然频率 ωₙ，看超调量、峰值时间与调节时间怎样变化，建立「相位裕度↔超调」的直觉。',
    figs: ['f-loop-block'],
    steps: ['设 ζ=0.707 看「最佳折中」曲线（超调 4.3%）', '减小 ζ 到 0.2，观察超调与振荡', '增大 ωₙ 看响应变快而超调不变', '增大 ζ>1 进入过阻尼，无超调但变慢'],
    params: [P('zeta', '阻尼比 ζ', 0.1, 1.8, 0.02, 0.4, ''), P('wn', '自然频率 ωₙ', 20, 300, 5, 120, 'rad/s'), P('tend', '观察时长', 0.05, 0.3, 0.01, 0.12, 's')],
    readout(p) {
      const z = p.zeta, w = p.wn, os = z < 1 ? Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) * 100 : 0;
      const tp = z < 1 ? Math.PI / (w * Math.sqrt(1 - z * z)) * 1000 : 0;
      const ts = 3 / (z * w) * 1000, poles = z < 1 ? (-z * w).toFixed(1) + ' ± j' + (w * Math.sqrt(1 - z * z)).toFixed(1) : (-z * w + w * Math.sqrt(z * z - 1)).toFixed(1) + ', ' + (-z * w - w * Math.sqrt(z * z - 1)).toFixed(1);
      return [
        { k: '超调量 σ%', v: num(os, 1) + ' %' }, { k: '峰值时间 t_p', v: tp ? num(tp, 1) + ' ms' : '无峰值' },
        { k: '调节时间 t_s(5%)', v: num(ts, 1) + ' ms' }, { k: '闭环极点', v: poles },
        { k: '响应类型', v: z < 1 ? '欠阻尼（振荡）' : z < 1.001 ? '临界阻尼' : '过阻尼（无超调）' },
        { k: '稳定性', v: '✓ 稳定（极点实部<0）' }
      ];
    },
    draw(c, W, H, p, U) {
      const z = p.zeta, w = p.wn, T = p.tend, A = U.axes(36, 26, W - 70, H - 72, 't (s)', 'y(t)', 0, T, -0.1, 1.6, '二阶系统单位阶跃响应');
      const f = t => {
        if (z < 1) { const wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z / Math.sqrt(1 - z * z) * Math.sin(wd * t)); }
        if (Math.abs(z - 1) < 0.001) return 1 - (1 + w * t) * Math.exp(-w * t);
        const s = Math.sqrt(z * z - 1), r1 = -w * (z - s), r2 = -w * (z + s);
        return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
      };
      U.plot(c, f, 0, T, A.X, A.Y, U.C.accent, 2.5);
      U.hline(c, A, 1, U.C.muted, [4, 3]);
      if (z < 1) { const tp = Math.PI / (w * Math.sqrt(1 - z * z)); if (tp <= T) U.dot(c, A.X(tp), A.Y(f(tp)), U.C.red, 5); }
      U.txt(c, 36, H - 20, 'ζ 越小超调越大、振荡越久；ζ=0.707 超调约 4.3%，是工程常用折中', U.C.muted);
    },
    note: () => '把阶跃实测的超调与峰值时间代回公式，即可反推系统的等效 ζ 与 ωₙ，用来核对控制器模型与实机是否一致。'
  });

  /* 9. PI 整定与数字延时 */
  add({
    id: 'exp-pid', title: 'PI 整定与数字延时对裕度的影响', book: 'E3 第 6/7 章 · E5 第 3 章', tag: '自控 · 整定',
    desc: '调 Kp、Ki 与采样/计算延时，观察闭环阶跃的超调与相位裕度损失，重现「仿真稳、实机振」。',
    figs: ['f-pi-buck', 'f-bode-pm'],
    steps: ['先设延时为 0，调 Kp 看响应加快与超调', '加 Ki 消除稳态误差，观察相位裕度下降', '逐步增大延时 τ，看 PM 被吃掉直至失稳', '降低 Kp 或提高采样率把 PM 拉回 30°~60°'],
    params: [P('kp', '比例增益 K_p', 0.2, 6, 0.1, 1.8, ''), P('ki', '积分增益 K_i', 0, 400, 10, 80, ''),
      P('tau', '数字总延时 τ', 0, 0.0006, 0.00002, 0.0002, 's'), P('wobj', '对象带宽 ω_obj', 100, 2000, 50, 600, 'rad/s')],
    readout(p) {
      // 简化模型：对象 1/(1+s/wobj) 与 PI 串联，估算交越频率与相位裕度
      const K = p.kp, Ki = p.ki, wo = p.wobj, tau = p.tau;
      const wc = Math.sqrt(K * K * wo * wo + Ki * Ki * wo * wo) / Math.max(1, wo) * .9 + wo * .25;
      const phi = -Math.atan(wc / wo) * 180 / Math.PI - (Ki > 0 ? 90 - Math.atan(wc * K / Ki) * 180 / Math.PI : 0) - 360 * wc / (2 * Math.PI) * tau;
      const pm = 180 + phi;
      return [
        { k: '估算交越频率 f_c', v: num(wc / (2 * Math.PI), 0) + ' Hz' },
        { k: '延时相移 Δφ', v: num(-360 * wc / (2 * Math.PI) * tau, 1) + ' °' },
        { k: '估算相位裕度 PM', v: num(pm, 1) + ' °' },
        { k: '裕度判定', v: pm >= 30 ? (pm <= 70 ? '✓ 合理 (30°~70°)' : '偏保守：响应偏慢') : pm > 0 ? '⚠ 偏低：超调大' : '✗ 失稳：振荡发散' },
        { k: '建议最高 f_c（按 τ）', v: num(Math.min(30 / 360 / Math.max(tau, 1e-6), 5000), 0) + ' Hz' }
      ];
    },
    draw(c, W, H, p, U) {
      const wo = p.wobj, K = p.kp, Ki = p.ki, tau = p.tau, T = 0.06;
      const A = U.axes(36, 26, W - 70, H - 72, 't (s)', 'y(t)', 0, T, -0.3, 1.8, 'PI + 对象 + 延时 闭环阶跃（数值积分）');
      const dt = T / 500, d = Math.max(1, Math.round(tau / dt)), N = Math.floor(T / dt);
      let y = 0, integ = 0, u = 0; const hist = [];
      for (let i = 0; i < N; i++) {
        const e = 1 - (hist[Math.max(0, i - d)] !== undefined ? hist[Math.max(0, i - d)] : 0);
        integ += Ki * e * dt; integ = Math.max(-2, Math.min(2, integ));
        u = Math.max(-3, Math.min(3, K * e + integ));
        y += (u - y) * wo * dt; hist.push(y);
      }
      const scale = hist.reduce((m, v) => Math.max(m, Math.abs(v)), 1);
      U.plot(c, t => (hist[Math.min(hist.length - 1, Math.round(t / dt))] || 0), 0, T, A.X, A.Y, scale > 2.2 ? U.C.red : U.C.accent, 2.4);
      U.hline(c, A, 1, U.C.muted, [4, 3]);
      U.txt(c, 36, H - 20, scale > 2.2 ? '⚠ 输出幅值发散/剧烈振荡 → 延时与增益组合已失稳' : '蓝=闭环输出；灰虚线=给定 1；调大 τ 观察裕度被吃掉', scale > 2.2 ? U.C.red : U.C.muted);
    },
    note: () => '纯延时只吃相位不降幅值：Δφ=−360°·f_c·τ。把采样/计算/PWM 半周期全算进 τ，才发现仿真与实机差异。'
  });
})();
