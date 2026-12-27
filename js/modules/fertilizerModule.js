(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Charts = ChemLab.ChartUtils;
  const Data = ChemLab.FertilizerData;

  const { K, P, Ca, Fe } = ChemLab.Colors.ELEMENT_COLORS;
  const EXTRA_ELEMENTS = { K, P, Ca, Fe };

  const state = {
    subMode: 'organic',
    stageId: 'compost',
    synthId: 'N',
    impactId: 'balanced',
    prog: 0.42,
    playing: false,
    fertIntensity: 0.72
  };

  let host = null;
  let ui = null;
  let simTime = 0;
  let animCtx = null;

  const $ = (id) => document.getElementById(id);

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
  }

  function createFertAtom(symbol, pos, scale, labelText) {
    const THREE = global.THREE;
    const extra = EXTRA_ELEMENTS[symbol];
    if (!extra) {
      return Core.createElementAtom(symbol, pos, scale || 1.0, labelText);
    }
    const s = scale || 1.0;
    const g = new THREE.Group();
    const p = pos && pos.isVector3 ? pos : new THREE.Vector3(pos[0], pos[1], pos[2]);
    g.add(Core.createAtomSphere(new THREE.Vector3(0, 0, 0), extra.radius * s, extra.color, extra.emissive));
    if (labelText) {
      const sp = Core.createTextSprite(labelText, {
        fontSize: 28,
        color: '#f8fafc',
        weight: 700,
        scale: 0.33 * s
      });
      sp.position.set(0, 0, 0);
      g.add(sp);
    }
    g.position.copy(p);
    return g;
  }

  function makeTag(text, color, border, y, x, z, scale) {
    const sp = Core.createTextSprite(text, {
      fontSize: 25,
      color: color || '#e2e8f0',
      bg: 'rgba(15, 23, 42, 0.84)',
      border: border || 'rgba(148, 163, 184, 0.36)',
      scale: scale || 0.29
    });
    sp.position.set(x || 0, y || 0, z || 0);
    return sp;
  }

  function buildTrigonalPlanarIon(centerSym, centerLbl, bondCol, scaleAll, showPi) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const r = 1.25 * s;
    g.add(createFertAtom(centerSym, V(0, 0, 0), 1.08 * s, centerLbl));
    const dirs = [];
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 2;
      const p = V(Math.cos(a) * r, Math.sin(a) * r, 0);
      dirs.push(p.clone().normalize());
      g.add(createFertAtom('O', p, 0.96 * s, 'O'));
      g.add(Core.createBondCylinder(V(0, 0, 0), p, 0.068 * s, bondCol || 0x94a3b8, 1));
    }
    if (state.subMode !== 'synthetic' || state.synthId !== 'NPK') g.add(Core.createAngleArc(dirs[0], dirs[1], 0.72 * s, '120°', 0xfde047));
    if (showPi) {
      [-0.38 * s, 0.38 * s].forEach((zz) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.95 * s, 0.09 * s, 12, 40),
          Core.createIsoMaterial(0x2dd4bf, 0.28)
        );
        ring.position.z = zz;
        g.add(ring);
      });
    }
    return g;
  }

  function buildTetrahedralIon(centerSym, centerLbl, outerSym, outerLbl, bondCol, scaleAll, addHCount) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const d = 1.22 * s;
    const dirs = [
      V(1, 1, 1).normalize(),
      V(1, -1, -1).normalize(),
      V(-1, 1, -1).normalize(),
      V(-1, -1, 1).normalize()
    ];
    g.add(createFertAtom(centerSym, V(0, 0, 0), 1.12 * s, centerLbl));
    dirs.forEach((u, i) => {
      const p = u.clone().multiplyScalar(d);
      g.add(createFertAtom(outerSym, p, (outerSym === 'H' ? 0.78 : 0.94) * s, outerLbl));
      const order = 1; // connectivity only
      g.add(Core.createBondCylinder(V(0, 0, 0), p, 0.068 * s, bondCol || 0x94a3b8, order));
      if (addHCount && i >= 4 - addHCount) {
        const hp = p.clone().addScaledVector(u, 0.26 * s).addScaledVector(V(0,1,0).cross(u).normalize(), 0.72*s);
        g.add(createFertAtom('H', hp, 0.68 * s, 'H'));
        g.add(Core.createBondCylinder(p, hp, 0.052 * s, 0xe2e8f0, 1));
      }
    });
    if (state.subMode !== 'synthetic' || state.synthId !== 'NPK') g.add(Core.createAngleArc(dirs[0], dirs[1], 0.64 * s, '≈109.5°', 0xfde047));
    return g;
  }

  function buildUreaMolecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const cP = V(0, 0.15 * s, 0);
    const oP = V(0, 1.38 * s, 0);
    const nL = V(-1.22 * s, (0.15 - 1.22/Math.sqrt(3)) * s, 0);
    const nR = V(1.22 * s, (0.15 - 1.22/Math.sqrt(3)) * s, 0);
    g.add(createFertAtom('C', cP, 1.05 * s, 'C'));
    g.add(createFertAtom('O', oP, 0.98 * s, 'O'));
    g.add(createFertAtom('N', nL, 1.02 * s, 'N'));
    g.add(createFertAtom('N', nR, 1.02 * s, 'N'));
    g.add(Core.createBondCylinder(cP, oP, 0.065 * s, 0xf87171, 2));
    g.add(Core.createBondCylinder(cP, nL, 0.072 * s, 0x94a3b8, 1));
    g.add(Core.createBondCylinder(cP, nR, 0.072 * s, 0x94a3b8, 1));

    const hs = [nL,nR].flatMap(n => [-1,1].map(sign => {
      const nh = cP.clone().sub(n).normalize().applyAxisAngle(V(0,0,1),sign*2*Math.PI/3);
      return [n,n.clone().addScaledVector(nh,0.92*s)];
    }));
    hs.forEach(([np, hp]) => {
      g.add(createFertAtom('H', hp, 0.72 * s, 'H'));
      g.add(Core.createBondCylinder(np, hp, 0.052 * s, 0xe2e8f0, 1));
    });
    g.add(Core.createAngleArc(oP.clone().sub(cP), nR.clone().sub(cP), 0.65 * s, '120°', 0xfde047).translateY(0.15 * s));
    return g;
  }

  function buildAmmoniaMolecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const nP = V(0, 0.28 * s, 0);
    g.add(createFertAtom('N', nP, 1.05 * s, 'N'));
    const hDirs = [];
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const hp = V(Math.cos(a) * 0.92 * s, nP.y - Core.pyramidDrop(0.92 * s), Math.sin(a) * 0.92 * s);
      hDirs.push(hp.clone().sub(nP));
      g.add(createFertAtom('H', hp, 0.72 * s, 'H'));
      g.add(Core.createBondCylinder(nP, hp, 0.055 * s, 0xe2e8f0, 1));
    }
    g.add(Core.createLonePairLobe(nP, V(0, 1, 0), 0.85 * s, 0xfbbf24));
    return g;
  }

  function buildWaterMolecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const oP = V(0, 0, 0);
    const ang = (104.5 * Math.PI) / 360;
    const h1 = V(-0.82 * s * Math.sin(ang), -0.82 * s * Math.cos(ang), 0);
    const h2 = V(0.82 * s * Math.sin(ang), -0.82 * s * Math.cos(ang), 0);
    g.add(createFertAtom('O', oP, 0.78 * s, 'O'));
    g.add(createFertAtom('H', h1, 0.56 * s, ''));
    g.add(createFertAtom('H', h2, 0.56 * s, ''));
    g.add(Core.createBondCylinder(oP, h1, 0.042 * s, 0xe2e8f0, 1));
    g.add(Core.createBondCylinder(oP, h2, 0.042 * s, 0xe2e8f0, 1));
    return g;
  }

  function buildCO2Molecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const cP = V(0, 0, 0), o1 = V(-1.1 * s, 0, 0), o2 = V(1.1 * s, 0, 0);
    g.add(createFertAtom('C', cP, 0.92 * s, 'C'));
    g.add(createFertAtom('O', o1, 0.88 * s, 'O'));
    g.add(createFertAtom('O', o2, 0.88 * s, 'O'));
    g.add(Core.createBondCylinder(cP, o1, 0.055 * s, 0xf87171, 2));
    g.add(Core.createBondCylinder(cP, o2, 0.055 * s, 0xf87171, 2));
    return g;
  }

  function buildN2Molecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const n1 = V(-0.56 * s, 0, 0), n2 = V(0.56 * s, 0, 0);
    g.add(createFertAtom('N', n1, 0.98 * s, 'N'));
    g.add(createFertAtom('N', n2, 0.98 * s, 'N'));
    g.add(Core.createBondCylinder(n1, n2, 0.055 * s, 0x38bdf8, 3));
    return g;
  }

  function buildH2Molecule(scaleAll) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const s = scaleAll || 1.0;
    const h1 = V(-0.34 * s, 0, 0), h2 = V(0.34 * s, 0, 0);
    g.add(createFertAtom('H', h1, 0.72 * s, 'H'));
    g.add(createFertAtom('H', h2, 0.72 * s, 'H'));
    g.add(Core.createBondCylinder(h1, h2, 0.048 * s, 0xe2e8f0, 1));
    return g;
  }

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="ftSubTabs">
          <button type="button" data-sub="organic" class="is-active">农耕与矿肥</button>
          <button type="button" data-sub="synthetic">合成氮磷钾</button>
          <button type="button" data-sub="impact">人口与平衡</button>
        </div>

        <div id="ftOrgCtrl" style="margin-top:12px;">
          <div class="segmented" id="ftStageTabs">
            <button type="button" data-stage="compost" class="is-active">农家有机肥</button>
            <button type="button" data-stage="ash">草木灰钾肥</button>
            <button type="button" data-stage="guano_nitrate">鸟粪与硝石</button>
          </div>
        </div>

        <div id="ftSynCtrl" hidden style="margin-top:12px;">
          <div class="segmented" id="ftSynthTabs">
            <button type="button" data-synth="N" class="is-active">氮肥 N</button>
            <button type="button" data-synth="P">磷肥 P</button>
            <button type="button" data-synth="K">钾肥 K</button>
            <button type="button" data-synth="NPK">复合控释</button>
          </div>
        </div>

        <div id="ftImpCtrl" hidden style="margin-top:12px;">
          <div class="segmented" id="ftImpactTabs">
            <button type="button" data-imp="balanced" class="is-active">均衡</button>
            <button type="button" data-imp="low_N">缺氮</button>
            <button type="button" data-imp="low_P">缺磷</button>
            <button type="button" data-imp="excess">过量警示</button>
          </div>
        </div>
      </div>

      <div class="panel-section">
        <h2 id="ftChartTitle">人类肥料史与单产演进</h2>
        <canvas class="chart-canvas" id="ftChart2D" height="192"></canvas>
      </div>

      <div class="panel-section">
        <h2 id="ftInfoTitle">结构与历史特征</h2>
        <div class="kv-list" id="ftKvList"></div>
        <div class="equation-box math-font" id="ftEquation"></div>
        <div id="ftTeachMount"></div>
        <div id="ftBridgeMount"></div>
      </div>
    `;
  }

  /* ==================== 3D 场景构建 ==================== */

  function buildOrganicScene() {
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    animCtx = null;

    if (state.stageId === 'compost') {
      const ureaGroup = buildUreaMolecule(1.05);
      ureaGroup.position.set(0, 0.25, 0);
      root.add(ureaGroup);

      const w1 = buildWaterMolecule(0.85);
      w1.position.set(-2.95, 0.35, 0.4);
      const w2 = buildWaterMolecule(0.85);
      w2.position.set(2.95, 0.35, -0.4);
      root.add(w1, w2);

      // 脲酶催化光环
      const enzymeRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.055, 14, 60),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.45 })
      );
      enzymeRing.rotation.x = Math.PI / 2;
      enzymeRing.position.y = -0.85;
      root.add(enzymeRing);

      // 矿化产物：2 NH4+ + CO3^2-
      const nh4A = buildTetrahedralIon('N', 'NH₄⁺', 'H', 'H', 0x38bdf8, 0.85, 0);
      const nh4B = buildTetrahedralIon('N', 'NH₄⁺', 'H', 'H', 0x38bdf8, 0.85, 0);
      const co3 = buildTrigonalPlanarIon('C', 'CO₃²⁻', 0x94a3b8, 0.92, true);
      nh4A.position.set(-2.45, 0.2, 0.2);
      nh4B.position.set(2.45, 0.2, -0.2);
      co3.position.set(0, 0.2, 0);
      root.add(nh4A, nh4B, co3);

      const lblBefore = makeTag('CO(NH₂)₂ + 2H₂O · 尿素与水分子', '#e0f2fe', 'rgba(56,189,248,0.42)', -2.1, 0, 0, 0.28);
      const lblAfter = makeTag('2NH₄⁺（可吸收）+ CO₃²⁻ · 土壤脲酶矿化', '#99f6e4', 'rgba(45,212,191,0.48)', -2.1, 0, 0, 0.28);
      root.add(lblBefore, lblAfter);

      animCtx = { type: 'compost', ureaGroup, w1, w2, enzymeRing, nh4A, nh4B, co3, lblBefore, lblAfter };
    } else if (state.stageId === 'ash') {
      const co3 = buildTrigonalPlanarIon('C', 'CO₃²⁻', 0x94a3b8, 1.12, true);
      root.add(co3);

      const kL = createFertAtom('K', V(-2.45, -0.2, 0), 1.15, 'K⁺');
      const kR = createFertAtom('K', V(2.45, -0.2, 0), 1.15, 'K⁺');
      root.add(kL, kR);
      const bondL = Core.createBondCylinder(V(-1.18, -0.2, 0), V(-2.1, -0.2, 0), 0.055, 0xa855f7, 'dashed');
      const bondR = Core.createBondCylinder(V(1.18, -0.2, 0), V(2.1, -0.2, 0), 0.055, 0xa855f7, 'dashed');
      root.add(bondL, bondR);

      // 混施 NH4+ 时释放 NH3 气泡
      const nh3Group = new THREE.Group();
      const nh3Mols = [];
      for (let i = 0; i < 4; i++) {
        const m = buildAmmoniaMolecule(0.62);
        const bx = (i - 1.5) * 1.15;
        m.position.set(bx, -0.4 + i * 0.2, (i % 2 === 0 ? 0.45 : -0.45));
        nh3Group.add(m);
        nh3Mols.push({ mesh: m, bx, phase: i * 1.3 });
      }
      root.add(nh3Group);

      const lblBase = makeTag('K₂CO₃ · 水解呈碱性（CO₃²⁻ + H₂O ⇌ HCO₃⁻ + OH⁻）', '#e9d5ff', 'rgba(168,85,247,0.45)', -2.15, 0, 0, 0.27);
      const lblWarn = makeTag('混施铵盐警示：OH⁻ + NH₄⁺ → NH₃↑ 氮素挥发!', '#fda4af', 'rgba(244,63,94,0.52)', 2.15, 0, 0, 0.27);
      root.add(lblBase, lblWarn);

      animCtx = { type: 'ash', co3, kL, kR, nh3Group, nh3Mols, lblWarn };
    } else {
      // guano_nitrate: 智利硝石 NaNO3 与磷矿石 PO4^3-
      const leftG = new THREE.Group();
      leftG.position.set(-2.65, 0.1, 0);
      const no3 = buildTrigonalPlanarIon('N', 'NO₃⁻', 0x3b82f6, 1.0, true);
      const naIon = createFertAtom('Na', V(1.65, -0.65, 0.3), 1.05, 'Na⁺');
      leftG.add(no3, naIon, Core.createBondCylinder(V(0.85, -0.35, 0), V(1.38, -0.55, 0.2), 0.055, 0xa855f7, 'dashed'));
      leftG.add(makeTag('智利硝石 NaNO₃ · 离域 π 键', '#bae6fd', 'rgba(56,189,248,0.45)', -2.0, 0.2, 0, 0.27));
      root.add(leftG);

      const rightG = new THREE.Group();
      rightG.position.set(2.55, 0.1, 0);
      const po4 = buildTetrahedralIon('P', 'PO₄³⁻', 'O', 'O', 0xf97316, 1.04, 0);
      rightG.add(po4);
      rightG.add(makeTag('鸟粪/磷矿核心 PO₄³⁻ · 正四面体', '#fed7aa', 'rgba(249,115,22,0.45)', -2.0, 0, 0, 0.27));
      root.add(rightG);

      animCtx = { type: 'guano', leftG, rightG };
    }

    return root;
  }

  function buildSyntheticScene() {
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    animCtx = null;

    if (state.synthId === 'N') {
      // 铁触媒底座阵列
      const catGroup = new THREE.Group();
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          catGroup.add(createFertAtom('Fe', V(ix * 0.92, -1.65, iz * 0.85), 0.82, ''));
        }
      }
      catGroup.add(makeTag('Fe 铁触媒活性表面（吸附降低活化能）', '#cbd5e1', 'rgba(148,163,184,0.35)', -2.35, 0, 0, 0.26));
      root.add(catGroup);

      const n2 = buildN2Molecule(1.1);
      const h2s = [buildH2Molecule(0.95), buildH2Molecule(0.95), buildH2Molecule(0.95)];
      const nh3A = buildAmmoniaMolecule(0.92);
      const nh3B = buildAmmoniaMolecule(0.92);
      const co2 = buildCO2Molecule(0.92);
      const urea = buildUreaMolecule(1.12);
      const h2o = buildWaterMolecule(0.85);

      root.add(n2, ...h2s, nh3A, nh3B, co2, urea, h2o);

      const lbl1 = makeTag('阶段 1：极稳 N≡N (946 kJ/mol) + 3H₂', '#7dd3fc', 'rgba(56,189,248,0.42)', 2.15, 0, 0, 0.27);
      const lbl2 = makeTag('阶段 2：哈伯-博施法生成 2NH₃（三角锥 107°）', '#fde68a', 'rgba(250,204,21,0.45)', 2.15, 0, 0, 0.27);
      const lbl3 = makeTag('阶段 3：与 CO₂ 缩合生成尿素 CO(NH₂)₂（46.7% N）', '#99f6e4', 'rgba(45,212,191,0.48)', 2.15, 0, 0, 0.27);
      root.add(lbl1, lbl2, lbl3);

      animCtx = { type: 'synth_N', n2, h2s, nh3A, nh3B, co2, urea, h2o, lbl1, lbl2, lbl3 };
    } else if (state.synthId === 'P') {
      // 难溶 Ca3(PO4)2 -> 水溶 H2PO4^-
      const pIon = buildTetrahedralIon('P', 'P', 'O', 'O', 0xf97316, 1.15, 0);
      pIon.position.set(0, 0.15, 0);
      root.add(pIon);

      const ca1 = createFertAtom('Ca', V(-2.35, 0.55, 0.25), 1.05, 'Ca²⁺');
      const ca2 = createFertAtom('Ca', V(2.35, 0.55, -0.25), 1.05, 'Ca²⁺');
      root.add(ca1, ca2);

      // Keep each proton and its destination in the same rotating local frame.
      const protons = [V(-1,1,-1),V(1,1,1)].map(u => {
        u.normalize();
        const oxygen = u.clone().multiplyScalar(1.22*1.15);
        const end = oxygen.clone().addScaledVector(u,.3).addScaledVector(V(0,1,0).cross(u).normalize(),.83);
        const start = end.clone().addScaledVector(u,1.26);
        const free = createFertAtom('H', start, .78,'H⁺');
        const bound = createFertAtom('H', end, .78,'H');
        const bond = Core.createBondCylinder(oxygen,end,.056,0xe2e8f0,1);
        pIon.add(free,bound,bond);
        return {free,bound,bond,start,end};
      });
      const lblLow = makeTag('磷酸钙局部 · 钙离子仅示邻近关系', '#fed7aa','rgba(249,115,22,0.45)',-2.1,0,0,.27);
      const lblHigh = makeTag('H₂PO₄⁻ · 两个氧各结合一个质子', '#bbf7d0','rgba(34,197,94,0.45)',-2.1,0,0,.27);
      root.add(lblLow,lblHigh);
      animCtx = {type:'synth_P',pIon,ca1,ca2,protons,lblLow,lblHigh};
    } else if (state.synthId === 'K') {
      // 3x3x3 KCl 离子晶格，外层离子可随滑块水合分离
      const lattice = [];
      const spacing = 1.08;
      for (let ix = -1; ix <= 1; ix++) {
        for (let iy = -1; iy <= 1; iy++) {
          for (let iz = -1; iz <= 1; iz++) {
            const isK = (Math.abs(ix + iy + iz) % 2) === 0;
            const sym = isK ? 'K' : 'Cl';
            const lbl = (ix === 0 && iy === 0 && iz === 0) ? (isK ? 'K⁺' : 'Cl⁻') : '';
            const atom = createFertAtom(sym, V(ix * spacing, iy * spacing, iz * spacing), 0.78, lbl);
            const dir = V(ix, iy, iz);
            const shellDist = dir.length();
            root.add(atom);
            lattice.push({
              atom,
              isK,
              base: V(ix * spacing, iy * spacing, iz * spacing),
              dir: shellDist > 0.01 ? dir.clone().normalize() : V(0, 0, 0),
              shellDist
            });
          }
        }
      }

      // 突出展示一个被 4 个水分子定向包裹的 K+
      const hydGroup = new THREE.Group();
      const kCore = createFertAtom('K', V(0, 0, 0), 1.08, 'K⁺');
      hydGroup.add(kCore);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const w = buildWaterMolecule(0.72);
        w.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0);
        // O 端朝向中心 K+
        w.rotation.z = a + Math.PI / 2;
        hydGroup.add(w);
        hydGroup.add(Core.createBondCylinder(V(0, 0, 0), V(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0), 0.04, 0x38bdf8, 'dashed'));
      }
      hydGroup.position.set(3.95, 0.25, 0);
      root.add(hydGroup);

      const lblLat = makeTag('KCl 晶格片段（边界未分摊）', '#e9d5ff', 'rgba(168,85,247,0.45)', -2.2, -0.55, 0, 0.27);
      const lblHyd = makeTag('水合 K⁺ · 只画部分水分子', '#bae6fd', 'rgba(56,189,248,0.45)', -2.2, 3.65, 0, 0.25);
      root.add(lblLat, lblHyd);

      animCtx = { type: 'synth_K', lattice, hydGroup, lblHyd };
    } else {
      // NPK 复合肥与高分子缓控释微胶囊
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(2.05, 36, 26),
        Core.createIsoMaterial(0x2dd4bf, 0.22)
      );
      const wire = new THREE.Mesh(
        new THREE.SphereGeometry(2.08, 18, 12),
        new THREE.MeshBasicMaterial({ color: 0x5eead4, wireframe: true, transparent: true, opacity: 0.14 })
      );
      root.add(shell, wire);

      const ions = [];
      const specs = [
        { builder: () => buildTetrahedralIon('N', 'NH₄⁺', 'H', '', 0x38bdf8, 0.56, 0), dir: V(1, 0.55, 0.35) },
        { builder: () => buildTrigonalPlanarIon('N', 'NO₃⁻', 0x3b82f6, 0.58, false), dir: V(-1, 0.5, 0.25) },
        { builder: () => buildTetrahedralIon('P', 'H₂PO₄⁻', 'O', '', 0xf97316, 0.56, 2), dir: V(0.58, -0.52, 0.62) },
        { builder: () => createFertAtom('K', V(0, 0, 0), 0.92, 'K⁺'), dir: V(-0.68, -0.45, -0.58) },
        { builder: () => buildTrigonalPlanarIon('N', 'NO₃⁻', 0x3b82f6, 0.5, false), dir: V(0.75, 0.15, -0.8) },
        { builder: () => buildTetrahedralIon('N', 'NH₄⁺', 'H', '', 0x38bdf8, 0.52, 0), dir: V(-0.15, 0.95, -0.5) }
      ];
      specs.forEach((sp, i) => {
        const obj = sp.builder();
        // Keep the names readable as ions rotate. Geometry is shown separately in N/P lessons.
        obj.traverse(child => {
          if (child.isSprite && /°/.test(child.userData.label || '')) child.visible = false;
        });
        root.add(obj);
        ions.push({ obj, dir: sp.dir.clone().normalize(), phase: i * 1.1 });
      });

      root.add(makeTag('包膜调节养分释放 · 粒子数量仅示意', '#99f6e4', 'rgba(45,212,191,0.45)', -2.65, 0, 0, 0.27));
      animCtx = { type: 'synth_NPK', shell, wire, ions };
    }

    return root;
  }

  function buildImpactScene() {
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const preset = Data.IMPACT_PRESETS[state.impactId] || Data.IMPACT_PRESETS.balanced;

    // 底部水土圆盘（若过量施肥呈现富营养化藻华）
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.35, 0.34, 48),
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.92, metalness: 0.05 })
    );
    soil.position.y = -1.65;
    root.add(soil);

    const waterRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.38, 0.08, 12, 60),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 })
    );
    waterRim.rotation.x = Math.PI / 2;
    waterRim.position.y = -1.52;
    root.add(waterRim);

    // 3D 作物主体（茎 + 6 片对称叶 + 顶部麦穗/果实）
    const plantGroup = new THREE.Group();
    plantGroup.position.y = -1.48;
    const stemMat = new THREE.MeshStandardMaterial({
      color: preset.leafColor,
      emissive: preset.leafEmissive,
      emissiveIntensity: 0.24,
      roughness: 0.45
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.1, 16), stemMat);
    stem.position.y = 1.55;
    plantGroup.add(stem);

    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const tier = Math.floor(i / 2);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), stemMat);
      leaf.scale.set(1.55, 0.18, 0.58);
      leaf.position.set(side * 0.68, 0.78 + tier * 0.78, (i % 3 - 1) * 0.14);
      leaf.rotation.z = side * (0.36 - tier * 0.06);
      leaf.rotation.y = (i * 0.5) - 0.8;
      plantGroup.add(leaf);
    }

    const grainMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.3,
      roughness: 0.3
    });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const gMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), grainMat);
      gMesh.position.set(Math.cos(a) * 0.16, 3.15 + (i % 2) * 0.18, Math.sin(a) * 0.16);
      plantGroup.add(gMesh);
    }
    plantGroup.scale.setScalar(preset.plantScale);
    root.add(plantGroup);

    // N / P / K 养分供给柱（直观展示木桶定律短板）
    const pillars = [
      { label: 'N', val: preset.nLevel, x: -2.45, color: 0x38bdf8, ion: 'NH₄⁺' },
      { label: 'P', val: preset.pLevel, x: 2.45, z: 0.3, color: 0xf97316, ion: 'H₂PO₄⁻' },
      { label: 'K', val: preset.kLevel, x: 0.0, z: -2.25, color: 0xa855f7, ion: 'K⁺' }
    ];
    const npkRings = [];
    pillars.forEach((p) => {
      const h = 0.4 + p.val * 2.1;
      const z = p.z || 0.35;
      const colMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, h, 20),
        Core.createIsoMaterial(p.color, 0.56)
      );
      colMesh.position.set(p.x, -1.48 + h / 2, z);
      root.add(colMesh);

      const tag = makeTag(`${p.label} · ${p.ion} (${Math.round(p.val * 100)}%)`, '#f8fafc', 'rgba(148,163,184,0.38)', -1.48 + h + 0.45, p.x, z, 0.24);
      root.add(tag);

      const orb = createFertAtom(p.label === 'N' ? 'N' : (p.label === 'P' ? 'P' : 'K'), V(p.x, -1.48 + h + 0.15, z), 0.72, '');
      root.add(orb);
      npkRings.push({ orb, baseY: -1.48 + h + 0.15, phase: p.x });
    });

    // 过量施肥：底部水体浮现蓝藻富营养化绿雾粒子
    const algae = [];
    if (preset.algaeAlpha > 0.05) {
      const aMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: preset.algaeAlpha * 0.72, depthWrite: false });
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 * 2;
        const rr = 2.6 + (i % 5) * 0.25;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 3) * 0.04, 10, 8), aMat);
        m.position.set(Math.cos(ang) * rr, -1.42 + (i % 3) * 0.08, Math.sin(ang) * rr);
        root.add(m);
        algae.push({ m, ang, rr, speed: 0.28 + (i % 4) * 0.06, phase: i * 0.7 });
      }
      root.add(makeTag('藻华暴发：过量 N/P 淋失入水体', '#86efac', 'rgba(34,197,94,0.52)', -2.35, 0, 0, 0.27));
    } else {
      root.add(makeTag(preset.statusLabel, '#e2e8f0', 'rgba(148,163,184,0.36)', -2.35, 0, 0, 0.26));
    }

    animCtx = { type: 'impact', plantGroup, npkRings, algae };
    return root;
  }

  /* ==================== 帧动画更新 ==================== */

  function updateOrganicFrame(tSec) {
    if (!animCtx) return;
    const p = smooth(state.prog);

    if (animCtx.type === 'compost') {
      animCtx.ureaGroup.scale.setScalar(Math.max(0.001, 1 - p * 0.95));
      animCtx.ureaGroup.position.y = 0.25 + p * 0.65;
      animCtx.ureaGroup.visible = p < 0.94;
      animCtx.w1.position.x = lerp(-2.95, -0.85, p);
      animCtx.w2.position.x = lerp(2.95, 0.85, p);
      animCtx.w1.visible = p < 0.88;
      animCtx.w2.visible = p < 0.88;
      animCtx.enzymeRing.rotation.z = tSec * 0.45;
      animCtx.enzymeRing.scale.setScalar(1 + Math.sin(tSec * 2.2) * 0.04);

      const outS = Math.max(0.001, p);
      animCtx.nh4A.visible = p > 0.06;
      animCtx.nh4B.visible = p > 0.06;
      animCtx.co3.visible = p > 0.06;
      animCtx.nh4A.scale.setScalar(outS);
      animCtx.nh4B.scale.setScalar(outS);
      animCtx.co3.scale.setScalar(outS);
      animCtx.nh4A.position.x = lerp(-0.9, -2.55, p);
      animCtx.nh4B.position.x = lerp(0.9, 2.55, p);
      animCtx.nh4A.rotation.y = tSec * 0.45;
      animCtx.nh4B.rotation.y = -tSec * 0.45;
      animCtx.co3.rotation.y = Math.sin(tSec * 0.6) * 0.35;

      animCtx.lblBefore.visible = p < 0.5;
      animCtx.lblAfter.visible = p >= 0.5;
    } else if (animCtx.type === 'ash') {
      animCtx.co3.rotation.y = Math.sin(tSec * 0.5) * 0.25;
      animCtx.kL.position.x = lerp(-2.45, -3.15, p);
      animCtx.kR.position.x = lerp(2.45, 3.15, p);
      const showGas = p > 0.22;
      animCtx.nh3Group.visible = showGas;
      animCtx.lblWarn.visible = showGas;
      if (showGas) {
        animCtx.nh3Mols.forEach((item) => {
          const rise = ((tSec * 0.55 + item.phase) % 2.4);
          item.mesh.position.y = -0.3 + rise * p * 1.15;
          item.mesh.position.x = item.bx + Math.sin(tSec * 1.6 + item.phase) * 0.16;
          item.mesh.rotation.y = tSec * 0.8 + item.phase;
        });
      }
    } else if (animCtx.type === 'guano') {
      animCtx.leftG.rotation.y = Math.sin(tSec * 0.55) * 0.28 * (0.4 + p);
      animCtx.rightG.rotation.y = tSec * (0.28 + p * 0.35);
    }
  }

  function updateSyntheticFrame(tSec) {
    if (!animCtx) return;
    const raw = clamp01(state.prog);

    if (animCtx.type === 'synth_N') {
      const s1 = raw < 0.5;
      const tA = smooth(raw / 0.45);
      const tB = smooth((raw - 0.50) / 0.48);

      animCtx.n2.visible = raw < 0.52;
      animCtx.n2.position.set(0, lerp(1.15, -0.55, tA), 0);
      animCtx.n2.scale.setScalar(Math.max(0.001, 1 - Math.max(0, (raw - 0.35) / 0.17)));

      animCtx.h2s.forEach((h, i) => {
        h.visible = raw < 0.50;
        const bx = (i - 1) * 1.65;
        h.position.set(bx * (1 - tA * 0.45), lerp(0.55 + (i % 2) * 0.4, -0.85, tA), (i - 1) * 0.45);
        h.rotation.z = tSec * 0.6 + i;
      });

      const showNH3 = raw > 0.28 && raw < 0.88;
      animCtx.nh3A.visible = showNH3;
      animCtx.nh3B.visible = showNH3;
      if (showNH3) {
        const sNH = raw < 0.52 ? smooth((raw - 0.28) / 0.22) : Math.max(0.001, 1 - smooth((raw - 0.62) / 0.24));
        animCtx.nh3A.scale.setScalar(sNH);
        animCtx.nh3B.scale.setScalar(sNH);
        animCtx.nh3A.position.set(lerp(-1.6, -1.05, tB), 0.15 + Math.sin(tSec * 1.2) * 0.08, 0.1);
        animCtx.nh3B.position.set(lerp(1.6, 1.05, tB), 0.15 + Math.cos(tSec * 1.2) * 0.08, -0.1);
      }

      animCtx.co2.visible = raw > 0.46 && raw < 0.82;
      animCtx.co2.position.set(0, lerp(1.55, 0.35, tB), 0);
      animCtx.co2.scale.setScalar(raw > 0.66 ? Math.max(0.001, 1 - (raw - 0.66) / 0.16) : 1);

      const showUrea = raw > 0.62;
      animCtx.urea.visible = showUrea;
      animCtx.h2o.visible = showUrea;
      if (showUrea) {
        const su = smooth((raw - 0.62) / 0.34);
        animCtx.urea.scale.setScalar(Math.max(0.001, su));
        animCtx.urea.position.set(-0.35, 0.35, 0);
        animCtx.urea.rotation.y = Math.sin(tSec * 0.45) * 0.25;
        animCtx.h2o.scale.setScalar(Math.max(0.001, su));
        animCtx.h2o.position.set(2.65, 0.45, 0.3);
      }

      animCtx.lbl1.visible = s1 && raw < 0.3;
      animCtx.lbl2.visible = raw >= 0.3 && raw < 0.68;
      animCtx.lbl3.visible = raw >= 0.68;
    } else if (animCtx.type === 'synth_P') {
      const p = smooth(raw);
      animCtx.pIon.rotation.y = tSec * 0.28;
      animCtx.ca1.position.x = lerp(-2.05, -3.35, p);
      animCtx.ca2.position.x = lerp(2.05, 3.35, p);
      animCtx.protons.forEach(({free,bound,bond,start,end}) => {
        free.position.copy(start).lerp(end,Math.min(1,p/.82));
        free.visible = p < .82;
        bound.visible = bond.visible = !free.visible;
      });
      animCtx.ca1.visible = animCtx.ca2.visible = p < .82;
      animCtx.lblLow.visible = p < .82;
      animCtx.lblHigh.visible = p >= .82;
    } else if (animCtx.type === 'synth_K') {
      const p = smooth(raw);
      animCtx.lattice.forEach((item) => {

        const spread = p * 0.54 * item.shellDist;
        item.atom.position.copy(item.base).addScaledVector(item.dir, spread);
        item.atom.position.x -= 0.72;
      });
      animCtx.hydGroup.position.x = lerp(4.05, 3.65, p);
      animCtx.hydGroup.rotation.z = tSec * 0.35;
      animCtx.hydGroup.scale.setScalar(0.62 + p * 0.42);
    } else if (animCtx.type === 'synth_NPK') {
      const p = smooth(raw);
      animCtx.wire.rotation.y = tSec * 0.18;
      animCtx.shell.material.opacity = 0.28 - p * 0.10;
      animCtx.ions.forEach((item) => {
        const dist = 0.65 + p * 1.92 + Math.sin(tSec * 1.4 + item.phase) * 0.10;
        item.obj.position.copy(item.dir).multiplyScalar(dist);
        item.obj.rotation.y = tSec * 0.45 + item.phase;
      });
    }
  }

  function updateImpactFrame(tSec) {
    if (!animCtx || animCtx.type !== 'impact') return;
    const preset = Data.IMPACT_PRESETS[state.impactId] || Data.IMPACT_PRESETS.balanced;
    const scaleBoost = 0.8 + clamp01(state.fertIntensity) * 0.32;
    animCtx.plantGroup.scale.setScalar(preset.plantScale * scaleBoost);
    animCtx.plantGroup.rotation.y = Math.sin(tSec * 0.45) * 0.14;
    animCtx.npkRings.forEach((r) => {
      r.orb.position.y = r.baseY + Math.sin(tSec * 1.8 + r.phase) * 0.1;
    });
    animCtx.algae.forEach((a) => {
      const ang = a.ang + tSec * a.speed * 0.3;
      a.m.position.x = Math.cos(ang) * a.rr;
      a.m.position.z = Math.sin(ang) * a.rr;
      a.m.position.y = -1.42 + Math.sin(tSec * 1.5 + a.phase) * 0.06;
    });
  }

  /* ==================== 2D 图表绘制 ==================== */

  function drawOrganicChart() {
    const canvas = $('ftChart2D');
    if (!canvas) return;
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 340, 192);
    const padL = 36, padR = 14, padT = 24, padB = 34;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const maxV = 620;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('教学示意指数（1800 年设为 100，非实测）', padL, 12);

    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    [0, 200, 400, 600].forEach((val) => {
      const yy = padT + ch - (val / maxV) * ch;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(w - padR, yy);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px "Inter", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), padL - 5, yy + 3);
    });

    const n = Data.HISTORY_YIELD_SERIES.length;
    const slotW = cw / n;
    const barW = Math.min(28, slotW * 0.58);
    Data.HISTORY_YIELD_SERIES.forEach((it, i) => {
      const cx = padL + slotW * (i + 0.5);
      const bh = (it.index / maxV) * ch;
      const by = padT + ch - bh;
      Charts.drawRoundRect(ctx, cx - barW / 2, by, barW, bh, 3);
      ctx.fillStyle = it.color;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(it.index), cx, by - 4);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '9px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(it.label.replace('公元', ''), cx, padT + ch + 12);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '8.5px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(it.era.slice(0, 4), cx, padT + ch + 23);
    });
  }

  function drawSyntheticChart() {
    const canvas = $('ftChart2D');
    if (!canvas) return;
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 340, 192);
    const padL = 141, padR = 49, padT = 22, padB = 10;
    const pw = w - padL - padR;
    const rows = Data.NUTRIENT_CONTENT_BARS;
    const rowH = (h - padT - padB) / rows.length;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('质量分数 · KCl 和过磷酸钙为商品示例', 10, 12);

    rows.forEach((b, i) => {
      const y = padT + i * rowH + rowH * 0.5;
      const active = b.cat === state.synthId || (state.synthId === 'NPK' && b.cat === 'NPK');
      ctx.fillStyle = active ? '#f8fafc' : '#cbd5e1';
      ctx.font = `${active ? 700 : 500} 10px "Inter", "Microsoft YaHei UI", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(b.label + " · " + b.note, padL - 6, y + 3.5, padL-10);

      ctx.fillStyle = 'rgba(148,163,184,0.14)';
      ctx.fillRect(padL, y - 6.5, pw, 13);
      const bw = Math.max(4, (b.val / b.max) * pw);
      ctx.fillStyle = active ? b.color : 'rgba(100,116,139,0.55)';
      ctx.fillRect(padL, y - 6.5, bw, 13);

      ctx.fillStyle = active ? '#e0f2fe' : '#94a3b8';
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${b.val.toFixed(b.cat === 'NPK' ? 2 : 1)}%`, padL + pw + 5, y + 3.5);
    });
  }

  function drawImpactChart() {
    const canvas = $('ftChart2D');
    if (!canvas) return;
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 340, 192);
    const padL = 36, padR = 14, padT = 28, padB = 26;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const pts = Data.POPULATION_HABER_SERIES;
    const maxP = 90;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('人口与氮肥贡献示意（亿人，非统计结论）', padL, 12);

    // 简易图例
    ctx.fillStyle = 'rgba(56,189,248,0.45)';
    ctx.fillRect(padL, 17, 10, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('假设受益人数', padL + 13, 23);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(padL + 90, 20);
    ctx.lineTo(padL + 102, 20);
    ctx.stroke();
    ctx.fillText('无合成氨假设', padL + 105, 23);

    const toX = (i) => padL + (i / (pts.length - 1)) * cw;
    const toY = (v) => padT + ch - (v / maxP) * ch;

    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    [0, 30, 60, 90].forEach((val) => {
      const yy = toY(val);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(w - padR, yy);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px "Inter", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), padL - 5, yy + 3);
    });

    // 填充合成氨养活面积
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const x = toX(i), y = toY(pt.total);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    for (let i = pts.length - 1; i >= 0; i--) {
      ctx.lineTo(toX(i), toY(pts[i].noHaber));
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fill();

    // 总人口折线
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const x = toX(i), y = toY(pt.total);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // 无合成氨假设虚线
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const x = toX(i), y = toY(pt.noHaber);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();

    // X 轴年份
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '9.5px "Inter", sans-serif';
    ctx.textAlign = 'center';
    pts.forEach((pt, i) => {
      if (i % 2 === 0 || i === pts.length - 1) {
        ctx.fillText(String(pt.year), toX(i), h - 8);
      }
    });

    // 右侧终点标注
    const last = pts[pts.length - 1];
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '600 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('≈49% 依赖合成氨', w - padR - 2, toY((last.total + last.noHaber) * 0.5) + 3);
  }

  function redrawChart() {
    if (state.subMode === 'organic') drawOrganicChart();
    else if (state.subMode === 'synthetic') drawSyntheticChart();
    else drawImpactChart();
  }

  /* ==================== Dock 与界面同步 ==================== */

  function togglePlay() {
    if (state.subMode === 'impact') return;
    if (!state.playing && state.prog >= 0.98) state.prog = 0;
    state.playing = !state.playing;
    const btn = $('ftBtnPlay');
    if (btn) btn.textContent = state.playing ? '暂停' : getPlayLabel();
  }

  function getPlayLabel() {
    if (state.subMode === 'organic') return (Data.ORGANIC_STAGES[state.stageId] || Data.ORGANIC_STAGES.compost).playLabel;
    if (state.subMode === 'synthetic') return (Data.SYNTHETIC_TYPES[state.synthId] || Data.SYNTHETIC_TYPES.N).playLabel;
    return '播放';
  }

  function syncDock() {
    if (state.subMode === 'impact') {
      ui.setDock(`
        <div class="dock-row">
          <span style="font-size:12px;color:#cbd5e1;white-space:nowrap;">施肥强度</span>
          <input type="range" id="ftRngImp" min="0.3" max="1" step="0.01" value="${state.fertIntensity}" aria-label="施肥强度">
          <span class="dock-val tabular" id="ftValImp">${Math.round(state.fertIntensity * 100)}%</span>
        </div>
      `);
      $('ftRngImp').addEventListener('input', (e) => {
        state.fertIntensity = Number(e.target.value);
        $('ftValImp').textContent = Math.round(state.fertIntensity * 100) + '%';
        updateImpactFrame(simTime);
      });
      return;
    }

    const label = state.subMode === 'organic'
      ? (Data.ORGANIC_STAGES[state.stageId] || Data.ORGANIC_STAGES.compost).dockLabel
      : (Data.SYNTHETIC_TYPES[state.synthId] || Data.SYNTHETIC_TYPES.N).dockLabel;
    const btnTxt = state.playing ? '暂停' : (state.prog >= 0.98 ? '重播' : getPlayLabel());
    ui.setDock(`
      <div class="dock-row">
        <button type="button" class="dock-play" id="ftBtnPlay">${btnTxt}</button>
        <span style="font-size:12px;color:#cbd5e1;white-space:nowrap;">${label}</span>
        <input type="range" id="ftRngProg" min="0" max="1" step="0.01" value="${state.prog}" aria-label="${label}">
        <span class="dock-val tabular" id="ftValProg">${Math.round(state.prog * 100)}%</span>
      </div>
    `);
    $('ftBtnPlay').addEventListener('click', togglePlay);
    $('ftRngProg').addEventListener('input', (e) => {
      state.playing = false;
      state.prog = Number(e.target.value);
      $('ftBtnPlay').textContent = state.prog >= 0.98 ? '重播' : getPlayLabel();
      $('ftValProg').textContent = Math.round(state.prog * 100) + '%';
      if (state.subMode === 'organic') updateOrganicFrame(simTime);
      else updateSyntheticFrame(simTime);
    });
  }

  function applyCamera() {
    const isWide = state.subMode === 'organic' || (state.subMode === 'synthetic' && (['K','P','N','NPK'].includes(state.synthId)));
    const baseR = state.subMode === 'impact' ? 10.4 : (state.synthId === 'K' && state.subMode === 'synthetic' ? 11.4 : (isWide ? 10.2 : 9.4));
    const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
    const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.78)) : baseR;
    const phi = state.subMode === 'impact' ? 1.22 : 1.32;
    const theta = state.subMode === 'synthetic' && state.synthId === 'K' ? 0.42 : 0.16;
    host.controller.setDefaultState(theta, phi, radius, [0, -0.1, 0]);
    host.controller.animateTo(theta, phi, radius, [0, -0.1, 0]);
  }

  function updateAll(resetCamera) {
    document.querySelectorAll('#ftSubTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.sub === state.subMode));
    $('ftOrgCtrl').hidden = state.subMode !== 'organic';
    $('ftSynCtrl').hidden = state.subMode !== 'synthetic';
    $('ftImpCtrl').hidden = state.subMode !== 'impact';

    host.clearContent();

    if (state.subMode === 'organic') {
      const st = Data.ORGANIC_STAGES[state.stageId] || Data.ORGANIC_STAGES.compost;
      document.querySelectorAll('#ftStageTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.stage === state.stageId));
      host.contentGroup.add(buildOrganicScene());
      ui.setHeader(st.title, `${st.era} · ${st.subtitle}`);
      ui.setLegend(st.legend);
      $('ftChartTitle').textContent = '人类肥料史与单产演进';
      $('ftInfoTitle').textContent = st.tabLabel;
      $('ftKvList').innerHTML = `
        <div class="kv-item"><span>代表体系</span><span class="tabular">${st.moleculeLabel}</span></div>
        <div class="kv-item"><span>空间构型</span><span>${st.shape}</span></div>
        <div class="kv-item"><span>特征键角</span><span class="tabular">${st.angle}</span></div>
        <div class="kv-item"><span>历史定位</span><span>${st.feature}</span></div>
      `;
      $('ftEquation').textContent = st.equation;
      $('ftTeachMount').innerHTML = ui.renderTeachCard(st.teach);
      ui.renderBridgeButton('ftBridgeMount', st.bridge);
      updateOrganicFrame(simTime);
    } else if (state.subMode === 'synthetic') {
      const sy = Data.SYNTHETIC_TYPES[state.synthId] || Data.SYNTHETIC_TYPES.N;
      document.querySelectorAll('#ftSynthTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.synth === state.synthId));
      host.contentGroup.add(buildSyntheticScene());
      ui.setHeader(sy.title, sy.subtitle);
      ui.setLegend(sy.legend);
      $('ftChartTitle').textContent = '养分折算 · N、P₂O₅ 与 K₂O';
      $('ftInfoTitle').textContent = sy.tabLabel;
      $('ftKvList').innerHTML = `
        <div class="kv-item"><span>核心成分</span><span class="tabular">${sy.formula}</span></div>
        <div class="kv-item"><span>空间构型</span><span>${sy.shape}</span></div>
        <div class="kv-item"><span>特征键角</span><span class="tabular">${sy.angle}</span></div>
        <div class="kv-item"><span>农艺作用</span><span>${sy.role}</span></div>
      `;
      $('ftEquation').textContent = sy.equation;
      $('ftTeachMount').innerHTML = ui.renderTeachCard(sy.teach);
      ui.renderBridgeButton('ftBridgeMount', sy.bridge);
      updateSyntheticFrame(simTime);
    } else {
      const im = Data.IMPACT_PRESETS[state.impactId] || Data.IMPACT_PRESETS.balanced;
      document.querySelectorAll('#ftImpactTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.imp === state.impactId));
      host.contentGroup.add(buildImpactScene());
      ui.setHeader(im.title, im.subtitle);
      ui.setLegend([
        { color: '#38bdf8', label: 'N 氮素养分' },
        { color: '#f97316', label: 'P 磷素养分' },
        { color: '#a855f7', label: 'K 钾素养分' },
        { color: im.algaeAlpha > 0 ? '#4ade80' : '#22c55e', label: im.algaeAlpha > 0 ? '蓝藻水华' : '健康叶片' }
      ]);
      $('ftChartTitle').textContent = '全球人口与合成氨贡献';
      $('ftInfoTitle').textContent = im.tabLabel;
      $('ftKvList').innerHTML = `
        <div class="kv-item"><span>当前诊断</span><span>${im.statusLabel}</span></div>
        <div class="kv-item"><span>有效 N 水平</span><span class="tabular">${Math.round(im.nLevel * 100)}%</span></div>
        <div class="kv-item"><span>有效 P 水平</span><span class="tabular">${Math.round(im.pLevel * 100)}%</span></div>
        <div class="kv-item"><span>有效 K 水平</span><span class="tabular">${Math.round(im.kLevel * 100)}%</span></div>
      `;
      $('ftEquation').textContent = im.equation;
      $('ftTeachMount').innerHTML = ui.renderTeachCard(im.teach);
      ui.renderBridgeButton('ftBridgeMount', {
        label: '呼应专题：含氮高能分子与哈伯-博施科学史',
        topic: 'elements',
        options: { family: 'N', speciesId: 'N_energy_history' }
      });
      updateImpactFrame(simTime);
    }

    syncDock();
    redrawChart();
    if (resetCamera) applyCamera();
  }

  ChemLab.Platform.registerModule({
    id: 'fertilizer',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;
      simTime = 0;

      if (options) {
        if (options.subMode && (options.subMode === 'organic' || options.subMode === 'synthetic' || options.subMode === 'impact')) {
          state.subMode = options.subMode;
        }
        if (options.stageId && Data.ORGANIC_STAGES[options.stageId]) state.stageId = options.stageId;
        if (options.synthId && Data.SYNTHETIC_TYPES[options.synthId]) state.synthId = options.synthId;
        if (options.impactId && Data.IMPACT_PRESETS[options.impactId]) state.impactId = options.impactId;
      }

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#ftSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.subMode = btn.dataset.sub;
          state.playing = false;
          state.prog = state.subMode === 'synthetic' && state.synthId === 'N' ? 0.35 : 0.45;
          updateAll(true);
        });
      });

      document.querySelectorAll('#ftStageTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.stageId = btn.dataset.stage;
          state.playing = false;
          state.prog = 0.45;
          updateAll(true);
        });
      });

      document.querySelectorAll('#ftSynthTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.synthId = btn.dataset.synth;
          state.playing = false;
          state.prog = state.synthId === 'N' ? 0.35 : 0.48;
          updateAll(true);
        });
      });

      document.querySelectorAll('#ftImpactTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.impactId = btn.dataset.imp;
          updateAll(false);
        });
      });

      updateAll(true);
    },
    update(dt) {
      simTime += dt;
      if (state.playing && state.subMode !== 'impact') {
        state.prog += dt * 0.22;
        if (state.prog >= 1) {
          state.prog = 1;
          state.playing = false;
          const btn = $('ftBtnPlay');
          if (btn) btn.textContent = '重播';
        }
        const rng = $('ftRngProg');
        const val = $('ftValProg');
        if (rng) rng.value = state.prog.toFixed(2);
        if (val) val.textContent = Math.round(state.prog * 100) + '%';
      }
      if (state.subMode === 'organic') updateOrganicFrame(simTime);
      else if (state.subMode === 'synthetic') updateSyntheticFrame(simTime);
      else updateImpactFrame(simTime);
    },
    resize() {
      if (ui && ui.isPanelOpen()) redrawChart();
      if (host && animCtx) applyCamera();
    },
    onSpace: togglePlay,
    unmount() {
      state.playing = false;
      animCtx = null;
    }
  });
})(window);
