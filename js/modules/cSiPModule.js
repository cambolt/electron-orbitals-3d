(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.CSiPData;
  const Charts = ChemLab.ChartUtils;

  const state = {
    subMode: 'carbon',      // 'carbon' | 'co2_sio2' | 'phosphorus'
    allotropeId: 'diamond', // 'diamond' | 'graphite' | 'c60'
    showPiSheet: true,      // 石墨离域大 π 电子云开关
    graphiteSlip: 0.0,      // -1.2 → +1.2
    tempC: -100             // -100°C → 1800°C
  };

  let host = null;
  let ui = null;
  let animCtx = null;
  let c60StatsCache = null;

  const $ = (id) => document.getElementById(id);

  /**
   * 辅助函数：构建未内置于 ELEMENT_COLORS 的元素原子球体 + 标签
   */
  function createCustomAtom(pos, radius, color, emissive, labelText, labelColor, labelScale) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const p = pos && pos.isVector3 ? pos : new THREE.Vector3(pos[0], pos[1], pos[2]);
    g.add(Core.createAtomSphere(new THREE.Vector3(0, 0, 0), radius, color, emissive));
    if (labelText) {
      const sp = Core.createTextSprite(labelText, {
        fontSize: 30,
        color: labelColor || '#f8fafc',
        weight: 700,
        scale: labelScale || Math.max(0.28, radius * 0.86)
      });
      sp.position.set(0, 0, 0);
      g.add(sp);
    }
    g.position.copy(p);
    return g;
  }

  /**
   * 创建带描边的场景标签精灵
   */
  function makeTag(text, color, borderColor, scale) {
    return Core.createTextSprite(text, {
      fontSize: 26,
      color: color || '#e2e8f0',
      bg: 'rgba(15, 23, 42, 0.82)',
      border: borderColor || 'rgba(148, 163, 184, 0.4)',
      scale: scale || 0.32
    });
  }

  /**
   * 获取正四面体 4 个单位方向向量
   */
  function getTetraDirs() {
    const THREE = global.THREE;
    return [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1]
    ].map((d) => new THREE.Vector3(d[0], d[1], d[2]).normalize());
  }

  /**
   * 绘制正四面体半透明虚线棱框
   */
  function buildTetraWire(verts, color, opacity) {
    const THREE = global.THREE;
    const pts = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        pts.push(verts[i].clone(), verts[j].clone());
      }
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    return new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        color: color || 0x38bdf8,
        transparent: true,
        opacity: opacity !== undefined ? opacity : 0.32
      })
    );
  }

  /**
   * 精确数学构建 C60 截角二十面体（60 顶点 / 90 键 / 12 五元环 + 20 六元环）
   */
  function generateC60Geometry() {
    const THREE = global.THREE;
    const phi = (1 + Math.sqrt(5)) / 2;
    const bases = [
      [0, 1, 3 * phi],
      [phi, 2, 2 * phi + 1],
      [1, 2 + phi, 2 * phi]
    ];

    const map = new Map();
    const vertsRaw = [];

    const pushUnique = (x, y, z) => {
      const key = `${x.toFixed(4)}_${y.toFixed(4)}_${z.toFixed(4)}`;
      if (!map.has(key)) {
        map.set(key, vertsRaw.length);
        vertsRaw.push(new THREE.Vector3(x, y, z));
      }
    };

    bases.forEach(([bx, by, bz]) => {
      const perms = [
        [bx, by, bz],
        [by, bz, bx],
        [bz, bx, by]
      ];
      perms.forEach(([px, py, pz]) => {
        const sx = px === 0 ? [1] : [1, -1];
        const sy = py === 0 ? [1] : [1, -1];
        const sz = pz === 0 ? [1] : [1, -1];
        sx.forEach((a) => {
          sy.forEach((b) => {
            sz.forEach((c) => {
              pushUnique(px * a, py * b, pz * c);
            });
          });
        });
      });
    });

    let maxR = 0;
    vertsRaw.forEach((v) => {
      const r = v.length();
      if (r > maxR) maxR = r;
    });
    const targetR = 2.25;
    const scale = targetR / maxR;
    const vertices = vertsRaw.map((v) => v.clone().multiplyScalar(scale));

    const expectedEdge = 2.0 * scale;
    const minD = expectedEdge * 0.92;
    const maxD = expectedEdge * 1.08;
    const bonds = [];
    const adj = vertices.map(() => []);

    for (let i = 0; i < vertices.length; i++) {
      for (let j = i + 1; j < vertices.length; j++) {
        const d = vertices[i].distanceTo(vertices[j]);
        if (d >= minD && d <= maxD) {
          bonds.push([i, j]);
          adj[i].push(j);
          adj[j].push(i);
        }
      }
    }

    // 在顶点切平面内按逆时针排序邻接顶点，用于半边遍历精确识别 12 个五元环与 20 个六元环
    const sortedAdj = adj.map((nbs, vIdx) => {
      const pv = vertices[vIdx];
      const n = pv.clone().normalize();
      const ref = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const e1 = new THREE.Vector3().crossVectors(ref, n).normalize();
      const e2 = new THREE.Vector3().crossVectors(n, e1).normalize();
      return nbs.slice().sort((a, b) => {
        const da = vertices[a].clone().sub(pv);
        const db = vertices[b].clone().sub(pv);
        const angA = Math.atan2(da.dot(e2), da.dot(e1));
        const angB = Math.atan2(db.dot(e2), db.dot(e1));
        return angA - angB;
      });
    });

    const visitedDir = new Set();
    const edgeFaceLen = new Map();
    const pentagons = [];
    const hexagons = [];

    for (let u = 0; u < vertices.length; u++) {
      for (let k = 0; k < sortedAdj[u].length; k++) {
        const v0 = sortedAdj[u][k];
        const startKey = `${u}->${v0}`;
        if (visitedDir.has(startKey)) continue;

        const cycle = [];
        const dirEdges = [];
        let cur = u;
        let next = v0;
        let guard = 0;
        while (guard < 12) {
          guard++;
          const dKey = `${cur}->${next}`;
          if (visitedDir.has(dKey)) break;
          visitedDir.add(dKey);
          dirEdges.push(dKey);
          cycle.push(cur);

          const nbs = sortedAdj[next];
          const inIdx = nbs.indexOf(cur);
          const pick = nbs[(inIdx - 1 + nbs.length) % nbs.length];
          cur = next;
          next = pick;
          if (cur === u && next === v0) break;
        }

        if (cycle.length === 5) pentagons.push(cycle);
        else if (cycle.length === 6) hexagons.push(cycle);

        dirEdges.forEach((de) => edgeFaceLen.set(de, cycle.length));
      }
    }

    const bondTypes = bonds.map(([a, b]) => {
      const f1 = edgeFaceLen.get(`${a}->${b}`) || 6;
      const f2 = edgeFaceLen.get(`${b}->${a}`) || 6;
      return f1 === 6 && f2 === 6 ? '6-6' : '5-6';
    });

    return {
      vertices,
      bonds,
      bondTypes,
      pentagons,
      hexagons
    };
  }

  /**
   * 生成单层 7 环稠合石墨烯蜂窝碳片（24 C 原子，30 C–C 键）
   */
  function buildGraphiteSheetData(bondLen) {
    const THREE = global.THREE;
    const a = bondLen || 0.96;
    const s3 = Math.sqrt(3);
    const ringCoords = [
      [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]
    ];

    const pts = [];
    const ringCenters = [];

    ringCoords.forEach(([q, r]) => {
      const cx = (q * s3 + r * (s3 / 2)) * a;
      const cz = r * 1.5 * a;
      ringCenters.push(new THREE.Vector3(cx, 0, cz));
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 6) + (k * Math.PI) / 3;
        const x = cx + a * Math.cos(ang);
        const z = cz + a * Math.sin(ang);
        let dup = false;
        for (let i = 0; i < pts.length; i++) {
          if (Math.hypot(x - pts[i].x, z - pts[i].z) < 0.05) {
            dup = true;
            break;
          }
        }
        if (!dup) {
          pts.push(new THREE.Vector3(x, 0, z));
        }
      }
    });

    const edges = [];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = pts[i].distanceTo(pts[j]);
        if (d > a * 0.92 && d < a * 1.08) {
          edges.push([i, j]);
        }
      }
    }

    return { pts, edges, ringCenters, bondLen: a };
  }

  /**
   * 右侧面板 HTML
   */
  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="csSubTabs">
          <button type="button" data-sub="carbon" class="is-active">碳同素异形体</button>
          <button type="button" data-sub="co2_sio2">CO₂ / SiO₂</button>
          <button type="button" data-sub="phosphorus">白磷 / 红磷</button>
        </div>
      </div>

      <div class="panel-section" id="csCarbonControls">
        <h2>选择碳的同素异形体</h2>
        <div class="segmented" id="csAllotropeTabs">
          <button type="button" data-allo="diamond" class="is-active">金刚石</button>
          <button type="button" data-allo="graphite">石墨</button>
          <button type="button" data-allo="c60">C₆₀ 足球烯</button>
        </div>
        <div class="toggle-grid" id="csGraphiteOpts" style="margin-top:10px;" hidden>
          <label class="switch-inline" style="grid-column:span 2;">
            <input type="checkbox" id="csChkPi" checked>
            <span>显示离域大 π 电子云薄片</span>
          </label>
        </div>
      </div>

      <div class="panel-section">
        <h2 id="csChartTitle">关键性能对比</h2>
        <canvas class="chart-canvas" id="csChart2D" height="192" style="height:192px;"></canvas>
      </div>

      <div class="panel-section">
        <h2 id="csInfoTitle"></h2>
        <div class="kv-list" id="csKvList"></div>
        <div class="equation-box math-font" id="csEquation"></div>
        <div id="csTeachMount"></div>
        <div id="csBridgeMount"></div>
      </div>
    `;
  }

  /**
   * 构建 3D: 金刚石（17 原子标准正四面体三维共价网状片段）
   */
  function buildDiamond3D() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const L = 1.48;
    const tDirs = getTetraDirs();
    const origin = new THREE.Vector3(0, 0, 0);

    // 中心 C 原子（高亮微暖描边区分核心四面体）
    g.add(Core.createElementAtom('C', origin, 1.18, 'C'));

    const shell1 = [];
    tDirs.forEach((d, i) => {
      const p1 = d.clone().multiplyScalar(L);
      shell1.push(p1);
      g.add(Core.createElementAtom('C', p1, 1.05, 'C'));
      g.add(Core.createBondCylinder(origin, p1, 0.088, 0x94a3b8, 1));

      // 第二层外延共价键（每个一级碳再伸出 3 条反向四面体键）
      tDirs.forEach((d2, j) => {
        if (j === i) return;
        const p2 = p1.clone().addScaledVector(d2, -L);
        g.add(Core.createElementAtom('C', p2, 0.90, null));
        g.add(Core.createBondCylinder(p1, p2, 0.072, 0x64748b, 1));
      });
    });

    // 中心四面体参考棱线 + 109.5° 键角弧
    g.add(buildTetraWire(shell1, 0x38bdf8, 0.28));
    g.add(Core.createAngleArc(tDirs[0], tDirs[1], 0.94, '109.5°', 0xfde047));

    const lbl = makeTag('金刚石 · sp³ 三维共价网 (17 原子 / 16 键)', '#e0f2fe', 'rgba(56,189,248,0.45)', 0.30);
    lbl.position.set(0, -3.15, 0);
    g.add(lbl);

    return g;
  }

  /**
   * 构建 3D: 石墨（3 层 AB 堆叠六方蜂窝碳片 + 可调滑移剪切 + 离域大 π 云）
   */
  function buildGraphite3D() {
    const THREE = global.THREE;
    const root = new THREE.Group();
    const sheetData = buildGraphiteSheetData(0.92);
    const layerYs = [2.05, 0.0, -2.05];
    const abShiftZ = sheetData.bondLen; // 伯纳尔 AB 堆叠偏移

    const layers = [];
    const layerAnchors = [];

    layerYs.forEach((y, li) => {
      const lg = new THREE.Group();
      const shiftZ = li === 1 ? abShiftZ * 0.52 : -abShiftZ * 0.26;
      lg.position.set(0, y, shiftZ);

      sheetData.pts.forEach((p) => {
        lg.add(Core.createAtomSphere(p, 0.21, li === 1 ? 0x475569 : 0x334155, 0x0f172a));
      });
      sheetData.edges.forEach(([a, b]) => {
        lg.add(Core.createBondCylinder(sheetData.pts[a], sheetData.pts[b], 0.056, 0x94a3b8, 1));
      });

      // 离域大 π 电子云薄片（可开关）
      if (state.showPiSheet) {
        const piMat = Core.createIsoMaterial(0x2dd4bf, 0.16);
        [-0.36, 0.36].forEach((py) => {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.58, 0.05, 6), piMat);
          disc.rotation.y = Math.PI / 6;
          disc.position.y = py;
          lg.add(disc);
        });
      }

      // 顶层内部碳原子标注 120° 键角
      if (li === 0) {
        const cPos = sheetData.pts[0];
        const nbs = [];
        sheetData.edges.forEach(([a, b]) => {
          if (a === 0) nbs.push(sheetData.pts[b]);
          else if (b === 0) nbs.push(sheetData.pts[a]);
        });
        if (nbs.length >= 2) {
          const arc = Core.createAngleArc(
            nbs[0].clone().sub(cPos),
            nbs[1].clone().sub(cPos),
            0.54,
            '120°',
            0xfde047
          );
          arc.position.copy(cPos);
          lg.add(arc);
        }
      }

      root.add(lg);
      layers.push(lg);
      layerAnchors.push(sheetData.ringCenters.map((c) => new THREE.Vector3(c.x, y, c.z + shiftZ)));
    });

    // 层间弱范德华色散力虚线（使用 LineSegments + LineDashedMaterial 实时随滑移更新）
    const pairIndices = [];
    for (let i = 0; i < layerAnchors[0].length; i++) {
      pairIndices.push([0, 1, i]);
      pairIndices.push([1, 2, i]);
    }
    const dashedArr = new Float32Array(pairIndices.length * 2 * 3);
    const dashedGeo = new THREE.BufferGeometry();
    dashedGeo.setAttribute('position', new THREE.BufferAttribute(dashedArr, 3));
    const dashedMat = new THREE.LineDashedMaterial({
      color: 0xfde047,
      dashSize: 0.16,
      gapSize: 0.13,
      transparent: true,
      opacity: 0.72
    });
    const dashedLines = new THREE.LineSegments(dashedGeo, dashedMat);
    root.add(dashedLines);

    const lbl = makeTag('石墨 · 层内 sp² 共价网 · 层间弱范德华力 (可滑移)', '#ccfbf1', 'rgba(45,212,191,0.45)', 0.30);
    lbl.position.set(0, -3.35, 0);
    root.add(lbl);

    const applySlip = (slip) => {
      layers[0].position.x = slip;
      layers[1].position.x = 0;
      layers[2].position.x = -slip;
      const arr = dashedGeo.attributes.position.array;
      pairIndices.forEach(([lA, lB, ci], idx) => {
        const pA = layerAnchors[lA][ci];
        const pB = layerAnchors[lB][ci];
        const xA = pA.x + (lA === 0 ? slip : lA === 2 ? -slip : 0);
        const xB = pB.x + (lB === 0 ? slip : lB === 2 ? -slip : 0);
        const base = idx * 6;
        arr[base] = xA;
        arr[base + 1] = pA.y;
        arr[base + 2] = pA.z;
        arr[base + 3] = xB;
        arr[base + 4] = pB.y;
        arr[base + 5] = pB.z;
      });
      dashedGeo.attributes.position.needsUpdate = true;
      dashedLines.computeLineDistances();
    };

    applySlip(state.graphiteSlip);
    animCtx = { type: 'graphite', applySlip, layers };
    return root;
  }

  /**
   * 构建 3D: C60 足球烯（精确截角二十面体 60 顶点 / 90 键）
   */
  function buildC603D() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const geom = generateC60Geometry();
    c60StatsCache = {
      atoms: geom.vertices.length,
      bonds: geom.bonds.length,
      pentagons: geom.pentagons.length,
      hexagons: geom.hexagons.length
    };

    // 中心淡雅发光球体增强前后立体透视感
    const innerCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.52, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.11,
        depthWrite: false
      })
    );
    g.add(innerCore);

    // 12 个五元环淡琥珀半透明面片（突显足球拼块结构）
    const pentMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const pentPositions = [];
    geom.pentagons.forEach((cyc) => {
      const c = new THREE.Vector3();
      cyc.forEach((vi) => c.add(geom.vertices[vi]));
      c.multiplyScalar(1 / cyc.length);
      for (let i = 0; i < cyc.length; i++) {
        const va = geom.vertices[cyc[i]];
        const vb = geom.vertices[cyc[(i + 1) % cyc.length]];
        pentPositions.push(c.x, c.y, c.z, va.x, va.y, va.z, vb.x, vb.y, vb.z);
      }
    });
    const pentGeo = new THREE.BufferGeometry();
    pentGeo.setAttribute('position', new THREE.Float32BufferAttribute(pentPositions, 3));
    pentGeo.computeVertexNormals();
    g.add(new THREE.Mesh(pentGeo, pentMat));

    // 60 个碳原子球体
    geom.vertices.forEach((v) => {
      g.add(Core.createAtomSphere(v, 0.16, 0x334155, 0x0f172a));
    });

    // 90 条 C–C 键（6–6 键青蓝突出，5–6 键银灰）
    geom.bonds.forEach(([a, b], idx) => {
      const is66 = geom.bondTypes[idx] === '6-6';
      g.add(Core.createBondCylinder(
        geom.vertices[a],
        geom.vertices[b],
        is66 ? 0.052 : 0.042,
        is66 ? 0x38bdf8 : 0x94a3b8,
        1
      ));
    });

    const lbl = makeTag(
      `C₆₀ 截角二十面体 · ${c60StatsCache.atoms} 原子 / ${c60StatsCache.bonds} 键 (${c60StatsCache.pentagons} 五元环 + ${c60StatsCache.hexagons} 六元环)`,
      '#fef08a',
      'rgba(245,158,11,0.45)',
      0.27
    );
    lbl.position.set(0, -3.05, 0);
    g.add(lbl);

    animCtx = { type: 'c60', innerCore };
    return g;
  }

  /**
   * 构建 3D: CO2 分子晶体 vs SiO2 共价晶体并排对比
   */
  function buildCo2SiO23D() {
    const THREE = global.THREE;
    const root = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    // 左侧：3 个直线型 O=C=O 小分子 + 分子间虚线弱色散力
    const co2Root = new THREE.Group();
    co2Root.position.set(-3.15, 0.15, 0);
    const molSpecs = [
      { base: V(-0.15, 1.15, 0.15), rotZ: 0.12, rotY: 0.15, drift: V(-0.95, 1.15, 0.65), spin: 1.1 },
      { base: V(0.35, -0.05, -0.25), rotZ: -0.22, rotY: -0.18, drift: V(0.15, 0.55, -0.95), spin: -0.9 },
      { base: V(-0.25, -1.25, 0.2), rotZ: 0.08, rotY: 0.25, drift: V(-0.55, -0.35, 0.95), spin: 1.3 }
    ];
    const co2Mols = molSpecs.map((spec) => {
      const m = new THREE.Group();
      const cPos = V(0, 0, 0);
      const o1 = V(-0.92, 0, 0);
      const o2 = V(0.92, 0, 0);
      m.add(Core.createElementAtom('C', cPos, 0.92, 'C'));
      m.add(Core.createElementAtom('O', o1, 0.88, 'O'));
      m.add(Core.createElementAtom('O', o2, 0.88, 'O'));
      m.add(Core.createBondCylinder(cPos, o1, 0.055, 0xfca5a5, 2));
      m.add(Core.createBondCylinder(cPos, o2, 0.055, 0xfca5a5, 2));
      m.position.copy(spec.base);
      m.rotation.set(0, spec.rotY, spec.rotZ);
      co2Root.add(m);
      return {
        mesh: m,
        base: spec.base.clone(),
        rotY: spec.rotY,
        rotZ: spec.rotZ,
        drift: spec.drift,
        spin: spec.spin
      };
    });

    const dashPts = [
      molSpecs[0].base.clone().add(V(0.5, -0.2, 0)),
      molSpecs[1].base.clone().add(V(-0.3, 0.2, 0)),
      molSpecs[1].base.clone().add(V(0.3, -0.2, 0)),
      molSpecs[2].base.clone().add(V(0.5, 0.2, 0)),
      molSpecs[0].base.clone().add(V(-0.6, -0.2, 0)),
      molSpecs[2].base.clone().add(V(-0.6, 0.2, 0))
    ];
    const co2DashMat = new THREE.LineDashedMaterial({
      color: 0xfde047,
      dashSize: 0.14,
      gapSize: 0.12,
      transparent: true,
      opacity: 0.78
    });
    const co2DashLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dashPts), co2DashMat);
    co2DashLines.computeLineDistances();
    co2Root.add(co2DashLines);

    const co2Lbl = makeTag('CO₂ 分子晶体 · −78.5°C 升华', '#fecaca', 'rgba(248,113,113,0.45)', 0.29);
    co2Lbl.position.set(0, -2.55, 0);
    co2Root.add(co2Lbl);
    root.add(co2Root);

    // 右侧：三维网状 SiO2 共价晶体片段（中心 SiO4 + 4 个桥接 Si + 12 个外围 O）
    const sio2Root = new THREE.Group();
    sio2Root.position.set(2.55, 0.15, 0);
    const sio2Net = new THREE.Group();
    const tDirs = getTetraDirs();
    const siO_len = 0.96;
    const bondMats = [];

    const makeSiOBond = (pA, pB, r) => {
      const mesh = Core.createBondCylinder(pA, pB, r, 0x94a3b8, 1);
      if (mesh && mesh.material) {
        mesh.material.emissive = new THREE.Color(0xf97316);
        mesh.material.emissiveIntensity = 0;
        bondMats.push(mesh.material);
      }
      return mesh;
    };

    // 中心 Si 原子
    sio2Net.add(createCustomAtom(V(0, 0, 0), 0.42, 0x818cf8, 0x312e81, 'Si', '#f8fafc', 0.34));

    const innerO = [];
    tDirs.forEach((d, idx) => {
      const pO = d.clone().multiplyScalar(siO_len);
      innerO.push(pO);
      sio2Net.add(Core.createElementAtom('O', pO, 0.78, 'O'));
      sio2Net.add(makeSiOBond(V(0, 0, 0), pO, 0.068));

      // 使 Si–O–Si 桥键微弯约 146°（接近天然石英 144°）
      const side = Math.abs(d.y) < 0.85 ? V(0, 1, 0) : V(1, 0, 0);
      const perp = new THREE.Vector3().crossVectors(d, side).normalize();
      const outDir = d.clone().applyAxisAngle(perp, 0.56 * (idx % 2 === 0 ? 1 : -1)).normalize();
      const pSiOut = pO.clone().addScaledVector(outDir, siO_len);
      sio2Net.add(createCustomAtom(pSiOut, 0.34, 0x818cf8, 0x312e81, 'Si', '#f8fafc', 0.27));
      sio2Net.add(makeSiOBond(pO, pSiOut, 0.065));

      // 每个外层 Si 再延伸 3 个外围 O 原子，直观体现无限共顶点三维网
      tDirs.forEach((d2, j) => {
        if (j === idx) return;
        const pOTerm = pSiOut.clone().addScaledVector(d2, -0.68);
        sio2Net.add(Core.createElementAtom('O', pOTerm, 0.54, null));
        sio2Net.add(makeSiOBond(pSiOut, pOTerm, 0.048));
      });
    });

    sio2Net.add(buildTetraWire(innerO, 0x818cf8, 0.28));
    sio2Net.add(Core.createAngleArc(tDirs[0], tDirs[1], 0.62, '109.5°', 0xfde047));
    sio2Root.add(sio2Net);

    const sio2Lbl = makeTag('SiO₂ 共价晶体 · 1723°C 熔化', '#c7d2fe', 'rgba(129,140,248,0.48)', 0.29);
    sio2Lbl.position.set(0, -2.55, 0);
    sio2Root.add(sio2Lbl);
    root.add(sio2Root);

    animCtx = {
      type: 'co2_sio2',
      co2Mols,
      co2DashLines,
      co2DashMat,
      sio2Net,
      bondMats
    };
    return root;
  }

  /**
   * 构建 3D: 白磷 P4 正四面体（60° 角张力）vs 红磷开环聚合链（~100°）
   */
  function buildPhosphorus3D() {
    const THREE = global.THREE;
    const root = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    // 左侧：白磷 P4 正四面体（极度 60° 角张力）
    const wpGroup = new THREE.Group();
    wpGroup.position.set(-2.85, 0.1, 0);
    const tDirs = getTetraDirs();
    const pVerts = tDirs.map((d) => d.clone().multiplyScalar(1.48));

    pVerts.forEach((pv) => {
      wpGroup.add(createCustomAtom(pv, 0.40, 0xfef3c7, 0xb45309, 'P', '#0f172a', 0.34));
    });
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        wpGroup.add(Core.createBondCylinder(pVerts[i], pVerts[j], 0.082, 0xfb923c, 1));
      }
    }

    // 醒目红橙色内部张力球 + 发光 60° 键角弧
    const strainMat = Core.createIsoMaterial(0xf97316, 0.28);
    const strainSphere = new THREE.Mesh(new THREE.SphereGeometry(0.66, 28, 22), strainMat);
    wpGroup.add(strainSphere);

    const arc60 = Core.createAngleArc(
      pVerts[1].clone().sub(pVerts[0]),
      pVerts[2].clone().sub(pVerts[0]),
      0.86,
      '60°',
      0xf97316
    );
    arc60.position.copy(pVerts[0]);
    wpGroup.add(arc60);

    const wpLbl = makeTag('白磷 P₄ · 60° 角张力大', '#fed7aa', 'rgba(249,115,22,0.55)', 0.27);
    wpLbl.position.set(0, -2.35, 0);
    wpGroup.add(wpLbl);
    root.add(wpGroup);

    // 右侧：红磷 (P4)n 开环聚合锯齿链（3D 实际键角精确 100.0°）
    const rpGroup = new THREE.Group();
    rpGroup.position.set(2.45, 0.1, 0);
    const stepX = 0.78;
    const distYZ = stepX / Math.tan((50 * Math.PI) / 180);
    const spanZ = 0.22;
    const spanY = Math.sqrt(distYZ * distYZ - spanZ * spanZ);

    const backbone = [];
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * stepX;
      const y = i % 2 === 0 ? -spanY * 0.5 : spanY * 0.5;
      const z = i % 2 === 0 ? -spanZ * 0.5 : spanZ * 0.5;
      backbone.push(V(x, y, z));
    }

    backbone.forEach((bp, i) => {
      rpGroup.add(createCustomAtom(bp, 0.34, 0xdc2626, 0x7f1d1d, 'P', '#fef2f2', 0.30));
      if (i > 0) {
        rpGroup.add(Core.createBondCylinder(backbone[i - 1], bp, 0.078, 0xf87171, 1));
      }
      // 添加支链/桥连 P 原子体现开环聚合笼状延伸
      if (i >= 1 && i <= 4) {
        const branchY = bp.y + (i % 2 === 0 ? -0.96 : 0.96);
        const branchZ = bp.z + (i % 2 === 0 ? -0.45 : 0.45);
        const br = V(bp.x + 0.06, branchY, branchZ);
        rpGroup.add(createCustomAtom(br, 0.30, 0xb91c1c, 0x450a0a, 'P', '#fef2f2', 0.25));
        rpGroup.add(Core.createBondCylinder(bp, br, 0.068, 0xef4444, 1));
      }
    });

    // 在主干第 3 个节点标注释放后的 ~100° 键角
    const vMid = backbone[2];
    const arc100 = Core.createAngleArc(
      backbone[1].clone().sub(vMid),
      backbone[3].clone().sub(vMid),
      0.64,
      '~100°',
      0x38bdf8
    );
    arc100.position.copy(vMid);
    rpGroup.add(arc100);

    // 链端续接虚线
    rpGroup.add(Core.createBondCylinder(backbone[0], backbone[0].clone().add(V(-0.65, 0.4, 0)), 0.05, 0xf87171, 'dashed'));
    rpGroup.add(Core.createBondCylinder(backbone[5], backbone[5].clone().add(V(0.65, -0.4, 0)), 0.05, 0xf87171, 'dashed'));

    const rpLbl = makeTag('红磷 (P₄)ₙ · ~100° 链段示意', '#fecaca', 'rgba(220,38,38,0.5)', 0.27);
    rpLbl.position.set(0, -2.35, 0);
    rpGroup.add(rpLbl);
    root.add(rpGroup);

    animCtx = { type: 'phosphorus', strainSphere, strainMat };
    return root;
  }

  /**
   * 2D Canvas 绘图调度（根据当前子模式绘制不同分析图）
   */
  function drawChart2D() {
    const canvas = $('csChart2D');
    if (!canvas) return;
    const { ctx, w, h } = Charts.setupHiDPICanvas(canvas, 350, 192);

    if (state.subMode === 'carbon') {
      drawCarbonChart(ctx, w, h);
    } else if (state.subMode === 'co2_sio2') {
      drawBondEnergyChart(ctx, w, h);
    } else {
      drawPhosphorusChart(ctx, w, h);
    }
  }

  function drawCarbonChart(ctx, w, h) {
    const rows = [
      ['结构','金刚石','石墨','C₆₀'],
      ['成键','三维网状','层状','分子晶体'],
      ['硬度','莫氏 10','约 1 至 2','较软、脆'],
      ['导电性','纯净时绝缘','层内良好','半导体'],
      ['受热','可石墨化','高温升华','可升华']
    ];
    const selected = ['diamond','graphite','c60'].indexOf(state.allotropeId)+1;
    const dy = (h-30)/rows.length, dx = (w-8)/4;
    ctx.fillStyle = '#12435a';
    ctx.fillRect(4+dx*selected,4,dx,dy*rows.length);
    ctx.textAlign='center';
    rows.forEach((row,i)=>row.forEach((v,j)=>{
      ctx.fillStyle = j===selected ? '#8af6e2' : (i ? '#d5e1ed' : '#fff');
      ctx.font=(i===0?'bold ':'')+'12px "Microsoft YaHei",sans-serif';
      ctx.fillText(v,4+(j+0.5)*dx,9+(i+0.5)*dy,dx-4);
    }));
    ctx.font='11px "Microsoft YaHei",sans-serif';
    ctx.fillStyle='#b8cede';
    ctx.fillText('热行为受压强和环境影响。石墨沿层面易滑移。',w/2,h-8,w-12);
  }

  function drawBondEnergyChart(ctx, w, h) {
    const groups = Data.BOND_ENERGY_COMPARE;
    const padL = 62, padR = 52, padT = 16, padB = 14;
    const maxVal = 1000;
    const barMaxW = w - padL - padR;

    let y = padT;
    groups.forEach((grp, gi) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(grp.group, 10, y + 8);

      ctx.fillStyle = gi === 0 ? '#7dd3fc' : '#c7d2fe';
      ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(grp.conclusion, w - 10, y + 8);

      y += 18;
      grp.bars.forEach((bar) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10.5px "Inter", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(bar.label, padL - 8, y + 14);

        // 背景轨道
        ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
        Charts.drawRoundRect(ctx, padL, y + 2, barMaxW, 18, 4);
        ctx.fill();

        const bw = (bar.value / maxVal) * barMaxW;
        ctx.fillStyle = bar.color;
        Charts.drawRoundRect(ctx, padL, y + 2, bw, 18, 4);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 10.5px "Inter", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${bar.value}`, padL + bw + 6, y + 15);
        y += 26;
      });
      y += 14;
    });

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('单位: kJ/mol（Si=O 为 3p–2p 估测值 ~640）', w / 2, h - 6);
  }

  function drawPhosphorusChart(ctx, w, h) {
    const metrics = Data.PHOSPHORUS_METRICS;
    const padL = 72, padR = 48, padT = 22;
    const barMaxW = w - padL - padR;

    // 顶部图例
    ctx.font = '10.5px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#fb923c';
    Charts.drawRoundRect(ctx, padL, 5, 10, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('白磷 P₄', padL + 14, 13);

    ctx.fillStyle = '#ef4444';
    Charts.drawRoundRect(ctx, padL + 84, 5, 10, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('红磷 (P₄)ₙ', padL + 98, 13);

    let y = padT + 6;
    metrics.forEach((m) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 10.5px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(m.label, padL - 8, y + 17);

      // 白磷条
      const ww = Math.max(8, (m.white / m.max) * barMaxW);
      ctx.fillStyle = '#fb923c';
      Charts.drawRoundRect(ctx, padL, y, ww, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#fed7aa';
      ctx.font = '600 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(m.wText, padL + ww + 5, y + 9);

      // 红磷条
      const rw = Math.max(8, (m.red / m.max) * barMaxW);
      ctx.fillStyle = '#dc2626';
      Charts.drawRoundRect(ctx, padL, y + 14, rw, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillText(m.rText, padL + rw + 5, y + 23);

      y += 38;
    });

    // 底部溶解性与毒性对比条
    const footY = h - 38;
    Charts.drawRoundRect(ctx, 10, footY, (w - 26) / 2, 30, 5);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fed7aa';
    ctx.font = '600 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('白磷 · 有剧毒', 10 + (w - 26) / 4, footY + 18);

    const rx = 16 + (w - 26) / 2;
    Charts.drawRoundRect(ctx, rx, footY, (w - 26) / 2, 30, 5);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.36)';
    ctx.stroke();

    ctx.fillStyle = '#fecaca';
    ctx.fillText('红磷 · 仍易燃', rx + (w - 26) / 4, footY + 18);
  }

  /**
   * 同步底部 dock 控件
   */
  function syncDock() {
    if (state.subMode === 'carbon' && state.allotropeId === 'graphite') {
      ui.setDock(`
        <div class="dock-row">
          <span class="dock-tour-label">层间滑移剪切</span>
          <input type="range" id="csRngSlip" min="-1.2" max="1.2" step="0.02" value="${state.graphiteSlip}" aria-label="石墨层间滑移剪切">
          <span class="dock-val tabular" id="csValSlip">${state.graphiteSlip >= 0 ? '+' : ''}${state.graphiteSlip.toFixed(2)}</span>
        </div>
      `);
      $('csRngSlip').addEventListener('input', (e) => {
        state.graphiteSlip = Number(e.target.value);
        $('csValSlip').textContent = `${state.graphiteSlip >= 0 ? '+' : ''}${state.graphiteSlip.toFixed(2)}`;
        if (animCtx && animCtx.type === 'graphite') {
          animCtx.applySlip(state.graphiteSlip);
        }
      });
      return;
    }

    if (state.subMode === 'co2_sio2') {
      ui.setDock(`
        <div class="dock-row">
          <span class="dock-tour-label">升温演示</span>
          <input type="range" id="csRngTemp" min="-100" max="1800" step="5" value="${state.tempC}" aria-label="升温演示温度">
          <span class="dock-val tabular" id="csValTemp" style="min-width:64px;">${state.tempC}°C</span>
          <span class="dock-tour-label" id="csTempStatus" style="font-size:12px;"></span>
        </div>
      `);
      const syncStatusText = () => {
        const el = $('csTempStatus');
        if (!el) return;
        if (state.tempC < -78.5) {
          el.textContent = '干冰固态';
          el.style.color = '#7dd3fc';
        } else if (state.tempC < 1400) {
          el.textContent = 'CO₂ 升华 · SiO₂ 稳固';
          el.style.color = '#fde047';
        } else if (state.tempC < 1723) {
          el.textContent = 'SiO₂ 接近熔点软化';
          el.style.color = '#fb923c';
        } else {
          el.textContent = 'SiO₂ 熔融态';
          el.style.color = '#f87171';
        }
      };
      syncStatusText();
      $('csRngTemp').addEventListener('input', (e) => {
        state.tempC = Number(e.target.value);
        $('csValTemp').textContent = `${state.tempC}°C`;
        syncStatusText();
      });
      return;
    }

    ui.setDock(null);
  }

  /**
   * 渲染键值列表
   */
  function renderKv(items) {
    const el = $('csKvList');
    if (!el) return;
    el.innerHTML = items.map((it) => {
      return `<div class="kv-item"><span>${it.label}</span><span class="tabular">${it.val}</span></div>`;
    }).join('');
  }

  /**
   * 刷新场景与右侧面板
   */
  function updateScene(resetCamera) {
    animCtx = null;
    host.clearContent();

    // 同步顶部分段标签状态
    document.querySelectorAll('#csSubTabs button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.sub === state.subMode);
    });
    const carbonCtrl = $('csCarbonControls');
    if (carbonCtrl) carbonCtrl.hidden = state.subMode !== 'carbon';

    let isWide = false;
    let baseR = 9.4;

    if (state.subMode === 'carbon') {
      document.querySelectorAll('#csAllotropeTabs button').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.allo === state.allotropeId);
      });
      const grOpts = $('csGraphiteOpts');
      if (grOpts) grOpts.hidden = state.allotropeId !== 'graphite';

      const info = Data.CARBON_ALLOTROPES[state.allotropeId] || Data.CARBON_ALLOTROPES.diamond;
      if (state.allotropeId === 'diamond') {
        host.contentGroup.add(buildDiamond3D());
        baseR = 9.8;
      } else if (state.allotropeId === 'graphite') {
        host.contentGroup.add(buildGraphite3D());
        baseR = 11.2;
      } else {
        host.contentGroup.add(buildC603D());
        baseR = 9.2;
      }

      ui.setHeader(`${info.name} · ${info.crystalType}`, `${info.formula} · ${info.hybrid}`);
      ui.setLegend(info.legend);
      $('csChartTitle').textContent = '三种碳同素异形体性能对比';
      $('csInfoTitle').textContent = `${info.name}（${info.crystalType}）`;

      const topoText = state.allotropeId === 'c60' && c60StatsCache
        ? `${c60StatsCache.atoms} 原子 / ${c60StatsCache.bonds} 键 / ${c60StatsCache.pentagons} 五元环 + ${c60StatsCache.hexagons} 六元环`
        : info.topology;

      renderKv([
        { label: '结构校验 / 尺度', val: topoText },
        { label: '杂化与键角', val: `${info.bondAngle} · ${info.bondLength}` },
        { label: '硬度 / 导电性', val: `${info.hardness} · ${info.conductivity}` },
        { label: '热行为', val: info.thermal }
      ]);
      $('csEquation').textContent = info.equation;
      $('csTeachMount').innerHTML = ui.renderTeachCard(info);
    } else if (state.subMode === 'co2_sio2') {
      isWide = true;
      baseR = 12.6;
      host.contentGroup.add(buildCo2SiO23D());
      const info = Data.CO2_SIO2_INFO;
      ui.setHeader(info.title, info.subtitle);
      ui.setLegend(info.legend);
      $('csChartTitle').textContent = 'C=O / C–O 与 Si=O / Si–O 键能对比';
      $('csInfoTitle').textContent = 'CO₂ vs SiO₂ 关键参数';
      renderKv(info.kv);
      $('csEquation').textContent = info.equation;
      $('csTeachMount').innerHTML = ui.renderTeachCard(info);
    } else {
      isWide = true;
      baseR = 12.2;
      host.contentGroup.add(buildPhosphorus3D());
      const info = Data.PHOSPHORUS_INFO;
      ui.setHeader(info.title, info.subtitle);
      ui.setLegend(info.legend);
      $('csChartTitle').textContent = '白磷 vs 红磷 关键指标对比';
      $('csInfoTitle').textContent = '白磷 vs 红磷 对比参数';
      renderKv(info.kv);
      $('csEquation').textContent = info.equation;
      $('csTeachMount').innerHTML = ui.renderTeachCard(info);
    }

    ui.renderBridgeButton('csBridgeMount', {
      label: '呼应对比：O₂ vs S₈ 的 2p / 3p 成键规律',
      topic: 'elements',
      options: { family: 'OS', speciesId: 'O2_S8' }
    });

    drawChart2D();
    syncDock();

    if (resetCamera) {
      const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
      const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.86)) : baseR;
      const theta = state.subMode === 'carbon' && state.allotropeId === 'graphite' ? 0.56 : 0.34;
      const phi = state.subMode === 'carbon' && state.allotropeId === 'graphite' ? 1.06 : 1.14;
      host.controller.setDefaultState(theta, phi, radius, [0, 0, 0]);
      host.controller.animateTo(theta, phi, radius, [0, 0, 0]);
    }
  }

  ChemLab.Platform.registerModule({
    id: 'csip',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;

      if (options) {
        if (options.subMode && ['carbon', 'co2_sio2', 'phosphorus'].includes(options.subMode)) {
          state.subMode = options.subMode;
        }
        if (options.allotropeId && Data.CARBON_ALLOTROPES[options.allotropeId]) {
          state.allotropeId = options.allotropeId;
        }
      }

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#csSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.subMode = btn.dataset.sub;
          updateScene(true);
        });
      });

      document.querySelectorAll('#csAllotropeTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.allotropeId = btn.dataset.allo;
          updateScene(true);
        });
      });

      const chkPi = $('csChkPi');
      if (chkPi) {
        chkPi.checked = state.showPiSheet;
        chkPi.addEventListener('change', (e) => {
          state.showPiSheet = e.target.checked;
          updateScene(false);
        });
      }

      updateScene(true);
    },
    update(dt, now) {
      if (!animCtx) return;
      const t = now * 0.001;

      if (animCtx.type === 'c60' && animCtx.innerCore) {
        animCtx.innerCore.material.opacity = 0.09 + 0.04 * (Math.sin(t * 1.4) + 1) * 0.5;
      } else if (animCtx.type === 'phosphorus' && animCtx.strainSphere) {
        const pulse = (Math.sin(t * 2.6) + 1) * 0.5;
        animCtx.strainSphere.scale.setScalar(0.95 + pulse * 0.14);
        animCtx.strainMat.opacity = 0.22 + pulse * 0.16;
      } else if (animCtx.type === 'co2_sio2') {
        const temp = state.tempC;
        if (temp <= -78.5) {
          // 干冰固态：微小晶格热振动，虚线色散力清晰
          const vib = 0.015 + Math.max(0, (temp + 100) / 21.5) * 0.035;
          animCtx.co2DashLines.visible = true;
          animCtx.co2DashMat.opacity = 0.78;
          animCtx.co2Mols.forEach((m, i) => {
            m.mesh.position.set(
              m.base.x + Math.sin(t * 7.5 + i * 2.1) * vib,
              m.base.y + Math.cos(t * 8.2 + i * 1.4) * vib,
              m.base.z
            );
            m.mesh.rotation.set(0, m.rotY, m.rotZ + Math.sin(t * 6 + i) * vib * 0.8);
          });
        } else {
          // 高于 −78.5°C：CO2 升华四散并剧烈翻滚
          const heat = Math.min(1.0, (temp + 78.5) / 500);
          animCtx.co2DashMat.opacity = Math.max(0, 0.72 - heat * 2.8);
          animCtx.co2DashLines.visible = animCtx.co2DashMat.opacity > 0.04;
          animCtx.co2Mols.forEach((m, i) => {
            const wander = Math.sin(t * (0.9 + heat * 1.8) + i * 2.0) * 0.45 * heat;
            const spread = heat * 1.25;
            m.mesh.position.set(
              m.base.x + m.drift.x * spread + Math.sin(t * (5 + heat * 9) + i * 1.7) * (0.04 + heat * 0.14),
              m.base.y + m.drift.y * spread + wander,
              m.base.z + m.drift.z * spread
            );
            m.mesh.rotation.set(
              t * m.spin * heat * 0.9,
              m.rotY + t * m.spin * heat * 1.4,
              m.rotZ + t * m.spin * heat * 0.6
            );
          });
        }

        // 右侧 SiO2：低温几近静止，接近 1723°C 才轻微软化摇摆并微泛琥珀热光
        const siHeat = Math.max(0, (temp - 1200) / 600);
        const siVib = 0.008 + Math.max(0, (temp + 100) / 1900) * 0.02 + siHeat * 0.06;
        animCtx.sio2Net.position.set(
          Math.sin(t * 9.5) * siVib * 0.6,
          Math.cos(t * 8.2) * siVib * 0.6,
          0
        );
        animCtx.sio2Net.rotation.set(
          Math.sin(t * 2.1) * siHeat * 0.12,
          Math.cos(t * 1.7) * siHeat * 0.14,
          Math.sin(t * 2.4) * siHeat * 0.10
        );
        const glow = siHeat * 0.62;
        animCtx.bondMats.forEach((bm) => {
          bm.emissiveIntensity = glow;
        });
      }
    },
    resize() {
      if (ui && ui.isPanelOpen()) drawChart2D();
    },
    unmount() {
      animCtx = null;
    }
  });
})(window);
