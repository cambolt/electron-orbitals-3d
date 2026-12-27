(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.AcidBaseData;

  const state = {
    subMode: 'strength', // 'strength' | 'titration' | 'ionization' | 'hydrolysis'
    caseId: 'hx_acids',  // 'hx_acids' | 'oxo_acids' | 'bases_compare'
    dissocT: 0.58,       // 0 = 未解离分子, 1 = 水合极化完全解离
    acidId: 'CH3COOH',
    indicator: 'phenolphthalein',
    vb: 18.0,
    playing: false,
    saltId: 'NaClO'
  };

  let host = null;
  let ui = null;
  let beaker = null;
  let particleGroup = null;
  let particles = [];
  let lastParticleBucket = '';

  const $ = (id) => document.getElementById(id);

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="abSubTabs">
          <button type="button" data-sub="strength" class="is-active">强弱成因</button>
          <button type="button" data-sub="titration">滴定</button>
          <button type="button" data-sub="ionization">电离</button>
          <button type="button" data-sub="hydrolysis">水解</button>
        </div>
      </div>

      <!-- 子视图 A：强酸强碱微观成因 -->
      <div id="abStrengthControls">
        <div class="panel-section">
          <h2>对比实验主题</h2>
          <div class="field-row field-col">
            <select id="abSelCase" class="select-input">
              <option value="hx_acids">无氧酸：HF 弱酸 vs HCl / HBr 强酸</option>
              <option value="oxo_acids">含氧酸：HClO 弱酸 → HClO₄ 强酸</option>
              <option value="bases_compare">强弱碱：NaOH vs NH₃·H₂O vs Al(OH)₃</option>
            </select>
          </div>
          <h2 id="abStrChartTitle" style="margin-top:14px;">键能对比</h2>
          <canvas class="chart-canvas" id="abChartStrength" height="184"></canvas>
        </div>
      </div>

      <!-- 子视图 B/C/D：溶液烧杯控制 -->
      <div id="abSolutionControls" hidden>
        <div id="abAcidControls">
          <div class="panel-section">
            <h2>酸碱体系选择</h2>
            <div class="segmented" id="abSegAcid">
              <button type="button" data-acid="HCl">HCl 强酸</button>
              <button type="button" data-acid="CH3COOH" class="is-active">醋酸</button>
              <button type="button" data-acid="HClO">HClO</button>
            </div>
            <div class="field-row" id="abIndRow" style="margin-top:12px;">
              <span class="field-label">指示剂</span>
              <div class="segmented" id="abSegInd">
                <button type="button" data-ind="phenolphthalein" class="is-active">酚酞</button>
                <button type="button" data-ind="litmus">石蕊</button>
              </div>
            </div>
          </div>
        </div>

        <div id="abSaltControls" hidden>
          <div class="panel-section">
            <h2>盐溶液选择 (0.10 mol/L)</h2>
            <div class="segmented" id="abSegSalt">
              <button type="button" data-salt="NH4Cl">NH₄Cl</button>
              <button type="button" data-salt="CH3COONa">CH₃COONa</button>
              <button type="button" data-salt="NaClO">NaClO</button>
            </div>
          </div>
        </div>

        <div class="panel-section">
          <h2>溶液实时指标</h2>
          <div class="kv-list">
            <div class="kv-item"><span>当前 pH</span><span class="tabular" id="abKvPH">4.76</span></div>
            <div class="kv-item"><span>指示剂颜色 / 性质</span><span id="abKvColor">无色</span></div>
            <div class="kv-item"><span id="abMetric">滴定状态</span><span class="tabular" id="abKvExtra">未达终点</span></div>
          </div>
          <canvas class="chart-canvas" id="abChartCurve" height="172"></canvas>
          <p class="plot-note" id="abScale"></p><canvas class="chart-canvas" id="abChartBars" height="124"></canvas>
        </div>
      </div>

      <div class="panel-section">
        <h2>规律与微观机理</h2>
        <div class="equation-box math-font" id="abEquation"></div>
        <div id="abTeachMount"></div>
        <div id="abBridgeMount"></div>
      </div>
    `;
  }

  /**
   * 强酸强碱微观成因 3D 对比场景
   */
  function buildStrength3D() {
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const t = state.dissocT;
    host.clearContent();
    const root = new THREE.Group();
    host.contentGroup.add(root);

    if (state.caseId === 'hx_acids') {
      const specs = [
        { y: 1.85, sym: 'F', name: 'HF (弱酸 · 565 kJ/mol)', bond: 1.15, pull: 0.15 * t, col: 0x86efac, brk: false },
        { y: 0.0, sym: 'Cl', name: 'HCl (强酸 · 431 kJ/mol)', bond: 1.55, pull: 1.15 * t, col: 0x22c55e, brk: t > 0.55 },
        { y: -1.85, sym: 'Br', name: 'HBr (强酸 · 366 kJ/mol)', bond: 1.82, pull: 1.45 * t, col: 0xd97706, brk: t > 0.55 }
      ];
      specs.forEach((sp) => {
        const g = new THREE.Group();
        g.position.set(-0.5, sp.y, 0);
        const xPos = V(-sp.bond * 0.5, 0, 0);
        const hPos = V(sp.bond * 0.5 + sp.pull, 0, 0);
        g.add(Core.createElementAtom(sp.sym, xPos, sp.sym === 'Br' ? 1.25 : (sp.sym === 'Cl' ? 1.08 : 0.88), sp.brk ? sp.sym + '⁻' : sp.sym + 'δ−'));
        g.add(Core.createElementAtom(sp.brk ? 'O' : 'H', hPos, 0.9, sp.brk ? 'H₃O⁺' : 'Hδ+'));
        if (!sp.brk) g.add(Core.createBondCylinder(xPos, hPos, 0.065, sp.col, 1));
        const tag = Core.createTextSprite(`${sp.name}${sp.brk ? ' · 电离示意' : ''}`, {
          fontSize: 26,
          color: sp.brk ? '#7dd3fc' : '#fef08a',
          bg: 'rgba(15,23,42,0.82)',
          border: sp.brk ? 'rgba(56,189,248,0.4)' : 'rgba(245,158,11,0.4)',
          scale: 0.30
        });
        tag.position.set(0.55, -0.72, 0);
        g.add(tag);
        root.add(g);
      });
    } else if (state.caseId === 'oxo_acids') {
      // HClO (n=0) vs HClO4 (n=3) 并排对比吸电子诱导效应
      const left = new THREE.Group();
      left.position.set(-2.65, 0, 0);
      const clL = V(-0.6, 0.1, 0), oL = V(0.75, 0.1, 0), hL = V(0.75 + 1.1 * Math.sin(13 * Math.PI / 180), 0.1 - 1.1 * Math.cos(13 * Math.PI / 180), 0);
      left.add(Core.createElementAtom('Cl', clL, 1.15, 'Cl(+Ⅰ)'));
      left.add(Core.createElementAtom('O', oL, 1.05, 'O'));
      left.add(Core.createElementAtom('H', hL, 0.85, 'H'));
      left.add(Core.createBondCylinder(clL, oL, 0.08, 0x94a3b8, 1));
      left.add(Core.createBondCylinder(oL, hL, 0.07, 0xfbbf24, 1));
      const lTag = Core.createTextSprite('HClO (非羟基氧 n=0 · 弱酸)', {
        fontSize: 26, color: '#fef08a', bg: 'rgba(15,23,42,0.82)', border: 'rgba(245,158,11,0.4)', scale: 0.30
      });
      lTag.position.set(0.3, -1.75, 0);
      left.add(lTag);
      root.add(left);

      const right = new THREE.Group();
      right.position.set(2.05, 0, 0);
      const clR = V(0, 0.1, 0);
      right.add(Core.createElementAtom('Cl', clR, 1.18, 'Cl(+Ⅶ)'));
      const dirs = [0, 2, 4].map(i => V(-0.5, 0.1 + Math.SQRT2 * Math.cos(i * Math.PI / 3), Math.SQRT2 * Math.sin(i * Math.PI / 3)));
      dirs.forEach((p) => {
        right.add(Core.createElementAtom('O', p, 0.98, 'O'));
        right.add(Core.createBondCylinder(clR, p, t > 0.35 ? 0.07 : 0.06, t > 0.35 ? 0x94a3b8 : 0x38bdf8, t > 0.35 ? 1 : 2));
      });
      const oH = V(1.5, 0.1, 0);
      const hR = V(1.9 + t, -0.8, 0.38);
      right.add(Core.createElementAtom('O', oH, 1.0, 'O'));
      right.add(Core.createBondCylinder(clR, oH, 0.07, 0x94a3b8, 1));
      right.add(Core.createElementAtom(t > 0.35 ? 'O' : 'H', hR, 0.85, t > 0.35 ? 'H₃O⁺' : 'Hδ⁺'));
      if (t <= 0.35) right.add(Core.createBondCylinder(oH, hR, 0.06, 0xf43f5e, 1));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(2.05, 28, 22), Core.createIsoMaterial(0x2dd4bf, 0.14 + 0.12 * t));
      right.add(halo);
      const rTag = Core.createTextSprite(t > 0.35 ? 'ClO₄⁻ + H₃O⁺ · 水接受质子' : 'HClO₄ · 非羟基氧 3 个', {
        fontSize: 26, color: '#99f6e4', bg: 'rgba(15,23,42,0.82)', border: 'rgba(45,212,191,0.45)', scale: 0.30
      });
      rTag.position.set(0.35, -1.75, 0);
      right.add(rTag);
      root.add(right);
    } else {
      // NaOH (离子解离) vs NH3·H2O (弱碱) vs Al(OH)3 (极化共价两性)
      const g1 = new THREE.Group();
      g1.position.set(-3.1, 0, 0);
      const naP = V(-0.45 - 0.55 * t, 0.25, 0);
      const ohP = V(0.55 + 0.55 * t, -0.25, 0);
      g1.add(Core.createElementAtom('Na', naP, 1.12, 'Na⁺'));
      g1.add(Core.createElementAtom('O', ohP, 1.02, 'OH⁻'));
      // Dissolved ions have no fixed Na–O bond.
      const t1 = Core.createTextSprite('NaOH · 稀溶液近似完全解离', { fontSize: 25, color: '#7dd3fc', bg: 'rgba(15,23,42,0.82)', scale: 0.28 });
      t1.position.set(0, -1.65, 0);
      g1.add(t1);
      root.add(g1);

      const g2 = new THREE.Group();
      g2.position.set(0.0, 0, 0);
      const nP = V(0, 0.45, 0);
      g2.add(Core.createElementAtom('N', nP, 1.12, 'NH₃'));
      g2.add(Core.createLonePairLobe(nP, V(0, 1, 0), 0.95, 0xfbbf24));
      const h2o = V(0, -0.95 + 0.2 * t, 0);
      g2.add(Core.createElementAtom('O', h2o, 0.96, 'H₂O'));
      g2.add(Core.createBondCylinder(nP, h2o, 0.055, 0xfbbf24, 'dashed'));
      const t2 = Core.createTextSprite('氨水 · 质子转移平衡', { fontSize: 25, color: '#fef08a', bg: 'rgba(15,23,42,0.82)', scale: 0.28 });
      t2.position.set(0, -1.65, 0);
      g2.add(t2);
      root.add(g2);

      const g3 = new THREE.Group();
      g3.position.set(3.15, 0, 0);
      const alP = V(0, 0.1, 0);
      g3.add(Core.createElementAtom('Al', alP, 1.08, 'Al'));
      [0, 1, 2].forEach((i) => {
        const a = (i * 2 * Math.PI) / 3 + 0.3;
        const op = V(Math.cos(a) * 1.15, Math.sin(a) * 1.05, 0);
        g3.add(Core.createElementAtom('O', op, 0.85, 'OH'));
        // Formula ratio only. No discrete Al(OH)3 molecule.
      });
      const t3 = Core.createTextSprite('两性沉淀 · 仅示组成比', { fontSize: 25, color: '#cbd5e1', bg: 'rgba(15,23,42,0.82)', scale: 0.28 });
      t3.position.set(0, -1.65, 0);
      g3.add(t3);
      root.add(g3);
    }
  }

  function drawStrengthChart(sc) {
    const canvas = $('abChartStrength');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 340, 184);
    const padL = 82, padR = 16, padT = 16, padB = 14;
    const pw = w - padL - padR;
    const rowH = (h - padT - padB) / sc.bars.length;

    sc.bars.forEach((b, i) => {
      const y = padT + i * rowH + rowH * 0.5;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(b.label, padL - 8, y + 4);

      ctx.fillStyle = 'rgba(148,163,184,0.14)';
      ctx.fillRect(padL, y - 9, pw, 18);
      const bw = (b.val / b.max) * pw;
      ctx.fillStyle = b.color;
      ctx.fillRect(padL, y - 9, bw, 18);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = bw > ctx.measureText(b.unit).width + 16 ? '#09192d' : '#fff';
      ctx.fillText(b.unit, padL + 6, y + 4);
    });
  }

  function makeParticleMesh(kind) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    if (kind === 'H') {
      g.add(Core.createAtomSphere(new THREE.Vector3(), 0.19, 0xf43f5e, 0x9f1239));
      for (let i=0; i<3; i++) {
        const a = 2*Math.PI*i/3;
        g.add(Core.createAtomSphere(new THREE.Vector3(.2*Math.cos(a),-.08,.2*Math.sin(a)), .085,0xf8fafc,0x94a3b8));
      }
    } else if (kind === 'OH') {
      g.add(Core.createAtomSphere(new THREE.Vector3(), 0.20, 0x38bdf8, 0x0369a1));
      g.add(Core.createAtomSphere(new THREE.Vector3(-0.18, 0.08, 0), 0.09, 0xf8fafc, 0x94a3b8));
    } else if (kind === 'HA') {
      g.add(Core.createAtomSphere(new THREE.Vector3(-0.14, 0, 0), 0.18, 0xfbbf24, 0x92400e));
      g.add(Core.createAtomSphere(new THREE.Vector3(0.12, 0, 0), 0.10, 0xf8fafc, 0x64748b));
    } else if (kind === 'A') {
      g.add(Core.createAtomSphere(new THREE.Vector3(), 0.18, 0x2dd4bf, 0x115e59));
    } else if (kind === 'Na') {
      g.add(Core.createAtomSphere(new THREE.Vector3(), 0.16, 0xa855f7, 0x581c87));
    } else {
      g.add(Core.createAtomSphere(new THREE.Vector3(), 0.18, 0x94a3b8, 0x334155));
    }
    return g;
  }

  function ensureBeaker() {
    host.clearContent();
    beaker = Core.createGlassBeaker(2.85, 4.85);
    host.contentGroup.add(beaker);
    particleGroup = new global.THREE.Group();
    host.contentGroup.add(particleGroup);
  }

  function rebuildParticles(counts, maxLiquidY) {
    if (!particleGroup) return;
    while (particleGroup.children.length > 0) {
      const c = particleGroup.children[0];
      particleGroup.remove(c);
      Core.disposeObject3D(c);
    }
    particles = [];
    const maxR = 2.25;
    const minY = -2.0;
    Object.entries(counts).forEach(([kind, num]) => {
      for (let i = 0; i < num; i++) {
        const mesh = makeParticleMesh(kind);
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * maxR;
        const y = minY + Math.random() * Math.max(0.8, maxLiquidY - minY - 0.25);
        mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        particleGroup.add(mesh);
        particles.push({ mesh, vx: (Math.random() - 0.5) * 0.65, vy: (Math.random() - 0.5) * 0.52, vz: (Math.random() - 0.5) * 0.65 });
      }
    });
  }

  function drawTitrationCurve(acidId, currentVb, currentPH) {
    const canvas = $('abChartCurve');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 340, 172);
    const padL = 34, padR = 12, padT = 14, padB = 24;
    const pw = w - padL - padR, ph = h - padT - padB;
    const xOf = (v) => padL + (v / 40) * pw;
    const yOf = (p) => padT + ph * (1 - p / 14);

    ctx.fillStyle = state.indicator === 'phenolphthalein' ? 'rgba(244,114,182,0.14)' : 'rgba(168,85,247,0.14)';
    if (state.indicator === 'phenolphthalein') ctx.fillRect(padL, yOf(10.0), pw, yOf(8.2) - yOf(10.0));
    else ctx.fillRect(padL, yOf(8.0), pw, yOf(5.0) - yOf(8.0));

    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yOf(7)); ctx.lineTo(w - padR, yOf(7)); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(w - padR, padT + ph); ctx.stroke();

    ctx.beginPath();
    for (let v = 0; v <= 40; v += 0.5) {
      const sol = Data.solveTitration(acidId, v);
      if (v === 0) ctx.moveTo(xOf(v), yOf(sol.ph));
      else ctx.lineTo(xOf(v), yOf(sol.ph));
    }
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.stroke();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.arc(xOf(currentVb), yOf(currentPH), 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.4; ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'right';
    [0, 7, 14].forEach((p) => ctx.fillText(String(p), padL - 6, yOf(p) + 4));
    ctx.textAlign = 'center';
    [0, 10, 20, 30].forEach((v) => ctx.fillText(String(v), xOf(v), h - 7));
    ctx.textAlign = 'right';
    ctx.fillText('V / mL', w - padR, h - 7);
  }

  function drawSpeciesBars(items) {
    const canvas = $('abChartBars');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 340, 124);
    const padL = 62, padR = 16, padT = 8, padB = 8;
    const pw = w - padL - padR;
    const rowH = (h - padT - padB) / items.length;
    items.forEach((it, i) => {
      const y = padT + i * rowH + rowH * 0.5;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(it.label, padL - 8, y + 4);
      ctx.fillStyle = 'rgba(148,163,184,0.14)';
      ctx.fillRect(padL, y - 6, pw - 90, 12);
      ctx.fillStyle = it.color;
      ctx.fillRect(padL, y - 6, Math.min(1, it.value / 0.10) * (pw - 90), 12);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(it.value === 0 ? '0' : it.value > 0.01 ? it.value.toFixed(7) : it.value.toExponential(2), w - 9, y + 4);
    });
  }

  function syncDock() {
    if (state.subMode === 'strength') {
      ui.setDock(`
        <div class="dock-row">
          <span class="dock-tour-label">解离示意进度</span>
          <input type="range" id="abRngDissoc" min="0" max="1" step="0.02" value="${state.dissocT}" aria-label="解离示意进度">
          <span class="dock-val tabular" id="abValDissoc">${Math.round(state.dissocT * 100)}%</span>
        </div>
      `);
      $('abRngDissoc').addEventListener('input', (e) => {
        state.dissocT = Number(e.target.value);
        $('abValDissoc').textContent = Math.round(state.dissocT * 100) + '%';
        buildStrength3D();
      });
    } else if (state.subMode === 'titration') {
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-play" id="abBtnPlay">${state.playing ? '暂停' : '自动滴定'}</button>
          <input type="range" id="abRngVb" min="0" max="40" step="0.2" value="${state.vb}" aria-label="滴加 NaOH 体积">
          <span class="dock-val tabular" id="abValVb">${state.vb.toFixed(1)} mL</span>
        </div>
      `);
      $('abBtnPlay').addEventListener('click', togglePlay);
      $('abRngVb').addEventListener('input', (e) => {
        state.playing = false;
        $('abBtnPlay').textContent = '自动滴定';
        state.vb = Number(e.target.value);
        $('abValVb').textContent = state.vb.toFixed(1) + ' mL';
        updateState(true);
      });
    } else {
      ui.setDock('');
    }
  }

  function togglePlay() {
    if (state.subMode !== 'titration') return;
    if (state.vb >= 39.8) state.vb = 0;
    state.playing = !state.playing;
    const btn = $('abBtnPlay');
    if (btn) btn.textContent = state.playing ? '暂停' : '自动滴定';
  }

  function updateState(doRebuild) {
    for (const key of ['acid','ind','salt']) {
      const selected = {acid:state.acidId, ind:state.indicator, salt:state.saltId}[key];
      document.querySelectorAll('#panelMount [data-' + key + ']').forEach((b) => {
        b.classList.toggle('is-active', b.dataset[key] === selected);
        b.setAttribute('aria-pressed', String(b.dataset[key] === selected));
      });
    }
    document.querySelectorAll('#abSubTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.sub === state.subMode));
    $('abStrengthControls').hidden = state.subMode !== 'strength';
    $('abSolutionControls').hidden = state.subMode === 'strength';

    if (state.subMode === 'strength') {
      beaker = null;
      particleGroup = null;
      particles = [];
      const sc = Data.STRENGTH_CASES[state.caseId];
      $('abSelCase').value = state.caseId;
      $('abStrChartTitle').textContent = sc.chartTitle;
      ui.setHeader(sc.title, sc.subtitle);
      ui.setLegend(sc.legend);
      $('abEquation').textContent = sc.equation;
      $('abTeachMount').innerHTML = ui.renderTeachCard(sc);
      ui.renderBridgeButton('abBridgeMount', {
        label: '下一专题：歧化与归中氧化还原反应',
        topic: 'redox'
      });
      drawStrengthChart(sc);
      buildStrength3D();
      if (doRebuild) {
        const isWide = state.caseId === 'oxo_acids' || state.caseId === 'bases_compare';
        const baseR = isWide ? 12.0 : 10.6;
        const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
        const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.86)) : baseR;
        host.controller.setDefaultState(0.20, 1.38, radius, [0, 0, 0]);
        host.controller.animateTo(0.20, 1.38, radius, [0, 0, 0]);
      }
      return;
    }

    if (!beaker) {
      ensureBeaker();
      host.controller.setDefaultState(0.32, 1.18, 10.6, [0, -0.1, 0]);
      host.controller.animateTo(0.32, 1.18, 10.6, [0, -0.1, 0]);
    }

    const isTitration = state.subMode === 'titration';
    const isIonization = state.subMode === 'ionization';
    $('abAcidControls').hidden = state.subMode === 'hydrolysis';
    $('abMetric').textContent = isTitration ? '滴定状态' : isIonization ? '电离程度' : '溶液条件';
    $('abIndRow').hidden = !isTitration;
    $('abSaltControls').hidden = state.subMode !== 'hydrolysis';

    if (state.subMode === 'hydrolysis') {
      const salt = Data.SALTS[state.saltId];
      const labels = {NH4Cl:['NH₄⁺','Cl⁻','NH₃'], NaClO:['Na⁺','ClO⁻','HClO'], CH3COONa:['Na⁺','CH₃COO⁻','CH₃COOH']}[state.saltId];
      beaker.userData.setLiquid(3.1, 0xe0f2fe, 0.12);
      if (doRebuild) rebuildParticles({H:salt.counts.H, OH:salt.counts.OH, Na:salt.counts.cation, A:salt.counts.anion, HA:salt.counts.neutral}, 0.8);
      ui.setHeader(`${salt.formula} 水溶液水解平衡`, `${salt.nature} · pH ≈ ${salt.ph.toFixed(2)}`);
      ui.setLegend([
        { color: '#f43f5e', label: 'H₃O⁺' },
        { color: '#38bdf8', label: 'OH⁻' },
        { color: '#a855f7', label: labels[0] },
        { color: '#2dd4bf', label: labels[1] },
        { color: '#fbbf24', label: labels[2] }
      ]);
      $('abKvPH').textContent = salt.ph.toFixed(2);
      $('abKvColor').textContent = salt.nature;
      $('abKvExtra').textContent = '0.10 mol/L · 25 °C';
      $('abEquation').textContent = salt.equation;
      $('abTeachMount').innerHTML = ui.renderTeachCard(salt);
      ui.renderBridgeButton('abBridgeMount', {
        label: '安全辨析 · 为什么含氯消毒剂不能与酸性清洁剂混用？',
        topic: 'redox',
        options: { kind: 'comproportionation', reactionId: 'cl_comprop_84' }
      });
      $('abChartCurve').style.display = 'none';
      $('abScale').textContent = '浓度（mol/L）· 满格 0.10。极低浓度请读数值。三维粒子数经放大，仅示意种类。';
      drawSpeciesBars([
        { label:'H₃O⁺', value:salt.h, color:'#f43f5e' },
        { label:'OH⁻', value:salt.oh, color:'#38bdf8' },
        { label:labels[0], value:salt.cation, color:'#a855f7' },
        { label:labels[1], value:salt.anion, color:'#2dd4bf' },
        { label:labels[2], value:salt.product, color:'#fbbf24' }
      ]);
      return;
    }

    $('abChartCurve').style.display = 'block';
    const acid = Data.ACIDS[state.acidId];
    const vb = isIonization ? 0 : state.vb;
    const sol = Data.solveTitration(state.acidId, vb);
    const ind = Data.getIndicatorHex(state.indicator, sol.ph);
    const liquidH = 1.9 + (vb / 40) * 2.1;
    beaker.userData.setLiquid(liquidH, isIonization ? 0xe0f2fe : ind.hex, isIonization ? 0.12 : ind.opacity);

    $('abScale').textContent = '浓度（mol/L）· 满格 0.10。曲线竖线标出 NaOH 体积，三维粒子为放大示意。';
    const hCount = Math.min(18, Math.max(sol.ph < 7 ? 2 : 0, Math.round((sol.h / 0.1) * 18)));
    const ohCount = Math.min(18, Math.max(sol.ph > 7 ? 2 : 0, Math.round((sol.oh / 0.1) * 18)));
    const haCount = acid.isStrong ? 0 : Math.min(18, Math.round((sol.ha / 0.1) * 18));
    const aCount = Math.min(14, Math.max(1, Math.round((sol.aMinus / 0.1) * 14)));
    const naCount = Math.min(14, Math.round((sol.cNa / 0.1) * 14));
    if (doRebuild) rebuildParticles({ H: hCount, OH: ohCount, HA: haCount, A: aCount, Na: naCount }, -2.28 + liquidH);

    ui.setHeader(
      isIonization ? `${acid.formula} 溶液电离平衡` : `${acid.formula} 滴定曲线与微观离子`,
      `25 °C · 0.10 mol/L ${acid.formula} (20 mL)${isTitration ? ' + 0.10 mol/L NaOH' : ''} · pH = ${sol.ph.toFixed(2)}`
    );
    ui.setLegend([
      { color: '#f43f5e', label: 'H₃O⁺' },
      { color: '#38bdf8', label: 'OH⁻' },
      ...(acid.isStrong ? [] : [{color:'#fbbf24', label:`未电离 ${acid.formula}`}]),
      ...(isTitration ? [{color:'#a855f7', label:'Na⁺'}] : []),
      { color: '#2dd4bf', label: acid.anion }
    ]);
    $('abKvPH').textContent = sol.ph.toFixed(2);
    $('abKvColor').textContent = isIonization ? '无指示剂' : ind.label;
    $('abKvExtra').textContent = isIonization
      ? (acid.isStrong ? '电离度 ≈ 100%' : `电离度 ${(sol.aMinus / sol.cA0 * 100).toFixed(2)}%`)
      : (Math.abs(vb - 20) < 0.00001 ? '等当点' : (vb < 20 ? '酸过量区间' : '碱过量区间'));
    $('abEquation').textContent = isIonization
      ? (acid.isStrong ? `${acid.formula} + H₂O = H₃O⁺ + ${acid.anion}` : `${acid.formula} + H₂O ⇌ H₃O⁺ + ${acid.anion}`)
      : (acid.isStrong ? 'H₃O⁺ + OH⁻ → 2H₂O' : `${acid.formula} + OH⁻ → ${acid.anion} + H₂O`);
    $('abTeachMount').innerHTML = ui.renderTeachCard(acid);
    ui.renderBridgeButton('abBridgeMount', {
      label: '下一专题：歧化与归中氧化还原反应',
      topic: 'redox'
    });
    drawTitrationCurve(state.acidId, vb, sol.ph);
    drawSpeciesBars([
      { label: 'H₃O⁺', value: sol.h, color: '#f43f5e' },
      { label: 'OH⁻', value: sol.oh, color: '#38bdf8' },
      { label: acid.formula, value: sol.ha, color: '#fbbf24' },
      { label: acid.anion, value: sol.aMinus, color: '#2dd4bf' },
      { label: 'Na⁺', value: sol.cNa, color: '#a855f7' }
    ]);
  }

  ChemLab.Platform.registerModule({
    id: 'acidbase',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;
      if (options && options.subMode) state.subMode = options.subMode;
      if (options && options.caseId && Data.STRENGTH_CASES[options.caseId]) state.caseId = options.caseId;
      if (options && options.saltId && Data.SALTS[options.saltId]) state.saltId = options.saltId;

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#abSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.subMode = btn.dataset.sub;
          state.playing = false;
          syncDock();
          updateState(true);
        });
      });

      $('abSelCase').addEventListener('change', (e) => {
        state.caseId = e.target.value;
        updateState(true);
      });

      document.querySelectorAll('#abSegAcid button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.acidId = btn.dataset.acid;
          document.querySelectorAll('#abSegAcid button').forEach((b) => b.classList.toggle('is-active', b === btn));
          updateState(true);
        });
      });

      document.querySelectorAll('#abSegInd button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.indicator = btn.dataset.ind;
          document.querySelectorAll('#abSegInd button').forEach((b) => b.classList.toggle('is-active', b === btn));
          updateState(false);
        });
      });

      document.querySelectorAll('#abSegSalt button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.saltId = btn.dataset.salt;
          document.querySelectorAll('#abSegSalt button').forEach((b) => b.classList.toggle('is-active', b === btn));
          updateState(true);
        });
      });

      syncDock();
      updateState(true);
    },
    update(dt) {
      if (state.subMode === 'titration' && state.playing) {
        state.vb += dt * 4.5;
        if (state.vb >= 40) {
          state.vb = 40;
          state.playing = false;
          const btn = $('abBtnPlay');
          if (btn) btn.textContent = '重播滴定';
        }
        const rng = $('abRngVb'), val = $('abValVb');
        if (rng) rng.value = state.vb.toFixed(1);
        if (val) val.textContent = state.vb.toFixed(1) + ' mL';
        const bucket = `${Math.round(state.vb / 2)}`;
        const needRebuild = bucket !== lastParticleBucket;
        if (needRebuild) lastParticleBucket = bucket;
        updateState(needRebuild);
      }

      if (beaker && particles.length > 0) {
        const liquidTop = beaker.userData.meniscus ? beaker.userData.meniscus.position.y - 0.16 : 0.4;
        const maxR = 2.42;
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i], p = pt.mesh.position;
          p.x += pt.vx * dt; p.y += pt.vy * dt; p.z += pt.vz * dt;
          if (p.y < -2.05) { p.y = -2.05; pt.vy = Math.abs(pt.vy); }
          if (p.y > liquidTop) { p.y = liquidTop; pt.vy = -Math.abs(pt.vy); }
          const rr = Math.hypot(p.x, p.z);
          if (rr > maxR) {
            const s = maxR / rr;
            p.x *= s; p.z *= s; pt.vx *= -1; pt.vz *= -1;
          }
        }
      }
    },
    resize() {
      if (ui && ui.isPanelOpen()) updateState(false);
    },
    onSpace: togglePlay,
    unmount() {
      state.playing = false;
      particles = [];
      beaker = null;
      particleGroup = null;
    }
  });
})(window);
