/* 可操作交互实验台（二）：变流器 / 电机与并网 / 整机环境与工程
   与 data/experiments.js 共用 window.EXPERIMENTS 与 U 绘图工具 */
(function () {
  const E = window.EXPERIMENTS = window.EXPERIMENTS || {};
  E.order = E.order || [];
  E.items = E.items || {};
  const add = (o) => { E.items[o.id] = o; E.order.push(o.id); };
  const num = (v, d) => Number(v).toFixed(d === undefined ? 2 : d);
  const P = (k, label, min, max, step, def, unit) => ({ k, label, min, max, step, def, unit: unit || '' });
  const SEL = (k, label, opts, def) => ({ k, label, opts, def, type: 'select' });
  const rad = d => d * Math.PI / 180;

  /* 10. SVPWM 扇区与占空比 */
  add({
    id: 'exp-svpwm', title: 'SVPWM 扇区、矢量合成与占空比', book: 'E5 第 5 章', tag: '变流器 · 调制',
    desc: '调调制角 θ 与调制度 m，实时计算所在扇区、相邻两个非零矢量的作用时间与零矢量分配，观察母线电压利用率比 SPWM 高 15.5%。',
    figs: ['f-svpwm'],
    steps: ['设调制角 θ=0° 看第 1 扇区的矢量合成', '拖 θ 转一圈，观察扇区号 1~6 与 T₁/T₂/T₀ 变化', '把 m 从 0.5 提到 1.1547（线性调制上限）', '核对最大不失真线电压基波 = U_dc，而 SPWM 仅 0.866U_dc'],
    params: [P('theta', '调制角 θ', 0, 360, 2, 30, '°'), P('m', '调制度 m', 0.1, 1.2, 0.01, 0.9, ''), P('fsw', '开关频率', 2, 20, 1, 8, 'kHz')],
    readout(p) {
      const th = ((p.theta % 360) + 360) % 360, sec = Math.floor(th / 60) + 1;
      const alpha = th - (sec - 1) * 60, a = rad(alpha);
      // m 采用与 SPWM 相同的相电压调制比 m = 2|U_ref|/U_dc，线性上限 m = 2/√3 ≈ 1.1547
      // T₁/T_s = (√3/2)·m·sin(60°-α)，T₂/T_s = (√3/2)·m·sin(α)，上限处 T₁+T₂ = 1
      const k = Math.sqrt(3) / 2 * p.m;
      const t1 = k * Math.sin(rad(60) - a), t2 = k * Math.sin(a);
      const over = t1 + t2 > 1 + 1e-6;
      const sc = over ? 1 / (t1 + t2) : 1; // 过调制时按比例缩放以保持 T₁+T₂ ≤ 1
      const t0 = Math.max(0, 1 - (t1 + t2) * sc);
      const ulm = Math.sqrt(3) / 2 * p.m;
      return [
        { k: '当前扇区', v: '第 ' + sec + ' 扇区（α=' + num(alpha, 0) + '°）' },
        { k: 'T₁ / T_s', v: num(t1 * sc * 100, 1) + ' %' },
        { k: 'T₂ / T_s', v: num(t2 * sc * 100, 1) + ' %' },
        { k: 'T₀ / T_s（零矢量）', v: num(t0 * 100, 1) + ' %' },
        { k: '线性调制判定', v: over ? '⚠ 过调制：波形削顶、低次谐波激增' : '✓ 未过调制' },
        { k: '线电压基波/U_dc（线性区）', v: num(Math.min(1, ulm), 3) + '（SPWM 上限 0.866）' },
        { k: '开关周期 T_s', v: num(1000 / p.fsw, 2) + ' µs' }
      ];
    },
    draw(c, W, H, p, U) {
      const th = ((p.theta % 360) + 360) % 360, sec = Math.floor(th / 60) + 1;
      const a = rad(th), R = Math.min(120, (H - 70) / 2), cx = 130, cy = 125;
      U.circle(c, cx, cy, R, U.C.grid);
      for (let k = 0; k < 6; k++) {
        const ang = rad(k * 60), x = cx + R * Math.cos(ang), y = cy - R * Math.sin(ang);
        U.arrow(c, cx, cy, x, y, k === sec - 1 ? U.C.accent : U.C.muted);
        U.txt(c, cx + (R + 14) * Math.cos(ang), cy - (R + 14) * Math.sin(ang) + 3, 'V' + (k + 1), k === sec - 1 ? U.C.accent : U.C.muted, 'center');
      }
      const r = R * 0.75 * p.m;
      U.arrow(c, cx, cy, cx + r * Math.cos(a), cy - r * Math.sin(a), U.C.red);
      U.txt(c, cx + (r + 12) * Math.cos(a), cy - (r + 12) * Math.sin(a), 'U_ref', U.C.red, 'center');
      U.txt(c, cx, cy + R + 28, '六边形内切圆 = 线性极限 m ≤ 1.1547', U.C.muted, 'center');
      const A = U.axes(275, 26, W - 310, H - 72, 'θ (°)', '占空比', 0, 360, 0, 1.05, '扇区内 T₁/T₂/T₀');
      const kk = Math.sqrt(3) / 2 * p.m;
      const duty = x => {
        const s = Math.floor(x / 60) + 1, al = rad(x - (s - 1) * 60);
        const t1 = kk * Math.sin(rad(60) - al), t2 = kk * Math.sin(al), sum = t1 + t2;
        const sc = sum > 1 ? 1 / sum : 1;
        return [t1 * sc, t2 * sc, Math.max(0, 1 - sum * sc)];
      };
      U.plot(c, x => duty(x)[0], 0, 360, A.X, A.Y, U.C.accent, 2.2);
      U.plot(c, x => duty(x)[1], 0, 360, A.X, A.Y, U.C.teal, 2.2);
      U.plot(c, x => duty(x)[2], 0, 360, A.X, A.Y, U.C.muted, 1.6, [4, 3]);
      U.vline(c, A.X(th), A, U.C.red, [3, 3]);
      U.txt(c, 275, H - 20, '蓝=T₁，绿=T₂，灰虚线=T₀；电压利用率比 SPWM 提高 2/√3 ≈ 15.5%', U.C.muted);
    },
    note: () => '七段式 SVPWM 零矢量对称分配（T₀/2 分置首尾）可降低开关损耗与谐波；过调制区需切到六拍波并单独校核转矩/电流脉动。'
  });

  /* 11. Clarke / Park 坐标变换 */
  add({
    id: 'exp-clarke', title: 'Clarke / Park 变换与 dq 电流解耦', book: 'E5 第 2/4 章', tag: '变流器 · 建模',
    desc: '把三相正弦电流投影到 αβ 静止系与 dq 旋转系，调电网角与 d/q 分量，理解「交流量变直流量」与 PLL 定向误差的影响。',
    figs: ['f-clarke-park', 'f-pll'],
    steps: ['设 d 轴电流 I_d 与 q 轴电流 I_q，观察三相电流幅值与相角', '拖电网相角 θ_g，看 αβ 矢量旋转而 dq 保持恒定', '加 PLL 定向误差 Δθ，观察 d/q 分量互串', '把 I_q 设为 0（单位功率因数）核对三相与 d 轴同相'],
    params: [P('id', 'd 轴电流 I_d', -100, 200, 5, 100, 'A'), P('iq', 'q 轴电流 I_q', -100, 100, 5, 0, 'A'),
      P('err', 'PLL 定向误差 Δθ', -30, 30, 1, 0, '°'), P('tg', '观察时刻 ωt', 0, 360, 5, 60, '°')],
    readout(p) {
      const am = Math.hypot(p.id, p.iq), phi = Math.atan2(p.iq, p.id) * 180 / Math.PI;
      const e = rad(p.err), idr = p.id * Math.cos(e) + p.iq * Math.sin(e), iqr = -p.id * Math.sin(e) + p.iq * Math.cos(e);
      const th = rad(p.tg - p.err), ia = am * Math.cos(th + rad(phi)), ib = am * Math.cos(th + rad(phi) - 2 * Math.PI / 3), ic = am * Math.cos(th + rad(phi) + 2 * Math.PI / 3);
      return [
        { k: '合成电流幅值', v: num(am, 1) + ' A' }, { k: '电流功角（相对 d）', v: num(phi, 1) + ' °' },
        { k: 'd 轴实测（含定向误差）', v: num(idr, 1) + ' A' }, { k: 'q 轴实测（含定向误差）', v: num(iqr, 1) + ' A' },
        { k: 'ia / ib / ic @ ωt', v: num(ia, 1) + ' / ' + num(ib, 1) + ' / ' + num(ic, 1) + ' A' },
        { k: '误差引起交叉耦合', v: num(Math.abs(iqr - p.iq), 1) + ' A' }
      ];
    },
    draw(c, W, H, p, U) {
      const am = Math.max(1, Math.hypot(p.id, p.iq)), phi = Math.atan2(p.iq, p.id);
      const A = U.axes(36, 26, W - 70, H - 72, 'ωt (°)', 'i (A)', 0, 720, -Math.max(180, am * 1.2), Math.max(180, am * 1.2), '三相静止电流与 dq 直流分量');
      const th = x => rad(x - p.err);
      // 等幅值 Clarke 变换：ia = I_m·cos(ωt+φ)，则 dq 直流分量与读数同量纲
      U.plot(c, x => am * Math.cos(th(x) + phi), 0, 720, A.X, A.Y, U.C.accent, 2.2);
      U.plot(c, x => am * Math.cos(th(x) + phi - 2 * Math.PI / 3), 0, 720, A.X, A.Y, U.C.teal, 1.8);
      U.plot(c, x => am * Math.cos(th(x) + phi + 2 * Math.PI / 3), 0, 720, A.X, A.Y, U.C.muted, 1.8);
      const e = rad(p.err), idr = p.id * Math.cos(e) + p.iq * Math.sin(e), iqr = -p.id * Math.sin(e) + p.iq * Math.cos(e);
      U.hline(c, A, idr, U.C.red, [4, 3]);
      U.hline(c, A, iqr, U.C.red, [2, 3]);
      U.vline(c, A.X(p.tg), A, U.C.grid, [3, 3]);
      U.txt(c, 36, H - 20, '蓝/绿/灰=三相电流（等幅值变换）；红虚线=定向后 d/q 直流分量；Δθ≠0 时 dq 耦合', U.C.muted);
    },
    note: () => '等幅值变换下 i_d/i_q 是三相电流基波矢量的旋转坐标分量；前馈解耦与 SRF-PLL 都依赖定向准确，Δθ 会直接造成无功与有功耦合误差。'
  });

  /* 12. VSG / 下垂控制 */
  add({
    id: 'exp-vsg', title: 'VSG 与 P-f / Q-U 下垂特性', book: 'E5 第 7 章 · E3 第 9 章', tag: '并网 · 构网',
    desc: '调下垂系数 D_p、D_q 与负载阶跃，观察频率/电压偏移与功率分配，理解构网型储能为何能支撑弱电网。',
    figs: ['f-vsg', 'f-impedance'],
    steps: ['设初始额定频率 50 Hz 与空载功角', '调 D_p 看同样有功变化对应的频率偏移', '施加负载阶跃（增加 P_load），观察 P-f 沿下垂线下滑', '调 D_q 与虚拟惯量 J，比较电压支撑与频率变化率 RoCoF'],
    params: [P('dp', '有功下垂 D_p', 0.5, 8, 0.5, 2, '%/MW'), P('dq', '无功下垂 D_q', 1, 10, 0.5, 3, '%/Mvar'),
      P('load', '负载有功 P_load', 0.1, 1.5, 0.05, 0.6, 'pu'), P('j', '虚拟惯量 J', 0.2, 6, 0.2, 2, 's'), P('scr', '电网短路比 SCR', 1.5, 20, 0.5, 5, '')],
    readout(p) {
      // P-f 下垂：负荷增加 → 频率下降；稳态 Δf = -(ΔP_pu)·D_p(%)·f_N / 100
      const dP = p.load - 0.5, df = -dP * (p.dp / 100) * 50, f = 50 + df;
      // Q-U 下垂：ΔU_pu = -D_q(%)·ΔQ_pu / 100，此处以 load 近似所需无功出力标幺值
      const dv = -p.dq / 100 * p.load;
      // VSG 惯量 H=J(s) 下，功率阶跃初始 RoCoF ≈ ΔP_pu·f_N/(2H)
      const rocof = Math.abs(dP) * 50 / (2 * p.j);
      return [
        { k: '稳态频率 f', v: num(f, 3) + ' Hz（Δf=' + num(df, 3) + '）' },
        { k: '初始 RoCoF（H=J）', v: num(rocof, 3) + ' Hz/s' },
        { k: '并网点电压（标幺）', v: num(1 + dv, 3) + ' pu' },
        { k: '无功出力需求 Q', v: num(p.load * 100, 0) + ' %Q_N（按 Q-U 下垂）' },
        { k: '电网强度', v: p.scr < 3 ? '弱电网：需构网/虚拟惯量支撑' : '常规电网：跟网与构网均可' },
        { k: '一次调频响应', v: '下垂系数越小，稳态频偏越小但功率分配越敏感' }
      ];
    },
    draw(c, W, H, p, U) {
      const A = U.axes(36, 26, W - 70, H - 72, '有功 P (pu)', '频率 f (Hz)', 0, 1.6, 49.4, 50.4, 'P-f 下垂与负载工作点');
      U.plot(c, x => 50 + (0.5 - x) * (p.dp / 100) * 50, 0, 1.6, A.X, A.Y, U.C.accent, 2.4);
      U.plot(c, x => 50, 0, 1.6, A.X, A.Y, U.C.muted, 1.4, [4, 3]);
      const f = 50 + (p.load - 0.5) * (p.dp / 100) * 50;
      U.dot(c, A.X(p.load), A.Y(f), U.C.red, 5);
      U.vline(c, A.X(p.load), A, U.C.grid, [3, 3]);
      U.txt(c, A.X(p.load) + 6, A.Y(f) - 8, '工作点 ' + num(f, 2) + ' Hz', U.C.red);
      U.txt(c, 36, H - 20, 'D_p 越大，同样功率缺额下频率跌得越多；D_p 太小则多机并联易出现功率振荡', U.C.muted);
    },
    note: () => '构网型 VSG 通过虚拟惯量 J 抑制 RoCoF、通过下垂提供一次调频；与跟网型 PLL 电流源不同，它能主动建立电压与频率，是弱电网与黑启动的关键。'
  });

  /* 13. 变压器短路电流与励磁涌流 */
  add({
    id: 'exp-transformer', title: '变压器短路电流、Uk% 与励磁涌流', book: 'E4 第 2 章 · E1 第 10 章', tag: '整机 · 变压器',
    desc: '按额定容量、电压与短路阻抗计算二次侧短路电流、稳态倍数与最大励磁涌流，校核断路器分断能力与 CT 动稳定。',
    figs: ['f-transformer-t', 'f-dts-transformer'],
    steps: ['填变压器容量 S_N、高低压额定电压与 Uk%', '读二次额定电流与三相短路电流 I_k（有效值）', '核对断路器 Icu > 1.1×I_k，并用冲击峰值校核动稳定', '调合闸初相角，观察励磁涌流（可达额定 6~10 倍）'],
    params: [P('sn', '额定容量 S_N', 100, 2500, 50, 630, 'kVA'), P('u2', '低压线电压 U₂', 315, 690, 15, 400, 'V'),
      P('uk', '短路阻抗 U_k', 4, 12, 0.5, 6, '%'), P('angle', '合闸相角', 0, 180, 5, 90, '°'), P('k', '断路器分断能力', 10, 80, 2.5, 35, 'kA')],
    readout(p) {
      const i2 = p.sn * 1000 / (Math.sqrt(3) * p.u2), ik = i2 / (p.uk / 100);
      // 断路器分断能力 Icu 按短路电流有效值校核；动稳定/电动力按冲击峰值 κ·√2·I_k（κ≈1.84）
      const ipk = ik * Math.SQRT2 * 1.84, inrush = i2 * (6 + 4 * Math.sin(rad(p.angle)));
      const ok = p.k * 1000 > ik * 1.1;
      return [
        { k: '低压额定电流 I₂N', v: num(i2, 1) + ' A' },
        { k: '稳态短路电流 I_k（有效值）', v: num(ik / 1000, 2) + ' kA（' + num(100 / p.uk, 1) + ' 倍）' },
        { k: '冲击短路峰值（κ=1.84）', v: num(ipk / 1000, 2) + ' kA（校核动稳定）' },
        { k: '估算励磁涌流峰值', v: num(inrush / 1000, 2) + ' kA（' + num(inrush / i2, 1) + ' 倍）' },
        { k: '断路器分断校核（Icu）', v: ok ? '✓ 分断能力满足（Icu > 1.1×I_k 有效值）' : '⚠ 不足：须选更高分断等级' },
        { k: 'CT / 保护注意', v: '涌流不使保护误动：二次谐波制动 + 延时；CT 需校核动稳定峰值' }
      ];
    },
    draw(c, W, H, p, U) {
      const i2 = p.sn * 1000 / (Math.sqrt(3) * p.u2), ik = i2 / (p.uk / 100), inrush = i2 * (6 + 4 * Math.sin(rad(p.angle)));
      const A = U.axes(36, 26, W - 70, H - 72, '合闸后时间 (s)', '电流倍数 (×I₂N)', 0, 0.4, 0, Math.max(14, inrush / i2 * 1.2), '合闸励磁涌流衰减与短路水平');
      const i0 = inrush / i2;
      U.plot(c, t => {
        const env = i0 * Math.exp(-t / 0.09) + 4 * Math.exp(-t / 0.8);
        return Math.abs(env * (0.65 + 0.35 * Math.cos(2 * Math.PI * 50 * t)));
      }, 0, 0.4, A.X, A.Y, U.C.red, 2.0);
      U.hline(c, A, ik / i2, U.C.accent, [4, 3]);
      U.txt(c, A.X(0.25), A.Y(ik / i2) - 6, '稳态短路 ' + num(ik / i2, 1) + '×', U.C.accent);
      U.txt(c, 36, H - 20, '红=励磁涌流（偏合闸、含二次谐波、衰减慢）；蓝虚线=Uk% 决定的短路电流上限', U.C.muted);
    },
    note: () => 'Uk% 越小短路电流越大、电压调整率越好，但需更高分断能力；合闸相角 90°（电压过零）时涌流最大，差动保护须用二次谐波制动。'
  });

  /* 14. 预同期与并离网切换 */
  add({
    id: 'exp-gridswitch', title: '并网预同期三要素与切换冲击电流', book: 'E4 第 6 章 · E5 第 7 章', tag: '整机 · 切换',
    desc: '调 ΔU、Δf、Δφ 与同期合闸判据，估算合闸瞬间的环流冲击，理解「先同期后合闸」为什么不能省。',
    figs: ['f-grid-switch'],
    steps: ['先让 ΔU=Δf=Δφ=0，观察无冲击切换', '只调 Δφ 到 30°，看冲击电流随相角迅速增大', '调 ΔU、Δf，观察差频引起的拍频与来回环流', '设置允许窗口（如 ΔU<5%、Δf<0.2 Hz、Δφ<10°）并复测'],
    params: [P('du', '电压幅值差 ΔU', -15, 15, 1, 0, '%'), P('df', '频率差 Δf', -1, 1, 0.05, 0, 'Hz'),
      P('dphi', '相角差 Δφ', -60, 60, 1, 0, '°'), P('uk', '等效短路阻抗 U_k', 3, 12, 0.5, 6, '%'), P('sn', 'PCS 容量', 100, 2000, 50, 500, 'kW')],
    readout(p) {
      const ir = p.sn * 1000 / (Math.sqrt(3) * 400), z = 0.4 * 0.4 / (p.sn * 1000) * (p.uk / 100);
      let du = p.du / 100, dphi = rad(p.dphi), df = p.df;
      const vdiff = Math.hypot(du, dphi) * 400 / Math.sqrt(3);
      const ic = z > 0 ? vdiff / z : 0;
      const beat = df ? 1 / Math.abs(df) : Infinity;
      const ok = Math.abs(p.du) <= 5 && Math.abs(df) <= 0.2 && Math.abs(p.dphi) <= 10;
      return [
        { k: 'PCS 额定电流', v: num(ir, 1) + ' A' },
        { k: '合闸矢量差电压', v: num(vdiff, 1) + ' V（相电压）' },
        { k: '估算冲击环流', v: num(ic / 1000, 2) + ' kA（' + num(ic / ir, 1) + '×I_N）' },
        { k: '差频拍频周期', v: isFinite(beat) ? num(beat, 1) + ' s' : '无（频率相同）' },
        { k: '同期窗口判定', v: ok ? '✓ 满足同期合闸条件' : '⚠ 超窗：禁止合闸' },
        { k: '冲击风险', v: ic / ir > 1.5 ? '高：可能触发过流/ILC 误动' : '可控' }
      ];
    },
    draw(c, W, H, p, U) {
      const A = U.axes(36, 26, W - 70, H - 72, 'Δφ (°)', '冲击环流 / I_N', -60, 60, 0, 6, '相角差对合闸冲击的影响');
      const z = 0.4 * 0.4 / (p.sn * 1000) * (p.uk / 100), inr = p.sn * 1000 / (Math.sqrt(3) * 400);
      const fn = x => Math.min(6, Math.abs(Math.hypot(p.du / 100, rad(x)) * 400 / Math.sqrt(3) / z) / inr);
      U.plot(c, fn, -60, 60, A.X, A.Y, U.C.accent, 2.4);
      U.vline(c, A.X(-10), A, U.C.teal, [3, 3]); U.vline(c, A.X(10), A, U.C.teal, [3, 3]);
      U.dot(c, A.X(p.dphi), A.Y(fn(p.dphi)), U.C.red, 5);
      U.txt(c, A.X(11), A.Y(5.6), '允许窗口 ±10°', U.C.teal);
      U.txt(c, 36, H - 20, 'Δφ 是最敏感量：10° 就可能产生接近额定的环流；并网断路器须配同期检查继电器', U.C.muted);
    },
    note: () => '预同期三要素 ΔU、Δf、Δφ 必须同时进窗并稳定一段时间；并离网切换还要协调 V/f→PQ 模式切换、载波同步与 ILC 定值。'
  });

  /* 15. DTS 变压器柜选型 */
  add({
    id: 'exp-dts', title: 'DTS 变压器柜选型与低压侧电缆校核', book: 'E4 第 2 章 · T10', tag: '整机 · DTS 柜',
    desc: '输入 PCS 容量与并网点电压，完成 DTS 变压器柜容量、高低压电流、短路水平、进线电缆截面与开关选型的整柜校核。',
    figs: ['f-dts-transformer'],
    steps: ['输入 PCS 额定功率与功率因数，算所需视在容量', '按 1.1~1.25 裕度选标准容量等级（kVA）', '读高低压额定电流、Uk% 短路电流与开关规格', '校核低压母线/电缆截面与温升，输出整柜清单'],
    params: [P('p', 'PCS 有功功率', 100, 2500, 50, 500, 'kW'), P('pf', '功率因数', 0.8, 1, 0.01, 1, ''),
      P('u2', '低压侧线电压', 315, 690, 15, 400, 'V'), P('u1', '高压侧线电压', 6, 35, 1, 10, 'kV'),
      P('uk', '短路阻抗 U_k', 4, 10, 0.5, 6, '%'), P('len', '低压电缆单程长度', 2, 50, 2, 10, 'm')],
    readout(p) {
      const sNeed = p.p / p.pf * 1.15, std = [160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150].find(v => v >= sNeed) || 3150;
      const i2 = std * 1000 / (Math.sqrt(3) * p.u2), i1 = std / (Math.sqrt(3) * p.u1);
      const ik = i2 / (p.uk / 100), sMin = i2 / 1.6;
      // 壳架电流按额定电流选，分断能力 Icu(kA) 另按短路电流有效值选，两者不可混用
      const frame = [400, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000].find(v => v >= i2 * 1.1) || 4000;
      const icu = [16, 25, 31.5, 40, 50, 63, 85, 100].find(v => v >= ik / 1000 * 1.1) || 100;
      const wire = [16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630].find(v => v >= sMin) || 630;
      return [
        { k: '计算视在容量（含 15% 裕度）', v: num(sNeed, 0) + ' kVA' },
        { k: '推荐标准容量', v: std + ' kVA' },
        { k: '低压额定电流 / 高压额定电流', v: num(i2, 0) + ' A / ' + num(i1, 1) + ' A' },
        { k: '低压三相短路电流 I_k', v: num(ik / 1000, 1) + ' kA（有效值）' },
        { k: '低压断路器选型', v: '壳架 ' + frame + ' A（≥1.1×I₂N）/ Icu ≥ ' + icu + ' kA（≥1.1×I_k）' },
        { k: '低压铜芯电缆截面', v: '≥' + num(sMin, 0) + ' mm² → 选 ' + wire + ' mm² 或并接（' + num(0.0175 * 2 * p.len / wire, 3) + ' Ω 回路）' },
        { k: 'CT 变比建议', v: Math.ceil(i2 * 1.3 / 100) * 100 + '/5 A' }
      ];
    },
    draw(c, W, H, p, U) {
      const std = [160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150].find(v => v >= p.p / p.pf * 1.15) || 3150;
      const i2 = std * 1000 / (Math.sqrt(3) * p.u2), ik = i2 / (p.uk / 100);
      const A = U.axes(36, 26, W - 70, H - 72, 'U_k (%)', '低压短路电流 (kA)', 4, 10, 0, 60, 'U_k 对短路电流与分断等级的影响');
      U.plot(c, x => i2 / (x / 100) / 1000, 4, 10, A.X, A.Y, U.C.accent, 2.4);
      U.dot(c, A.X(p.uk), A.Y(ik / 1000), U.C.red, 5);
      U.txt(c, A.X(p.uk) + 6, A.Y(ik / 1000) - 8, num(ik / 1000, 1) + ' kA', U.C.red);
      U.txt(c, 36, H - 20, 'U_k 变小 → 短路电流骤增、开关成本上升；选型要在电压调整率与短路耐受间折中', U.C.muted);
    },
    note: () => 'DTS 柜即变压器柜（区别于信号调理/接口柜）。低压线缆按来回长度核压降与热稳定，远距还要校核接地与环流。'
  });

  /* 16. 线缆截面与压降温升 */
  add({
    id: 'exp-cable', title: '动力线缆截面、压降与载流量', book: 'T9 · E1 第 2 章', tag: '整机 · 布线',
    desc: '按功率、电压、距离与允许压降算铜芯最小截面，同时核对载流量与线损，学会「先按压降、再按温升」的选型顺序。',
    figs: ['f-testbench'],
    steps: ['输入 PCS 功率、电压与单程线长', '设允许压降（一般动力回路 3%~5%）', '读按压降与按载流量分别要求的最小截面，取大者', '观察线损与年运行成本，评估是否放大一档'],
    params: [P('p', '传输有功 P', 50, 1500, 25, 500, 'kW'), P('u', '线电压 U', 315, 690, 15, 400, 'V'),
      P('len', '单程长度 L', 5, 150, 5, 40, 'm'), P('pf', '功率因数', 0.8, 1, 0.01, 0.95, ''), P('drop', '允许压降', 1, 8, 0.5, 3, '%')],
    readout(p) {
      const i = p.p * 1000 / (Math.sqrt(3) * p.u * p.pf);
      const sDrop = Math.sqrt(3) * 0.0175 * p.len * i / (p.u * p.drop / 100);
      const sAmp = i / 1.6;
      const sNeed = Math.max(sDrop, sAmp);
      const STD = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630, 800];
      const s = STD.find(v => v >= sNeed) || 800;
      // 每相单程电阻 R = ρ·L/S；ΔU = √3·I·R，三相铜损 = 3·I²·R
      const r = 0.0175 * p.len / s;
      const du = Math.sqrt(3) * r * i, loss = 3 * i * i * r / 1000;
      return [
        { k: '回路电流 I', v: num(i, 1) + ' A' },
        { k: '按压降最小截面', v: num(sDrop, 1) + ' mm²' },
        { k: '按载流量最小截面', v: num(sAmp, 1) + ' mm²' },
        { k: '推荐选取（取大并上靠标准）', v: s + ' mm²' },
        { k: '实际压降 ΔU%', v: num(du / p.u * 100, 2) + ' %' },
        { k: '回路铜损', v: num(loss, 2) + ' kW（' + num(loss / p.p * 100, 2) + ' %）' },
        { k: '强弱电间距', v: '动力电缆与网线/信号线 ≥300 mm，交叉处垂直并加隔板' }
      ];
    },
    draw(c, W, H, p, U) {
      const i = p.p * 1000 / (Math.sqrt(3) * p.u * p.pf);
      const A = U.axes(36, 26, W - 70, H - 72, '导线截面 S (mm²)', '压降 ΔU (%)', 10, 300, 0, 8, '截面增大对压降与线损的影响');
      U.plot(c, s => Math.sqrt(3) * 0.0175 * p.len * i / (s * p.u) * 100, 10, 300, A.X, A.Y, U.C.accent, 2.4);
      U.hline(c, A, p.drop, U.C.red, [4, 3]);
      U.txt(c, A.X(200), A.Y(p.drop) - 7, '允许 ' + p.drop + '%', U.C.red);
      const sNeed = Math.max(Math.sqrt(3) * 0.0175 * p.len * i / (p.u * p.drop / 100), i / 1.6);
      if (sNeed <= 300) { U.vline(c, A.X(sNeed), A, U.C.teal, [3, 3]); U.txt(c, A.X(sNeed) + 5, A.Y(7.4), 'S_min=' + num(sNeed, 0), U.C.teal); }
      U.txt(c, 36, H - 20, '按每相单程长度 L 与铜 0.0175 Ω·mm²/m 计算；长距离大电流时须再校核电抗分量', U.C.muted);
    },
    note: () => '交流回路不可只按直流 R 估算：大截面电缆电抗 X 占比上升，长距离须用 ΔU=√3·I·(Rcosφ+Xsinφ)·L 校核。'
  });

  /* 17. IP / VLAN 规划与隔离 */
  add({
    id: 'exp-ipvlan', title: 'IP / VLAN 规划与网络隔离检查', book: 'T8 · E7 第 7 章', tag: '整机 · 网络',
    desc: '输入设备数量与网段规划，自动检查子网容量、网关冲突、VLAN 隔离与 ACL 白名单，输出可直接用于台架的地址表。',
    figs: ['f-network'],
    steps: ['设置四层网络各网段设备数与掩码位', '检查每台设备 IP 是否落在对应网段且不与网关重合', '确认控制网、数采网、办公网之间 VLAN/ACL 隔离', '核对 SPPC/SmartLogger/PCS 的典型端口与协议白名单'],
    params: [P('ndaq', '数采设备数', 2, 60, 1, 12, '台'), P('nctrl', '控制设备数', 2, 40, 1, 8, '台'),
      P('nsim', '仿真/上位机数', 1, 20, 1, 4, '台'), P('mask', '子网掩码位', 22, 28, 1, 24, '位'),
      SEL('iso', '网络隔离方式', [{ v: 0, t: '物理隔离（推荐）' }, { v: 1, t: 'VLAN + ACL' }, { v: 2, t: '仅同网段（风险高）' }], 0)],
    readout(p) {
      const hosts = Math.pow(2, 32 - p.mask) - 2;
      const total = p.ndaq + p.nctrl + p.nsim;
      const ok = hosts >= Math.max(p.ndaq, p.nctrl, p.nsim) + 2;
      return [
        { k: '单网段可用主机数', v: hosts + '（/ ' + p.mask + '）' },
        { k: '最大单段设备数', v: Math.max(p.ndaq, p.nctrl, p.nsim) + ' 台（留网关与冗余）' },
        { k: '容量判定', v: ok ? '✓ 每段容量充足' : '⚠ 掩码过长：需缩短前缀（如 /24）' },
        { k: '地址规划示例', v: '数采 192.168.10.0/' + p.mask + '，控制 192.168.20.0/' + p.mask + '，仿真 192.168.30.0/' + p.mask },
        { k: '网关占用', v: '每段 .1 作网关，设备从 .11 起按功能分段分配' },
        { k: '隔离等级', v: ['✓ 物理隔离：无跨网路由，最安全', '✓ VLAN+ACL：按需放通 Modbus TCP/IEC104', '⚠ 无隔离：广播风暴与误操作风险高'][p.iso] },
        { k: '推荐白名单', v: '仅放通 SPPC↔PCS/SmartLogger 必要端口，禁止办公网直连控制网' }
      ];
    },
    draw(c, W, H, p, U) {
      const hosts = Math.pow(2, 32 - p.mask) - 2;
      const A = U.axes(36, 26, W - 70, H - 72, '子网掩码前缀', '可用主机数(对数)', 22, 30, 0, 1, '掩码位与地址容量');
      U.plot(c, x => Math.min(1, Math.log2(Math.max(2, Math.pow(2, 32 - x) - 2)) / 10), 22, 30, A.X, A.Y, U.C.accent, 2.4);
      U.dot(c, A.X(p.mask), A.Y(Math.min(1, Math.log2(Math.max(2, hosts)) / 10)), U.C.red, 5);
      U.txt(c, 36, H - 20, ['物理隔离', 'VLAN+ACL', '同网段'][p.iso] + ' ｜ /24 提供 254 个地址；台架推荐每段独立网段 + 独立交换机 + 明确标签', U.C.muted);
    },
    note: () => 'IP 分配要成表并对设备贴标：IP、设备名、角色、VLAN、网关、端口全部登记；改地址前先确认 SPPC 点表与路由指向。'
  });

  /* 18. LVRT 动态无功响应 */
  add({
    id: 'exp-lvrt', title: 'LVRT 低电压穿越与动态无功注入', book: 'E6 第 3 章 · E5 第 7 章', tag: '测试 · 并网',
    desc: '设置电压跌落深度与持续时间，按标准曲线判定是否达标，并计算为支撑电压所需注入的无功电流与容量裕度。',
    figs: ['f-lvrt'],
    steps: ['设跌落深度（如 20% U_N）与持续时间（如 0.625 s）', '对照 LVRT 电压-时间曲线判定是否允许脱网', '调无功支撑系数 k，观察所需 I_q 与 PCS 容量占用', '校核有功降额与直流侧过压风险'],
    params: [P('dip', '电压跌落深度', 5, 95, 5, 20, '%'), P('dur', '跌落持续时间', 0.05, 3, 0.025, 0.625, 's'),
      P('sn', 'PCS 容量', 100, 2500, 50, 500, 'kW'), P('k', '无功支撑系数 k', 0, 2, 0.1, 1.5, ''), P('u0', '并网点额定电压', 315, 690, 15, 400, 'V')],
    readout(p) {
      const u = 1 - p.dip / 100;
      const tAllow = u >= 0.9 ? 999 : u >= 0.2 ? 0.625 + (0.9 - u) / 0.7 * 1.375 : 0.2;
      const inr = p.sn * 1000 / (Math.sqrt(3) * p.u0);
      const iLim = 1.1 * inr; // 短时电流上限 1.1×I_N，Q 优先
      const iqReq = Math.min(1.5, p.k * (1 - u)) * inr, iq = Math.min(iLim, iqReq);
      const ip = Math.sqrt(Math.max(0, iLim * iLim - iq * iq)); // 剩余有功电流
      const q = Math.sqrt(3) * p.u0 * u * iq / 1000;
      const pLeft = Math.min(1, ip * u / inr); // P/P_N = U·I_P/(U_N·I_N)
      return [
        { k: '跌落期间电压', v: num(u * 100, 0) + ' % U_N' },
        { k: '标准允许穿越时长', v: tAllow > 100 ? '不脱网（≥0.9 pu 连续运行）' : num(tAllow, 3) + ' s' },
        { k: '判定结果', v: p.dur <= tAllow ? '✓ 需保持并网不脱网' : '允许脱网（已超曲线）' },
        { k: '额定电流 / 需求无功电流', v: num(inr, 0) + ' A / ' + num(iqReq, 0) + ' A' },
        { k: '注入无功 Q', v: num(q, 1) + ' kvar' + (iq < iqReq ? '（电流已限幅）' : '') },
        { k: '有功最大保留比例', v: num(pLeft * 100, 1) + ' %（1.1×I_N 限幅、Q 优先）' }
      ];
    },
    draw(c, W, H, p, U) {
      const A = U.axes(36, 26, W - 70, H - 72, '时间 t (s)', '并网点电压 (pu)', 0, 2.5, 0, 1.05, 'LVRT 电压-时间耐受曲线');
      U.plot(c, t => t < 0.15 ? 0.2 : t < 0.625 ? 0.2 + (t - 0.15) / (0.625 - 0.15) * 0.7 : t < 2 ? 0.9 : 1.0, 0, 2.5, A.X, A.Y, U.C.accent, 2.4);
      const u = 1 - p.dip / 100;
      U.hline(c, A, u, U.C.muted, [3, 3]);
      U.dot(c, A.X(Math.min(2.5, p.dur)), A.Y(u), p.dur <= (u >= 0.9 ? 999 : u >= 0.2 ? 0.625 + (0.9 - u) / 0.7 * 1.375 : 0.2) ? U.C.teal : U.C.red, 6);
      U.txt(c, 36, H - 20, '红/绿点=测试工况；跌落瞬间优先注入无功、有功按电流限幅降额，并监控直流母线电压', U.C.muted);
    },
    note: () => '低电压期间 PCS 电流受限，Q 优先、P 让位；同时要防止直流侧因送入功率大于送出功率而过压，需配合 Chopper 或降 MPPT/有功指令。'
  });

  /* 19. MPPT 与 IV 曲线 */
  add({
    id: 'exp-mppt', title: '光伏 IV 曲线与 MPPT 追踪', book: 'E6 第 6 章 · E7 第 2 章', tag: '设备 · 直流源',
    desc: '调辐照度、组件温度与直流源内阻，观察 IV/PV 曲线、最大功率点漂移，并用扰动观察法理解直流源模拟光伏板的设置逻辑。',
    figs: ['f-mppt-iv'],
    steps: ['设标准工况 1000 W/m²、25 °C，读 V_mp / I_mp / P_mp', '降辐照度，观察 I_sc 近似线性下降而 V_oc 变化小', '升温度，观察 V_oc 明显下降、P_mp 减少', '理解爱科/科威尔直流源为何要设 IV 曲线而非固定电压'],
    params: [P('g', '辐照度 G', 200, 1200, 50, 1000, 'W/m²'), P('tc', '电池温度', -10, 75, 5, 25, '°C'),
      P('voc', 'STC 开路电压', 30, 1000, 10, 600, 'V'), P('isc', 'STC 短路电流', 2, 30, 1, 10, 'A')],
    readout(p) {
      const t = (p.tc - 25) / 100, gt = p.g / 1000, n = 12;
      const voc = p.voc * (1 - 0.32 * t) * (1 + 0.02 * Math.log(Math.max(.1, gt)));
      const isc = p.isc * gt * (1 + 0.05 * t);
      // 与折线图共用同一 IV 模型 I(V) = I_sc[1-(V/V_oc)^n]，解析求 d(VI)/dV = 0 得 MPP
      const xmp = Math.pow(1 / (n + 1), 1 / n);
      const vmp = voc * xmp, imp = isc * (1 - Math.pow(xmp, n)), pmp = vmp * imp;
      return [
        { k: '当前 V_oc', v: num(voc, 1) + ' V' }, { k: '当前 I_sc', v: num(isc, 2) + ' A' },
        { k: '最大功率点 V_mp', v: num(vmp, 1) + ' V' }, { k: '最大功率点 I_mp', v: num(imp, 2) + ' A' },
        { k: 'P_mp', v: num(pmp / 1000, 2) + ' kW' },
        { k: '填充因子 FF', v: num(pmp / (voc * isc), 3) },
        { k: '温度影响', v: '温度每升 1 °C，V_oc 约降 0.32%，功率约降 0.3%' }
      ];
    },
    draw(c, W, H, p, U) {
      const t = (p.tc - 25) / 100, gt = p.g / 1000, n = 12;
      const voc = p.voc * (1 - 0.32 * t) * (1 + 0.02 * Math.log(Math.max(.1, gt))), isc = p.isc * gt * (1 + 0.05 * t);
      const iv = v => isc * (1 - Math.pow(Math.max(0, v) / voc, n));
      const xmp = Math.pow(1 / (n + 1), 1 / n), vmp = voc * xmp;
      const pmax = vmp * iv(vmp);
      const A = U.axes(36, 26, W - 70, H - 72, '电压 U (V)', '电流 / 功率(归一)', 0, voc * 1.05, 0, 1.15, '光伏 IV 与 PV 特性');
      U.plot(c, v => iv(v) / isc, 0, voc, A.X, A.Y, U.C.accent, 2.4);
      U.plot(c, v => v * iv(v) / pmax, 0, voc, A.X, A.Y, U.C.teal, 2.2);
      U.dot(c, A.X(vmp), A.Y(1), U.C.red, 5);
      U.txt(c, 36, H - 20, '蓝=IV，绿=PV（峰值归一为 1），红点=MPP；直流源模拟光伏须选用 IV 曲线模式并设置 V_mp/I_mp', U.C.muted);
    },
    note: () => 'STC=1000 W/m²、25 °C、AM1.5。温度主要影响电压、辐照主要影响电流；逆变器 MPPT 电压窗口必须覆盖低温高 V_oc 与高温低 V_mp。'
  });

  /* 20. 功率因数与谐波/滤波器 */
  add({
    id: 'exp-pf', title: '谐波、功率因数与并联补偿', book: 'E1 第 13 章 · E6 第 4 章', tag: '电能质量 · 测试',
    desc: '设基波电流与 5/7/11 次谐波，计算 THD、位移因数、总功率因数与无功补偿后改善效果，区分「cosφ」与「λ」的差别。',
    figs: ['f-harmonic-power', 'f-fourier'],
    steps: ['设三相线电压、基波有功 P₁ 与无功 Q₁，读基波电流与位移因数 cosφ₁', '加入 5 次、7 次谐波，观察 THD 与总功率因数 λ 下降', '调整 Q₁ 观察补偿效果（Q₁ 趋近 0 时 cosφ₁ 趋近 1）', '核对 IEEE 519 / GB/T 14549 的谐波限值'],
    params: [P('p1', '基波有功 P₁', 20, 500, 10, 200, 'kW'), P('q1', '基波无功 Q₁', -100, 200, 10, 60, 'kvar'),
      P('u', '三相线电压 U', 315, 690, 15, 400, 'V'),
      P('h5', '5 次谐波电流', 0, 30, 1, 8, 'A'), P('h7', '7 次谐波电流', 0, 20, 1, 5, 'A')],
    readout(p) {
      // 由 P₁、Q₁、U 反推出自洽的基波电流 I₁（单位：kW/kvar → W/var）
      const i1 = Math.hypot(p.p1, p.q1) * 1000 / (Math.sqrt(3) * p.u);
      const I = Math.hypot(i1, p.h5, p.h7);
      const thd = Math.hypot(p.h5, p.h7) / i1 * 100;
      const disp = p.p1 / Math.hypot(p.p1, p.q1);
      const lam = p.p1 * 1000 / (Math.sqrt(3) * p.u * I);
      return [
        { k: '基波电流 I₁', v: num(i1, 1) + ' A' },
        { k: '总电流有效值 I', v: num(I, 1) + ' A' },
        { k: '电流总谐波畸变 THD_i', v: num(thd, 2) + ' %' },
        { k: '位移因数 cosφ₁', v: num(disp, 3) },
        { k: '总功率因数 λ', v: num(lam, 3) },
        { k: '畸变因数 ν', v: num(lam / disp, 4) + '（=1/√(1+THD²)）' },
        { k: '电容风险', v: '并联电容可能与系统电感在某次谐波并联谐振，须串电抗器（如 7% 电抗率）' }
      ];
    },
    draw(c, W, H, p, U) {
      const i1 = Math.hypot(p.p1, p.q1) * 1000 / (Math.sqrt(3) * p.u);
      const A = U.axes(36, 26, W - 70, H - 72, '谐波次数', '电流幅值 (A)', 0, 13, 0, Math.max(i1 * 1.1, 40), '电流频谱');
      U.bar(c, A.X(1) - 6, A.X(1) + 6, A.Y(0), A.Y(i1), U.C.accent);
      [[5, p.h5], [7, p.h7]].forEach(([k, v]) => { if (v > 0) U.bar(c, A.X(k) - 5, A.X(k) + 5, A.Y(0), A.Y(v), U.C.red); });
      U.txt(c, 36, H - 20, '蓝=基波，红=特征谐波（三相桥 6k±1 次）；λ = cosφ₁ × ν，谐波大时 cosφ₁ 合格而 λ 仍偏低', U.C.muted);
    },
    note: () => '功率因数考核看总 λ 而非位移因数；补偿电容应按「补偿基波无功 + 避开特征谐波谐振点」设计，必要时用有源滤波 APF。'
  });

  /* 21. 开环伯德图与稳定裕度 */
  add({
    id: 'exp-bode', title: '开环伯德图、相位裕度与增益裕度', book: 'E3 第 5 章 · E5 第 3 章', tag: '自控 · 频域',
    desc: '调开环增益 K、两个极点频率与纯延时 τ，实时画幅频/相频曲线并标出 PM、GM，直接对应 PCS 电压电流环与阻抗比稳定性判据。',
    figs: ['f-bode-pm', 'f-bode-basic'],
    steps: ['设 K=1、τ=0，读交越频率 f_c 与相位裕度 PM', '增大 K 使交越频率右移，观察 PM 如何被第二个极点吃掉', '加入采样/PWM 延时 τ，看幅频不变而相频整体下滑', '把 PM 拉回 30°~60°，并核对 GM > 6 dB'],
    params: [P('k', '开环增益 K', 0.2, 20, 0.2, 3, ''), P('f1', '主极点 f₁', 10, 300, 5, 60, 'Hz'),
      P('f2', '次极点 f₂', 200, 3000, 50, 800, 'Hz'), P('tau', '纯延时 τ', 0, 0.0005, 0.00002, 0.0001, 's')],
    readout(p) {
      const w1 = 2 * Math.PI * p.f1, w2 = 2 * Math.PI * p.f2, K = p.k, tau = p.tau;
      const mag = w => K / (Math.sqrt(1 + Math.pow(w / w1, 2)) * Math.sqrt(1 + Math.pow(w / w2, 2)));
      const ph = w => -Math.atan(w / w1) * 180 / Math.PI - Math.atan(w / w2) * 180 / Math.PI - 360 * w / (2 * Math.PI) * tau;
      // 二分求 |L|=1 的交越频率（下界放宽到 1e-4 rad/s 以兼容低增益）
      let lo = 1e-4, hi = 1e8; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (mag(m) > 1) lo = m; else hi = m; }
      const hasCross = mag(1e-4) > 1, wc = hasCross ? (lo + hi) / 2 : 0, pm = hasCross ? 180 + ph(wc) : 180;
      // 相位 -180° 处增益裕度
      let lo2 = 1e-4, hi2 = 1e8; for (let i = 0; i < 80; i++) { const m = (lo2 + hi2) / 2; if (ph(m) > -180) lo2 = m; else hi2 = m; }
      const w180 = (lo2 + hi2) / 2, gm = -20 * Math.log10(Math.max(1e-9, mag(w180)));
      return [
        { k: '交越频率 f_c', v: hasCross ? num(wc / (2 * Math.PI), 1) + ' Hz' : '无交越（全频段 |L|<1）' },
        { k: '相位裕度 PM', v: num(pm, 1) + ' °' },
        { k: '增益裕度 GM', v: num(gm, 1) + ' dB' },
        { k: '延时相移 @ f_c', v: num(-360 * wc / (2 * Math.PI) * tau, 1) + ' °' },
        { k: '稳定性判定', v: !hasCross ? '✓ 稳定但带宽极低' : pm > 0 && gm > 0 ? (pm >= 30 && pm <= 70 ? '✓ 裕度合理 (PM 30°~70°)' : pm > 70 ? '偏保守：响应慢' : '⚠ 裕度偏小：超调大') : '✗ 不稳定：环路振荡' },
        { k: '工程提示', v: '电压外环带宽通常 < 电流内环 1/5；延时 τ 含采样 + 计算 + PWM 半周期' }
      ];
    },
    draw(c, W, H, p, U) {
      const w1 = 2 * Math.PI * p.f1, w2 = 2 * Math.PI * p.f2, K = p.k, tau = p.tau;
      const mag = w => K / (Math.sqrt(1 + Math.pow(w / w1, 2)) * Math.sqrt(1 + Math.pow(w / w2, 2)));
      const ph = w => -Math.atan(w / w1) * 180 / Math.PI - Math.atan(w / w2) * 180 / Math.PI - 360 * w / (2 * Math.PI) * tau;
      const A = U.axes(40, 24, W - 76, H - 72, '频率 (Hz, 对数)', '相位(°) / 幅值', 0, 1, -360, 0, '开环伯德图（蓝=相位，绿=幅值映射）');
      // 横轴按对数频率 5 Hz ~ 20 kHz 映射
      const lg0 = Math.log10(5), lg1 = Math.log10(20000);
      const X = f => A.X((Math.log10(Math.max(5, Math.min(20000, f))) - lg0) / (lg1 - lg0));
      const Yph = deg => A.Y(deg);
      const Ymg = m => A.Y(-120 + 35 * 20 * Math.log10(Math.max(1e-4, m)));
      // 直接用采样点连成曲线
      const drawCurve = (fn, color, width, dash) => {
        c.save(); c.strokeStyle = color; c.lineWidth = width; if (dash) c.setLineDash(dash); c.beginPath();
        for (let i = 0; i <= 260; i++) {
          const f = 5 * Math.pow(4000, i / 260), w = 2 * Math.PI * f, y = fn(w);
          const x = X(f); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke(); c.restore();
      };
      drawCurve(w => Yph(ph(w)), U.C.accent, 2.4);
      drawCurve(w => Ymg(mag(w)), U.C.teal, 2.2, [5, 3]);
      U.hline(c, A, -180, U.C.red, [4, 3]);
      let lo = 1e-4, hi = 1e8; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (mag(m) > 1) lo = m; else hi = m; }
      const hasCross = mag(1e-4) > 1;
      if (hasCross) {
        const wc = (lo + hi) / 2, fc = wc / (2 * Math.PI), pm = 180 + ph(wc);
        U.vline(c, X(fc), A, U.C.grid, [3, 3]);
        U.dot(c, X(fc), Yph(ph(wc)), U.C.red, 5);
        U.txt(c, X(fc) + 6, Yph(ph(wc)) - 8, 'f_c=' + num(fc, 0) + 'Hz, PM=' + num(pm, 0) + '°', U.C.red);
      }
      U.txt(c, 40, H - 20, '蓝=相位(°)，绿虚线=幅值(dB 映射)，红虚线=−180°；幅值过 0 dB 处离 −180° 越远越稳', U.C.muted);
    },
    note: () => '延时 e^(−sτ) 幅值为 1、相位 −ωτ，只吃裕度不降幅值；所以仿真里不加延时往往会「仿真稳、实机振」。'
  });

  /* 兼容教材中的实验别名 */
  E.items['exp-park'] = Object.assign({}, E.items['exp-clarke'], {
    id: 'exp-park', title: 'Park 变换与 dq 轴解耦（Clarke/Park 联动）', book: 'E4 第 6 章 · E5 第 2/3 章'
  });
  E.items['exp-switch'] = Object.assign({}, E.items['exp-gridswitch'], {
    id: 'exp-switch', title: '并离网切换时序与预同期（工况实验）', book: 'E6 第 3 章 · T3'
  });
  E.items['exp-network'] = Object.assign({}, E.items['exp-ipvlan'], {
    id: 'exp-network', title: 'IP / VLAN 规划与网络隔离（台架实操）', book: 'E6 第 7 章 · T8'
  });
})();
