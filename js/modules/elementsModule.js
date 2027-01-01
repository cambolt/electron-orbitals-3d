(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.ElementsData;

  const state = {
    family: 'OS',
    speciesId: 'O2_S8',
    tourIndex: 0,
    showLonePairs: true,
    vulcanization: 0.72, // 0 = 未硫化生胶, 1 = 硫化交联熟胶
    nHistoryStage: 0     // 0~3: N 族含氮高能分子与安全发展史
  };

  let host = null;
  let ui = null;
  let hitNodes = [];
  let animCtx = null; // 当前场景动态更新句柄（极化电子云 / 弹性硫波动 / 硫化橡胶滑移与回弹）

  const $ = (id) => document.getElementById(id);

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <h2>元素族选择</h2>
        <div class="segmented" id="elSegFamily">
          <button type="button" data-fam="N">N 族</button>
          <button type="button" data-fam="OS" class="is-active">O / S 族</button>
          <button type="button" data-fam="ClBr">Cl / Br 族</button>
        </div>
        <div class="field-row field-col" style="margin-top:12px;">
          <label class="field-label" for="elSelFeatured">重点对比与多分子应用直达</label>
          <select id="elSelFeatured" class="select-input"></select>
        </div>
        <div class="toggle-grid" style="margin-top:10px;">
          <label class="switch-inline" style="grid-column:span 2;"><input type="checkbox" id="elChkLone" checked><span>显示孤对 / 电子云包络 / 离域 π</span></label>
        </div>
      </div>

      <div class="panel-section">
        <h2>价类二维图（点击节点切换 3D）</h2>
        <canvas class="chart-canvas is-clickable" id="elChart2D" height="218"></canvas>
      </div>

      <div class="panel-section">
        <h2 id="elInfoTitle"></h2>
        <div class="kv-list">
          <div class="kv-item"><span>元素化合价</span><span class="tabular" id="elKvVal"></span></div>
          <div class="kv-item"><span>空间构型</span><span id="elKvShape"></span></div>
          <div class="kv-item"><span>键角 / 特征</span><span class="tabular" id="elKvAngle"></span></div>
          <div class="kv-item"><span>杂化与成键</span><span id="elKvHybrid"></span></div>
        </div>
        <div class="equation-box math-font" id="elEquation"></div>
        <div id="elTeachMount"></div>
        <div id="elBridgeMount"></div>
      </div>
    `;
  }

  /**
   * 构造 S8 精确 D4d 皇冠环坐标组
   */
  function buildS8Crown(radius, centerOffset, scaleAtom) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const r = radius || 1.95;
    const cosAngle = Math.cos(108 * Math.PI / 180);
    const h = r * Math.sin(Math.PI / 8) * Math.sqrt((cosAngle + Math.SQRT1_2) / (1 - cosAngle));
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const y = i % 2 === 0 ? h : -h;
      const p = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
      pts.push(p);
      g.add(Core.createElementAtom('S', p, scaleAtom || 1.12, 'S'));
    }
    for (let i = 0; i < 8; i++) {
      g.add(Core.createBondCylinder(pts[i], pts[(i + 1) % 8], 0.085, 0xfde047, 1));
    }
    if (centerOffset) g.position.copy(centerOffset);
    g.userData.pts = pts;
    return g;
  }

  function buildSpecies3D(id) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    animCtx = null;

    const addAtom = (sym, p, s, lbl) => g.add(Core.createElementAtom(sym, p, s || 1.15, lbl));
    const addBond = (a, b, order, col, r) => g.add(Core.createBondCylinder(a, b, r || 0.08, col || 0x94a3b8, order || 1));
    const addLP = (origin, dir, scale) => {
      if (state.showLonePairs) g.add(Core.createLonePairLobe(origin, dir, scale || 1.0, 0xfbbf24));
    };
    const addPiSheet = (yOff, scaleX, scaleZ, color, opacity) => {
      if (!state.showLonePairs) return;
      [yOff, -yOff].forEach((yy) => {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(1, 30, 20),
          Core.createIsoMaterial(color || 0x2dd4bf, opacity || 0.30)
        );
        mesh.scale.set(scaleX, 0.56, scaleZ);
        mesh.position.set(0, yy, 0);
        g.add(mesh);
      });
    };

    switch (id) {
      case 'N_energy_history': {
        const stage = state.nHistoryStage;
        const makeTag = (text, color, border) => Core.createTextSprite(text, {
          fontSize: 24,
          color: color || '#e2e8f0',
          bg: 'rgba(15,23,42,0.82)',
          border: border || 'rgba(148,163,184,0.42)',
          scale: 0.27
        });

        if (stage === 0) {
          // Energy diagram, no recipe or reactant proportions.
          const energy = makeTag('化学能转化', '#bae6fd');
          energy.position.set(-2.4, 0, 0);
          g.add(energy);
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.86, 0.048, 14, 48),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 })
          );
          ring.rotation.y = Math.PI / 2;
          g.add(ring);
          const midLbl = makeTag('放热 · ΔH < 0', '#fef08a', 'rgba(251,191,36,0.45)');
          midLbl.position.set(0, 1.5, 0);
          g.add(midLbl);

          const gasMols = [];
          // N2
          const n2 = new THREE.Group();
          n2.add(Core.createElementAtom('N', V(-0.42, 0, 0), 0.86, 'N'));
          n2.add(Core.createElementAtom('N', V(0.42, 0, 0), 0.86, 'N'));
          n2.add(Core.createBondCylinder(V(-0.42, 0, 0), V(0.42, 0, 0), 0.055, 0x38bdf8, 3));
          n2.position.set(2.35, 0.92, 0.2);
          n2.rotation.z = -0.25;
          g.add(n2);
          gasMols.push({ mesh: n2, base: n2.position.clone(), dir: V(0.6, 0.25, 0), phase: 0 });

          // 2 x CO2 (O=C=O)
          [V(2.75, -0.18, -0.35), V(2.15, -1.18, 0.35)].forEach((bp, idx) => {
            const co2 = new THREE.Group();
            co2.add(Core.createElementAtom('C', V(0, 0, 0), 0.76, 'C'));
            co2.add(Core.createElementAtom('O', V(-0.82, 0, 0), 0.72, 'O'));
            co2.add(Core.createElementAtom('O', V(0.82, 0, 0), 0.72, 'O'));
            co2.add(Core.createBondCylinder(V(-0.82, 0, 0), V(0, 0, 0), 0.045, 0x94a3b8, 2));
            co2.add(Core.createBondCylinder(V(0, 0, 0), V(0.82, 0, 0), 0.045, 0x94a3b8, 2));
            co2.position.copy(bp);
            co2.rotation.z = idx === 0 ? 0.18 : -0.32;
            g.add(co2);
            gasMols.push({ mesh: co2, base: bp.clone(), dir: V(0.68, idx === 0 ? -0.05 : -0.28, 0), phase: (idx + 1) * 1.3 });
          });

          const rLbl = makeTag('气体膨胀做功', '#7dd3fc', 'rgba(56,189,248,0.45)');
          rLbl.position.set(2.55, -2.55, 0);
          g.add(rLbl);
          animCtx = { type: 'n_hist_gas', gasMols, ring };
        } else if (stage === 1) {
          const mol = new THREE.Group(), cage = new THREE.Group();
          [0x38bdf8, 0x2dd4bf, 0xfbbf24].forEach((color,i) => {
            const r = new THREE.Mesh(new THREE.TorusGeometry(0.86+i*0.52,0.047,12,72),
              new THREE.MeshBasicMaterial({color}));
            r.rotation.x = i * 0.24;
            (i === 2 ? cage : mol).add(r);
          });
          g.add(mol,cage);
          ['材料风险','工程防护','公共责任'].forEach((label,i)=>{
            const tag = makeTag(label,['#bae6fd','#99f6e4','#fef08a'][i]);
            tag.position.set((i-1)*2.7, (i-1)*0.85, 1.2);
            g.add(tag);
          });
          animCtx = { type: 'n_hist_spin', mol, cage };
        } else if (stage === 2) {
          // 时期 3（20 世纪 · 哈伯-博施法）：N2 + 3H2 -> Fe 铁触媒表面晶格 -> 2 NH3 三角锥
          const reactMols = [];
          const n2 = new THREE.Group();
          n2.add(Core.createElementAtom('N', V(-0.48, 0, 0), 0.96, 'N'));
          n2.add(Core.createElementAtom('N', V(0.48, 0, 0), 0.96, 'N'));
          n2.add(Core.createBondCylinder(V(-0.48, 0, 0), V(0.48, 0, 0), 0.06, 0x38bdf8, 3));
          n2.position.set(-2.95, 0.95, 0);
          g.add(n2);
          reactMols.push({ mesh: n2, base: n2.position.clone(), phase: 0 });

          [V(-3.35, -0.35, 0.35), V(-2.35, -0.72, -0.35), V(-3.15, -1.25, 0.1)].forEach((hp, idx) => {
            const h2 = new THREE.Group();
            h2.add(Core.createElementAtom('H', V(-0.28, 0, 0), 0.68, null));
            h2.add(Core.createElementAtom('H', V(0.28, 0, 0), 0.68, null));
            h2.add(Core.createBondCylinder(V(-0.28, 0, 0), V(0.28, 0, 0), 0.042, 0xe2e8f0, 1));
            h2.position.copy(hp);
            h2.rotation.z = idx * 0.5 - 0.3;
            g.add(h2);
            reactMols.push({ mesh: h2, base: hp.clone(), phase: idx * 0.9 + 0.5 });
          });

          const lLbl = makeTag('N₂ (946 kJ/mol) + 3H₂', '#7dd3fc', 'rgba(56,189,248,0.45)');
          lLbl.position.set(-2.9, -2.15, 0);
          g.add(lLbl);

          // 中央铁触媒晶格平板 (3x3x2)
          const fePlate = new THREE.Group();
          for (let ix = -1; ix <= 1; ix++) {
            for (let iz = -1; iz <= 1; iz++) {
              fePlate.add(Core.createElementAtom('Fe', V(ix * 0.66, -0.95, iz * 0.66), 0.72, null));
              fePlate.add(Core.createElementAtom('Fe', V(ix * 0.66, -1.48, iz * 0.66), 0.66, null));
            }
          }
          g.add(fePlate);
          const feLbl = makeTag('Fe 铁触媒表面活化（降活化能）', '#e2e8f0', 'rgba(148,163,184,0.5)');
          feLbl.position.set(0, -2.58, 0);
          g.add(feLbl);

          const arrRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.75, 0.042, 12, 36),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
          );
          arrRing.position.set(0, 0.45, 0);
          arrRing.rotation.y = Math.PI / 2;
          g.add(arrRing);

          // 右侧 2 个三角锥 NH3 (107°)
          const nh3Mols = [];
          [V(2.75, 1.15, 0.25), V(2.75, -0.95, -0.25)].forEach((np, idx) => {
            const am = new THREE.Group();
            const nTop = V(0, 0.25, 0);
            am.add(Core.createElementAtom('N', nTop, 0.94, 'N'));
            [0, 1, 2].forEach((k) => {
              const a = (k * 2 * Math.PI) / 3;
              const hp = V(Math.cos(a) * 0.76, nTop.y - Core.pyramidDrop(0.76), Math.sin(a) * 0.76);
              am.add(Core.createElementAtom('H', hp, 0.62, null));
              am.add(Core.createBondCylinder(nTop, hp, 0.048, 0x94a3b8, 1));
            });
            if (state.showLonePairs) am.add(Core.createLonePairLobe(nTop, V(0, 1, 0), 0.72, 0xfbbf24));
            am.position.copy(np);
            g.add(am);
            nh3Mols.push({ mesh: am, base: np.clone(), phase: idx * 1.4 });
          });

          const rLbl = makeTag('2 NH₃（三角锥 107° · 氮肥）', '#bbf7d0', 'rgba(74,222,128,0.45)');
          rLbl.position.set(2.85, -2.15, 0);
          g.add(rLbl);
          animCtx = { type: 'n_hist_haber', reactMols, nh3Mols, arrRing };
        } else {
          // 时期 4（当代 · 汽车安全气囊）：NaN3 直线型叠氮酸根 -> 30 ms 触发 -> 半透明膨胀气囊内 3 个 N2
          const left = new THREE.Group();
          left.position.set(-2.95, 0.05, 0);
          const naP = V(-0.95, 0.95, 0.2);
          left.add(Core.createElementAtom('Na', naP, 0.92, 'Na⁺'));
          const nL = V(-1.02, -0.15, 0), nM = V(0, -0.15, 0), nR = V(1.02, -0.15, 0);
          left.add(Core.createElementAtom('N', nL, 0.86, 'N'));
          left.add(Core.createElementAtom('N', nM, 0.86, 'N'));
          left.add(Core.createElementAtom('N', nR, 0.86, 'N'));
          left.add(Core.createBondCylinder(nL, nM, 0.05, 0xf43f5e, 2));
          left.add(Core.createBondCylinder(nM, nR, 0.05, 0xf43f5e, 2));
          const lLbl = makeTag('早期气囊 · 叠氮根示意', '#e9d5ff', 'rgba(168,85,247,0.45)');
          lLbl.position.set(0, -1.75, 0);
          left.add(lLbl);
          g.add(left);

          const trigRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.84, 0.048, 14, 48),
            new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.78 })
          );
          trigRing.rotation.y = Math.PI / 2;
          g.add(trigRing);
          const midLbl = makeTag('气囊充气示意', '#99f6e4', 'rgba(45,212,191,0.48)');
          midLbl.position.set(0, 1.55, 0);
          g.add(midLbl);

          // 半透明膨胀气囊外壳 + 3 个内部 N2
          const bagGroup = new THREE.Group();
          bagGroup.position.set(2.55, 0.05, 0);
          const bagShell = new THREE.Mesh(
            new THREE.SphereGeometry(2.05, 32, 24),
            Core.createIsoMaterial(0x2dd4bf, 0.13)
          );
          const bagWire = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.SphereGeometry(2.06, 16, 10)),
            new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.24 })
          );
          bagGroup.add(bagShell, bagWire);

          const n2Mols = [];
          [V(-0.55, 0.75, 0.25), V(0.62, -0.05, -0.25), V(-0.35, -0.82, 0.35)].forEach((bp, idx) => {
            const m = new THREE.Group();
            m.add(Core.createElementAtom('N', V(-0.38, 0, 0), 0.78, 'N'));
            m.add(Core.createElementAtom('N', V(0.38, 0, 0), 0.78, 'N'));
            m.add(Core.createBondCylinder(V(-0.38, 0, 0), V(0.38, 0, 0), 0.05, 0x38bdf8, 3));
            m.position.copy(bp);
            m.rotation.z = idx * 0.7 - 0.35;
            bagGroup.add(m);
            n2Mols.push({ mesh: m, base: bp.clone(), phase: idx * 1.2 });
          });
          g.add(bagGroup);

          const rLbl = makeTag('氮气充入气囊', '#7dd3fc', 'rgba(56,189,248,0.45)');
          rLbl.position.set(2.55, -2.45, 0);
          g.add(rLbl);
          animCtx = { type: 'n_hist_airbag', bagShell, bagWire, n2Mols, trigRing };
        }
        break;
      }

      case 'Cl2_Br2': {
        // 左侧 Cl2（3层，较小紧凑绿色云）
        const clGroup = new THREE.Group();
        clGroup.position.set(-2.55, 0, 0);
        const cl1 = V(-0.68, 0, 0), cl2 = V(0.68, 0, 0);
        clGroup.add(Core.createElementAtom('Cl', cl1, 1.0, 'Cl'));
        clGroup.add(Core.createElementAtom('Cl', cl2, 1.0, 'Cl'));
        clGroup.add(Core.createBondCylinder(cl1, cl2, 0.08, 0x4ade80, 1));
        let clCloud = null;
        if (state.showLonePairs) {
          clCloud = new THREE.Mesh(
            new THREE.SphereGeometry(1, 32, 24),
            Core.createIsoMaterial(0x22c55e, 0.25)
          );
          clCloud.scale.set(1.48, 0.92, 0.92);
          clGroup.add(clCloud);
        }
        const clLbl = Core.createTextSprite('Cl₂ · 3层云 (−34°C 气态)', {
          fontSize: 28, color: '#bbf7d0', bg: 'rgba(15,23,42,0.8)', border: 'rgba(74,222,128,0.42)', scale: 0.34
        });
        clLbl.position.set(0, -1.75, 0);
        clGroup.add(clLbl);
        g.add(clGroup);

        // 右侧 Br2（4层，肥大易变形红棕色云 + 瞬时偶极脉动）
        const brGroup = new THREE.Group();
        brGroup.position.set(2.35, 0, 0);
        const br1 = V(-0.92, 0, 0), br2 = V(0.92, 0, 0);
        brGroup.add(Core.createElementAtom('Br', br1, 1.24, 'Br'));
        brGroup.add(Core.createElementAtom('Br', br2, 1.24, 'Br'));
        brGroup.add(Core.createBondCylinder(br1, br2, 0.095, 0xf59e0b, 1));
        let brCloud = null;
        if (state.showLonePairs) {
          brCloud = new THREE.Mesh(
            new THREE.SphereGeometry(1, 36, 26),
            Core.createIsoMaterial(0xd97706, 0.28)
          );
          brCloud.scale.set(2.25, 1.48, 1.48);
          brGroup.add(brCloud);
        }
        const brLbl = Core.createTextSprite('Br₂ · 4层易极化云 (58.8°C 液态)', {
          fontSize: 28, color: '#fed7aa', bg: 'rgba(15,23,42,0.8)', border: 'rgba(245,158,11,0.48)', scale: 0.34
        });
        brLbl.position.set(0, -2.05, 0);
        brGroup.add(brLbl);

        // 瞬时偶极 δ+ / δ- 标记
        const dp = Core.createTextSprite('δ⁺', { fontSize: 30, color: '#7dd3fc', scale: 0.38 });
        dp.position.set(-1.55, 1.48, 0);
        const dn = Core.createTextSprite('δ⁻', { fontSize: 30, color: '#fda4af', scale: 0.38 });
        dn.position.set(1.55, 1.48, 0);
        brGroup.add(dp, dn);
        g.add(brGroup);

        animCtx = { type: 'polarize', clCloud, brCloud, dp, dn };
        break;
      }

      case 'O2_S8': {
        // 左侧紧凑 O=O 双键
        const oGroup = new THREE.Group();
        oGroup.position.set(-2.95, 0, 0);
        const o1 = V(-0.62, 0, 0), o2 = V(0.62, 0, 0);
        oGroup.add(Core.createElementAtom('O', o1, 1.05, 'O'));
        oGroup.add(Core.createElementAtom('O', o2, 1.05, 'O'));
        oGroup.add(Core.createBondCylinder(o1, o2, 0.068, 0xfca5a5, 2));
        if (state.showLonePairs) {
          const oCloud = new THREE.Mesh(
            new THREE.SphereGeometry(1, 28, 22),
            Core.createIsoMaterial(0xef4444, 0.22)
          );
          oCloud.scale.set(1.38, 0.92, 0.92);
          oGroup.add(oCloud);
        }
        const oLbl = Core.createTextSprite('O₂ · 常温气体 · 沸点约 −183 °C', {
          fontSize: 28, color: '#fecaca', bg: 'rgba(15,23,42,0.8)', border: 'rgba(248,113,113,0.4)', scale: 0.34
        });
        oLbl.position.set(0, -1.75, 0);
        oGroup.add(oLbl);
        g.add(oGroup);

        // 右侧宏大立体 S8 皇冠环
        const sCrown = buildS8Crown(1.85, V(2.0, 0.1, 0), 1.05);
        const sLbl = Core.createTextSprite('S₈ · 常温固体 · 硫沸点约 445 °C', {
          fontSize: 28, color: '#fef08a', bg: 'rgba(15,23,42,0.8)', border: 'rgba(234,179,8,0.45)', scale: 0.34
        });
        sLbl.position.set(2.0, -1.9, 0);
        g.add(sCrown, sLbl);
        break;
      }

      case 'H2O_H2S': {
        // 左侧 H2O（104.5° + 氢键）
        const wGroup = new THREE.Group();
        wGroup.position.set(-2.65, 0.2, 0);
        const wO = V(0, 0.45, 0);
        const wAng = (104.5 * Math.PI) / 360;
        const wH1 = V(-1.25 * Math.sin(wAng), 0.45 - 1.25 * Math.cos(wAng), 0);
        const wH2 = V(1.25 * Math.sin(wAng), 0.45 - 1.25 * Math.cos(wAng), 0);
        wGroup.add(Core.createElementAtom('O', wO, 1.15, 'O'));
        wGroup.add(Core.createElementAtom('H', wH1, 0.85, 'H'));
        wGroup.add(Core.createElementAtom('H', wH2, 0.85, 'H'));
        wGroup.add(Core.createBondCylinder(wO, wH1, 0.07, 0x94a3b8, 1));
        wGroup.add(Core.createBondCylinder(wO, wH2, 0.07, 0x94a3b8, 1));
        // 相邻水分子氢键
        const wO2 = V(1.85, -1.15, 0);
        wGroup.add(Core.createElementAtom('O', wO2, 0.82, 'O'));
        wGroup.add(Core.createBondCylinder(wH2, wO2, 0.05, 0xfbbf24, 'dashed'));
        wGroup.add(Core.createAngleArc(wH1.clone().sub(wO), wH2.clone().sub(wO), 0.72, '104.5°').translateY(0.45));
        const wLbl = Core.createTextSprite('H₂O · 强氢键 (100°C)', {
          fontSize: 28, color: '#bae6fd', bg: 'rgba(15,23,42,0.8)', border: 'rgba(56,189,248,0.4)', scale: 0.34
        });
        wLbl.position.set(0.2, -2.0, 0);
        wGroup.add(wLbl);
        g.add(wGroup);

        // 右侧 H2S（92.1° + 更大弥散电子云）
        const sGroup = new THREE.Group();
        sGroup.position.set(2.45, 0.2, 0);
        const sAtom = V(0, 0.45, 0);
        const sAng = (92.1 * Math.PI) / 360;
        const sH1 = V(-1.62 * Math.sin(sAng), 0.45 - 1.62 * Math.cos(sAng), 0);
        const sH2 = V(1.62 * Math.sin(sAng), 0.45 - 1.62 * Math.cos(sAng), 0);
        sGroup.add(Core.createElementAtom('S', sAtom, 1.38, 'S'));
        sGroup.add(Core.createElementAtom('H', sH1, 0.85, 'H'));
        sGroup.add(Core.createElementAtom('H', sH2, 0.85, 'H'));
        sGroup.add(Core.createBondCylinder(sAtom, sH1, 0.075, 0xfde047, 1));
        sGroup.add(Core.createBondCylinder(sAtom, sH2, 0.075, 0xfde047, 1));
        if (state.showLonePairs) {
          const sCloud = new THREE.Mesh(new THREE.SphereGeometry(1.45, 28, 22), Core.createIsoMaterial(0xeab308, 0.16));
          sCloud.position.copy(sAtom);
          sGroup.add(sCloud);
        }
        sGroup.add(Core.createAngleArc(sH1.clone().sub(sAtom), sH2.clone().sub(sAtom), 0.82, '92.1°').translateY(0.45));
        const sLbl = Core.createTextSprite('H₂S · 无强氢键 (−60.7°C)', {
          fontSize: 28, color: '#fef08a', bg: 'rgba(15,23,42,0.8)', border: 'rgba(234,179,8,0.4)', scale: 0.34
        });
        sLbl.position.set(0, -2.0, 0);
        sGroup.add(sLbl);
        g.add(sGroup);
        break;
      }

      case 'S8': {
        const crown = buildS8Crown(2.35, V(0, 0, 0), 1.3);
        const pts = crown.userData.pts;
        const arc = Core.createAngleArc(pts[1].clone().sub(pts[0]), pts[7].clone().sub(pts[0]), 0.95, '108°');
        arc.position.copy(pts[0]);
        crown.add(arc);
        const lbl = Core.createTextSprite('D4d 折皱皇冠环 · S₈', {
          fontSize: 30, color: '#fef08a', bg: 'rgba(15,23,42,0.8)', border: 'rgba(234,179,8,0.45)', scale: 0.36
        });
        lbl.position.set(0, -2.15, 0);
        g.add(crown, lbl);
        break;
      }

      case 'Sn_chain': {
        const nodes = [];
        const N = 14;
        for (let i = 0; i < N; i++) {
          const x = (i - (N - 1) / 2) * 0.56;
          const ang = i * 1.15;
          const p = V(x, Math.sin(ang) * 0.72, Math.cos(ang) * 0.72);
          const atom = Core.createElementAtom('S', p, 0.96, i % 3 === 0 ? 'S' : null);
          g.add(atom);
          nodes.push({ atom, baseY: p.y, baseZ: p.z, x, ang });
        }
        const rods = [];
        for (let i = 0; i < N - 1; i++) {
          const rod = Core.createBondCylinder(nodes[i].atom.position, nodes[i + 1].atom.position, 0.08, 0xfde047, 1);
          g.add(rod);
          rods.push({ rod, a: i, b: i + 1 });
        }
        const lbl = Core.createTextSprite('受热 ＞160°C 开环聚合 · …–S–S–S–… 螺旋长链', {
          fontSize: 28, color: '#fef08a', bg: 'rgba(15,23,42,0.8)', border: 'rgba(234,179,8,0.45)', scale: 0.34
        });
        lbl.position.set(0, -1.9, 0);
        g.add(lbl);
        animCtx = { type: 'sn_wave', nodes, rods };
        break;
      }

      case 'vulcanized_rubber': {
        // 3 条平行波浪形聚异戊二烯长链 + 可调 –S–S– 二硫键交联桥
        const chains = [];
        const chainYs = [1.55, 0, -1.55];
        const segs = 11;
        chainYs.forEach((cy, ci) => {
          const cGroup = new THREE.Group();
          const pts = [];
          for (let i = 0; i < segs; i++) {
            const x = (i - (segs - 1) / 2) * 0.72;
            const y = cy + (i % 2 === 0 ? 0.22 : -0.22);
            const z = ci === 1 ? 0.25 : 0;
            const p = V(x, y, z);
            pts.push(p);
            cGroup.add(Core.createAtomSphere(p, 0.20, 0x38bdf8, 0x0369a1));
          }
          for (let i = 0; i < segs - 1; i++) {
            cGroup.add(Core.createBondCylinder(pts[i], pts[i + 1], 0.075, 0x60a5fa, 1));
          }
          g.add(cGroup);
          chains.push({ group: cGroup, pts, ci });
        });

        // 预设 5 座潜在 –S–S– 二硫键交联桥（随滑块 0% -> 100% 依次显现）
        const bridgeDefs = [
          { cA: 0, iA: 2, cB: 1, iB: 2, threshold: 0.15 },
          { cA: 1, iA: 5, cB: 2, iB: 5, threshold: 0.35 },
          { cA: 0, iA: 6, cB: 1, iB: 6, threshold: 0.55 },
          { cA: 1, iA: 8, cB: 2, iB: 8, threshold: 0.75 },
          { cA: 0, iA: 9, cB: 1, iB: 9, threshold: 0.90 }
        ];
        bridgeDefs.forEach((bd) => {
          if (state.vulcanization < bd.threshold) return;
          const pA = chains[bd.cA].pts[bd.iA];
          const pB = chains[bd.cB].pts[bd.iB];
          const s1 = pA.clone().lerp(pB, 0.34).add(V(0.18, 0, 0.12));
          const s2 = pA.clone().lerp(pB, 0.66).add(V(-0.18, 0, 0.12));
          g.add(Core.createElementAtom('S', s1, 0.72, 'S'));
          g.add(Core.createElementAtom('S', s2, 0.72, 'S'));
          g.add(Core.createBondCylinder(pA, s1, 0.065, 0xfde047, 1));
          g.add(Core.createBondCylinder(s1, s2, 0.075, 0xfbbf24, 1));
          g.add(Core.createBondCylinder(s2, pB, 0.065, 0xfde047, 1));
        });

        const statusTxt = state.vulcanization < 0.2
          ? '未硫化生胶：无交联桥，受热易滑移发黏'
          : `硫化交联橡胶 (${Math.round(state.vulcanization * 100)}%)：–S–S– 桥锁住三维弹性网`;
        const lbl = Core.createTextSprite(statusTxt, {
          fontSize: 28,
          color: state.vulcanization < 0.2 ? '#fda4af' : '#fef08a',
          bg: 'rgba(15,23,42,0.82)',
          border: state.vulcanization < 0.2 ? 'rgba(244,63,94,0.45)' : 'rgba(234,179,8,0.48)',
          scale: 0.34
        });
        lbl.position.set(0, -2.55, 0);
        g.add(lbl);

        animCtx = { type: 'rubber', chains, vulc: state.vulcanization };
        break;
      }

      case 'NH3': {
        const nP = V(0, 0.45, 0);
        addAtom('N', nP, 1.35, 'N');
        const hs = [0, 2, 4].map(i => V(1.68 * Math.cos(i * Math.PI / 3), nP.y - Core.pyramidDrop(1.68), 1.68 * Math.sin(i * Math.PI / 3)));
        hs.forEach((h) => { addAtom('H', h, 1.05, 'H'); addBond(nP, h, 1); });
        addLP(nP, V(0, 1, 0), 1.3);
        g.add(Core.createAngleArc(hs[0].clone().sub(nP), hs[1].clone().sub(nP), 1.05, '107°').translateY(nP.y));
        break;
      }
      case 'NH4': {
        const nP = V(0, 0, 0);
        addAtom('N', nP, 1.32, 'N');
        const dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => V(d[0], d[1], d[2]).normalize().multiplyScalar(2.05));
        dirs.forEach((h, i) => {
          addAtom('H', h, 1.05, 'H');
          addBond(nP, h, 1);
        });
        g.add(Core.createAngleArc(dirs[0], dirs[1], 1.12, '109.5°'));
        break;
      }
      case 'N2': {
        const a = V(-1.2, 0, 0), b = V(1.2, 0, 0);
        addAtom('N', a, 1.35, 'N'); addAtom('N', b, 1.35, 'N');
        addBond(a, b, 3, 0x93c5fd, 0.075);
        if (state.showLonePairs) {
          addLP(a, V(-1, 0, 0), 0.95); addLP(b, V(1, 0, 0), 0.95);
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.3, 32, 1, true), Core.createIsoMaterial(0x38bdf8, 0.22));
          tube.rotation.z = Math.PI / 2;
          g.add(tube);
        }
        break;
      }
      case 'NO': {
        addAtom('N', V(-1.25, 0, 0), 1.35, 'N'); addAtom('O', V(1.25, 0, 0), 1.32, 'O');
        addBond(V(-1.25, 0, 0), V(1.25, 0, 0), 2, 0x94a3b8, 0.08);
        if (state.showLonePairs) {
          const rad = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          rad.position.set(-1.95, 0.65, 0);
          g.add(rad);
        }
        break;
      }
      case 'NO2': {
        const nP = V(0, 0.55, 0);
        const ang = (134 * Math.PI) / 360;
        const o1 = V(-2.0 * Math.sin(ang), 0.55 - 2.0 * Math.cos(ang), 0);
        const o2 = V(2.0 * Math.sin(ang), 0.55 - 2.0 * Math.cos(ang), 0);
        addAtom('N', nP, 1.35, 'N'); addAtom('O', o1, 1.32, 'O'); addAtom('O', o2, 1.32, 'O');
        addBond(nP, o1, 1, 0x94a3b8, 0.09); addBond(nP, o2, 1, 0x94a3b8, 0.09);
        if (state.showLonePairs) g.add(Core.createAtomSphere(V(0, 1.48, 0), 0.14, 0xfde047));
        g.add(Core.createAngleArc(o1.clone().sub(nP), o2.clone().sub(nP), 0.95, '134°').translateY(nP.y));
        break;
      }
      case 'NO3': {
        const nP = V(0, 0, 0);
        addAtom('N', nP, 1.35, 'N');
        const os = [0, 1, 2].map((i) => { const a = (i * 2 * Math.PI) / 3; return V(2.1 * Math.cos(a), 0, 2.1 * Math.sin(a)); });
        os.forEach((o) => { addAtom('O', o, 1.28, 'O'); addBond(nP, o, 1, 0x94a3b8, 0.09); });
        addPiSheet(0.85, 2.55, 2.55, 0x2dd4bf, 0.28);
        g.add(Core.createAngleArc(os[0], os[1], 1.05, '120°'));
        break;
      }
      case 'H2O': {
        const oP = V(0, 0.25, 0);
        const ang = (104.5 * Math.PI) / 360;
        const h1 = V(-1.7 * Math.sin(ang), 0.25 - 1.7 * Math.cos(ang), 0);
        const h2 = V(1.7 * Math.sin(ang), 0.25 - 1.7 * Math.cos(ang), 0);
        addAtom('O', oP, 1.35, 'O'); addAtom('H', h1, 1.05, 'H'); addAtom('H', h2, 1.05, 'H');
        addBond(oP, h1, 1); addBond(oP, h2, 1);
        addLP(oP, V(0, 0.85, 0.85), 1.15); addLP(oP, V(0, 0.85, -0.85), 1.15);
        g.add(Core.createAngleArc(h1.clone().sub(oP), h2.clone().sub(oP), 0.92, '104.5°').translateY(oP.y));
        break;
      }
      case 'H2O2': {
        const o1 = V(-1.1, 0, 0), o2 = V(1.1, 0, 0);
        const end = 1.1 + 1.35 * Math.tan(4.8 * Math.PI / 180);
        const h1 = V(-end, 1.35, 0);
        const dih = (111 * Math.PI) / 180;
        const h2 = V(end, 1.35 * Math.cos(dih), 1.35 * Math.sin(dih));
        addAtom('O', o1, 1.32, 'O'); addAtom('O', o2, 1.32, 'O'); addAtom('H', h1, 1.0, 'H'); addAtom('H', h2, 1.0, 'H');
        addBond(o1, o2, 1, 0xf43f5e, 0.11); addBond(o1, h1, 1); addBond(o2, h2, 1);
        break;
      }
      case 'O2': {
        addAtom('O', V(-1.18, 0, 0), 1.38, 'O'); addAtom('O', V(1.18, 0, 0), 1.38, 'O');
        addBond(V(-1.18, 0, 0), V(1.18, 0, 0), 2, 0xfca5a5, 0.085);
        break;
      }
      case 'SO2': {
        const sP = V(0, 0.45, 0);
        const ang = (119 * Math.PI) / 360;
        const o1 = V(-2.0 * Math.sin(ang), 0.45 - 2.0 * Math.cos(ang), 0);
        const o2 = V(2.0 * Math.sin(ang), 0.45 - 2.0 * Math.cos(ang), 0);
        addAtom('S', sP, 1.42, 'S'); addAtom('O', o1, 1.25, 'O'); addAtom('O', o2, 1.25, 'O');
        addBond(sP, o1, 1, 0x94a3b8, 0.09); addBond(sP, o2, 1, 0x94a3b8, 0.09);
        addLP(sP, V(0, 1, 0), 1.05);
        g.add(Core.createAngleArc(o1.clone().sub(sP), o2.clone().sub(sP), 0.95, '119°').translateY(sP.y));
        break;
      }
      case 'SO4': {
        const sP = V(0, 0, 0);
        addAtom('S', sP, 1.44, 'S');
        const dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => V(d[0], d[1], d[2]).normalize().multiplyScalar(2.12));
        dirs.forEach((o) => { addAtom('O', o, 1.25, 'O'); addBond(sP, o, 1, 0x94a3b8, 0.068); });
        g.add(Core.createAngleArc(dirs[0], dirs[1], 1.15, '109.5°'));
        break;
      }
      case 'HCl': {
        addAtom('Cl', V(-1.2, 0, 0), 1.38, 'Cl'); addAtom('H', V(1.1, 0, 0), 1.0, 'H');
        addBond(V(-1.2, 0, 0), V(1.1, 0, 0), 1, 0x86efac, 0.09);
        break;
      }
      case 'HBr': {
        addAtom('Br', V(-1.32, 0, 0), 1.56, 'Br'); addAtom('H', V(1.25, 0, 0), 1.0, 'H');
        addBond(V(-1.32, 0, 0), V(1.25, 0, 0), 1, 0xf59e0b, 0.09);
        break;
      }
      case 'Cl2': {
        addAtom('Cl', V(-1.3, 0, 0), 1.45, 'Cl'); addAtom('Cl', V(1.3, 0, 0), 1.45, 'Cl');
        addBond(V(-1.3, 0, 0), V(1.3, 0, 0), 1, 0x4ade80, 0.11);
        break;
      }
      case 'Br2': {
        addAtom('Br', V(-1.55, 0, 0), 1.68, 'Br'); addAtom('Br', V(1.55, 0, 0), 1.68, 'Br');
        addBond(V(-1.55, 0, 0), V(1.55, 0, 0), 1, 0xf59e0b, 0.12);
        if (state.showLonePairs) {
          const bc = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), Core.createIsoMaterial(0xd97706, 0.22));
          bc.scale.set(2.9, 1.75, 1.75);
          g.add(bc);
        }
        break;
      }
      case 'HClO': {
        const ang = 103 * Math.PI / 360;
        const oP = V(0, 0.3, 0), clP = V(-2 * Math.sin(ang), 0.3 - 2 * Math.cos(ang), 0);
        const hP = V(1.55 * Math.sin(ang), 0.3 - 1.55 * Math.cos(ang), 0);
        addAtom('O', oP, 1.32, 'O'); addAtom('Cl', clP, 1.42, 'Cl'); addAtom('H', hP, 1.02, 'H');
        addBond(oP, clP, 1, 0x86efac, 0.09); addBond(oP, hP, 1, 0xe2e8f0, 0.08);
        addLP(oP, V(0, 0.9, 0.6), 0.95); addLP(oP, V(0, 0.9, -0.6), 0.95);
        g.add(Core.createAngleArc(clP.clone().sub(oP), hP.clone().sub(oP), 0.95, '103°').translateY(oP.y));
        break;
      }
      case 'ClO3': {
        const cP = V(0, 0.45, 0);
        addAtom('Cl', cP, 1.42, 'Cl');
        const os = [0, 1, 2].map((i) => { const a = (i * 2 * Math.PI) / 3; return V(1.95 * Math.cos(a), cP.y - Core.pyramidDrop(1.95), 1.95 * Math.sin(a)); });
        os.forEach((o) => { addAtom('O', o, 1.25, 'O'); addBond(cP, o, 1, 0x94a3b8, 0.07); });
        addLP(cP, V(0, 1, 0), 1.2);
        g.add(Core.createAngleArc(os[0].clone().sub(cP), os[1].clone().sub(cP), 1.0, '107°').translateY(cP.y));
        break;
      }
      case 'ClO4': {
        const cP = V(0, 0, 0);
        addAtom('Cl', cP, 1.42, 'Cl');
        const dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => V(d[0], d[1], d[2]).normalize().multiplyScalar(2.1));
        dirs.forEach((o) => { addAtom('O', o, 1.25, 'O'); addBond(cP, o, 1, 0x94a3b8, 0.068); });
        g.add(Core.createAngleArc(dirs[0], dirs[1], 1.15, '109.5°'));
        break;
      }
    }
    return g;
  }

  function populateFeatured() {
    const sel = $('elSelFeatured');
    if (!sel) return;
    const fam = Data.ELEMENT_FAMILIES[state.family];
    sel.innerHTML = '';
    const allOpts = Object.values(fam.species);
    allOpts.forEach((sp) => {
      const opt = document.createElement('option');
      opt.value = sp.id;
      const prefix = sp.isCompare ? '★ ' : '';
      opt.textContent = `${prefix}${sp.formula} · ${sp.name}`;
      sel.appendChild(opt);
    });
    sel.value = state.speciesId;
  }

  function drawValenceCategoryChart() {
    const canvas = $('elChart2D');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 350, 218);
    const fam = Data.ELEMENT_FAMILIES[state.family];
    const cats = Data.CATEGORIES;
    const vals = fam.valences;

    const padL = 40, padR = 14, padT = 16, padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const colX = (ci) => padL + ((ci + 0.5) / cats.length) * pw;
    const rowY = (v) => padT + ((vals.indexOf(v) + 0.5) / vals.length) * ph;

    // 仅在二维图中绘制核心单体物种，避免过多比较项挤爆表格
    const chartSpecies = Object.values(fam.species).filter((s) => !s.isCompare || s.id === 'S8' || s.id === 'vulcanized_rubber');

    ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
    vals.forEach((v) => {
      const y = rowY(v);
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(v > 0 ? `+${v}` : String(v), padL - 7, y + 4);
    });

    ctx.textAlign = 'center';
    cats.forEach((c, ci) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(c, colX(ci), h - 9);
    });

    const cellGroups = new Map();
    chartSpecies.forEach((sp) => {
      const k = `${sp.valence}_${sp.cat}`;
      if (!cellGroups.has(k)) cellGroups.set(k, []);
      cellGroups.get(k).push(sp);
    });
    const getPos = (sp) => {
      const grp = cellGroups.get(`${sp.valence}_${sp.cat}`) || [sp];
      const idx = grp.indexOf(sp);
      const count = grp.length;
      const offset = count > 1 ? (idx - (count - 1) / 2) * 52 : 0;
      return [colX(sp.cat) + offset, rowY(sp.valence)];
    };

    const inChart = new Set(chartSpecies.map((s) => s.id));
    fam.edges.forEach(([aId, bId]) => {
      if (!inChart.has(aId) || !inChart.has(bId)) return;
      const [ax, ay] = getPos(fam.species[aId]);
      const [bx, by] = getPos(fam.species[bId]);
      ctx.strokeStyle = 'rgba(148,163,184,0.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    });

    hitNodes = [];
    chartSpecies.forEach((sp) => {
      const [x, y] = getPos(sp);
      const isActive = sp.id === state.speciesId;
      const boxW = Math.min(72, Math.max(40, sp.formula.length * 10 + 14));
      const boxH = 24;
      ChemLab.ChartUtils.drawRoundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 6);
      ctx.fillStyle = isActive ? fam.accent : 'rgba(15, 23, 42, 0.94)';
      ctx.fill();
      ctx.strokeStyle = isActive ? '#f8fafc' : fam.accent;
      ctx.lineWidth = isActive ? 2 : 1.2;
      ctx.stroke();
      ctx.fillStyle = isActive ? '#060a12' : '#f1f5f9';
      ctx.font = `${isActive ? '700' : '500'} 10.5px "Inter", "Microsoft YaHei UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sp.formula, x, y + 4);
      hitNodes.push({ id: sp.id, x: x - boxW / 2, y: y - boxH / 2, w: boxW, h: boxH });
    });
  }

  function syncDock() {
    if (state.speciesId === 'N_energy_history') {
      const stages = Data.N_HISTORY_STAGES;
      const st = stages[state.nHistoryStage] || stages[0];
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-step-btn" id="elHistPrev">上一时期</button>
          <span class="dock-tour-label">${st.era}（${state.nHistoryStage + 1} / ${stages.length}）</span>
          <button type="button" class="dock-step-btn is-primary" id="elHistNext">下一时期</button>
        </div>
      `);
      $('elHistPrev').addEventListener('click', () => {
        state.nHistoryStage = (state.nHistoryStage + stages.length - 1) % stages.length;
        updateScene(true);
      });
      $('elHistNext').addEventListener('click', () => {
        state.nHistoryStage = (state.nHistoryStage + 1) % stages.length;
        updateScene(true);
      });
      return;
    }

    if (state.speciesId === 'vulcanized_rubber') {
      ui.setDock(`
        <div class="dock-row">
          <span class="dock-tour-label">硫化交联度</span>
          <input type="range" id="elRngVulc" min="0" max="1" step="0.02" value="${state.vulcanization}" aria-label="硫化交联程度">
          <span class="dock-val tabular" id="elValVulc">${Math.round(state.vulcanization * 100)}%</span>
        </div>
      `);
      $('elRngVulc').addEventListener('input', (e) => {
        state.vulcanization = Number(e.target.value);
        $('elValVulc').textContent = Math.round(state.vulcanization * 100) + '%';
        updateScene(false);
      });
      return;
    }

    const fam = Data.ELEMENT_FAMILIES[state.family];
    const tour = fam.tour;
    const example = global.OrbitalLab.BondExamples[state.speciesId];
    const idx = tour.indexOf(state.speciesId);
    state.tourIndex = idx;
    ui.setDock(`
      <div class="dock-row">
        <button type="button" class="dock-step-btn" id="elTourPrev">上一步</button>
        <span class="dock-tour-label">${fam.species[state.speciesId].formula}${idx<0?'': '（'+(idx+1)+' / '+tour.length+'）'}</span>
        ${example ? '<button class="dock-step-btn is-primary" id="elOverlap">'+example.title+'</button>' : ''}
        <button type="button" class="dock-step-btn is-primary" id="elTourNext">下一步</button>
      </div>
    `);
    if (example) $('elOverlap').onclick=()=>ChemLab.Platform.switchTopic('orbitals',{subMode:'bonding',demo:example.key});
    $('elTourPrev').addEventListener('click', () => {
      state.speciesId = tour[(Math.max(0,state.tourIndex) + tour.length - 1) % tour.length];
      updateScene(true);
    });
    $('elTourNext').addEventListener('click', () => {
      state.speciesId = tour[(state.tourIndex + 1) % tour.length];
      updateScene(true);
    });
  }

  function updateScene(resetCamera) {
    const fam = Data.ELEMENT_FAMILIES[state.family];
    const sp = fam.species[state.speciesId] || Object.values(fam.species)[0];
    state.speciesId = sp.id;

    host.clearContent();
    host.contentGroup.add(buildSpecies3D(sp.id));

    const valStr = sp.valence > 0 ? `+${sp.valence}` : String(sp.valence);
    if (sp.id === 'N_energy_history') {
      const st = Data.N_HISTORY_STAGES[state.nHistoryStage] || Data.N_HISTORY_STAGES[0];
      ui.setHeader(st.title, `${st.era} · ${st.moleculeName}`);
      $('elInfoTitle').textContent = st.moleculeName;
      $('elKvVal').textContent = st.era;
      $('elKvShape').textContent = st.shapeLabel;
      $('elKvAngle').textContent = st.bondMetric;
      $('elKvHybrid').textContent = st.hybridNote;
      $('elEquation').textContent = st.equation;
      $('elTeachMount').innerHTML = ui.renderTeachCard(st);
    } else {
      ui.setHeader(`${sp.formula} · ${sp.name}`, `${fam.label} · ${sp.shape}`);
      $('elInfoTitle').textContent = `${sp.formula}（${sp.name}）`;
      $('elKvVal').textContent = valStr;
      $('elKvShape').textContent = sp.shape;
      $('elKvAngle').textContent = sp.angle;
      $('elKvHybrid').textContent = sp.hybrid;
      $('elEquation').textContent = sp.equation;
      $('elTeachMount').innerHTML = ui.renderTeachCard(sp);
    }
    const legend = [...fam.legend];
    if (['NO2','NO3','SO2','SO4','ClO3','ClO4'].includes(sp.id)) {
      legend.push({ color: '#94a3b8', label: '等价键仅示连接，不标键级' });
    }
    if (['NO','NO2'].includes(sp.id)) legend.push({ color: '#fde047', label: '单点示未成对电子' });
    ui.setLegend(legend);
    ui.renderBridgeButton('elBridgeMount', sp.bridge || {
      label: '下一专题：溶液酸碱强弱成因与滴定',
      topic: 'acidbase',
      options: { subMode: 'strength' }
    });

    document.querySelectorAll('#elSegFamily button').forEach((b) => b.classList.toggle('is-active', b.dataset.fam === state.family));
    populateFeatured();
    drawValenceCategoryChart();
    syncDock();

    if (resetCamera) {
      const isWide = sp.id === 'Cl2_Br2' || sp.id === 'O2_S8' || sp.id === 'H2O_H2S' || sp.id === 'vulcanized_rubber' || sp.id === 'Sn_chain' || sp.id === 'N_energy_history';
      const baseR = sp.id === 'N_energy_history' ? (state.nHistoryStage === 1 ? 13.0 : 12.6) : (isWide ? 12.2 : 9.4);
      const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
      const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.86)) : baseR;
      host.controller.setDefaultState(0.28, 1.18, radius, [0, 0, 0]);
      host.controller.animateTo(0.28, 1.18, radius, [0, 0, 0]);
    }
  }

  ChemLab.Platform.registerModule({
    id: 'elements',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;
      if (options && options.family && Data.ELEMENT_FAMILIES[options.family]) {
        state.family = options.family;
      }
      if (options && options.speciesId) {
        state.speciesId = options.speciesId;
        if (state.speciesId === 'N_energy_history') state.nHistoryStage = 0;
      }
      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#elSegFamily button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.family = btn.dataset.fam;
          state.speciesId = Data.ELEMENT_FAMILIES[state.family].tour[0];
          updateScene(true);
        });
      });

      $('elSelFeatured').addEventListener('change', (e) => {
        state.speciesId = e.target.value;
        updateScene(true);
      });

      $('elChkLone').addEventListener('change', (e) => {
        state.showLonePairs = e.target.checked;
        updateScene(false);
      });

      $('elChart2D').addEventListener('click', (e) => {
        const rect = e.target.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        for (const n of hitNodes) {
          if (mx >= n.x && mx <= n.x + n.w && my >= n.y && my <= n.y + n.h) {
            state.speciesId = n.id;
            updateScene(true);
            break;
          }
        }
      });

      updateScene(true);
    },
    update(dt, now) {
      if (!animCtx) return;
      const t = now * 0.001;
      if (animCtx.type === 'polarize') {
        if (animCtx.brCloud) {
          const wob = Math.sin(t * 2.2) * 0.18;
          animCtx.brCloud.scale.set(2.25 + wob, 1.48 - wob * 0.4, 1.48 - wob * 0.4);
          animCtx.brCloud.position.x = Math.sin(t * 2.2) * 0.18;
        }
        if (animCtx.clCloud) {
          const cwob = Math.sin(t * 2.2) * 0.03;
          animCtx.clCloud.scale.set(1.48 + cwob, 0.92, 0.92);
        }
      } else if (animCtx.type === 'sn_wave') {
        animCtx.nodes.forEach((n) => {
          n.atom.position.y = n.baseY + Math.sin(t * 1.8 + n.ang) * 0.14;
        });
      } else if (animCtx.type === 'n_hist_gas') {
        if (animCtx.ring) animCtx.ring.rotation.x = t * 0.9;
        animCtx.gasMols.forEach((item) => {
          const pulse = (Math.sin(t * 1.45 + item.phase) + 1) * 0.5;
          item.mesh.position.copy(item.base).addScaledVector(item.dir, pulse);
        });
      } else if (animCtx.type === 'n_hist_spin') {
        if (animCtx.mol) animCtx.mol.rotation.y = Math.sin(t * 0.55) * 0.52;
        if (animCtx.cage) animCtx.cage.rotation.y = t * 0.14;
      } else if (animCtx.type === 'n_hist_haber') {
        if (animCtx.arrRing) animCtx.arrRing.rotation.x = t * 0.9;
        animCtx.reactMols.forEach((item) => {
          item.mesh.position.x = item.base.x + Math.sin(t * 1.3 + item.phase) * 0.24;
        });
        animCtx.nh3Mols.forEach((item) => {
          item.mesh.position.y = item.base.y + Math.sin(t * 1.5 + item.phase) * 0.16;
        });
      } else if (animCtx.type === 'n_hist_airbag') {
        if (animCtx.trigRing) animCtx.trigRing.rotation.x = t * 1.2;
        const puff = 0.86 + (Math.sin(t * 1.65) + 1) * 0.11;
        if (animCtx.bagShell) animCtx.bagShell.scale.setScalar(puff);
        if (animCtx.bagWire) animCtx.bagWire.scale.setScalar(puff);
        animCtx.n2Mols.forEach((item) => {
          const s = 0.78 + (Math.sin(t * 1.65 + item.phase) + 1) * 0.2;
          item.mesh.position.copy(item.base).multiplyScalar(s);
        });
      } else if (animCtx.type === 'rubber') {
        // 未硫化时链间大幅错位滑移；硫化度越高，锁得越紧且仅小幅弹性回弹
        const mobility = 1.0 - animCtx.vulc * 0.88;
        const shear = Math.sin(t * 1.25) * 0.72 * mobility;
        animCtx.chains[0].group.position.x = shear;
        animCtx.chains[2].group.position.x = -shear;
      }
    },
    resize() {
      if (ui && ui.isPanelOpen()) drawValenceCategoryChart();
    },
    unmount() {
      animCtx = null;
    }
  });
})(window);
