(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  function c2tVec(chemVec) {
    return new global.THREE.Vector3(chemVec[0], chemVec[2], -chemVec[1]);
  }

  /**
   * 构造沿给定方向变形的球面角向波函数网格 (|Y(θ,φ)| * scale)
   * 返回 { posGeo, negGeo } 或合并单色网格
   */
  function buildAngularLobeGeometry(evalAngularFn, options) {
    const THREE = global.THREE;
    const opts = options || {};
    const uSeg = opts.uSeg || 48;
    const vSeg = opts.vSeg || 28;
    const scale = opts.scale || 3.4;
    const signFilter = opts.signFilter || 0; // 0: 全部(|Y|), 1: 仅正相位, -1: 仅负相位

    const positions = [];
    const normals = [];
    const indices = [];

    const gridPts = [];
    for (let iv = 0; iv <= vSeg; iv++) {
      const phi = (iv / vSeg) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const row = [];
      for (let iu = 0; iu <= uSeg; iu++) {
        const theta = (iu / uSeg) * Math.PI * 2;
        const dx = sinP * Math.cos(theta);
        const dy = sinP * Math.sin(theta);
        const dz = cosP;
        const val = evalAngularFn(dx, dy, dz);
        let r = 0;
        if (signFilter === 0) r = Math.abs(val);
        else if (signFilter > 0) r = val > 0 ? val : 0;
        else r = val < 0 ? -val : 0;
        const rr = r * scale;
        // 化学 (x,y,z) -> Three.js (x,z,-y)
        row.push([dx * rr, dz * rr, -dy * rr]);
      }
      gridPts.push(row);
    }

    let vertIdx = 0;
    const vMap = Array.from({ length: vSeg + 1 }, () => new Int32Array(uSeg + 1).fill(-1));
    const pushV = (iv, iu) => {
      if (vMap[iv][iu] !== -1) return vMap[iv][iu];
      const p = gridPts[iv][iu];
      positions.push(p[0], p[1], p[2]);
      normals.push(0, 1, 0);
      vMap[iv][iu] = vertIdx;
      return vertIdx++;
    };

    for (let iv = 0; iv < vSeg; iv++) {
      for (let iu = 0; iu < uSeg; iu++) {
        const a = gridPts[iv][iu];
        const b = gridPts[iv][iu + 1];
        const c = gridPts[iv + 1][iu];
        const d = gridPts[iv + 1][iu + 1];
        const maxR = Math.max(
          Math.hypot(a[0], a[1], a[2]),
          Math.hypot(b[0], b[1], b[2]),
          Math.hypot(c[0], c[1], c[2]),
          Math.hypot(d[0], d[1], d[2])
        );
        if (maxR < 1e-4) continue;

        const ia = pushV(iv, iu);
        const ib = pushV(iv, iu + 1);
        const ic = pushV(iv + 1, iu);
        const id = pushV(iv + 1, iu + 1);

        indices.push(ia, ic, ib);
        indices.push(ib, ic, id);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    if (indices.length > 0) geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }

  /**
   * 创建两原子间的圆柱化学键
   */
  function createBondCylinder(pA, pB, radius, color) {
    const THREE = global.THREE;
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 18);
    const mat = new THREE.MeshStandardMaterial({
      color: color !== undefined ? color : 0x64748b,
      roughness: 0.35,
      metalness: 0.25
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pA).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  /**
   * 创建精致原子球体
   */
  function createAtomSphere(pos, radius, color, emissive) {
    const THREE = global.THREE;
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.2 : 0,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 28), mat);
    mesh.position.copy(pos);
    return mesh;
  }

  /**
   * 创建两方向矢量间的键角弧线与角度标签
   */
  function createAngleArc(dirA, dirB, radius, labelText, color) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const a = dirA.clone().normalize();
    const b = dirB.clone().normalize();
    const angle = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
    const ortho = new THREE.Vector3().crossVectors(a, b);
    if (ortho.lengthSq() < 1e-6) {
      ortho.set(0, 1, 0);
      if (Math.abs(a.dot(ortho)) > 0.9) ortho.set(0, 0, 1);
    }
    ortho.normalize();

    const segs = 28;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * angle;
      const v = a.clone().applyAxisAngle(ortho, t).multiplyScalar(radius);
      pts.push(v);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: color || 0xfde68a, transparent: true, opacity: 0.85 });
    g.add(new THREE.Line(geo, mat));

    if (labelText) {
      const midDir = a.clone().applyAxisAngle(ortho, angle * 0.5).multiplyScalar(radius + 0.52);
      const sprite = OrbitalLab.RenderUtils.createTextSprite(labelText, {
        fontSize: 30,
        color: '#fef08a',
        bg: 'rgba(15, 23, 42, 0.74)',
        border: 'rgba(253, 224, 71, 0.35)',
        scale: 0.38
      });
      sprite.position.copy(midDir);
      g.add(sprite);
    }
    return g;
  }

  /**
   * 创建一个紧凑平滑的 σ 键头碰头纺锤体轨道瓣
   */
  function createSigmaBondLobe(pA, pB, maxWidth, opacity, color) {
    const THREE = global.THREE;
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    const pts = [];
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = (t - 0.5) * len * 0.96;
      const r = maxWidth * Math.sin(t * Math.PI) * (0.72 + 0.28 * Math.sin(t * Math.PI));
      pts.push(new THREE.Vector2(Math.max(0.002, r), y));
    }
    const geo = new THREE.LatheGeometry(pts, 24);
    const mat = new THREE.MeshPhysicalMaterial({
      color: color || 0x38bdf8,
      emissive: color || 0x38bdf8,
      emissiveIntensity: 0.14,
      roughness: 0.25,
      transparent: true,
      opacity: opacity !== undefined ? opacity : 0.34,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pA).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  /**
   * 构建标准哑铃形 2p 原子轨道（正负相位上下双瓣）
   */
  function createSimplePOrbital(center, axisDir, scale, opacity) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const axis = axisDir.clone().normalize();
    const evalP = (dx, dy, dz) => {
      // 沿化学 z 轴计算，再旋转对齐
      return dz;
    };
    const posGeo = buildAngularLobeGeometry(evalP, { uSeg: 26, vSeg: 18, scale, signFilter: 1 });
    const negGeo = buildAngularLobeGeometry(evalP, { uSeg: 26, vSeg: 18, scale, signFilter: -1 });
    const posMat = OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_POS, opacity);
    const negMat = OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_NEG, opacity);
    g.add(new THREE.Mesh(posGeo, posMat));
    g.add(new THREE.Mesh(negGeo, negMat));
    g.position.copy(center);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    return g;
  }

  /**
   * 模块 2：构建杂化轨道 3D 场景
   */
  function buildHybridScene(renderer, params) {
    const THREE = global.THREE;
    const MathLib = OrbitalLab.Math;
    const { hybridType, morphT, singleLobe, showUnhybridized, showAngles } = params;
    const def = MathLib.HYBRID_DEFS[hybridType] || MathLib.HYBRID_DEFS.sp3;

    renderer.clearContent();
    const root = new THREE.Group();
    renderer.contentGroup.add(root);

    // 中心原子核
    root.add(OrbitalLab.RenderUtils.buildNucleus(0.24));

    const lobeScale = hybridType === 'sp3d2' ? 3.85 : (hybridType === 'sp3d' ? 4.0 : 4.2);

    if (singleLobe) {
      // 单瓣干涉模式：展示正负相位（大头瓣相长干涉，小尾瓣相消干涉）
      const evalFn = (dx, dy, dz) => MathLib.evaluateHybridAngular(hybridType, 0, morphT, dx, dy, dz);
      const posGeo = buildAngularLobeGeometry(evalFn, { uSeg: 52, vSeg: 30, scale: lobeScale, signFilter: 1 });
      const negGeo = buildAngularLobeGeometry(evalFn, { uSeg: 52, vSeg: 30, scale: lobeScale, signFilter: -1 });
      if (posGeo.getAttribute('position').count > 0) {
        const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_POS, 0.56));
        root.add(new THREE.Mesh(posGeo, mat));
      } else posGeo.dispose();
      if (negGeo.getAttribute('position').count > 0) {
        const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_NEG, 0.56));
        root.add(new THREE.Mesh(negGeo, mat));
      } else negGeo.dispose();

      // 方向指示虚线
      const dirVec = c2tVec(def.directions[0]).normalize().multiplyScalar(4.4);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), dirVec]);
      root.add(new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: 0xe2e8f0, dashSize: 0.2, gapSize: 0.12, opacity: 0.65, transparent: true })));
    } else {
      // 完整等价杂化轨道模式：所有杂化瓣同步演化
      for (let i = 0; i < def.directions.length; i++) {
        const evalFn = (dx, dy, dz) => MathLib.evaluateHybridAngular(hybridType, i, morphT, dx, dy, dz);
        const geo = buildAngularLobeGeometry(evalFn, { uSeg: 38, vSeg: 22, scale: lobeScale * 0.94, signFilter: 1 });
        const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(def.lobeColors[i], morphT < 0.05 ? 0.32 : 0.48));
        if (geo.getAttribute('position').count > 0) {
          root.add(new THREE.Mesh(geo, mat));
        } else geo.dispose();

        // 若处于纯原子轨道阶段（morphT < 0.5），同时渲染负相位瓣以便学生看清完整 p/d 轨道
        if (morphT < 0.92) {
          const nGeo = buildAngularLobeGeometry(evalFn, { uSeg: 34, vSeg: 20, scale: lobeScale * 0.94, signFilter: -1 });
          if (nGeo.getAttribute('position').count > 0) {
            const nMat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(def.lobeColors[i], 0.20 * (1 - morphT * 0.65)));
            root.add(new THREE.Mesh(nGeo, nMat));
          } else nGeo.dispose();
        }

        // 几何指向细杆（随杂化成型渐显）
        if (morphT > 0.2) {
          const dir = c2tVec(def.directions[i]).normalize();
          const tip = dir.clone().multiplyScalar(3.6 * morphT + 0.6);
          const stickGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), tip]);
          root.add(new THREE.Line(stickGeo, new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38 * morphT })));
          const tipDot = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 14, 14),
            new THREE.MeshBasicMaterial({ color: def.lobeColors[i], transparent: true, opacity: 0.9 * morphT })
          );
          tipDot.position.copy(tip);
          root.add(tipDot);
        }
      }
    }

    // 未杂化 p 轨道（sp 有 py/pz，sp2 有 pz）
    if (showUnhybridized && def.unhybridized.length > 0) {
      def.unhybridized.forEach((pk) => {
        const evalP = (dx, dy, dz) => MathLib.realSphericalHarmonic(pk, dx, dy, dz);
        const pGeo = buildAngularLobeGeometry(evalP, { uSeg: 30, vSeg: 20, scale: lobeScale * 0.98, signFilter: 1 });
        const nGeo = buildAngularLobeGeometry(evalP, { uSeg: 30, vSeg: 20, scale: lobeScale * 0.98, signFilter: -1 });
        const pMat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(0x94a3b8, 0.22));
        const nMat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(0xf59e0b, 0.22));
        const pMesh = new THREE.Mesh(pGeo, pMat);
        const nMesh = new THREE.Mesh(nGeo, nMat);
        root.add(pMesh);
        root.add(nMesh);
        // 轴向虚线框突出未杂化特征
        const axis = pk === 'pz' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, -1);
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([axis.clone().multiplyScalar(-3.8), axis.clone().multiplyScalar(3.8)]),
          new THREE.LineBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.35 })
        );
        root.add(line);
      });
    }

    // 键角弧线与标注
    if (showAngles && morphT > 0.55) {
      def.anglePairs.forEach(([i, j, txt]) => {
        const dA = c2tVec(def.directions[i]);
        const dB = c2tVec(def.directions[j]);
        root.add(createAngleArc(dA, dB, 1.85, txt, 0xfde047));
      });
    }

    // sp3 叠加淡雅正四面体辅助棱线
    if (hybridType === 'sp3' && morphT > 0.65 && !singleLobe) {
      const verts = def.directions.map((d) => c2tVec(d).multiplyScalar(3.6));
      const edgePts = [];
      for (let i = 0; i < 4; i++) {
        for (let j = i + 1; j < 4; j++) {
          edgePts.push(verts[i], verts[j]);
        }
      }
      const lineSeg = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(edgePts),
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.28 })
      );
      root.add(lineSeg);
    }

    // sp3d2 叠加正八面体棱线
    if (hybridType === 'sp3d2' && morphT > 0.65 && !singleLobe) {
      const verts = def.directions.map((d) => c2tVec(d).multiplyScalar(3.6));
      const edgePairs = [
        [0, 2], [2, 1], [1, 3], [3, 0],
        [4, 0], [4, 1], [4, 2], [4, 3],
        [5, 0], [5, 1], [5, 2], [5, 3]
      ];
      const edgePts = [];
      edgePairs.forEach(([a, b]) => edgePts.push(verts[a], verts[b]));
      root.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(edgePts),
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.25 })
      ));
    }

    return def;
  }

  /**
   * 模块 3A：构建苯环 C6H6 完整教学场景
   */
  function buildBenzeneScene(renderer, params) {
    const THREE = global.THREE;
    const MathLib = OrbitalLab.Math;
    const IsoLib = OrbitalLab.IsoSurface;
    const CloudLib = OrbitalLab.CloudSampler;
    const {
      showSigma,
      showPz,
      showPi,
      piMode, // 'total' 或 'psi1'..'psi6'
      showAnnotations,
      showCloud
    } = params;

    renderer.clearContent();
    const root = new THREE.Group();
    renderer.contentGroup.add(root);

    const scale = 1.28;
    const cPts = MathLib.BENZENE_CARBONS.map((p) => c2tVec(p).multiplyScalar(scale));
    const hPts = MathLib.BENZENE_HYDROGENS.map((p) => c2tVec(p).multiplyScalar(scale));

    // 1. 碳氢正六边形骨架
    for (let i = 0; i < 6; i++) {
      const cA = cPts[i];
      const cB = cPts[(i + 1) % 6];
      const hA = hPts[i];

      root.add(createAtomSphere(cA, 0.34, 0x334155, 0x0f172a));
      root.add(createAtomSphere(hA, 0.21, 0xe2e8f0, 0x64748b));
      root.add(createBondCylinder(cA, cB, 0.085, 0x94a3b8));
      root.add(createBondCylinder(cA, hA, 0.055, 0xcbd5e1));

      // 芳香环内虚线指示共轭平均化
      const innerA = cA.clone().multiplyScalar(0.76);
      const innerB = cB.clone().multiplyScalar(0.76);
      root.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([innerA, innerB]),
        new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: showPi && piMode === 'total' ? 0.55 : 0.25 })
      ));
    }

    // 2. 可选 sp² 头碰头 σ 键电子云瓣
    if (showSigma) {
      for (let i = 0; i < 6; i++) {
        const cA = cPts[i];
        const cB = cPts[(i + 1) % 6];
        const hA = hPts[i];
        root.add(createSigmaBondLobe(cA, cB, 0.34, 0.38, 0x60a5fa));
        root.add(createSigmaBondLobe(cA, hA, 0.26, 0.32, 0x93c5fd));
      }
    }

    // 3. 可选 6 个垂直未杂化 2pz 原子轨道
    if (showPz) {
      const moIdx = piMode === 'total' ? 0 : Math.max(0, MathLib.HUCKEL_MOS.findIndex((m) => m.key === piMode));
      const coeffs = MathLib.HUCKEL_MOS[moIdx].coeffs;
      for (let i = 0; i < 6; i++) {
        const pOrb = createSimplePOrbital(cPts[i], new THREE.Vector3(0, 1, 0), 1.85, 0.44);
        // 在单个 MO 模式下按休克尔系数符号翻转 2pz 上下相位
        if (piMode !== 'total') {
          if (Math.abs(coeffs[i]) < 1e-4) {
            pOrb.scale.setScalar(0.01); // 位于节面上振幅为 0
          } else if (coeffs[i] < 0) {
            pOrb.rotation.x = Math.PI;
          }
        }
        root.add(pOrb);
      }
    }

    // 4. 真实休克尔离域 π 电子云（总 Π_6^6 双环 或 单条 ψ1~ψ6*）
    if (showPi) {
      const minB = [-3.6, -3.6, -2.5];
      const maxB = [3.6, 3.6, 2.5];

      if (piMode === 'total') {
        const evalTotal = (x, y, z) => MathLib.evaluateBenzeneTotalPiDensity(x, y, z);
        const grid = IsoLib.sampleFieldGrid(evalTotal, minB, maxB, 38);
        const { posGeometry } = IsoLib.buildPhaseIsosurfaces(grid, {
          probabilityFraction: 0.58,
          isDensity: true,
          scale
        });
        if (posGeometry.getAttribute('position').count > 0) {
          const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_PI, showCloud ? 0.34 : 0.56));
          root.add(new THREE.Mesh(posGeometry, mat));
        } else posGeometry.dispose();

        if (showCloud) {
          const cloud = CloudLib.sampleCloudPoints(evalTotal, {
            count: 20000,
            minBound: minB,
            maxBound: maxB,
            scale,
            isDensity: true,
            centers: MathLib.BENZENE_CARBONS,
            chains: 18,
            burnIn: 50,
            seed: 60606
          });
          const cMat = renderer.registerCloudMaterial(OrbitalLab.RenderUtils.createCloudMaterial({
            posColor: OrbitalLab.Colors.COLOR_PI,
            negColor: OrbitalLab.Colors.COLOR_PI,
            opacity: 0.42,
            pointScale: 0.70
          }));
          root.add(OrbitalLab.RenderUtils.buildCloudPoints(cloud, cMat));
        }
      } else {
        const moObj = MathLib.HUCKEL_MOS.find((m) => m.key === piMode) || MathLib.HUCKEL_MOS[0];
        const evalMO = (x, y, z) => MathLib.evaluateBenzenePiMO(moObj.index, x, y, z);
        const grid = IsoLib.sampleFieldGrid(evalMO, minB, maxB, 38);
        const { posGeometry, negGeometry } = IsoLib.buildPhaseIsosurfaces(grid, {
          probabilityFraction: 0.76,
          isDensity: false,
          scale
        });
        if (posGeometry.getAttribute('position').count > 0) {
          const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_POS, showCloud ? 0.38 : 0.6));
          root.add(new THREE.Mesh(posGeometry, mat));
        } else posGeometry.dispose();
        if (negGeometry && negGeometry.getAttribute('position').count > 0) {
          const mat = renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_NEG, showCloud ? 0.38 : 0.6));
          root.add(new THREE.Mesh(negGeometry, mat));
        } else if (negGeometry) negGeometry.dispose();

        if (showCloud) {
          const cloud = CloudLib.sampleCloudPoints(evalMO, {
            count: 22000,
            minBound: minB,
            maxBound: maxB,
            scale,
            isDensity: false,
            centers: MathLib.BENZENE_CARBONS,
            chains: 18,
            burnIn: 50,
            seed: 7000 + moObj.index * 31
          });
          const cMat = renderer.registerCloudMaterial(OrbitalLab.RenderUtils.createCloudMaterial({
            opacity: 0.66,
            pointScale: 0.92
          }));
          root.add(OrbitalLab.RenderUtils.buildCloudPoints(cloud, cMat));
        }

        // 在单 MO 模式下绘制垂直节面辅助线，帮助理解 ψ2/ψ3 的 1 个节面、ψ4/ψ5 的 2 个节面与 ψ6* 的 3 个节面
        const planeAngles = {
          1: [0],
          2: [Math.PI / 2],
          3: [Math.PI / 6, (2 * Math.PI) / 3],
          4: [0, Math.PI / 2],
          5: [Math.PI / 6, Math.PI / 2, (5 * Math.PI) / 6]
        }[moObj.index];
        if (planeAngles) {
          planeAngles.forEach((ang) => {
            const pGeo = new THREE.PlaneGeometry(7.6, 5.2);
            const pMat = new THREE.MeshBasicMaterial({
              color: 0xf43f5e,
              transparent: true,
              opacity: 0.11,
              side: THREE.DoubleSide,
              depthWrite: false
            });
            const plane = new THREE.Mesh(pGeo, pMat);
            plane.rotation.y = ang;
            root.add(plane);
            const border = new THREE.LineSegments(
              new THREE.EdgesGeometry(pGeo),
              new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.45 })
            );
            border.rotation.y = ang;
            root.add(border);
          });
        }
      }
    }

    // 5. 键长、键角与原子标注
    if (showAnnotations) {
      const bondMid = cPts[0].clone().add(cPts[1]).multiplyScalar(0.5);
      const bondLabel = OrbitalLab.RenderUtils.createTextSprite('1.39 Å', {
        fontSize: 28,
        color: '#a7f3d0',
        bg: 'rgba(15, 23, 42, 0.78)',
        border: 'rgba(45, 212, 191, 0.4)',
        scale: 0.36
      });
      bondLabel.position.copy(bondMid).add(new THREE.Vector3(0.15, 0.52, -0.15));
      root.add(bondLabel);

      const dA = new THREE.Vector3().subVectors(cPts[1], cPts[0]);
      const dB = new THREE.Vector3().subVectors(cPts[5], cPts[0]);
      const arc = createAngleArc(dA, dB, 0.92, '120°', 0xfde047);
      arc.position.copy(cPts[0]);
      root.add(arc);
    }
  }

  /**
   * 模块 3B：对比分子（甲烷 CH4、乙烯 C2H4、乙炔 C2H2）
   */
  // One side of the same local π orbital. Shared with the rotation and bond-order views.
  function piLobe(sign, color) {
    const mesh = new global.THREE.Mesh(new global.THREE.SphereGeometry(1, 32, 24),
      OrbitalLab.RenderUtils.createIsoMaterial(color, 0.45));
    mesh.scale.set(2.15, 0.92, 1.05);
    mesh.position.set(0, sign * 1.28, 0);
    return mesh;
  }

  function buildComparisonMolecule(renderer, molId) {
    const THREE = global.THREE;
    renderer.clearContent();
    const root = new THREE.Group();
    renderer.contentGroup.add(root);

    if (molId === 'methane') {
      // 甲烷 CH4: sp³ 正四面体 109.5°
      const cPos = new THREE.Vector3(0, 0, 0);
      root.add(createAtomSphere(cPos, 0.42, 0x334155, 0x0f172a));
      const dirs = OrbitalLab.Math.HYBRID_DEFS.sp3.directions.map((d) => c2tVec(d).multiplyScalar(2.85));
      dirs.forEach((hPos) => {
        root.add(createAtomSphere(hPos, 0.24, 0xe2e8f0, 0x64748b));
        root.add(createBondCylinder(cPos, hPos, 0.08, 0x94a3b8));
        root.add(createSigmaBondLobe(cPos, hPos, 0.42, 0.42, 0x38bdf8));
      });
      // 四面体棱线
      const edgePts = [];
      for (let i = 0; i < 4; i++) {
        for (let j = i + 1; j < 4; j++) edgePts.push(dirs[i], dirs[j]);
      }
      root.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(edgePts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 })
      ));
      root.add(createAngleArc(dirs[0], dirs[1], 1.38, '109.5°', 0xfde047));
    } else if (molId === 'ethylene') {
      // 乙烯 C2H4: sp² 平面 120° + 1 条定域 π 键
      const c1 = new THREE.Vector3(-1.32, 0, 0);
      const c2 = new THREE.Vector3(1.32, 0, 0);
      const hs = [
        new THREE.Vector3(-2.45, 0, -1.96),
        new THREE.Vector3(-2.45, 0, 1.96),
        new THREE.Vector3(2.45, 0, -1.96),
        new THREE.Vector3(2.45, 0, 1.96)
      ];
      root.add(createAtomSphere(c1, 0.38, 0x334155, 0x0f172a));
      root.add(createAtomSphere(c2, 0.38, 0x334155, 0x0f172a));
      root.add(createBondCylinder(c1, c2, 0.095, 0x94a3b8));
      root.add(createSigmaBondLobe(c1, c2, 0.38, 0.38, 0x60a5fa));

      hs.forEach((hp, idx) => {
        const cRef = idx < 2 ? c1 : c2;
        root.add(createAtomSphere(hp, 0.23, 0xe2e8f0, 0x64748b));
        root.add(createBondCylinder(cRef, hp, 0.065, 0xcbd5e1));
        root.add(createSigmaBondLobe(cRef, hp, 0.28, 0.3, 0x93c5fd));
      });

      // 上下肩并肩定域 π 电子云瓣
      for (const sign of [1, -1]) {
        const lobe = piLobe(sign, sign > 0 ? OrbitalLab.Colors.COLOR_POS : OrbitalLab.Colors.COLOR_NEG);
        renderer.registerIsoMaterial(lobe.material);
        root.add(lobe);
      }

      const arc = createAngleArc(
        new THREE.Vector3().subVectors(hs[0], c1),
        new THREE.Vector3().subVectors(hs[1], c1),
        1.15,
        '约 120°',
        0xfde047
      );
      arc.position.copy(c1);
      root.add(arc);
      const bLbl = OrbitalLab.RenderUtils.createTextSprite('1.34 Å (C=C)', {
        fontSize: 28, color: '#a7f3d0', bg: 'rgba(15,23,42,0.78)', border: 'rgba(45,212,191,0.4)', scale: 0.36
      });
      bLbl.position.set(0, 0.45, 1.45);
      root.add(bLbl);
    } else if (molId === 'acetylene') {
      // 乙炔 C2H2: sp 直线 180° + 圆柱形 2π 电子云
      const c1 = new THREE.Vector3(-1.18, 0, 0);
      const c2 = new THREE.Vector3(1.18, 0, 0);
      const h1 = new THREE.Vector3(-3.15, 0, 0);
      const h2 = new THREE.Vector3(3.15, 0, 0);

      root.add(createAtomSphere(c1, 0.38, 0x334155, 0x0f172a));
      root.add(createAtomSphere(c2, 0.38, 0x334155, 0x0f172a));
      root.add(createAtomSphere(h1, 0.22, 0xe2e8f0, 0x64748b));
      root.add(createAtomSphere(h2, 0.22, 0xe2e8f0, 0x64748b));

      root.add(createBondCylinder(c1, c2, 0.1, 0x94a3b8));
      root.add(createBondCylinder(c1, h1, 0.065, 0xcbd5e1));
      root.add(createBondCylinder(c2, h2, 0.065, 0xcbd5e1));
      root.add(createSigmaBondLobe(c1, c2, 0.36, 0.42, 0x60a5fa));
      root.add(createSigmaBondLobe(c1, h1, 0.26, 0.3, 0x93c5fd));
      root.add(createSigmaBondLobe(c2, h2, 0.26, 0.3, 0x93c5fd));

      // 两组正交 π 键合成的柱状环绕电子云
      const torusPts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const y = (t - 0.5) * 3.6;
        const r = 1.1 + 0.32 * Math.sin(t * Math.PI);
        torusPts.push(new THREE.Vector2(r, y));
      }
      const piTube = new THREE.Mesh(
        new THREE.LatheGeometry(torusPts, 40),
        renderer.registerIsoMaterial(OrbitalLab.RenderUtils.createIsoMaterial(OrbitalLab.Colors.COLOR_PI, 0.34))
      );
      piTube.rotation.z = Math.PI / 2;
      root.add(piTube);

      // 横截面辅助环，展示两套 π 密度叠加的圆柱对称性
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(1.36, 0.045, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
      );
      ringA.rotation.y = Math.PI / 2;
      root.add(ringA);

      const lbl = OrbitalLab.RenderUtils.createTextSprite('180° · 1.20 Å (C≡C)', {
        fontSize: 28, color: '#fef08a', bg: 'rgba(15,23,42,0.78)', border: 'rgba(253,224,71,0.35)', scale: 0.38
      });
      lbl.position.set(0, 1.98, 0);
      root.add(lbl);
    }
  }

  OrbitalLab.MoleculeBuilder = {
    buildHybridScene,
    buildBenzeneScene,
    buildComparisonMolecule, createSigmaBondLobe, createSimplePOrbital, piLobe
  };
})(window);
