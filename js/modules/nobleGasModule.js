(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Charts = ChemLab.ChartUtils;
  const Data = ChemLab.NobleGasData;

  const state = {
    subMode: 'trend',        // 'trend' | 'discharge' | 'fluorides'
    polarizeIntensity: 0.72, // 0 ~ 1
    gasKey: 'Ne',            // 'He' | 'Ne' | 'Ar' | 'Kr' | 'Xe'
    dischargeOn: true,
    voltage: 0.78,           // 0 ~ 1
    fluorideId: 'XeF4',      // 'XeF4' | 'XeF2'
    showLonePairs: true
  };

  let host = null;
  let ui = null;
  let animCtx = null;

  const $ = (id) => document.getElementById(id);

  function createNobleAtom(symbol, pos, sphereRadius, colorInt, emissiveInt, labelScale) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const p = pos && pos.isVector3 ? pos : new THREE.Vector3(pos[0], pos[1], pos[2]);
    const sphere = Core.createAtomSphere(new THREE.Vector3(0, 0, 0), sphereRadius, colorInt, emissiveInt);
    g.add(sphere);
    const lbl = Core.createTextSprite(symbol, {
      fontSize: 30,
      color: '#0f172a',
      weight: 700,
      scale: labelScale || Math.max(0.24, sphereRadius * 1.15)
    });
    lbl.position.set(0, 0, 0);
    g.add(lbl);
    g.position.copy(p);
    return g;
  }

  function createDashedLoop(points, colorInt, opacity) {
    const THREE = global.THREE;
    const closed = points.concat([points[0].clone()]);
    const geo = new THREE.BufferGeometry().setFromPoints(closed);
    const mat = new THREE.LineDashedMaterial({
      color: colorInt,
      dashSize: 0.16,
      gapSize: 0.12,
      transparent: true,
      opacity: opacity !== undefined ? opacity : 0.45
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <h2>专题子模式</h2>
        <div class="segmented" id="ngSubTabs">
          <button type="button" data-sub="trend" class="is-active">闭壳层与极化</button>
          <button type="button" data-sub="discharge">霓虹放电光谱</button>
          <button type="button" data-sub="fluorides">高压氟化物</button>
        </div>

        <div id="ngGasCtrl" style="margin-top:12px;" hidden>
          <div class="field-col" style="display:flex;">
            <span class="field-label">选择放电管内气体</span>
            <div class="segmented" id="ngGasTabs">
              <button type="button" data-gas="He">He</button>
              <button type="button" data-gas="Ne">Ne</button>
              <button type="button" data-gas="Ar">Ar</button>
              <button type="button" data-gas="Kr">Kr</button>
              <button type="button" data-gas="Xe">Xe</button>
            </div>
          </div>
        </div>

        <div id="ngFluCtrl" style="margin-top:12px;" hidden>
          <div class="field-col" style="display:flex;">
            <span class="field-label">选择氙氟化物构型</span>
            <div class="segmented" id="ngFluTabs">
              <button type="button" data-flu="XeF4">XeF₄（平面正方形）</button>
              <button type="button" data-flu="XeF2">XeF₂（直线型）</button>
            </div>
          </div>
          <div class="toggle-grid" style="margin-top:10px;">
            <label class="switch-inline" style="grid-column:span 2;">
              <input type="checkbox" id="ngChkLone" checked>
              <span>显示孤对电子云瓣</span>
            </label>
          </div>
        </div>
      </div>

      <div class="panel-section">
        <h2 id="ngChartTitle">范德华半径与沸点递变</h2>
        <canvas id="ngChart2D" class="chart-canvas" height="196" style="height:196px;"></canvas>
      </div>

      <div class="panel-section">
        <h2 id="ngInfoTitle">0 族闭壳层递变规律</h2>
        <div class="kv-list" id="ngKvList"></div>
        <div class="equation-box math-font" id="ngEquation"></div>
        <div id="ngTeachMount"></div>
        <div id="ngBridgeMount"></div>
      </div>
    `;
  }

  /* ==================== 3D Scene Builders ==================== */

  function buildTrendScene() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const items = [];

    // 底部方向箭头参考线
    const axisY = -1.72;
    const pts = [new THREE.Vector3(-6.2, axisY, 0), new THREE.Vector3(6.2, axisY, 0)];
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 })
    ));
    const arrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.34, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
    );
    arrowCone.position.set(6.25, axisY, 0);
    arrowCone.rotation.z = -Math.PI / 2;
    g.add(arrowCone);

    const trendNote = Core.createTextSprite('电子层增多 → 极化率增大 · 色散力增强 · 沸点升高', {
      fontSize: 22,
      color: '#bae6fd',
      bg: 'rgba(15,23,42,0.72)',
      border: 'rgba(56,189,248,0.28)',
      scale: 0.25
    });
    trendNote.position.set(0, -3.26, 0);
    g.add(trendNote);

    Data.GAS_ORDER.forEach((key, idx) => {
      const info = Data.GASES[key];
      const atomGroup = new THREE.Group();
      atomGroup.position.set(info.posX, 0.26, 0);

      // 原子核 + 元素符号
      const coreRadius = 0.20 + idx * 0.036;
      atomGroup.add(createNobleAtom(info.symbol, [0, 0, 0], coreRadius, info.colorInt, info.emissiveInt, 0.26 + idx * 0.025));

      // 内层电子壳层细环 + 最外层发光电子微粒
      const shellCount = info.shells.length;
      const shellRings = [];
      for (let s = 0; s < shellCount; s++) {
        const frac = (s + 1) / shellCount;
        const rr = coreRadius + 0.14 + (info.cloudRadius - coreRadius - 0.18) * frac;
        const ringMat = new THREE.MeshBasicMaterial({
          color: info.colorInt,
          transparent: true,
          opacity: 0.28 + (s === shellCount - 1 ? 0.24 : 0.06)
        });
        const ringMesh = new THREE.Mesh(
          new THREE.TorusGeometry(rr, s === shellCount - 1 ? 0.018 : 0.012, 8, 48),
          ringMat
        );
        const rx = 0.35 + ((idx * 0.37 + s * 0.58) % 1.4);
        const ry = 0.25 + ((idx * 0.22 + s * 0.72) % 1.5);
        ringMesh.rotation.set(rx, ry, 0);
        atomGroup.add(ringMesh);
        shellRings.push({ mesh: ringMesh, speedX: 0.22 + s * 0.08, speedY: 0.31 - s * 0.05 });

        if (s === shellCount - 1) {
          const eCount = info.shells[s];
          const beadGeo = new THREE.SphereGeometry(0.038, 10, 10);
          const beadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
          for (let e = 0; e < eCount; e++) {
            const ang = (e / eCount) * Math.PI * 2;
            const bead = new THREE.Mesh(beadGeo, beadMat);
            bead.position.set(Math.cos(ang) * rr, Math.sin(ang) * rr, 0);
            ringMesh.add(bead);
          }
        }
      }

      // 球对称闭壳层半透明电子云包络
      const cloudMat = Core.createIsoMaterial(info.colorInt, info.symbol === 'Kr' ? 0.21 : 0.26);
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(info.cloudRadius, 36, 26), cloudMat);
      atomGroup.add(cloud);

      // 瞬时偶极标记（在 Kr 与 Xe 两侧交替显示 δ+ / δ-）
      let dipole = null;
      if (info.symbol === 'Kr' || info.symbol === 'Xe') {
        const offX = info.cloudRadius * 0.79;
        const offY = info.cloudRadius * 0.86;
        const mkSp = (txt, col, bg) => Core.createTextSprite(txt, {
          fontSize: 28,
          color: col,
          bg,
          scale: 0.32
        });
        const dpL = mkSp('δ⁺', '#7dd3fc', 'rgba(15,23,42,0.72)');
        const dnR = mkSp('δ⁻', '#fda4af', 'rgba(15,23,42,0.72)');
        const dnL = mkSp('δ⁻', '#fda4af', 'rgba(15,23,42,0.72)');
        const dpR = mkSp('δ⁺', '#7dd3fc', 'rgba(15,23,42,0.72)');
        dpL.position.set(-offX, offY, 0);
        dnR.position.set(offX, offY, 0);
        dnL.position.set(-offX, offY, 0);
        dpR.position.set(offX, offY, 0);
        dpL.material.opacity = 0;
        dnR.material.opacity = 0;
        dnL.material.opacity = 0;
        dpR.material.opacity = 0;
        atomGroup.add(dpL, dnR, dnL, dpR);
        dipole = { dpL, dnR, dnL, dpR, offX };
      }

      // 下方对齐标签（清晰区分共价半径与范德华半径）
      const lblTop = Core.createTextSprite(`${info.symbol} · ${info.config}`, {
        fontSize: 24,
        color: info.colorHex,
        bg: 'rgba(15,23,42,0.80)',
        border: 'rgba(148,163,184,0.28)',
        scale: 0.27
      });
      lblTop.position.set(info.posX, -2.06, 0);

      const lblRad = Core.createTextSprite(`共价 ${info.covalentRadius} / 范德华 ${info.vdwRadius} pm`, {
        fontSize: 19,
        color: '#cbd5e1',
        scale: 0.21
      });
      lblRad.position.set(info.posX, -2.44, 0);

      const lblBp = Core.createTextSprite(`沸点 ${info.boilingC}°C`, {
        fontSize: 20,
        color: '#fef08a',
        scale: 0.22
      });
      lblBp.position.set(info.posX, -2.76, 0);

      g.add(atomGroup, lblTop, lblRad, lblBp);
      items.push({ info, cloud, shellRings, dipole, phase: idx < 3 ? idx * 0.85 : 2.55 });
    });

    animCtx = { type: 'trend', items };
    return g;
  }

  function buildDischargeScene() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const info = Data.GASES[state.gasKey];
    const tubeLen = 7.6;
    const tubeR = 1.12;

    // 玻璃外管
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 48, 1, true), glassMat);
    tube.rotation.z = Math.PI / 2;
    g.add(tube);

    // 管口玻璃高光环
    [-tubeLen / 2, tubeLen / 2].forEach((xx) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(tubeR, 0.048, 14, 56),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.58, roughness: 0.2 })
      );
      rim.rotation.y = Math.PI / 2;
      rim.position.x = xx;
      g.add(rim);
    });

    // 金属端帽与电极环（左侧阴极 −，右侧阳极 +）
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.78 });
    [-1, 1].forEach((sgn) => {
      const capX = sgn * (tubeLen / 2 + 0.28);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(tubeR + 0.06, tubeR + 0.06, 0.56, 36), metalMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = capX;
      g.add(cap);

      // 内伸电极环
      const elecCol = sgn < 0 ? 0x38bdf8 : 0xf97316;
      const elecRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.07, 12, 36),
        new THREE.MeshStandardMaterial({ color: elecCol, emissive: elecCol, emissiveIntensity: 0.28, metalness: 0.7, roughness: 0.25 })
      );
      elecRing.rotation.y = Math.PI / 2;
      elecRing.position.x = sgn * (tubeLen / 2 - 0.36);
      g.add(elecRing);

      // 接线柱
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.52, 18), metalMat);
      post.rotation.z = Math.PI / 2;
      post.position.x = sgn * (tubeLen / 2 + 0.74);
      g.add(post);

      // 极性标签
      const polLabel = Core.createTextSprite(sgn < 0 ? '阴极 (−)' : '阳极 (+)', {
        fontSize: 24,
        color: sgn < 0 ? '#7dd3fc' : '#fdba74',
        bg: 'rgba(15,23,42,0.8)',
        border: sgn < 0 ? 'rgba(56,189,248,0.4)' : 'rgba(249,115,22,0.4)',
        scale: 0.28
      });
      polLabel.position.set(sgn * (tubeLen / 2 + 0.32), 1.62, 0);
      g.add(polLabel);
    });

    // 简易支架托环
    [-2.5, 2.5].forEach((xx) => {
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 0.88, 12),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 })
      );
      stand.position.set(xx, -tubeR - 0.42, 0);
      g.add(stand);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.08, 20),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 })
      );
      base.position.set(xx, -tubeR - 0.86, 0);
      g.add(base);
    });

    // 内部发光辉光核心 + 外层辉光包络
    const coreMat = new THREE.MeshBasicMaterial({
      color: info.colorInt,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, tubeLen - 0.82, 32), coreMat);
    coreGlow.rotation.z = Math.PI / 2;
    g.add(coreGlow);

    const haloMat = new THREE.MeshBasicMaterial({
      color: info.colorInt,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const outerHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, tubeLen - 0.72, 32), haloMat);
    outerHalo.rotation.z = Math.PI / 2;
    g.add(outerHalo);

    // 中心原子能级跃迁参考环
    const levelRings = [];
    [0.36, 0.64, 0.90].forEach((rr, i) => {
      const rMat = new THREE.MeshBasicMaterial({
        color: info.colorInt,
        transparent: true,
        opacity: 0.22 + i * 0.08
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.016, 8, 40), rMat);
      rMesh.rotation.set(0.35 + i * 0.42, 0.85 - i * 0.3, 0);
      g.add(rMesh);
      levelRings.push(rMesh);
    });

    // 加速电子 e-（从阴极 − 向阳极 + 轴向运动）
    const electrons = [];
    const eGeo = new THREE.SphereGeometry(0.055, 10, 10);
    for (let i = 0; i < 14; i++) {
      const eMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92
      });
      const eMesh = new THREE.Mesh(eGeo, eMat);
      const tPos = i / 14;
      const rad = 0.14 + (i % 4) * 0.16;
      const ang = i * 1.9;
      eMesh.position.set(-3.3 + tPos * 6.6, Math.sin(ang) * rad, Math.cos(ang) * rad);
      g.add(eMesh);
      electrons.push({
        mesh: eMesh,
        progress: tPos,
        speed: 0.35 + (i % 5) * 0.07,
        rad,
        ang
      });
    }

    // 特征发射光子粒子（颜色取自该气体真实明线光谱）
    const photons = [];
    const pGeo = new THREE.SphereGeometry(0.068, 12, 12);
    const lines = info.emissionLines;
    for (let i = 0; i < 18; i++) {
      const line = lines[i % lines.length];
      const hex = Data.wavelengthToHex(line.nm);
      const pMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const pMesh = new THREE.Mesh(pGeo, pMat);
      const xBase = -2.8 + (i / 17) * 5.6;
      const theta = i * 2.39996;
      pMesh.position.set(xBase, 0, 0);
      g.add(pMesh);
      photons.push({
        mesh: pMesh,
        xBase,
        theta,
        phase: i * 0.55,
        speed: 0.72 + (i % 3) * 0.24,
        maxR: 0.72 + (i % 3) * 0.12
      });
    }

    // 管下方状态标签
    const tubeLbl = Core.createTextSprite(`${info.symbol}（${info.name}）放电管 · ${info.glowLabel}辉光`, {
      fontSize: 25,
      color: info.colorHex,
      bg: 'rgba(15,23,42,0.82)',
      border: 'rgba(148,163,184,0.3)',
      scale: 0.29
    });
    tubeLbl.position.set(0, -1.82, 0);
    g.add(tubeLbl);

    animCtx = {
      type: 'discharge',
      coreMat,
      haloMat,
      levelRings,
      electrons,
      photons,
      gasColor: info.colorInt
    };
    return g;
  }

  function buildFluorideScene() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const id = state.fluorideId;

    // 中心 Xe 原子
    g.add(createNobleAtom('Xe', [0, 0, 0], 0.56, 0x38bdf8, 0x0369a1, 0.42));

    const loneGroup = new THREE.Group();
    if (id === 'XeF4') {
      const d = 2.25;
      const fPts = [
        V(d, 0, 0),
        V(0, 0, d),
        V(-d, 0, 0),
        V(0, 0, -d)
      ];
      fPts.forEach((fp) => {
        g.add(Core.createElementAtom('F', fp, 1.15, 'F'));
        g.add(Core.createBondCylinder(V(0, 0, 0), fp, 0.088, 0x94a3b8, 1));
      });
      // 平面正方形轮廓参考线
      g.add(createDashedLoop(fPts, 0x86efac, 0.48));

      // 键角 90°
      g.add(Core.createAngleArc(V(1, 0, 0), V(0, 0, 1), 1.18, '90°', 0xfde047));

      // 轴向 ±y 各 1 对孤对电子云瓣
      if (state.showLonePairs) {
        loneGroup.add(Core.createLonePairLobe(V(0, 0.25, 0), V(0, 1, 0), 1.62, 0xfbbf24));
        loneGroup.add(Core.createLonePairLobe(V(0, -0.25, 0), V(0, -1, 0), 1.62, 0xfbbf24));
        const lpLbl = Core.createTextSprite('轴向孤对（2 对）', {
          fontSize: 22,
          color: '#fef08a',
          bg: 'rgba(15,23,42,0.78)',
          border: 'rgba(251,191,36,0.38)',
          scale: 0.26
        });
        lpLbl.position.set(1.25, 1.95, 0);
        loneGroup.add(lpLbl);
        g.add(loneGroup);
      }

      const tag = Core.createTextSprite('XeF₄ · 平面正方形 AX₄E₂', {
        fontSize: 26,
        color: '#bae6fd',
        bg: 'rgba(15,23,42,0.82)',
        border: 'rgba(56,189,248,0.4)',
        scale: 0.30
      });
      tag.position.set(0, -2.55, 0);
      g.add(tag);
    } else {
      // XeF2 直线型：轴向 ±y 上下 2 个 F，赤道面 120° 均布 3 对孤对电子（0°, 120°, 240° 留出 -x 方向显示 180° 弧）
      const d = 2.35;
      const fTop = V(0, d, 0);
      const fBot = V(0, -d, 0);
      [fTop, fBot].forEach((fp) => {
        g.add(Core.createElementAtom('F', fp, 1.18, 'F'));
        g.add(Core.createBondCylinder(V(0, 0, 0), fp, 0.092, 0x94a3b8, 1));
      });

      // 180° 键角弧（右手定则绕 +z 轴从 +y 经 -x 转向 -y，避开 0°/120°/240° 孤对）
      g.add(Core.createAngleArc(V(0, 1, 0), V(0, -1, 0), 1.32, '180°', 0xfde047));

      // 赤道面 3 对孤对电子云瓣
      if (state.showLonePairs) {
        const ringPts = [];
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          ringPts.push(V(Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95));
        }
        loneGroup.add(createDashedLoop(ringPts, 0xfbbf24, 0.42));

        [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].forEach((ang) => {
          const dir = V(Math.cos(ang), 0, Math.sin(ang));
          loneGroup.add(Core.createLonePairLobe(dir.clone().multiplyScalar(0.24), dir, 1.56, 0xfbbf24));
        });

        const lpLbl = Core.createTextSprite('赤道孤对（3 对，互呈 120°）', {
          fontSize: 22,
          color: '#fef08a',
          bg: 'rgba(15,23,42,0.78)',
          border: 'rgba(251,191,36,0.38)',
          scale: 0.25
        });
        lpLbl.position.set(0, -0.55, 2.38);
        loneGroup.add(lpLbl);
        g.add(loneGroup);
      }

      const tag = Core.createTextSprite('XeF₂ · 直线型 AX₂E₃', {
        fontSize: 26,
        color: '#bae6fd',
        bg: 'rgba(15,23,42,0.82)',
        border: 'rgba(56,189,248,0.4)',
        scale: 0.30
      });
      tag.position.set(0, -3.05, 0);
      g.add(tag);
    }

    animCtx = { type: 'fluorides', loneGroup, group: g };
    return g;
  }

  /* ==================== 2D Charts ==================== */

  function drawChart2D() {
    const canvas = $('ngChart2D');
    if (!canvas) return;
    if (state.subMode === 'trend') {
      drawTrendChart(canvas);
    } else if (state.subMode === 'discharge') {
      drawSpectrumChart(canvas);
    } else {
      drawIonizationChart(canvas);
    }
  }

  function drawTrendChart(canvas) {
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 356, 196);
    const padL = 40;
    const padR = 44;
    const padT = 28;
    const padB = 28;
    const cw = w - padL - padR;
    const ch = h - padT - padB;

    // 背景网格
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const yy = padT + (ch * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(w - padR, yy);
      ctx.stroke();
    }

    // 顶部图例
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.fillRect(padL, 8, 10, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('范德华半径 (pm)', padL + 14, 12);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL + 118, 12);
    ctx.lineTo(padL + 134, 12);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(padL + 126, 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('沸点 (°C)', padL + 140, 12);

    const n = Data.GAS_ORDER.length;
    const slotW = cw / n;
    const barW = Math.min(26, slotW * 0.52);

    const rMin = 100;
    const rMax = 240;
    const bpMin = -300;
    const bpMax = -60;

    // 左轴刻度（范德华半径 pm）
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '10px "Inter", sans-serif';
    ctx.textAlign = 'right';
    [120, 160, 200, 240].forEach((val) => {
      const yy = padT + ch - ((val - rMin) / (rMax - rMin)) * ch;
      ctx.fillText(String(val), padL - 5, yy);
    });

    // 右轴刻度（沸点 °C）
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'left';
    [-280, -220, -160, -100].forEach((val) => {
      const yy = padT + ch - ((val - bpMin) / (bpMax - bpMin)) * ch;
      ctx.fillText(String(val), w - padR + 5, yy);
    });

    // 柱状：范德华半径
    const linePts = [];
    Data.GAS_ORDER.forEach((key, idx) => {
      const info = Data.GASES[key];
      const cx = padL + slotW * (idx + 0.5);
      const fracR = (info.vdwRadius - rMin) / (rMax - rMin);
      const bh = Math.max(4, fracR * ch);
      const bx = cx - barW / 2;
      const by = padT + ch - bh;

      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      Charts.drawRoundRect(ctx, bx, by, barW, bh, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 柱顶范德华半径数值（Xe 处改放在柱内上方以避免与沸点标签重叠）
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      if (idx === 4) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(String(info.vdwRadius), cx, by + 13);
      } else {
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(String(info.vdwRadius), cx, by - 7);
      }

      // X 轴元素名
      ctx.fillStyle = info.colorHex;
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.fillText(info.symbol, cx, h - 13);

      const fracBp = (info.boilingC - bpMin) / (bpMax - bpMin);
      const py = padT + ch - fracBp * ch;
      linePts.push({ cx, py, bp: info.boilingC });
    });

    // 折线：沸点 (°C)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    linePts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.cx, pt.py);
      else ctx.lineTo(pt.cx, pt.py);
    });
    ctx.stroke();

    linePts.forEach((pt, idx) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(pt.cx, pt.py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(pt.cx, pt.py, 2.9, 0, Math.PI * 2);
      ctx.fill();

      // 错开标记沸点数值防止与柱顶数值重合
      ctx.fillStyle = '#fef08a';
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      const offsetY = idx === 0 ? -12 : (idx === 4 ? -11 : 13);
      ctx.fillText(`${pt.bp}°`, pt.cx, Math.min(padT + ch - 4, Math.max(padT + 8, pt.py + offsetY)));
    });
  }

  function drawSpectrumChart(canvas) {
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 356, 196);
    const info = Data.GASES[state.gasKey];
    const padL = 14;
    const padR = 14;
    const padT = 26;
    const stripH = 11;
    const scaleH = 22;
    const specH = h - padT - stripH - scaleH - 6;
    const cw = w - padL - padR;

    const minNm = 380;
    const maxNm = 750;
    const nmToX = (nm) => padL + ((nm - minNm) / (maxNm - minNm)) * cw;

    // 标题行
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${info.symbol}（${info.name}）特征发射明线光谱（380–750 nm）`, padL, 12);

    ctx.fillStyle = state.dischargeOn && state.voltage > 0.01 ? info.colorHex : '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText(state.dischargeOn && state.voltage > 0.01 ? `${info.glowLabel}辉光` : '已熄灭', w - padR, 12);

    // 深色光谱黑底框
    ctx.fillStyle = '#04070d';
    Charts.drawRoundRect(ctx, padL, padT, cw, specH, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 底部连续参考色带
    const stripY = padT + specH + 3;
    const grad = ctx.createLinearGradient(padL, 0, padL + cw, 0);
    for (let nm = minNm; nm <= maxNm; nm += 25) {
      grad.addColorStop((nm - minNm) / (maxNm - minNm), Data.wavelengthToHex(nm));
    }
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = grad;
    ctx.fillRect(padL, stripY, cw, stripH);
    ctx.globalAlpha = 1;

    // 特征发射谱线
    const activeFactor = state.dischargeOn ? Math.max(0.12, state.voltage) : 0.14;
    let strongest = info.emissionLines[0];
    info.emissionLines.forEach((line) => {
      if (line.rel > strongest.rel) strongest = line;
      const xx = nmToX(line.nm);
      const col = Data.wavelengthToHex(line.nm);
      const inten = line.rel * activeFactor;

      // 柔和辉光
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = Math.min(0.45, inten * 0.42);
      ctx.lineWidth = 5 + line.rel * 3;
      ctx.beginPath();
      ctx.moveTo(xx, padT + 2);
      ctx.lineTo(xx, padT + specH - 2);
      ctx.stroke();

      // 锐利谱线核心
      ctx.globalAlpha = Math.min(1, 0.2 + inten * 0.88);
      ctx.lineWidth = line.rel > 0.85 ? 2.4 : (line.rel > 0.6 ? 1.8 : 1.2);
      ctx.beginPath();
      ctx.moveTo(xx, padT + 2);
      ctx.lineTo(xx, padT + specH - 2);
      ctx.stroke();
      ctx.restore();
    });

    // 标注最强发射线波长
    if (strongest) {
      const sx = nmToX(strongest.nm);
      const tag = `${strongest.nm.toFixed(1)} nm`;
      ctx.font = '600 10px "Inter", sans-serif';
      const tw = ctx.measureText(tag).width + 8;
      const bx = Math.max(padL + 2, Math.min(w - padR - tw - 2, sx - tw / 2));
      ctx.fillStyle = 'rgba(4, 7, 13, 0.86)';
      ctx.fillRect(bx, padT + 6, tw, 15);
      ctx.strokeStyle = Data.wavelengthToHex(strongest.nm);
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, padT + 6, tw, 15);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, bx + tw / 2, padT + 13.5);
    }

    // 底部波长标尺
    const tickY = stripY + stripH + 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    [400, 450, 500, 550, 600, 650, 700, 750].forEach((nm) => {
      const xx = nmToX(nm);
      ctx.beginPath();
      ctx.moveTo(xx, tickY);
      ctx.lineTo(xx, tickY + 4);
      ctx.stroke();
      const label = nm === 750 ? '750' : String(nm);
      ctx.fillText(label, nm === 750 ? xx - 4 : xx, tickY + 6);
    });
  }

  function drawIonizationChart(canvas) {
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 356, 196);
    const padL = 44;
    const padR = 16;
    const padT = 26;
    const padB = 28;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const maxVal = 2600;

    // 网格线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '10px "Inter", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    [0, 500, 1000, 1500, 2000, 2500].forEach((val) => {
      const yy = padT + ch - (val / maxVal) * ch;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(w - padR, yy);
      ctx.stroke();
      ctx.fillText(String(val), padL - 6, yy);
    });

    // 标题
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('第一电离能 I₁（kJ/mol）与 O₂ 对比', padL, 12);

    const n = Data.GAS_ORDER.length;
    const slotW = cw / n;
    const barW = Math.min(34, slotW * 0.56);

    Data.GAS_ORDER.forEach((key, idx) => {
      const info = Data.GASES[key];
      const cx = padL + slotW * (idx + 0.5);
      const bh = (info.ie1 / maxVal) * ch;
      const bx = cx - barW / 2;
      const by = padT + ch - bh;
      const isXe = key === 'Xe';

      ctx.fillStyle = isXe ? 'rgba(56, 189, 248, 0.72)' : 'rgba(100, 116, 139, 0.52)';
      Charts.drawRoundRect(ctx, bx, by, barW, bh, 3);
      ctx.fill();
      ctx.strokeStyle = isXe ? '#7dd3fc' : 'rgba(148, 163, 184, 0.52)';
      ctx.lineWidth = isXe ? 1.5 : 1;
      ctx.stroke();

      ctx.fillStyle = isXe ? '#bae6fd' : '#e2e8f0';
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(info.ie1), cx, by - 4);

      ctx.fillStyle = isXe ? '#38bdf8' : '#cbd5e1';
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(info.symbol, cx, padT + ch + 7);
    });

    // O₂ 第一电离能参考虚线 (1165 kJ/mol)
    const o2Y = padT + ch - (Data.O2_IE1 / maxVal) * ch;
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, o2Y);
    ctx.lineTo(w - padR, o2Y);
    ctx.stroke();
    ctx.restore();

    const refText = `O₂ 参考线 ${Data.O2_IE1} kJ/mol`;
    ctx.font = '600 9.5px "Inter", "PingFang SC", sans-serif';
    const rw = ctx.measureText(refText).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(padL + 4, o2Y - 17, rw, 14);
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(refText, padL + 9, o2Y - 10);
  }

  /* ==================== Dock & UI Sync ==================== */

  function syncDock() {
    if (state.subMode === 'trend') {
      const pct = Math.round(state.polarizeIntensity * 100);
      ui.setDock(`
        <div class="dock-row">
          <span>瞬时极化演示强度</span>
          <input type="range" id="ngPolarSlider" min="0" max="100" step="1" value="${pct}">
          <span class="dock-val tabular" id="ngPolarVal">${pct}%</span>
        </div>
      `);
      const slider = $('ngPolarSlider');
      if (slider) {
        slider.addEventListener('input', (e) => {
          state.polarizeIntensity = Number(e.target.value) / 100;
          const v = $('ngPolarVal');
          if (v) v.textContent = `${e.target.value}%`;
        });
      }
    } else if (state.subMode === 'discharge') {
      const pct = Math.round(state.voltage * 100);
      ui.setDock(`
        <div class="dock-row">
          <button type="button" id="ngDischargeToggle" class="dock-step-btn ${state.dischargeOn ? 'is-primary' : ''}">${state.dischargeOn ? '关闭放电' : '开启放电'}</button>
          <span>激发电压</span>
          <input type="range" id="ngVoltSlider" min="0" max="100" step="1" value="${pct}">
          <span class="dock-val tabular" id="ngVoltVal">${pct}%</span>
        </div>
      `);
      const btn = $('ngDischargeToggle');
      const slider = $('ngVoltSlider');
      if (btn) {
        btn.addEventListener('click', () => {
          toggleDischarge();
        });
      }
      if (slider) {
        slider.addEventListener('input', (e) => {
          state.voltage = Number(e.target.value) / 100;
          const v = $('ngVoltVal');
          if (v) v.textContent = `${e.target.value}%`;
          drawChart2D();
        });
      }
    } else {
      ui.setDock('');
    }
  }

  function toggleDischarge() {
    state.dischargeOn = !state.dischargeOn;
    const btn = $('ngDischargeToggle');
    if (btn) {
      btn.textContent = state.dischargeOn ? '关闭放电' : '开启放电';
      btn.classList.toggle('is-primary', state.dischargeOn);
    }
    drawChart2D();
  }

  function renderKv(rows) {
    const el = $('ngKvList');
    if (!el) return;
    el.innerHTML = rows.map((r) => `
      <div class="kv-item">
        <span>${r.k}</span>
        <span class="${r.tab ? 'tabular' : ''}">${r.v}</span>
      </div>
    `).join('');
  }

  function applyCameraForSubMode() {
    const isWide = state.subMode === 'trend' || state.subMode === 'discharge';
    const baseR = state.subMode === 'trend' ? 13.8 : (state.subMode === 'discharge' ? 11.4 : 8.6);
    const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
    const radius = asp < 1.15 && isWide ? Math.min(26, baseR / (asp * 0.78)) : baseR;
    const theta = state.subMode === 'fluorides' ? 0.56 : 0.0;
    const phi = state.subMode === 'fluorides' ? 1.12 : 1.48;
    const target = state.subMode === 'trend' ? [0, -0.45, 0] : [0, -0.1, 0];
    host.controller.setDefaultState(theta, phi, radius, target);
    host.controller.animateTo(theta, phi, radius, target);
  }

  function refreshScene(resetCamera) {
    host.clearContent();
    animCtx = null;

    document.querySelectorAll('#ngSubTabs button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.sub === state.subMode);
    });
    document.querySelectorAll('#ngGasTabs button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.gas === state.gasKey);
    });
    document.querySelectorAll('#ngFluTabs button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.flu === state.fluorideId);
    });

    const gasCtrl = $('ngGasCtrl');
    const fluCtrl = $('ngFluCtrl');
    if (gasCtrl) gasCtrl.hidden = state.subMode !== 'discharge';
    if (fluCtrl) fluCtrl.hidden = state.subMode !== 'fluorides';

    if (state.subMode === 'trend') {
      host.contentGroup.add(buildTrendScene());
      ui.setHeader('稀有气体的电子云与沸点', '闭壳层原子的瞬时极化 · 壳层线仅示意排布，电子没有固定路径');
      ui.setLegend([
        { color: '#fde68a', label: 'He / 电子壳层' },
        { color: '#ff5a36', label: 'Ne 闭壳层' },
        { color: '#818cf8', label: 'Ar 闭壳层' },
        { color: '#f1f5f9', label: 'Kr 易极化云' },
        { color: '#38bdf8', label: 'Xe 强极化云' }
      ]);
      $('ngChartTitle').textContent = '范德华半径（pm）与沸点（°C）递变';
      $('ngInfoTitle').textContent = '闭壳层电子云与极化率';
      renderKv([
        { k: '价层构型', v: 'He 1s² / Ne–Xe ns²np⁶', tab: false },
        { k: '共价半径（pm）', v: '31 / 38 / 71 / 88 / 108', tab: true },
        { k: '范德华半径（pm）', v: '140 / 154 / 188 / 202 / 216', tab: true },
        { k: '沸点（°C）', v: '−269 → −108', tab: true },
        { k: '极化率（Å³）', v: '0.21 → 4.04（增强约 19 倍）', tab: true }
      ]);
      $('ngEquation').textContent = '电子层数 ↑ → 范德华半径 ↑ · 极化率 ↑ → 色散力 ↑ → 沸点 ↑';
      $('ngTeachMount').innerHTML = ui.renderTeachCard(Data.TEACH_TREND);
    } else if (state.subMode === 'discharge') {
      const info = Data.GASES[state.gasKey];
      host.contentGroup.add(buildDischargeScene());
      ui.setHeader(`霓虹放电管：${info.symbol}（${info.name}）辉光`, `电子撞击激发跃迁 · ${info.glowLabel}特征发射明线光谱`);
      ui.setLegend([
        { color: info.colorHex, label: `${info.symbol} 特征辉光（${info.glowLabel}）` },
        { color: '#fef08a', label: '加速电子 e⁻' },
        { color: '#38bdf8', label: '阴极 (−)' },
        { color: '#f97316', label: '阳极 (+)' }
      ]);
      $('ngChartTitle').textContent = '特征发射明线光谱（380–750 nm）';
      $('ngInfoTitle').textContent = `${info.symbol}（${info.name}）放电发光特征`;
      renderKv([
        { k: '电子排布', v: info.config, tab: false },
        { k: '辉光颜色', v: info.glowLabel, tab: false },
        { k: '第一电离能', v: `${info.ie1} kJ/mol`, tab: true },
        { k: '示例谱线数', v: `${info.emissionLines.length} 条选线`, tab: true },
        { k: '典型用途', v: info.dischargeApp, tab: false }
      ]);
      $('ngEquation').textContent = info.dischargeEq;
      $('ngTeachMount').innerHTML = ui.renderTeachCard({
        coreConclusion: info.glowDesc + ' 图示辉光随放电条件而变，不按线强定量合色。',
        microTheory: Data.TEACH_DISCHARGE.microTheory,
        examAndApp: Data.TEACH_DISCHARGE.examAndApp
      });
    } else {
      const flu = Data.FLUORIDES[state.fluorideId];
      host.contentGroup.add(buildFluorideScene());
      ui.setHeader(`${flu.formula} · ${flu.name}`, `打破“绝对惰性”神话 · ${flu.shape}（${flu.angle}）`);
      ui.setLegend([
        { color: '#38bdf8', label: 'Xe 中心原子' },
        { color: '#86efac', label: 'F 氟原子' },
        { color: '#fbbf24', label: '孤对电子云瓣' }
      ]);
      $('ngChartTitle').textContent = '第一电离能对比（Bartlett 1962 启示）';
      $('ngInfoTitle').textContent = `${flu.formula}（${flu.name}）结构参数`;
      renderKv([
        { k: '空间构型', v: flu.shape, tab: false },
        { k: 'F–Xe–F 键角', v: flu.angle, tab: true },
        { k: 'Xe–F 键长', v: flu.bondLen, tab: true },
        { k: 'VSEPR 类型', v: flu.vsepr, tab: false },
        { k: '孤对位置', v: flu.hybrid, tab: false }
      ]);
      $('ngEquation').textContent = flu.equation;
      $('ngTeachMount').innerHTML = ui.renderTeachCard(flu);
    }

    ui.renderBridgeButton('ngBridgeMount', Data.BRIDGE_CONFIG);
    syncDock();
    drawChart2D();

    if (resetCamera) applyCameraForSubMode();
  }

  /* ==================== Module Registration ==================== */

  ChemLab.Platform.registerModule({
    id: 'noblegas',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;

      if (options && (options.subMode === 'trend' || options.subMode === 'discharge' || options.subMode === 'fluorides')) {
        state.subMode = options.subMode;
      }
      if (options && options.gas && Data.GASES[options.gas]) {
        state.gasKey = options.gas;
      }
      if (options && options.fluoride && Data.FLUORIDES[options.fluoride]) {
        state.fluorideId = options.fluoride;
      }

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#ngSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.subMode = btn.dataset.sub;
          refreshScene(true);
        });
      });

      document.querySelectorAll('#ngGasTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.gasKey = btn.dataset.gas;
          refreshScene(false);
        });
      });

      document.querySelectorAll('#ngFluTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.fluorideId = btn.dataset.flu;
          refreshScene(true);
        });
      });

      $('ngChkLone').checked = state.showLonePairs;
      $('ngChkLone').addEventListener('change', (e) => {
        state.showLonePairs = e.target.checked;
        refreshScene(false);
      });

      refreshScene(true);
    },

    update(dt, now) {
      if (!animCtx) return;
      const t = now * 0.001;

      if (animCtx.type === 'trend') {
        const amp = state.polarizeIntensity;
        animCtx.items.forEach((item) => {
          const sinV = Math.sin(t * 2.15 + item.phase);
          const wob = sinV * item.info.polFactor * amp;
          item.cloud.scale.set(1 + wob, 1 - wob * 0.42, 1 - wob * 0.42);
          item.cloud.position.x = wob * item.info.cloudRadius * 0.42;

          item.shellRings.forEach((sr) => {
            sr.mesh.rotation.x += dt * sr.speedX;
            sr.mesh.rotation.y += dt * sr.speedY;
          });

          if (item.dipole) {
            const strength = Math.min(1, Math.abs(sinV) * 1.45) * amp;
            const posSide = sinV >= 0;
            item.dipole.dpL.material.opacity = posSide ? strength : 0;
            item.dipole.dnR.material.opacity = posSide ? strength : 0;
            item.dipole.dnL.material.opacity = posSide ? 0 : strength;
            item.dipole.dpR.material.opacity = posSide ? 0 : strength;
          }
        });
      } else if (animCtx.type === 'discharge') {
        const on = state.dischargeOn && state.voltage > 0.005;
        const v = on ? state.voltage : 0;
        const flicker = on ? (0.94 + 0.06 * Math.sin(t * 28.0) * Math.sin(t * 11.3)) : 0;

        animCtx.coreMat.opacity = on ? (0.14 + 0.68 * v) * flicker : 0;
        animCtx.haloMat.opacity = on ? (0.06 + 0.30 * v) * flicker : 0;

        animCtx.levelRings.forEach((rm, i) => {
          rm.rotation.x += dt * (0.25 + v * (0.6 + i * 0.25));
          rm.rotation.y += dt * (0.18 + v * (0.45 - i * 0.1));
          rm.material.opacity = on ? (0.16 + 0.28 * v) : 0.06;
        });

        animCtx.electrons.forEach((el) => {
          if (on) {
            el.progress += dt * el.speed * (0.35 + 1.55 * v);
            if (el.progress > 1) el.progress -= 1;
          }
          const x = -3.32 + el.progress * 6.64;
          const wob = el.ang + t * (on ? (2.0 + v * 3.0) : 0);
          el.mesh.position.set(x, Math.sin(wob) * el.rad, Math.cos(wob) * el.rad);
          el.mesh.material.opacity = on ? (0.35 + 0.65 * v) : 0;
        });

        animCtx.photons.forEach((ph) => {
          if (!on) {
            ph.mesh.material.opacity = 0;
            return;
          }
          const cyc = ((t * ph.speed * (0.45 + 1.35 * v) + ph.phase) % 1);
          const rr = 0.16 + cyc * ph.maxR;
          const ang = ph.theta + cyc * 1.4;
          ph.mesh.position.set(ph.xBase + Math.sin(t * 2 + ph.phase) * 0.25, Math.sin(ang) * rr, Math.cos(ang) * rr);
          ph.mesh.material.opacity = Math.sin(cyc * Math.PI) * (0.32 + 0.68 * v);
          const s = 0.72 + (1 - cyc) * 0.65 * v;
          ph.mesh.scale.set(s, s, s);
        });
      } else if (animCtx.type === 'fluorides' && animCtx.group) {
        animCtx.group.position.y = Math.sin(t * 1.35) * 0.08;
      }
    },

    resize() {
      if (ui && ui.isPanelOpen()) drawChart2D();
    },

    onSpace() {
      if (state.subMode === 'discharge') {
        toggleDischarge();
      }
    },

    unmount() {
      animCtx = null;
    }
  });
})(window);
