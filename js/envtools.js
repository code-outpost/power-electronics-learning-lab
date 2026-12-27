/* 整机环境搭建交互工具：拓扑图、线缆选型、IP 规划、机柜 U 位、切换时序 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const NODES = {
    sim: ['实时仿真器 / DTS', '运行电网、光伏 IV、电池与负载模型，按固定步长推进。HIL 出 ±10 V 小信号，PHIL 经功率放大器出真实功率。', '步长、时延与 IO 比例系数要写进用例环境记录。'],
    dts: ['DTS 接口柜 / 信号调理柜', 'AI/AO 电平转换与隔离、DI/DO 干接点、CT/PT 二次转接、端子排与线号、急停与联锁硬接线。', '每个点名都能在端子图、IO 清单、线缆表里互查。'],
    hmi: ['模型上位机 / 教员台', '工况设置、参数扫描、模型版本管理与录波触发。', '用例模板要带环境参数版本号。'],
    core: ['核心交换机', '两层星型的核心，承担 VLAN 三层互通、ACL、IGMP Snooping、QoS、端口镜像。', '放在柜群几何中心可缩短最长铜缆。'],
    ppc: ['站控 / SPPC 类控制器', '下发 AGC/AVC 与功率指令、接收数采上报、协调整机工况。', '与控制器之间的协议周期与丢包要作为用例参数。'],
    clk: ['主时钟（IRIG-B / PTP）', '给数采、录波、控制器、站控统一打时标。', '暂态与切换工况优先 IRIG-B 或硬件时间戳 PTP，不用 NTP。'],
    daq: ['数采 / SmartLogger / 功率分析仪', '采集 PCC、PCS 交流侧、直流母线的电压电流与功率。', '真有效值口径、角差、抗混叠与同步采样是精度关键。'],
    rec: ['录波仪', '硬触发 + 预触发 200~500 ms，记录暂态全过程。', '通道至少含 PCC 三相 U/I、母线电压、模式字、开关状态。'],
    grid: ['交流电网模拟器', '提供电压/频率/相位/谐波/阻抗可编程，做跌落、骤升、相位跳变与 SCR 设置。', '带宽与输出阻抗直接影响被测件环路表现。'],
    dc: ['可编程直流源', '模拟光伏 IV 曲线或电池特性，需四象限/回馈能力。', '曲线点数与刷新率决定多峰 MPPT 是否失真。'],
    sts: ['并网开关 / STS', '并网解列与再同期合闸的执行机构，动作时间决定失压时长。', '实测驱动命令到辅助触点的时间，别用理想开关。'],
    pcs: ['PCS / 逆变器（被测件）', 'GFL 靠 PLL 跟网注入 P/Q；GFM 自主建压建频，可孤岛与黑启动。', '测点在 PCC，装置内部量只用于定位。'],
    load: ['可编程负载', '复现冷负载浪涌、电机起动与分步带载。', '黑启动用例里替代电网模拟器的电压源角色。']
  };

  const CABLE = [2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
  const AMP = [24, 32, 41, 57, 76, 101, 125, 151, 192, 232, 269, 309, 353, 415];

  function topologySVG() {
    const box = (x, y, w, h, id, label, color, sub) =>
      '<g class="tnode" data-node="' + id + '" style="cursor:pointer">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="var(--surface)" stroke="' + color + '" stroke-width="1.6"/>' +
      '<rect x="' + x + '" y="' + y + '" width="4" height="' + h + '" rx="2" fill="' + color + '"/>' +
      '<text x="' + (x + 12) + '" y="' + (y + 21) + '" font-size="12" font-weight="700" fill="var(--text)">' + label + '</text>' +
      '<text x="' + (x + 12) + '" y="' + (y + 38) + '" font-size="10" fill="var(--muted)">' + sub + '</text></g>';
    const line = (x1, y1, x2, y2, color, dash) =>
      '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.7" ' + (dash ? 'stroke-dasharray="' + dash + '"' : '') + '/>';
    const A = 'var(--accent)', T = 'var(--teal)', W = 'var(--warn)', R = 'var(--red)';
    return '<svg viewBox="0 0 940 470" role="img" aria-label="整机环境四层拓扑图">' +
      '<rect x="8" y="8" width="924" height="96" rx="10" fill="var(--surface2)" stroke="var(--border)"/>' +
      '<rect x="8" y="112" width="924" height="96" rx="10" fill="var(--surface2)" stroke="var(--border)"/>' +
      '<rect x="8" y="216" width="924" height="92" rx="10" fill="var(--surface2)" stroke="var(--border)"/>' +
      '<rect x="8" y="316" width="924" height="146" rx="10" fill="var(--surface2)" stroke="var(--border)"/>' +
      ['④ 仿真与接口层', '③ 控制与通信层', '② 测量二次层', '① 功率一次层'].map((t, i) =>
        '<text x="20" y="' + (26 + i * 104 + (i === 3 ? 4 : 0)) + '" font-size="11" font-weight="700" fill="var(--muted)">' + t + '</text>').join('') +
      // 网络/光纤连线
      line(200, 104, 200, 208, A, '6,4') + line(470, 104, 470, 208, A, '6,4') +
      line(200, 156, 470, 156, A, null) + line(470, 156, 740, 156, A, null) +
      line(470, 208, 470, 308, T, '4,4') + line(740, 208, 740, 308, T, '4,4') +
      // 能量连线
      line(150, 420, 330, 420, R, null) + line(470, 420, 620, 420, R, null) + line(760, 420, 880, 420, R, null) +
      // 信号连线（二次测量）
      line(330, 308, 330, 360, W, '3,3') + line(620, 308, 620, 360, W, '3,3') +
      // 仿真层
      box(40, 40, 160, 56, 'sim', '实时仿真器 / DTS', T, '模型 · 步长 · IO') +
      box(280, 40, 160, 56, 'dts', 'DTS 接口柜', T, 'AI/AO/DI/DO · 端子排') +
      box(520, 40, 160, 56, 'hmi', '模型上位机', T, '工况 · 录波触发') +
      // 控制通信层
      box(40, 144, 160, 56, 'core', '核心交换机', A, 'VLAN · ACL · 组播') +
      box(280, 144, 160, 56, 'ppc', '站控 / SPPC', A, 'AGC / AVC 指令') +
      box(520, 144, 160, 56, 'clk', '主时钟', A, 'IRIG-B / PTP') +
      // 二次层
      box(280, 244, 160, 56, 'daq', '数采 / 功率分析仪', W, 'PCC · 交流侧 · 直流侧') +
      box(520, 244, 160, 56, 'rec', '录波仪', W, '硬触发 + 预触发') +
      // 一次层
      box(20, 356, 130, 60, 'grid', '交流源', R, '电网模拟 · 跌落') +
      box(170, 356, 130, 60, 'dc', '直流源', R, 'IV 曲线 / 电池') +
      box(330, 356, 140, 60, 'sts', '并网开关 / STS', R, '解列 · 同期') +
      box(490, 356, 130, 60, 'pcs', 'PCS / 逆变器', R, '被测件 DUT') +
      box(640, 356, 130, 60, 'load', '可编程负载', R, '分步带载') +
      '<text x="20" y="455" font-size="10" fill="var(--muted)">点击任一节点查看职责与测试关注点</text>' +
      '</svg>';
  }

  function timelineSVG(mode) {
    const M = {
      plan: { name: '计划性并网 → 离网', segs: [['检测/指令', 0, 18, 'var(--accent)'], ['PQ→VF 模式切换', 18, 46, 'var(--teal)'], ['电流转移', 46, 70, 'var(--teal)'], ['STS 分断', 70, 92, 'var(--warn)'], ['离网 VF 稳态', 92, 200, 'var(--red)']] },
      fault: { name: '非计划解列（故障）', segs: [['故障发生', 0, 8, 'var(--red)'], ['孤岛检测', 8, 32, 'var(--warn)'], ['模式切换/建压', 32, 66, 'var(--teal)'], ['保护与分断', 66, 88, 'var(--warn)'], ['孤网带载', 88, 200, 'var(--red)']] },
      sync: { name: '离网 → 预同步再并网', segs: [['离网稳态', 0, 30, 'var(--red)'], ['预同步 ΔU/Δf/Δφ', 30, 130, 'var(--accent)'], ['合闸窗口', 130, 150, 'var(--warn)'], ['VF→PQ 切换', 150, 176, 'var(--teal)'], ['并网稳态', 176, 200, 'var(--teal)']] }
    }[mode] || {};
    const X = t => 60 + t * 4.1;
    return '<svg viewBox="0 0 940 210" role="img" aria-label="切换时序图">' +
      '<line x1="60" y1="150" x2="900" y2="150" stroke="var(--border2)" stroke-width="1.5"/>' +
      [0, 50, 100, 150, 200].map(t => '<line x1="' + X(t) + '" y1="145" x2="' + X(t) + '" y2="155" stroke="var(--muted)"/><text x="' + X(t) + '" y="172" font-size="11" text-anchor="middle" fill="var(--muted)">' + t + ' ms</text>').join('') +
      (M.segs || []).map((s, i) => {
        const x = X(s[1]), w = Math.max(6, X(s[2]) - X(s[1]));
        return '<rect x="' + x + '" y="' + (48 + (i % 2) * 30) + '" width="' + w + '" height="26" rx="5" fill="' + s[3] + '" opacity=".82"/>' +
          '<text x="' + (x + w / 2) + '" y="' + (65 + (i % 2) * 30) + '" font-size="10" font-weight="700" text-anchor="middle" fill="var(--surface)">' + s[0] + '</text>' +
          '<line x1="' + x + '" y1="' + (74 + (i % 2) * 30) + '" x2="' + x + '" y2="145" stroke="' + s[3] + '" stroke-dasharray="3,4" opacity=".55"/>';
      }).join('') +
      '<text x="60" y="30" font-size="13" font-weight="700" fill="var(--text)">' + esc(M.name || '') + '（示意刻度，实际以实测开关动作时间为准）</text>' +
      '<text x="60" y="196" font-size="10" fill="var(--muted)">录波：开关量硬触发 + 预触发 200~500 ms；通道含 PCC 三相 U/I、母线电压、模式字、开关状态</text>' +
      '</svg>';
  }

  function rackHTML() {
    const cols = [
      ['网络区 · 42U~38U', [['net', '核心交换机 / 配线架', 'NET-01 ~ 04'], ['net', '主时钟 IRIG-B / PTP', 'VLAN40 · .11']]],
      ['控制区 · 37U~32U', [['ctrl', '站控 / SPPC', 'VLAN10 · .13'], ['ctrl', '主控制器 / 工控机', 'VLAN10 · .11'], ['ctrl', '录波仪', 'VLAN20 · .13']]],
      ['二次区 · 31U~24U', [['ctrl', 'IO 模块 / 信号调理', 'AI/AO/DI/DO'], ['net', '弱电端子排 + 隔板', 'CT 试验端子'], ['net', '接入交换机', 'VLAN10/20 Access']]],
      ['一次区 · 23U~4U', [['power', '断路器 / STS / CT / PT', 'AC-PCC-01'], ['power', 'PCS 功率单元', '3×35+2×16 mm²'], ['power', '直流母线 / 预充电', '限流电阻 + 旁路']]],
      ['接地区 · 3U~1U', [['net', '进线室 / 等电位汇流排 / SPD', 'PE 与 SG 汇接']]]
    ];
    return '<div class="rack">' + cols.map(c =>
      '<div class="rack-col"><h4>' + c[0] + '</h4>' + c[1].map(u =>
        '<div class="rack-u ' + u[0] + '">' + u[1] + '<small>' + u[2] + '</small></div>').join('') + '</div>').join('') + '</div>';
  }

  function calcCable(root) {
    const v = k => Number($(k, root).value);
    const I = v('#cbI'), L = v('#cbL'), U = v('#cbU'), pf = v('#cbPf'), lim = v('#cbLim'), k = v('#cbK'), Ik = v('#cbIk'), t = v('#cbT');
    const rho = 0.0225;
    let idx = AMP.findIndex(a => a * k >= I);
    if (idx < 0) idx = AMP.length - 1;
    // 压降约束反算截面
    let byDrop = 0;
    for (const S of CABLE) {
      const R = rho * L / S, dU = Math.sqrt(3) * I * R * pf;
      if (dU / U * 100 <= lim) { byDrop = S; break; }
    }
    if (!byDrop) byDrop = CABLE[CABLE.length - 1];
    let final = Math.max(CABLE[idx], byDrop);
    const R = rho * L / final, dU = Math.sqrt(3) * I * R * pf, dropPct = dU / U * 100;
    const Smin = Ik * Math.sqrt(t) / 143;
    const pe = final <= 16 ? final : final <= 35 ? 16 : final / 2;
    const ok = dropPct <= lim && final >= Smin;
    $('#cbOut', root).innerHTML =
      '<b>推荐截面：' + final + ' mm²</b>（载流量约束 ' + CABLE[idx] + '、压降约束 ' + byDrop + '，取大者）<br>' +
      '压降 ΔU ≈ ' + dU.toFixed(2) + ' V ≈ <b>' + dropPct.toFixed(2) + '%</b>（限值 ' + lim + '%）<br>' +
      '短路热稳定 S_min = ' + Ik + '×√' + t + '/143 ≈ <b>' + Smin.toFixed(1) + ' mm²</b> ' + (final >= Smin ? '✓ 满足' : '<span class="bad">✗ 不满足，需加大截面</span>') + '<br>' +
      'PE 建议：' + pe + ' mm²　校正后载流量 ≈ ' + (AMP[CABLE.indexOf(final)] * k).toFixed(0) + ' A<br>' +
      '<b>结论：</b>' + (ok ? '三道关全部通过' : '<span class="bad">存在未通过项，请加大截面或缩短距离</span>') +
      '<br><span style="font-size:.74rem">估算值：载流量表为空气中单根参考，实际须按厂商表与敷设修正系数复核。</span>';
  }

  function calcIP(root) {
    const n = Number($('#ipN', root).value), base = $('#ipBase', root).value.trim();
    const pfx = [24, 25, 26, 27, 28, 29].find(p => Math.pow(2, 32 - p) - 2 >= Math.max(n, 1)) || 30;
    const hosts = Math.pow(2, 32 - pfx) - 2;
    const mask = pfx === 24 ? '255.255.255.0' : pfx === 25 ? '255.255.255.128' : pfx === 26 ? '255.255.255.192' : pfx === 27 ? '255.255.255.224' : pfx === 28 ? '255.255.255.240' : pfx === 29 ? '255.255.255.248' : '255.255.255.252';
    const rows = [
      ['VLAN 10', '控制网', '控制器、站控、PCS 控制器', '.11~.99 静态'],
      ['VLAN 20', '数采网', 'SmartLogger、功率分析仪、录波', '.11~.99 静态'],
      ['VLAN 30', '仿真网', '实时仿真器、DTS 接口机、上位机', '.11~.99 静态'],
      ['VLAN 40', '管理网', '交换机、主时钟、日志服务器', '.2~.10 网络设备'],
      ['VLAN 50', '办公网', '办公 PC、文件服务', '.200~.250 DHCP']
    ];
    $('#ipOut', root).innerHTML =
      '按 <b>' + n + '</b> 台设备 → 建议 <b>/' + pfx + '</b>（' + mask + '，可用主机 <b>' + hosts + '</b> 个，余量 ' + (hosts - n) + '）<br>' +
      '网关统一取 <b>' + base + '1</b>　广播地址 ' + base + (Math.pow(2, 32 - pfx) - 1) + '<br>' +
      '<b>建议分段表（每个 VLAN 一个独立子网，网关各取 .1）</b><br>' +
      rows.map((r, i) => '　' + r[0] + ' ' + r[1] + '：' + base.replace(/\d+\.$/, (10 + i * 10) + '.') + '0/' + pfx + '，' + r[2] + '，' + r[3]).join('<br>') +
      '<br><span style="font-size:.74rem">跨 VLAN 走三层并配 ACL（默认拒绝、按需放行）；GOOSE/SV 为二层组播，不跨 VLAN。</span>';
  }

  function render() {
    return '<div class="page-head"><span class="eyebrow">搭建工具与图纸</span><h1>把理论变成可算、可画、可查的表</h1>' +
      '<p>整机拓扑、线缆选型、IP/VLAN 规划、机柜 U 位与切换时序。所有计算都在本机完成，离线可用；数值为工程估算，设计请以厂商数据与现场规范为准。</p></div>' +

      '<div class="sec-title">① 整机环境四层拓扑 <span class="tag blue">点击节点看职责</span></div>' +
      '<div class="diagram-wrap">' + topologySVG() + '</div>' +
      '<div class="card" id="nodeInfo" style="margin-top:12px"><h3>节点说明</h3><div class="small muted">点击拓扑图里的任一节点，查看它在闭环里的职责、接口与测试关注点。</div></div>' +
      '<div class="legend"><span><i style="background:var(--red)"></i>能量流（一次）</span><span><i style="background:var(--warn)"></i>测量信号（二次）</span><span><i style="background:var(--accent)"></i>网络/光纤</span><span><i style="background:var(--teal)"></i>仿真接口</span></div>' +

      '<div class="sec-title">② 线缆选型速算</div>' +
      '<div class="tool-grid">' +
      '<div class="tool-card"><h3>三相动力电缆截面</h3><div class="sub">载流量 → 压降 → 短路热稳定，三道关取最大</div>' +
      '<div class="fields">' +
      [['cbI', '计算电流 I (A)', 72], ['cbL', '单程长度 L (m)', 30], ['cbU', '线电压 U (V)', 400], ['cbPf', 'cosφ', 0.95],
       ['cbLim', '允许压降 (%)', 3], ['cbK', '综合降容系数', 0.8], ['cbIk', '短路电流 (A)', 10000], ['cbT', '保护动作时间 (s)', 0.1]].map(f =>
        '<div class="field"><label>' + f[1] + '</label><input type="number" step="any" id="' + f[0] + '" value="' + f[2] + '"></div>').join('') +
      '</div><div class="tool-out" id="cbOut">—</div></div>' +

      '<div class="tool-card"><h3>IP / VLAN 规划器</h3><div class="sub">按设备数选掩码，生成功能域分段建议</div>' +
      '<div class="fields"><div class="field"><label>域内设备数</label><input type="number" id="ipN" value="40"></div>' +
      '<div class="field"><label>网段前缀</label><input type="text" id="ipBase" value="192.168.10."></div></div>' +
      '<div class="tool-out" id="ipOut">—</div></div></div>' +

      '<div class="sec-title">③ 机柜 U 位与分区</div>' +
      '<div class="card"><div class="small muted" style="margin-bottom:12px">自上而下：网络 → 控制 → 二次端子 → 一次功率 → 接地进线。强电与弱电分槽、分端子并加隔板。</div>' + rackHTML() + '</div>' +

      '<div class="sec-title">④ 并离网切换时序 <span class="tag teal">三种场景</span></div>' +
      '<div class="tabs" id="tlTabs">' +
      [['plan', '计划并网→离网'], ['fault', '非计划解列'], ['sync', '预同步再并网']].map(t =>
        '<button class="tab ' + (t[0] === 'plan' ? 'active' : '') + '" data-tl="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="diagram-wrap" id="tlWrap">' + timelineSVG('plan') + '</div>' +
      '<div class="notice" style="margin-top:14px">时序为教学示意，实际「无缝」程度由检测窗口、模式切换与开关固有动作时间三者决定。台架上必须用开关量硬触发录波实测，不能套用模型里的理想开关。</div>';
  }

  function bind(root) {
    const cb = $('#cbOut', root), ip = $('#ipOut', root);
    if (cb) { $$('.tool-card input[id^=cb]', root).forEach(i => i.addEventListener('input', () => calcCable(root))); calcCable(root); }
    if (ip) { $$('#ipN,#ipBase', root).forEach(i => i.addEventListener('input', () => calcIP(root))); calcIP(root); }
    $$('.tnode', root).forEach(g => g.addEventListener('click', () => {
      const n = NODES[g.dataset.node]; if (!n) return;
      $$('.tnode rect:first-child', root).forEach(r => r.setAttribute('stroke-width', '1.6'));
      g.querySelector('rect').setAttribute('stroke-width', '3');
      $('#nodeInfo', root).innerHTML = '<h3>' + esc(n[0]) + '</h3><div class="small" style="line-height:1.85">' + esc(n[1]) +
        '</div><div class="small" style="background:var(--teal-soft);color:var(--teal);border-radius:8px;padding:9px 11px;margin-top:9px;line-height:1.75"><b>测试关注：</b>' + esc(n[2]) + '</div>';
    }));
    const tabs = $('#tlTabs', root);
    if (tabs) tabs.addEventListener('click', e => {
      const b = e.target.closest('[data-tl]'); if (!b) return;
      $$('.tab', tabs).forEach(x => x.classList.toggle('active', x === b));
      $('#tlWrap', root).innerHTML = timelineSVG(b.dataset.tl);
    });
  }

  window.ENVTOOLS = { render: render, bind: bind };
})();
