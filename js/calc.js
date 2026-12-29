/* 公式速算器：把书里的公式变成可填参数的计算器 */
(function () {
  'use strict';
  const d = x => x * Math.PI / 180;
  const F = (key, label, def, unit) => ({ key, label, def, unit });
  const n = (v, k) => Number(v).toFixed(k === undefined ? 2 : k);

  window.CALCS = [
    {
      id: 'c1', ch: 'ch3', name: '三相桥式全控整流 U_d', fx: 'U_d = 2.34 U₂ cos α = 1.35 U₂L cos α',
      fields: [F('U2', '相电压 U₂', 220, 'V'), F('a', '触发角 α', 30, '°')],
      calc: v => {
        const Ud = 2.34 * Number(v.U2) * Math.cos(d(Number(v.a)));
        return n(Ud) + ' V　（线电压口径 U₂L = ' + n(Math.sqrt(3) * Number(v.U2), 1) + ' V → 1.35·U₂L·cosα = ' + n(1.35 * Math.sqrt(3) * Number(v.U2) * Math.cos(d(Number(v.a)))) + ' V）';
      },
      note: '阻感负载电流连续、忽略换相重叠。α>90° 时 U_d 变负并进入有源逆变区；α=90° 时 U_d=0。'
    },
    {
      id: 'c2', ch: 'ch3', name: '单相桥式全控整流 U_d', fx: 'U_d = 0.9 U₂ cos α',
      fields: [F('U2', '二次电压 U₂', 220, 'V'), F('a', '触发角 α', 30, '°')],
      calc: v => n(0.9 * Number(v.U2) * Math.cos(d(Number(v.a)))) + ' V',
      note: '阻感负载电流连续；电阻负载时公式不同（U_d = 0.9U₂(1+cosα)/2）。'
    },
    {
      id: 'c3', ch: 'ch3', name: '有源逆变与最小逆变角', fx: 'U_d = −2.34 U₂ cos β，β = 180° − α',
      fields: [F('U2', '相电压 U₂', 220, 'V'), F('b', '逆变角 β', 40, '°')],
      calc: v => {
        const b = Number(v.b), Ud = -2.34 * Number(v.U2) * Math.cos(d(b));
        const warn = b < 30 ? '　⚠ β < β_min(≈30°~35°)，有逆变失败（颠覆）风险' : '　β ≥ β_min，留有换相裕量';
        return n(Ud) + ' V（负号=能量回馈电网），对应 α = ' + n(180 - b, 0) + '°' + warn;
      },
      note: 'β_min ≈ δ（关断角）+ γ（换相重叠角）+ θ′（安全裕量）。回馈式交流源/电子负载就是靠这个把能量送回电网。'
    },
    {
      id: 'c4', ch: 'ch3', name: '换相重叠角 γ 与换相压降', fx: 'cos α − cos(α+γ) = 2 X_B I_d /(√6 U₂)；ΔU_d = (3/π) X_B I_d',
      fields: [F('U2', '相电压 U₂', 220, 'V'), F('a', '触发角 α', 30, '°'), F('XB', '每相漏抗 X_B', 0.2, 'Ω'), F('Id', '直流电流 I_d', 50, 'A')],
      calc: v => {
        const U2 = +v.U2, a = d(+v.a), XB = +v.XB, Id = +v.Id;
        const t = Math.cos(a) - 2 * XB * Id / (Math.sqrt(6) * U2);
        const g = t <= -1 ? 180 : t >= 1 ? 0 : (Math.acos(t) * 180 / Math.PI) - (+v.a);
        const drop = (3 / Math.PI) * XB * Id;
        return 'γ ≈ ' + n(g, 1) + '°　|　ΔU_d = ' + n(drop, 1) + ' V　|　U_d_实际 = ' + n(2.34 * U2 * Math.cos(a) - drop, 1) + ' V';
      },
      note: '漏感越大、I_d 越大 → γ 越大、平均电压越低，并在电压波形上留下换相缺口（notch）。'
    },
    {
      id: 'c5', ch: 'ch3', name: '谐波次数与功率因数', fx: 'h = m·k ± 1；λ = ν·cos φ₁',
      fields: [F('m', '脉波数 m', 6, ''), F('k', '谐波组 k', 1, ''), F('a', '触发角 α', 30, '°')],
      calc: v => {
        const m = +v.m, k = +v.k, a = +v.a;
        const hs = []; for (let i = 1; i <= k; i++) hs.push(m * i - 1 + '、' + (m * i + 1));
        const nu = m === 6 ? 0.955 : 0.985;
        return '特征谐波：' + hs.join('；') + ' 次　|　ν≈' + nu + '，cos φ₁≈cos α=' + n(Math.cos(d(a)), 3) + '　→　λ ≈ ' + n(nu * Math.cos(d(a)), 3);
      },
      note: '非正弦下 λ ≠ cos φ。12 脉波（m=12）靠移相 30° 抵消 5、7 次；数采做谐波/功率因数比对时要统一口径。'
    },
    {
      id: 'c6', ch: 'ch5', name: 'Buck / Boost / Buck-Boost 电压比', fx: 'U_o = D·E | E/(1−D) | D·E/(1−D)',
      fields: [F('topo', '拓扑 1=Buck 2=Boost 3=Buck-Boost', 2, ''), F('E', '输入电压 E', 200, 'V'), F('D', '占空比 D', 0.6, '')],
      calc: v => {
        const E = +v.E, D = +v.D, t = +v.topo;
        if (D >= 1 || D <= 0) return 'D 需在 (0,1) 之间';
        const Uo = t === 1 ? D * E : t === 2 ? E / (1 - D) : D * E / (1 - D);
        return 'U_o = ' + n(Uo) + ' V　|　电压比 U_o/E = ' + n(Uo / E, 3) + (t === 3 ? '　（输出极性反转）' : '');
      },
      note: 'CCM 理想关系。轻载进入 DCM 后电压比会随负载、电感变化，Boost 输出会飘高。'
    },
    {
      id: 'c7', ch: 'ch5', name: '电感纹波与 CCM / DCM 边界', fx: 'Buck: Δi_L = E·D(1−D)/(f_s L)；Boost: Δi_L = E·D/(f_s L)',
      fields: [F('topo', '拓扑 1=Buck 2=Boost', 2, ''), F('E', '输入 E', 200, 'V'), F('D', '占空比 D', .6, ''), F('fs', 'f_s', 20, 'kHz'), F('L', '电感 L', 500, 'µH'), F('R', '负载 R', 20, 'Ω')],
      calc: v => {
        const E = +v.E, D = +v.D, fs = +v.fs * 1e3, L = +v.L * 1e-6, R = +v.R, boost = +v.topo === 2;
        const Uo = boost ? E / (1 - D) : D * E;
        const diL = boost ? E * D / (fs * L) : E * D * (1 - D) / (fs * L);
        const IL = boost ? (Uo / R) / (1 - D) : Uo / R;
        return 'Δi_L = ' + n(diL) + ' A　|　I_L = ' + n(IL) + ' A　|　边界 I_L > Δi_L/2 = ' + n(diL / 2) + ' A → ' + (IL > diL / 2 ? 'CCM' : 'DCM') + '　|　U_o=' + n(Uo) + ' V';
      },
      note: '交错 N 相后等效纹波频率为 N·f_s，纹波幅值显著下降，采样点更容易避开开关噪声。'
    },
    {
      id: 'c8', ch: 'ch7', name: 'SPWM 电压利用率 / SVPWM 对比', fx: 'U_UV1m = 0.866·m·U_d；SVPWM 提升 2/√3',
      fields: [F('m', '调制度 m', .8, ''), F('Ud', '直流母线 U_d', 600, 'V')],
      calc: v => {
        const m = +v.m, Ud = +v.Ud, mMax = 2 / Math.sqrt(3);
        return '相电压基波幅值 = ' + n(m * Ud / 2, 1) + ' V　|　线电压基波幅值 = ' + n(.866 * m * Ud, 1) + ' V　|　SPWM 利用率 = ' + n(.866 * m, 3) +
          '　|　SVPWM 线性上限 m=' + n(mMax, 4) + ' → 线电压可达 ' + n(Ud, 1) + ' V（比 SPWM 上限 ' + n(.866 * Ud, 1) + ' V 高 15.47%）' +
          (m > mMax ? '　⚠ 已过调制' : '');
      },
      note: 'SVPWM 最大线电压基波幅值可达 U_d，比 SPWM 高 15.47%；本质是在相电压注入 3 次共模分量，线电压不失真。'
    },
    {
      id: 'c9', ch: 'ch7', name: '载波比与谐波边带', fx: 'N = f_c / f_r；f_h ≈ k·f_c ± j·f_r',
      fields: [F('fc', '载波/开关频率 f_c', 10000, 'Hz'), F('fr', '调制波频率 f_r', 50, 'Hz'), F('k', '边带组 k', 1, '')],
      calc: v => {
        const fc = +v.fc, fr = +v.fr, k = +v.k;
        return 'N = ' + n(fc / fr, 1) + (Number.isInteger(fc / fr) ? '（整数 → 同步调制）' : '（非整数 → 异步调制）') + '　|　主要边带：' + n(k * fc - fr, 0) + ' Hz / ' + n(k * fc + fr, 0) + ' Hz　|　数采采样率建议 ≥ ' + n(Math.max(4 * fc, 2 * (k * fc + fr)), 0) + ' Hz';
      },
      note: '谐波集中在载波频率及其倍频附近、远离基波，故滤波器小；但数采抗混叠设计必须覆盖到载波边带。'
    },
    {
      id: 'c10', ch: 'ch6', name: '相控交流调压输出有效值', fx: 'U_o = U₁ √[(π−α)/π + sin2α/(2π)]',
      fields: [F('U1', '电源电压 U₁', 220, 'V'), F('a', '触发角 α', 60, '°'), F('phi', '负载阻抗角 φ', 0, '°')],
      calc: v => {
        const U1 = +v.U1, a = +v.a, phi = +v.phi, eff = d(a);
        const Uo = a < phi ? U1 : U1 * Math.sqrt(Math.max(0, (Math.PI - eff) / Math.PI + Math.sin(2 * eff) / (2 * Math.PI)));
        return 'U_o ≈ ' + n(Uo) + ' V（U_o/U₁ = ' + n(Uo / U1, 3) + '）' + (a < phi ? '　⚠ α<φ，晶闸管失去控制，实际输出仍为完整正弦 ' + n(U1) + ' V' : '');
      },
      note: '电阻负载公式；阻感负载 α 必须 ≥ φ。相控谐波大、位移因数随 α 恶化，斩控调压更优。'
    },
    {
      id: 'c11', ch: 'ch4', name: '180° 导电逆变基波', fx: 'U_UV1m = (2√3/π)U_d ≈ 1.103 U_d',
      fields: [F('Ud', '直流母线 U_d', 600, 'V')],
      calc: v => { const Ud = +v.Ud; return '相电压基波幅值 ' + n(.637 * Ud, 1) + ' V　|　线电压基波幅值 ' + n(1.103 * Ud, 1) + ' V　|　线电压基波有效值 ' + n(.780 * Ud, 1) + ' V　|　谐波 6k±1'; },
      note: '方波逆变电压利用率高但无法调压，需要 PWM 才能同时调幅调频。'
    },
    {
      id: 'c12', ch: 'ch9', name: '结温与降额估算', fx: 'T_j = T_a + P_loss·(R_thJC+R_thCS+R_thSA)',
      fields: [F('Ta', '环境温度 T_a', 40, '°C'), F('P', '器件损耗 P_loss', 80, 'W'), F('R1', '结-壳 R_thJC', .15, 'K/W'), F('R2', '壳-散热器 R_thCS', .1, 'K/W'), F('R3', '散热器-环境 R_thSA', .2, 'K/W')],
      calc: v => { const Tj = +v.Ta + +v.P * (+v.R1 + +v.R2 + +v.R3); return 'T_j ≈ ' + n(Tj, 1) + ' °C' + (Tj > 125 ? '　⚠ 接近/超过常见硅器件 125~150°C 结温上限，需降额或加强散热' : '　在常见结温限值内'); },
      note: 'P_sw ≈ f_sw(E_on+E_off) 与 P_cond 共同构成损耗；功率循环/温度循环是模块主要失效机理，长稳测试必看。'
    }
  ];
})();
