(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.TransitionData;

  const state = {
    subMode: 'iron',     // 'iron' | 'copper'
    redoxT: 0.0,         // 0 = 纯 Fe2+, 1 = 纯 Fe3+
    targetRedoxT: null,  // 动画目标 (0 | 1 | null)
    hasSCN: false,       // 滴加 KSCN 复选框
    ligandT: 0.0,        // 0 = [Cu(H2O)6]2+, 1 = [Cu(NH3)4(H2O)2]2+
    targetLigandT: null  // 动画目标 (0 | 1 | null)
  };

  let host = null;
  let ui = null;
  let lastChartRedox = -1;
  let lastChartSCN = null;
  let lastChartLigand = -1;
  let lastStatusText = '';

  // Iron 3D refs
  let ironBeaker = null;
  let ironParticles = [];
  let ironDrops = [];
  let ironStatusSprite = null;
  let ironDropMode = null; // 'cl2' | 'fe' | null

  // Copper 3D refs
  let cuCoreMesh = null;
  let cuInnerHalo = null;
  let cuOuterHalo = null;
  let cuEqSlots = [];
  let cuPrecipParticles = [];
  let cuBondLabelGroup = null;
  let cuBondLabelCurrent = '';
  let cuPrecipLabel = null;

  const $ = (id) => document.getElementById(id);

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="trSubTabs">
          <button type="button" data-sub="iron" class="is-active">Fe²⁺ / Fe³⁺ 变价</button>
          <button type="button" data-sub="copper">Cu²⁺ 配位显色</button>
        </div>
        <div id="trControlsIron" style="margin-top:12px;">
          <div class="toggle-grid">
            <label class="switch-inline" style="grid-column:span 2;">
              <input type="checkbox" id="trChkSCN">
              <span>滴加 KSCN 检验（鉴别 Fe³⁺ 核心试剂）</span>
            </label>
          </div>
        </div>
        <div id="trControlsCopper" style="margin-top:12px;" hidden>
          <div class="field-row" style="margin-bottom:0;">
            <span class="field-label">配位场强顺序</span>
            <span class="tabular" style="font-size:0.8125rem;color:#bae6fd;font-weight:600;">H₂O &lt; NH₃</span>
          </div>
        </div>
      </div>

      <div class="panel-section">
        <h2 id="trChartTitle">高自旋模型与溶液显色</h2>
        <canvas class="chart-canvas" id="trChart2D" height="196"></canvas>
        <div class="kv-list">
          <div class="kv-item"><span id="trKvLabel1">检验现象</span><span id="trKvVal1"></span></div>
          <div class="kv-item"><span id="trKvLabel2">当前组成</span><span class="tabular" id="trKvVal2"></span></div>
          <div class="kv-item"><span id="trKvLabel3">电子排布特征</span><span class="tabular" id="trKvVal3"></span></div>
        </div>
      </div>

      <div class="panel-section">
        <h2>离子方程式与机理精讲</h2>
        <div class="equation-box math-font" id="trEquation"></div>
        <div id="trTeachMount"></div>
        <div id="trBridgeMount"></div>
      </div>
    `;
  }

  function buildWaterLigand(axisDir) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const oMesh = Core.createAtomSphere(new THREE.Vector3(0, 0, 0), 0.28, 0xef4444, 0x7f1d1d);
    g.add(oMesh);

    // 两个 H 朝背离中心金属方向张开 (~104.5°)
    const half = (104.5 * Math.PI) / 360;
    const dOut = axisDir.clone().normalize();
    const ref = Math.abs(dOut.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const tangent = new THREE.Vector3().crossVectors(dOut, ref).normalize();

    [-1, 1].forEach((sgn) => {
      const hDir = dOut.clone().multiplyScalar(Math.cos(half)).addScaledVector(tangent, sgn * Math.sin(half));
      const hPos = hDir.multiplyScalar(0.54);
      const hMesh = Core.createAtomSphere(hPos, 0.16, 0xe2e8f0, 0x475569);
      g.add(hMesh);
      g.add(Core.createBondCylinder(new THREE.Vector3(0, 0, 0), hPos, 0.042, 0xcbd5e1, 1));
    });
    return g;
  }

  function buildAmmoniaLigand(axisDir) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const nMesh = Core.createAtomSphere(new THREE.Vector3(0, 0, 0), 0.30, 0x3b82f6, 0x1e3a8a);
    g.add(nMesh);

    // 三角锥 3 个 H 背离中心金属方向
    const dOut = axisDir.clone().normalize();
    const ref = Math.abs(dOut.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(dOut, ref).normalize();
    const v = new THREE.Vector3().crossVectors(dOut, u).normalize();

    const coneCos = 0.42;
    const coneSin = Math.sqrt(1 - coneCos * coneCos);
    for (let i = 0; i < 3; i++) {
      const phi = (i * Math.PI * 2) / 3 + 0.35;
      const hDir = dOut.clone().multiplyScalar(coneCos)
        .addScaledVector(u, Math.cos(phi) * coneSin)
        .addScaledVector(v, Math.sin(phi) * coneSin);
      const hPos = hDir.multiplyScalar(0.58);
      g.add(Core.createAtomSphere(hPos, 0.15, 0xe2e8f0, 0x475569));
      g.add(Core.createBondCylinder(new THREE.Vector3(0, 0, 0), hPos, 0.04, 0xcbd5e1, 1));
    }

    // 孤对电子黄色高亮微粒（朝向中心 Cu²⁺，示意 N→Cu²⁺ 配位键）
    const lp = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
    );
    lp.position.copy(dOut.clone().multiplyScalar(-0.42));
    g.add(lp);
    return g;
  }

  function applyAdaptiveCamera(baseTheta, basePhi, baseR, target, isWide) {
    const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
    const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.86)) : baseR;
    host.controller.setDefaultState(baseTheta, basePhi, radius, target);
    host.controller.animateTo(baseTheta, basePhi, radius, target);
  }

  function clearRefs() {
    ironBeaker = null;
    ironParticles = [];
    ironDrops = [];
    ironStatusSprite = null;
    cuCoreMesh = null;
    cuInnerHalo = null;
    cuOuterHalo = null;
    cuEqSlots = [];
    cuPrecipParticles = [];
    cuBondLabelGroup = null;
    cuBondLabelCurrent = '';
    cuPrecipLabel = null;
  }

  // ==================== 3D: Fe2+ / Fe3+ + KSCN ====================

  function buildIronScene() {
    const THREE = global.THREE;
    host.clearContent();
    clearRefs();

    // 烧杯底座圆盘，稳固空间感
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.35, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 })
    );
    pad.position.y = -2.38;
    host.contentGroup.add(pad);

    const padRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.025, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 })
    );
    padRim.rotation.x = Math.PI / 2;
    padRim.position.y = -2.31;
    host.contentGroup.add(padRim);

    ironBeaker = Core.createGlassBeaker(2.85, 4.8);
    host.contentGroup.add(ironBeaker);

    // 烧杯液面高度：底部 y = -2.3，顶部液面 y = -2.28 + 3.15 = 0.87
    const liquidH = 3.15;
    const minY = -1.96;
    const maxY = 0.58;
    const maxR = 2.32;

    // 36 个缓慢热运动的悬浮离子粒子（Fe2+ / Fe3+ / [Fe(SCN)]2+ 微团）
    const count = 36;
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * maxR;
      const y = minY + Math.random() * (maxY - minY);

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: Data.IRON.colors.fe2,
        emissive: Data.IRON.colors.fe2,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.12,
        clearcoat: 0.6
      });
      const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), coreMat);
      g.add(coreMesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: Data.IRON.colors.fe2,
        transparent: true,
        opacity: 0.22,
        depthWrite: false
      });
      const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), haloMat);
      g.add(haloMesh);

      // SCN- 络合卫星微团（滴加 KSCN 且该粒子处于 Fe3+ 状态时显现）
      const scnGroup = new THREE.Group();
      for (let k = 0; k < 2; k++) {
        const satAng = k * Math.PI + (i * 0.4);
        const sx = Math.cos(satAng) * 0.27;
        const sy = (k === 0 ? 0.08 : -0.08);
        const sz = Math.sin(satAng) * 0.27;
        const sat = new THREE.Mesh(
          new THREE.SphereGeometry(0.082, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        sat.position.set(sx, sy, sz);
        scnGroup.add(sat);
        scnGroup.add(Core.createBondCylinder(new THREE.Vector3(0, 0, 0), new THREE.Vector3(sx, sy, sz), 0.022, 0xfca5a5, 1));
      }
      scnGroup.scale.setScalar(0.001);
      scnGroup.visible = false;
      g.add(scnGroup);

      g.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
      host.contentGroup.add(g);

      ironParticles.push({
        group: g,
        coreMesh,
        coreMat,
        haloMesh,
        haloMat,
        scnGroup,
        threshold: (i + 0.5) / count, // 决定 redoxT 多大时转为 Fe3+
        basePos: g.position.clone(),
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 0.75,
        ampX: 0.14 + Math.random() * 0.14,
        ampY: 0.12 + Math.random() * 0.14,
        ampZ: 0.14 + Math.random() * 0.14,
        rotSpeed: (0.8 + Math.random() * 0.9) * (i % 2 === 0 ? 1 : -1)
      });
    }

    // 滴加 Cl2 水 / 加入 Fe 粉时的下落粒子
    for (let i = 0; i < 10; i++) {
      const dm = new THREE.MeshBasicMaterial({
        color: Data.IRON.colors.cl2Tint,
        transparent: true,
        opacity: 0.0
      });
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), dm);
      drop.visible = false;
      host.contentGroup.add(drop);
      ironDrops.push({
        mesh: drop,
        mat: dm,
        offset: i / 10,
        xOff: (Math.random() - 0.5) * 1.1,
        zOff: (Math.random() - 0.5) * 1.1
      });
    }

    // 烧杯口上方悬浮状态提示标签
    ironStatusSprite = createStatusLabel('Fe²⁺ 浅绿', '#bbf7d0', 'rgba(20, 83, 45, 0.76)', 'rgba(134, 239, 172, 0.48)');
    ironStatusSprite.position.set(0, 3.05, 0);
    host.contentGroup.add(ironStatusSprite);

    updateIronVisuals(0, true);
  }

  function createStatusLabel(text, color, bg, border) {
    return Core.createTextSprite(text, {
      fontSize: 30,
      color,
      bg,
      border,
      scale: 0.40,
      weight: 600
    });
  }

  function refreshIronStatusSprite(status) {
    if (!ironStatusSprite) return;
    let text = 'Fe²⁺ 浅绿溶液';
    let color = '#dcfce7';
    let bg = 'rgba(20, 83, 45, 0.78)';
    let border = 'rgba(134, 239, 172, 0.50)';

    if (status.isNoScnReaction) {
      text = 'KSCN + Fe²⁺：无明显血红现象';
      color = '#fef08a';
      bg = 'rgba(20, 83, 45, 0.85)';
      border = 'rgba(253, 224, 71, 0.62)';
    } else if (status.isBloodRed) {
      text = '[Fe(SCN)]²⁺ 显血红';
      color = '#fee2e2';
      bg = 'rgba(127, 29, 29, 0.88)';
      border = 'rgba(248, 113, 113, 0.62)';
    } else if (status.redoxT > 0.75) {
      text = 'Fe³⁺ 棕黄色溶液';
      color = '#fef3c7';
      bg = 'rgba(120, 53, 15, 0.82)';
      border = 'rgba(245, 158, 11, 0.58)';
    } else if (status.redoxT > 0.25) {
      text = `Fe²⁺ ${status.fe2Pct}% · Fe³⁺ ${status.fe3Pct}%`;
      color = '#f8fafc';
      bg = 'rgba(15, 23, 42, 0.82)';
      border = 'rgba(148, 163, 184, 0.42)';
    }

    if (text === lastStatusText) return;
    lastStatusText = text;

    const pos = ironStatusSprite.position.clone();
    host.contentGroup.remove(ironStatusSprite);
    Core.disposeObject3D(ironStatusSprite);
    ironStatusSprite = createStatusLabel(text, color, bg, border);
    ironStatusSprite.position.copy(pos);
    host.contentGroup.add(ironStatusSprite);
  }

  function updateIronVisuals(nowSec, force) {
    if (!ironBeaker) return;
    const status = Data.IRON.getStatus(state.redoxT, state.hasSCN);
    ironBeaker.userData.setLiquid(3.15, status.liquidHex, status.liquidOpacity);

    ironParticles.forEach((p) => {
      // 缓慢热运动
      p.group.position.x = p.basePos.x + Math.sin(nowSec * p.speed + p.phase) * p.ampX;
      p.group.position.y = Math.max(-1.95, Math.min(0.58, p.basePos.y + Math.cos(nowSec * p.speed * 0.85 + p.phase * 1.3) * p.ampY));
      p.group.position.z = p.basePos.z + Math.sin(nowSec * p.speed * 0.72 + p.phase * 1.9) * p.ampZ;

      const isFe3 = state.redoxT >= p.threshold;
      const showComplex = state.hasSCN && state.redoxT > 0.05 && isFe3;

      if (showComplex) {
        const redHex = Data.lerpHex(Data.IRON.colors.scnStart, Data.IRON.colors.scnDeep, status.scnIntensity);
        p.coreMat.color.setHex(redHex);
        p.coreMat.emissive.setHex(0xdc2626);
        p.coreMat.emissiveIntensity = 0.42;
        p.haloMat.color.setHex(0xef4444);
        p.haloMat.opacity = 0.30;
        p.scnGroup.visible = true;
        const targetScale = 0.85 + status.scnIntensity * 0.25;
        p.scnGroup.scale.setScalar(targetScale);
        p.scnGroup.rotation.y = nowSec * p.rotSpeed;
      } else if (isFe3) {
        p.coreMat.color.setHex(Data.IRON.colors.fe3);
        p.coreMat.emissive.setHex(0xb45309);
        p.coreMat.emissiveIntensity = 0.34;
        p.haloMat.color.setHex(0xfbbf24);
        p.haloMat.opacity = 0.24;
        p.scnGroup.visible = false;
      } else {
        p.coreMat.color.setHex(Data.IRON.colors.fe2);
        p.coreMat.emissive.setHex(0x16a34a);
        p.coreMat.emissiveIntensity = 0.32;
        p.haloMat.color.setHex(0x86efac);
        p.haloMat.opacity = 0.20;
        p.scnGroup.visible = false;
      }
    });

    // 滴加试剂动画
    ironDrops.forEach((d) => {
      if (!ironDropMode || state.targetRedoxT === null) {
        d.mesh.visible = false;
        return;
      }
      d.mesh.visible = true;
      const cyc = (nowSec * 0.85 + d.offset) % 1;
      d.mesh.position.set(d.xOff, 2.55 - cyc * 2.25, d.zOff);
      d.mat.color.setHex(ironDropMode === 'cl2' ? Data.IRON.colors.cl2Tint : Data.IRON.colors.fePowder);
      d.mat.opacity = Math.sin(cyc * Math.PI) * 0.88;
      d.mesh.scale.setScalar(ironDropMode === 'cl2' ? 1.0 : 0.78);
    });

    refreshIronStatusSprite(status);

    if (force || Math.abs(lastChartRedox - state.redoxT) > 0.008 || lastChartSCN !== state.hasSCN) {
      lastChartRedox = state.redoxT;
      lastChartSCN = state.hasSCN;
      drawIronChart(status);
      syncPanelReadouts();
    }
  }

  // ==================== 3D: Cu2+ 水合 / 铜氨配合物 ====================

  function buildCopperScene() {
    const THREE = global.THREE;
    host.clearContent();
    clearRefs();

    const geo = Data.COPPER.geometry;
    const eqLen = geo.eqBondLen;
    const axLen = geo.axBondLen;

    // 中心 Cu2+
    const cuMat = new THREE.MeshPhysicalMaterial({
      color: Data.COPPER.colors.cuAqua,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.42,
      roughness: 0.20,
      metalness: 0.22,
      clearcoat: 0.75
    });
    cuCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.56, 30, 30), cuMat);
    host.contentGroup.add(cuCoreMesh);

    const cuLbl = Core.createTextSprite('Cu²⁺', {
      fontSize: 30,
      color: '#f8fafc',
      weight: 700,
      scale: 0.36
    });
    cuLbl.position.set(0, 0, 0);
    host.contentGroup.add(cuLbl);

    // 内外两层配位光晕（天蓝 -> 深钴蓝）
    cuInnerHalo = new THREE.Mesh(
      new THREE.SphereGeometry(1.16, 28, 28),
      new THREE.MeshBasicMaterial({
        color: Data.COPPER.colors.aquaHalo,
        transparent: true,
        opacity: 0.16,
        depthWrite: false
      })
    );
    host.contentGroup.add(cuInnerHalo);

    cuOuterHalo = new THREE.Mesh(
      new THREE.SphereGeometry(2.85, 32, 32),
      new THREE.MeshBasicMaterial({
        color: Data.COPPER.colors.aquaHalo,
        transparent: true,
        opacity: 0.08,
        depthWrite: false
      })
    );
    host.contentGroup.add(cuOuterHalo);

    // 赤道平面参考圆环
    const eqRing = new THREE.Mesh(
      new THREE.TorusGeometry(eqLen, 0.02, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.26 })
    );
    eqRing.rotation.x = Math.PI / 2;
    host.contentGroup.add(eqRing);

    // 2 个轴向 ±y 弱配位 H2O（Jahn-Teller 拉长，键长 2.55，虚线示意）
    geo.axDirs.forEach((arr, idx) => {
      const dir = new THREE.Vector3(arr[0], arr[1], arr[2]);
      const endPos = dir.clone().multiplyScalar(axLen);
      host.contentGroup.add(Core.createBondCylinder(dir.clone().multiplyScalar(0.56), endPos, 0.03, Data.COPPER.colors.bondAxial, 'dashed'));
      const wGroup = buildWaterLigand(dir);
      wGroup.position.copy(endPos);
      host.contentGroup.add(wGroup);

      if (idx === 0) {
        const axLbl = Core.createTextSprite('轴向 H₂O · 键较长', {
          fontSize: 26,
          color: '#cbd5e1',
          bg: 'rgba(15, 23, 42, 0.78)',
          border: 'rgba(148, 163, 184, 0.35)',
          scale: 0.30
        });
        axLbl.position.set(1.38, 2.02, 0);
        host.contentGroup.add(axLbl);
      }
    });

    // 4 个赤道配位位点（H2O <-> NH3 依次替换）
    geo.eqDirs.forEach((arr, idx) => {
      const dir = new THREE.Vector3(arr[0], arr[1], arr[2]);
      const bondMat = new THREE.MeshStandardMaterial({
        color: Data.COPPER.colors.bondAqua,
        roughness: 0.30,
        metalness: 0.24,
        transparent: true,
        opacity: 0.90
      });
      const bondMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, eqLen - 0.56, 14), bondMat);
      bondMesh.position.copy(dir).multiplyScalar((eqLen + 0.56) * 0.5);
      bondMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      host.contentGroup.add(bondMesh);

      const h2o = buildWaterLigand(dir);
      const nh3 = buildAmmoniaLigand(dir);
      host.contentGroup.add(h2o);
      host.contentGroup.add(nh3);

      cuEqSlots.push({
        dir,
        threshold: geo.replaceThresholds[idx],
        bondMesh,
        bondMat,
        h2o,
        nh3
      });
    });

    // 90° 配位键角弧（赤道面 90° + 赤道-轴向 90°）
    host.contentGroup.add(Core.createAngleArc(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 1),
      1.18,
      '90°',
      0xfde047
    ));
    host.contentGroup.add(Core.createAngleArc(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      0.95,
      '90°',
      0x7dd3fc
    ));

    // 配位键标签占位组（放在外侧避免与 90° 键角弧重叠）
    cuBondLabelGroup = new THREE.Group();
    cuBondLabelGroup.position.set(2.38, -0.96, 0.25);
    host.contentGroup.add(cuBondLabelGroup);

    // 浅蓝絮状 Cu(OH)2 沉淀微粒（仅在 ligandT ∈ [0.25, 0.55] 显现）
    for (let i = 0; i < 42; i++) {
      const pm = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x7dd3fc : 0xbae6fd,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const r = 0.14 + Math.random() * 0.18;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), pm);
      mesh.visible = false;
      const ang = Math.random() * Math.PI * 2;
      const dist = 1.6 + Math.random() * 2.1;
      const yBase = -2.1 + Math.random() * 2.0;
      mesh.position.set(Math.cos(ang) * dist, yBase, Math.sin(ang) * dist);
      host.contentGroup.add(mesh);
      cuPrecipParticles.push({
        mesh,
        mat: pm,
        baseX: mesh.position.x,
        baseY: yBase,
        baseZ: mesh.position.z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.7
      });
    }

    cuPrecipLabel = Core.createTextSprite('浅蓝絮状 Cu(OH)₂↓ 沉淀', {
      fontSize: 28,
      color: '#e0f2fe',
      bg: 'rgba(12, 74, 110, 0.86)',
      border: 'rgba(125, 211, 252, 0.58)',
      scale: 0.34
    });
    cuPrecipLabel.position.set(0, -3.02, 0);
    cuPrecipLabel.visible = false;
    host.contentGroup.add(cuPrecipLabel);

    updateCopperVisuals(0, true);
  }

  function refreshCuBondLabel(replaced) {
    const labelText = replaced > 0 ? '配位键 N→Cu²⁺' : '配位键 O→Cu²⁺';
    if (labelText === cuBondLabelCurrent || !cuBondLabelGroup) return;
    cuBondLabelCurrent = labelText;

    while (cuBondLabelGroup.children.length > 0) {
      const ch = cuBondLabelGroup.children[0];
      cuBondLabelGroup.remove(ch);
      Core.disposeObject3D(ch);
    }
    const sp = Core.createTextSprite(labelText, {
      fontSize: 26,
      color: replaced > 0 ? '#fde047' : '#bae6fd',
      bg: 'rgba(15, 23, 42, 0.82)',
      border: replaced > 0 ? 'rgba(253, 224, 71, 0.48)' : 'rgba(56, 189, 248, 0.42)',
      scale: 0.30
    });
    cuBondLabelGroup.add(sp);
  }

  function updateCopperVisuals(nowSec, force) {
    if (!cuCoreMesh) return;
    const status = Data.COPPER.getStatus(state.ligandT);
    const eqLen = Data.COPPER.geometry.eqBondLen;

    // 中心 Cu2+ 与光晕色彩平滑深化
    const cuHex = Data.lerpHex(Data.COPPER.colors.cuAqua, Data.COPPER.colors.cuAmmine, state.ligandT);
    cuCoreMesh.material.color.setHex(cuHex);
    cuCoreMesh.material.emissive.setHex(status.haloHex);
    cuCoreMesh.material.emissiveIntensity = Data.lerp(0.32, 0.56, state.ligandT);

    cuInnerHalo.material.color.setHex(status.haloHex);
    cuInnerHalo.material.opacity = Data.lerp(0.14, 0.25, state.ligandT) + Math.sin(nowSec * 1.8) * 0.025;
    cuOuterHalo.material.color.setHex(status.haloHex);
    cuOuterHalo.material.opacity = Data.lerp(0.06, 0.14, state.ligandT);

    // 4 个赤道配体平滑置换
    cuEqSlots.forEach((slot) => {
      const localT = Data.clamp01((state.ligandT - slot.threshold) / 0.14);
      const ease = localT * localT * (3 - 2 * localT);

      // H2O 向外飞出并缩隐
      slot.h2o.visible = localT < 0.99;
      slot.h2o.position.copy(slot.dir).multiplyScalar(eqLen + ease * 1.55);
      slot.h2o.scale.setScalar(Math.max(0.001, 1 - ease * 0.92));

      // NH3 从外侧滑入到键长 1.95
      slot.nh3.visible = localT > 0.01;
      slot.nh3.position.copy(slot.dir).multiplyScalar(eqLen + (1 - ease) * 1.65);
      slot.nh3.scale.setScalar(Math.max(0.001, 0.15 + ease * 0.85));

      const bondHex = Data.lerpHex(Data.COPPER.colors.bondAqua, Data.COPPER.colors.bondAmmine, ease);
      slot.bondMat.color.setHex(bondHex);
      slot.bondMat.opacity = 0.78 + ease * 0.18;
    });

    // 絮状沉淀云（区间 0.25 - 0.55）
    const pAlpha = status.precipAlpha;
    cuPrecipParticles.forEach((p) => {
      if (pAlpha <= 0.01) {
        p.mesh.visible = false;
        return;
      }
      p.mesh.visible = true;
      p.mesh.position.x = p.baseX + Math.sin(nowSec * p.speed + p.phase) * 0.14;
      p.mesh.position.y = p.baseY + Math.cos(nowSec * p.speed * 0.7 + p.phase) * 0.10;
      p.mesh.position.z = p.baseZ + Math.sin(nowSec * p.speed * 0.6 + p.phase * 1.4) * 0.14;
      p.mat.opacity = pAlpha * 0.42;
      p.mesh.scale.setScalar(0.75 + pAlpha * 0.5);
    });
    if (cuPrecipLabel) {
      cuPrecipLabel.visible = status.inPrecipZone;
    }

    refreshCuBondLabel(status.replaced);

    if (force || Math.abs(lastChartLigand - state.ligandT) > 0.008) {
      lastChartLigand = state.ligandT;
      drawCopperChart(status);
      syncPanelReadouts();
    }
  }

  // ==================== 2D Charts ====================

  function drawElectronArrow(ctx, x, yMid, up, color) {
    const h = 11;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (up) {
      ctx.moveTo(x, yMid + h / 2);
      ctx.lineTo(x, yMid - h / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, yMid - h / 2 - 1);
      ctx.lineTo(x - 2.6, yMid - h / 2 + 3.2);
      ctx.lineTo(x + 2.6, yMid - h / 2 + 3.2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(x, yMid - h / 2);
      ctx.lineTo(x, yMid + h / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, yMid + h / 2 + 1);
      ctx.lineTo(x - 2.6, yMid + h / 2 - 3.2);
      ctx.lineTo(x + 2.6, yMid + h / 2 - 3.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawIronChart(status) {
    const canvas = $('trChart2D');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 320, 196);

    const drawRoundRect = ChemLab.ChartUtils.drawRoundRect;
    const names = Data.IRON.orbitalNames;

    // 顶部标题
    ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('3d 轨道电子排布框图', 10, 16);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('弱场高自旋示意', w - 10, 16);

    const boxCount = 5;
    const labelColW = 68;
    const rightColW = 64;
    const availW = w - labelColW - rightColW - 14;
    const boxGap = 4;
    const boxSize = Math.max(24, Math.min(34, (availW - boxGap * 4) / boxCount));
    const startX = labelColW + Math.max(0, (availW - (boxSize * 5 + boxGap * 4)) / 2);

    const rows = [
      {
        y: 26,
        title: 'Fe²⁺',
        cfg: '3d⁶',
        slots: Data.IRON.species.fe2.slots,
        stroke: '#86efac',
        arrowCol: '#86efac',
        noteTop: '4 单电子',
        noteBot: '1 对成对',
        weight: 1 - status.redoxT
      },
      {
        y: 80,
        title: 'Fe³⁺',
        cfg: '3d⁵',
        slots: Data.IRON.species.fe3.slots,
        stroke: '#f59e0b',
        arrowCol: '#fbbf24',
        noteTop: '5 单电子',
        noteBot: '半充满!',
        weight: status.redoxT
      }
    ];

    rows.forEach((row) => {
      // 行左侧离子标签
      ctx.textAlign = 'left';
      ctx.fillStyle = row.stroke;
      ctx.font = '700 12px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(row.title, 10, row.y + 13);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(`[Ar] ${row.cfg}`, 10, row.y + 26);

      // 5 个 3d 轨道方框
      for (let i = 0; i < boxCount; i++) {
        const bx = startX + i * (boxSize + boxGap);
        const by = row.y;
        const nE = row.slots[i];

        drawRoundRect(ctx, bx, by, boxSize, boxSize - 2, 4);
        ctx.fillStyle = row.weight > 0.45 ? 'rgba(30, 41, 59, 0.92)' : 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
        ctx.strokeStyle = (i === 0 && nE === 2)
          ? '#fb7185'
          : (row.weight > 0.45 ? row.stroke : 'rgba(148, 163, 184, 0.35)');
        ctx.lineWidth = row.weight > 0.45 ? 1.5 : 1;
        ctx.stroke();

        const cy = by + (boxSize - 2) / 2;
        if (nE === 2) {
          drawElectronArrow(ctx, bx + boxSize * 0.34, cy, true, row.arrowCol);
          drawElectronArrow(ctx, bx + boxSize * 0.66, cy, false, '#fb7185');
        } else {
          drawElectronArrow(ctx, bx + boxSize * 0.5, cy, true, row.arrowCol);
        }

        // 在第二行下方绘制简短轨道名
        if (row.y > 60) {
          ctx.fillStyle = '#bdd1e8';
          ctx.font = '9px "Inter", sans-serif';
          ctx.textAlign = 'center';
          const shortName = names[i];
          ctx.fillText(shortName, bx + boxSize / 2, by + boxSize + 10);
        }
      }

      // 行右侧注释
      const rx = w - 10;
      ctx.textAlign = 'right';
      ctx.fillStyle = row.weight > 0.45 ? '#e2e8f0' : '#94a3b8';
      ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(row.noteTop, rx, row.y + 12);
      ctx.fillStyle = row.y > 60 ? '#fbbf24' : '#fda4af';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(row.noteBot, rx, row.y + 25);
    });

    // 底部混合比例条与溶液外观色块
    const barY = h - 38;
    const barW = w - 118;
    const barH = 12;

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Fe²⁺ ${status.fe2Pct}%`, 10, barY - 4);
    ctx.textAlign = 'right';
    ctx.fillText(`Fe³⁺ ${status.fe3Pct}%`, 10 + barW, barY - 4);

    drawRoundRect(ctx, 10, barY, barW, barH, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();

    const w2 = (barW * status.fe2Pct) / 100;
    if (w2 > 1) {
      drawRoundRect(ctx, 10, barY, Math.max(4, w2), barH, 5);
      ctx.fillStyle = '#86efac';
      ctx.fill();
    }
    if (status.fe3Pct > 0) {
      drawRoundRect(ctx, 10 + w2, barY, Math.max(4, barW - w2), barH, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    }

    // 右下溶液外观色块
    const swX = w - 96;
    const swY = barY - 12;
    const swW = 86;
    const swH = 34;
    drawRoundRect(ctx, swX, swY, swW, swH, 6);
    ctx.fillStyle = status.liquidCss;
    ctx.fill();
    ctx.strokeStyle = status.isBloodRed ? '#fca5a5' : 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = status.isBloodRed ? '#ffffff' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('溶液外观', swX + swW / 2, swY + 13);
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText(status.appearanceShort, swX + swW / 2, swY + 26);

    // 底部提示行
    ctx.textAlign = 'left';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = status.isNoScnReaction ? '#fde047' : (status.isBloodRed ? '#fca5a5' : '#94a3b8');
    const footMsg = status.isNoScnReaction
      ? '已滴加 KSCN：纯 Fe²⁺ 不显血红色'
      : (status.isBloodRed ? '已滴加 KSCN：Fe³⁺ 生成血红络合物' : '提示：可勾选 KSCN 检验对比 Fe²⁺/Fe³⁺');
    ctx.fillText(footMsg, 10, h - 11);
  }

  function drawCopperChart(status) {
    const canvas = $('trChart2D');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 320, 196);
    const drawRoundRect = ChemLab.ChartUtils.drawRoundRect;

    // 顶部标题
    ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('配位场分裂与吸收带示意', 10, 15);
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('配位场: NH₃ > H₂O', w - 10, 15);

    // 能级几何坐标
    const baryY = 74;
    const deltaPx = Data.lerp(36, 62, status.ligandT); // 分裂能随 NH3 取代明显扩大
    const egY = baryY - deltaPx * 0.60;
    const t2gY = baryY + deltaPx * 0.40;

    // 左侧自由 Cu2+ (5 条简并 3d 轨道)
    const freeX = 12;
    const freeBarW = 10;
    const freeGap = 3;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(freeX, baryY);
    ctx.lineTo(w - 72, baryY);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 5; i++) {
      const bx = freeX + i * (freeBarW + freeGap);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, baryY);
      ctx.lineTo(bx + freeBarW, baryY);
      ctx.stroke();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('自由 Cu²⁺', freeX + 30, baryY + 16);
    ctx.fillText('3d⁹ 简并', freeX + 30, baryY + 28);

    // 分裂指引虚线
    const splitStartX = freeX + 64;
    const levelX = Math.max(114, w * 0.36);
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(splitStartX, baryY);
    ctx.lineTo(levelX - 2, egY);
    ctx.moveTo(splitStartX, baryY);
    ctx.lineTo(levelX - 2, t2gY);
    ctx.stroke();
    ctx.restore();

    // eg 能级 (2 条轨道: dx2-y2, dz2; 共 3 个电子: ↑↓, ↑)
    const orbW = 22;
    const orbGap = 8;
    const egStartX = levelX + 18;
    for (let i = 0; i < 2; i++) {
      const bx = egStartX + i * (orbW + orbGap);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx, egY);
      ctx.lineTo(bx + orbW, egY);
      ctx.stroke();
      if (i === 0) {
        drawElectronArrow(ctx, bx + orbW * 0.34, egY - 8, true, '#fde047');
        drawElectronArrow(ctx, bx + orbW * 0.68, egY - 8, false, '#fde047');
      } else {
        drawElectronArrow(ctx, bx + orbW * 0.5, egY - 8, true, '#fde047');
      }
    }
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'right';
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('eg', levelX + 8, egY + 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px "Inter", sans-serif';
    ctx.fillText('dx²−y², dz²', egStartX + orbW * 2 + orbGap + 6, egY + 3);

    // t2g 能级 (3 条轨道: dxy, dxz, dyz; 共 6 个电子: ↑↓ × 3)
    const t2gStartX = levelX + 12;
    for (let i = 0; i < 3; i++) {
      const bx = t2gStartX + i * (orbW + 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx, t2gY);
      ctx.lineTo(bx + orbW, t2gY);
      ctx.stroke();
      drawElectronArrow(ctx, bx + orbW * 0.34, t2gY + 9, true, '#7dd3fc');
      drawElectronArrow(ctx, bx + orbW * 0.68, t2gY + 9, false, '#7dd3fc');
    }
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('t2g', levelX + 8, t2gY + 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px "Inter", sans-serif';
    ctx.fillText('dxy, dxz, dyz', t2gStartX + 4, t2gY + 25);

    // d-d 跃迁 hν 弧箭
    const jumpX = t2gStartX + 2 * (orbW + 6) + orbW * 0.5;
    const jumpEndX = egStartX + orbW + orbGap + orbW * 0.5;
    ctx.save();
    ctx.strokeStyle = status.absorbCss;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(jumpX, t2gY - 3);
    ctx.lineTo(jumpEndX, egY + 4);
    ctx.stroke();
    ChemLab.ChartUtils.drawArrowHead(ctx, jumpEndX, egY + 4, Math.atan2(egY + 4 - (t2gY - 3), jumpEndX - jumpX), 5, status.absorbCss);
    ctx.restore();

    // 右侧 Δ0 动态双箭矢标尺
    const rulerX = w - 70;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rulerX, egY);
    ctx.lineTo(rulerX, t2gY);
    ctx.stroke();
    ChemLab.ChartUtils.drawArrowHead(ctx, rulerX, egY, -Math.PI / 2, 4.5, '#e2e8f0');
    ChemLab.ChartUtils.drawArrowHead(ctx, rulerX, t2gY, Math.PI / 2, 4.5, '#e2e8f0');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 11px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('Δₒ', rulerX + 7, baryY - 3);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 9.5px "Inter", sans-serif';
    ctx.fillText(`${status.delta0Kj} kJ/mol`, rulerX + 7, baryY + 10);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px "Inter", sans-serif';
    ctx.fillText(`${status.delta0Cm} cm⁻¹`, rulerX + 7, baryY + 21);

    // 底部：吸收光 -> 互补透射色对比条
    const stripY = h - 50;
    const pillW = Math.min(116, (w - 64) / 2);
    const pillH = 26;

    // 吸收光色块
    drawRoundRect(ctx, 10, stripY, pillW, pillH, 6);
    ctx.fillStyle = status.absorbCss;
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${status.absorbShort} · ${status.absorbNm} nm`, 10 + pillW / 2, stripY + 16);

    // 互补箭头
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText('外观 →', w / 2, stripY + 16);

    // 透射显色块
    drawRoundRect(ctx, w - 10 - pillW, stripY, pillW, pillH, 6);
    ctx.fillStyle = status.transmitCss;
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.48)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = status.ligandT > 0.48 ? '#f8fafc' : '#0f172a';
    ctx.font = '700 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillText(`溶液 ${status.transmitShort}`, w - 10 - pillW / 2, stripY + 16);

    // 可见光波长参考渐变条（标示蓝移方向）
    const specX = 10;
    const specY = h - 16;
    const specW = w - 20;
    const grad = ctx.createLinearGradient(specX, 0, specX + specW, 0);
    // 400 to 850 nm. Grey indicates the near infrared region.
    [[400,'#7c3aed'],[470,'#2563eb'],[520,'#10b981'],[580,'#eab308'],
      [605,'#f97316'],[660,'#dc2626'],[779,'#7f1d1d'],[780,'#64748b'],[850,'#475569']]
      .forEach(([nm,color]) => grad.addColorStop((nm - 400) / 450, color));
    ctx.fillStyle = grad;
    ctx.fillRect(specX, specY, specW, 7);

    // 吸收波长指针（800nm -> 600nm 随 Δ0 变大左移）
    const nmNorm = Data.clamp01((status.absorbNm - 400) / 450);
    const markerX = specX + nmNorm * specW;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(markerX, specY - 3);
    ctx.lineTo(markerX, specY + 10);
    ctx.stroke();
  }

  // ==================== UI & Dock Sync ====================

  function syncDock() {
    if (state.subMode === 'iron') {
      ui.setDock(`
        <div class="dock-row">
          <span style="font-weight:600;color:#e2e8f0;">氧化还原</span>
          <input type="range" id="trRngRedox" min="0" max="1" step="0.01" value="${state.redoxT}" aria-label="氧化还原进度">
          <span class="dock-val tabular" id="trValRedox">${Math.round(state.redoxT * 100)}%</span>
          <button type="button" class="dock-step-btn is-primary" id="trBtnOx">滴加 Cl₂ 水</button>
          <button type="button" class="dock-step-btn" id="trBtnRed">加入 Fe 粉</button>
        </div>
      `);
      $('trRngRedox').addEventListener('input', (e) => {
        state.targetRedoxT = null;
        ironDropMode = null;
        state.redoxT = Number(e.target.value);
        $('trValRedox').textContent = Math.round(state.redoxT * 100) + '%';
        updateIronVisuals(performance.now() * 0.001, true);
      });
      $('trBtnOx').addEventListener('click', () => {
        ironDropMode = 'cl2';
        state.targetRedoxT = 1.0;
      });
      $('trBtnRed').addEventListener('click', () => {
        ironDropMode = 'fe';
        state.targetRedoxT = 0.0;
      });
    } else {
      ui.setDock(`
        <div class="dock-row">
          <span style="font-weight:600;color:#e2e8f0;">滴加浓氨水</span>
          <input type="range" id="trRngLigand" min="0" max="1" step="0.01" value="${state.ligandT}" aria-label="氨水配位替换进度">
          <span class="dock-val tabular" id="trValLigand">${Math.round(state.ligandT * 100)}%</span>
          <button type="button" class="dock-step-btn" id="trBtnAqua">纯水合离子</button>
          <button type="button" class="dock-step-btn is-primary" id="trBtnAmmine">过量氨水</button>
        </div>
      `);
      $('trRngLigand').addEventListener('input', (e) => {
        state.targetLigandT = null;
        state.ligandT = Number(e.target.value);
        $('trValLigand').textContent = Math.round(state.ligandT * 100) + '%';
        updateCopperVisuals(performance.now() * 0.001, true);
      });
      $('trBtnAqua').addEventListener('click', () => {
        state.targetLigandT = 0.0;
      });
      $('trBtnAmmine').addEventListener('click', () => {
        state.targetLigandT = 1.0;
      });
    }
  }

  function syncPanelReadouts() {
    if (state.subMode === 'iron') {
      const s = Data.IRON.getStatus(state.redoxT, state.hasSCN);
      $('trKvLabel1').textContent = '检验现象';
      $('trKvVal1').textContent = s.statusLabel;
      $('trKvVal1').style.color = s.isNoScnReaction ? '#815000' : (s.isBloodRed ? '#a61a34' : '#193950');

      $('trKvLabel2').textContent = 'Fe²⁺ / Fe³⁺ 比例';
      $('trKvVal2').textContent = `${s.fe2Pct}% : ${s.fe3Pct}%`;

      $('trKvLabel3').textContent = '3d 电子排布';
      $('trKvVal3').textContent = s.redoxT >= 0.5 ? '[Ar] 3d⁵ · 半充满' : '[Ar] 3d⁶ · 4 单电子';
      $('trEquation').textContent = s.equation;

      ui.setLegend([
        { color: '#86efac', label: 'Fe²⁺（浅绿色 · 3d⁶）' },
        { color: '#f59e0b', label: 'Fe³⁺（黄色 · 3d⁵ 半充满）' },
        { color: '#dc2626', label: '[Fe(SCN)]²⁺（血红色）' }
      ]);
    } else {
      const s = Data.COPPER.getStatus(state.ligandT);
      $('trKvLabel1').textContent = '当前阶段';
      $('trKvVal1').textContent = s.stageLabel;
      $('trKvVal1').style.color = s.inPrecipZone ? '#045985' : '#193950';

      $('trKvLabel2').textContent = '主导微粒';
      $('trKvVal2').textContent = s.formula;

      $('trKvLabel3').textContent = 'Δₒ 近似值';
      $('trKvVal3').textContent = `${s.delta0Kj} kJ/mol · 约 ${s.absorbNm} nm（${s.absorbShort}）`;
      $('trEquation').textContent = s.equation;

      ui.setLegend([
        { color: '#ef4444', label: 'H₂O（氧配位 · 弱场）' },
        { color: '#3b82f6', label: 'NH₃（氮配位 · 强场）' },
        { color: '#1d4ed8', label: '[Cu(NH₃)₄]²⁺（深钴蓝）' }
      ]);
    }
  }

  function updateTeachAndStaticCopy() {
    if (state.subMode === 'iron') {
      ui.setHeader(Data.IRON.title, Data.IRON.subtitle);
      $('trChartTitle').textContent = '高自旋模型与溶液显色';
      $('trTeachMount').innerHTML = ui.renderTeachCard({
        coreConclusion: '弱场高自旋示意中，Fe²⁺ 为 [Ar] 3d⁶，有 4 个未成对电子；Fe³⁺ 为 [Ar] 3d⁵，有 5 个。SCN⁻ 与 Fe³⁺ 形成红色配合物，常以 [Fe(SCN)]²⁺ 表示。',
        microTheory: '3d⁵ 的半充满有助于理解电子排布。氧化还原方向还取决于反应物、溶液组成和电势，不能仅凭半充满判定。铁单质能将 Fe³⁺ 还原成 Fe²⁺。',
        examAndApp: '判断最初是否有 Fe³⁺，应先观察未氧化的试样。显色受配体浓度影响，动画中的颜色深浅只作示意。'
      });
    } else {
      ui.setHeader(Data.COPPER.title, Data.COPPER.subtitle);
      $('trChartTitle').textContent = '配位场分裂与吸收带示意';
      $('trTeachMount').innerHTML = ui.renderTeachCard({
        coreConclusion: '向 CuSO₄ 溶液逐滴加氨水：先产生浅蓝色 Cu(OH)₂ 絮状沉淀，继续加过量氨水则沉淀溶解，生成深钴蓝色 [Cu(NH₃)₄(H₂O)₂]²⁺（简写 [Cu(NH₃)₄]²⁺）。',
        microTheory: 'Cu²⁺ 为 d⁹ 构型。图中用拉长八面体表示 Jahn–Teller 畸变。水合离子和铜氨配离子的宽吸收带峰值分别约在 800、600 nm。场分裂按一次跃迁近似换算，滑杆中间值为演示插值。实际颜色取决于整个吸收带，近红外峰也可有可见区吸收。',
        examAndApp: '高频考点：配位键由 NH₃ 的 N 原子提供孤对电子指向 Cu²⁺ 空轨道（N→Cu²⁺）；检验 Cu²⁺ 变深蓝与工业湿法镀铜络合剂均利用了铜氨配合物高稳定性。'
      });
    }

    ui.renderBridgeButton('trBridgeMount', {
      label: '回到专题 1：3D 观察 3d 原子轨道空间形态',
      topic: 'orbitals',
      options: { subMode:'atomic', n:3, l:2, orbitalKey:'dz2' }
    });
  }

  function switchSubMode(nextSub, resetCamera) {
    state.subMode = nextSub === 'copper' ? 'copper' : 'iron';
    state.targetRedoxT = null;
    state.targetLigandT = null;
    ironDropMode = null;
    lastChartRedox = -1;
    lastChartSCN = null;
    lastChartLigand = -1;
    lastStatusText = '';

    document.querySelectorAll('#trSubTabs button').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.sub === state.subMode);
    });
    const isIron = state.subMode === 'iron';
    $('trControlsIron').hidden = !isIron;
    $('trControlsCopper').hidden = isIron;

    updateTeachAndStaticCopy();
    syncDock();

    if (isIron) {
      buildIronScene();
      if (resetCamera) applyAdaptiveCamera(0.32, 1.24, 9.8, [0, 0.0, 0], false);
    } else {
      buildCopperScene();
      if (resetCamera) applyAdaptiveCamera(0.58, 1.18, 9.6, [0, 0.0, 0], true);
    }
    syncPanelReadouts();
  }

  function handleSpace() {
    if (state.subMode === 'iron') {
      const next = state.redoxT < 0.5 ? 1.0 : 0.0;
      ironDropMode = next > 0.5 ? 'cl2' : 'fe';
      state.targetRedoxT = next;
    } else {
      state.targetLigandT = state.ligandT < 0.5 ? 1.0 : 0.0;
    }
  }

  ChemLab.Platform.registerModule({
    id: 'transition',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;

      if (options && (options.subMode === 'iron' || options.subMode === 'copper')) {
        state.subMode = options.subMode;
      }
      state.targetRedoxT = null;
      state.targetLigandT = null;
      ironDropMode = null;

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#trSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.dataset.sub !== state.subMode) {
            switchSubMode(btn.dataset.sub, true);
          }
        });
      });

      const chkSCN = $('trChkSCN');
      chkSCN.checked = state.hasSCN;
      chkSCN.addEventListener('change', (e) => {
        state.hasSCN = e.target.checked;
        updateIronVisuals(performance.now() * 0.001, true);
      });

      switchSubMode(state.subMode, true);
    },

    update(dt, now) {
      const nowSec = now * 0.001;
      if (state.subMode === 'iron') {
        if (state.targetRedoxT !== null) {
          const diff = state.targetRedoxT - state.redoxT;
          const step = dt * 0.48;
          if (Math.abs(diff) <= step) {
            state.redoxT = state.targetRedoxT;
            state.targetRedoxT = null;
            ironDropMode = null;
          } else {
            state.redoxT += Math.sign(diff) * step;
          }
          const rng = $('trRngRedox');
          const val = $('trValRedox');
          if (rng) rng.value = state.redoxT.toFixed(2);
          if (val) val.textContent = Math.round(state.redoxT * 100) + '%';
        }
        updateIronVisuals(nowSec, false);
      } else {
        if (state.targetLigandT !== null) {
          const diff = state.targetLigandT - state.ligandT;
          const step = dt * 0.42;
          if (Math.abs(diff) <= step) {
            state.ligandT = state.targetLigandT;
            state.targetLigandT = null;
          } else {
            state.ligandT += Math.sign(diff) * step;
          }
          const rng = $('trRngLigand');
          const val = $('trValLigand');
          if (rng) rng.value = state.ligandT.toFixed(2);
          if (val) val.textContent = Math.round(state.ligandT * 100) + '%';
        }
        updateCopperVisuals(nowSec, false);
      }
    },

    resize() {
      if (!ui || !ui.isPanelOpen()) return;
      if (state.subMode === 'iron') {
        drawIronChart(Data.IRON.getStatus(state.redoxT, state.hasSCN));
      } else {
        drawCopperChart(Data.COPPER.getStatus(state.ligandT));
      }
    },

    onSpace: handleSpace,

    unmount() {
      state.targetRedoxT = null;
      state.targetLigandT = null;
      ironDropMode = null;
      clearRefs();
    }
  });
})(window);
