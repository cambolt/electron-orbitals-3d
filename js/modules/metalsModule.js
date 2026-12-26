(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.MetalsData;

  const state = {
    subMode: 'period3',    // 'period3' | 'alkali' | 'amphoteric'
    lossT: 0.36,           // period3: 0 = 中性原子, 1 = 全部价电子脱离
    periodPlaying: false,
    alkaliId: 'Na',        // 'Li' | 'Na' | 'K'
    progress: 0.42,        // alkali: 0 -> 1 反应进度
    playing: false,
    medium: 'neutral',     // amphoteric: 'neutral' | 'acid' | 'base'
    ampT: 0.78             // amphoteric: 0 -> 1 极化/断键/配位演示进度
  };

  let host = null;
  let ui = null;
  let simTime = 0;

  // 各子模式动态场景句柄（避免每帧重建几何）
  let periodCtx = null;
  let alkaliCtx = null;
  let ampCtx = null;

  const $ = (id) => document.getElementById(id);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };

  function lerpColorHex(hexA, hexB, t) {
    const k = clamp01(t);
    const rA = (hexA >> 16) & 255, gA = (hexA >> 8) & 255, bA = hexA & 255;
    const rB = (hexB >> 16) & 255, gB = (hexB >> 8) & 255, bB = hexB & 255;
    const r = Math.round(rA + (rB - rA) * k);
    const g = Math.round(gA + (gB - gA) * k);
    const b = Math.round(bA + (bB - bA) * k);
    return (r << 16) | (g << 8) | b;
  }

  // 辅助创建细轨道环
  function createOrbitRing(radius, color, opacity, segs) {
    const THREE = global.THREE;
    const n = segs || 64;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
    }
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity })
    );
  }

  // 宽幅并排场景纵横比自适应相机半径公式
  function applyCamera(isWide, theta, phi, baseR, target, animate) {
    const asp = Math.max(0.48, (host.camera && host.camera.aspect) || 1.2);
    const radius = asp < 1.15 && isWide ? Math.min(24, baseR / (asp * 0.86)) : baseR;
    host.controller.setDefaultState(theta, phi, radius, target);
    if (animate) {
      host.controller.animateTo(theta, phi, radius, target);
    }
  }

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="mtSubTabs">
          <button type="button" data-sub="period3" class="is-active">同周期递变</button>
          <button type="button" data-sub="alkali">碱金属与水</button>
          <button type="button" data-sub="amphoteric">铝的两性</button>
        </div>
      </div>

      <div class="panel-section" id="mtAlkaliControls" hidden>
        <h2>IA 碱金属选择</h2>
        <div class="segmented" id="mtSegAlkali">
          <button type="button" data-alk="Li">Li 锂</button>
          <button type="button" data-alk="Na" class="is-active">Na 钠</button>
          <button type="button" data-alk="K">K 钾</button>
        </div>
      </div>

      <div class="panel-section" id="mtAmpControls" hidden>
        <h2>介质状态切换</h2>
        <div class="segmented" id="mtAmpTabs">
          <button type="button" data-med="neutral" class="is-active">中性 Al(OH)₃</button>
          <button type="button" data-med="acid">加 HCl</button>
          <button type="button" data-med="base">加 NaOH</button>
        </div>
      </div>

      <div class="panel-section">
        <h2 id="mtChartTitle">第一电离能 I₁ 对比</h2>
        <canvas class="chart-canvas" id="mtChart2D" height="192"></canvas>
        <p id="mtChartNote" style="margin:6px 0 0;font-size:11.5px;color:#94a3b8;line-height:1.45;"></p>
      </div>

      <div class="panel-section">
        <h2 id="mtInfoTitle">关键参数与规律</h2>
        <div class="kv-list" id="mtKvList"></div>
        <div class="equation-box math-font" id="mtEquation"></div>
        <div id="mtTeachMount"></div>
        <div id="mtBridgeMount"></div>
      </div>
    `;
  }

  /* ===========================================================
   * 子模式 1：同周期 1/2/3 价递变 (Na -> Mg -> Al)
   * =========================================================== */
  function buildPeriod3Scene() {
    const THREE = global.THREE;
    host.clearContent();
    alkaliCtx = null;
    ampCtx = null;

    const root = new THREE.Group();
    host.contentGroup.add(root);

    const atoms = Data.PERIOD3.map((spec) => {
      const g = new THREE.Group();
      g.position.set(spec.posX, 0.25, 0);
      root.add(g);

      // 发光核球 + 柔和外光晕
      const nucCore = Core.createAtomSphere(new THREE.Vector3(0, 0, 0), 0.34, spec.coreColor, spec.coreEmissive);
      g.add(nucCore);
      const nucGlow = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 20, 18),
        new THREE.MeshBasicMaterial({ color: spec.coreColor, transparent: true, opacity: 0.22, depthWrite: false })
      );
      g.add(nucGlow);

      // 核标签 (+11 / Na, +12 / Mg, +13 / Al)
      const nucLabel = Core.createTextSprite(spec.label, {
        fontSize: 28,
        color: '#f8fafc',
        bg: 'rgba(15, 23, 42, 0.86)',
        border: 'rgba(148, 163, 184, 0.38)',
        scale: 0.32
      });
      nucLabel.position.set(0, 0, 0.62);
      g.add(nucLabel);

      // 按原子半径比例缩放的半透明原子外壳球
      const shellMat = Core.createIsoMaterial(spec.shellColor, 0.20);
      const outerShell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), shellMat);
      outerShell.scale.setScalar(spec.visualAtomR);
      g.add(outerShell);

      // 内层电子层轨道环（n=1, n=2，保留在离子内核中）
      const innerRings = [
        createOrbitRing(spec.visualIonR * 0.62, 0x94a3b8, 0.32, 48),
        createOrbitRing(spec.visualIonR * 0.94, 0xcbd5e1, 0.42, 56)
      ];
      innerRings[0].rotation.set(0.32, 0.25, 0);
      innerRings[1].rotation.set(-0.22, 0.12, 0);
      innerRings.forEach((r) => g.add(r));

      // 最外层价电子轨道环（n=3）
      const valenceRing = createOrbitRing(spec.visualAtomR, 0xfde047, 0.46, 72);
      valenceRing.rotation.x = 0.38;
      g.add(valenceRing);

      // 最外层价电子球 + 径向脱离虚线
      const electrons = [];
      for (let i = 0; i < spec.valence; i++) {
        const phase = (i * Math.PI * 2) / spec.valence + 0.45;
        const tilt = (i - (spec.valence - 1) * 0.5) * 0.42;
        const eObj = Core.createElementAtom('e', new THREE.Vector3(0, 0, 0), 1.05);
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 14, 12),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.26, depthWrite: false })
        );
        eObj.add(halo);
        g.add(eObj);

        const tetherGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(1, 0, 0)
        ]);
        const tetherMat = new THREE.LineDashedMaterial({
          color: 0xfbbf24,
          dashSize: 0.14,
          gapSize: 0.10,
          transparent: true,
          opacity: 0.0
        });
        const tether = new THREE.Line(tetherGeo, tetherMat);
        g.add(tether);

        electrons.push({
          obj: eObj,
          tether,
          tetherMat,
          phase,
          tilt,
          speed: 0.92 + spec.valence * 0.08
        });
      }

      // 下方三态标签（避免拖动时反复创建贴图）
      const lblIntact = Core.createTextSprite(`${spec.symbol} · ${spec.lossDifficulty} (${spec.atomicRadius} pm)`, {
        fontSize: 25,
        color: '#e2e8f0',
        bg: 'rgba(15, 23, 42, 0.84)',
        border: 'rgba(148, 163, 184, 0.36)',
        scale: 0.30
      });
      lblIntact.position.set(0, -2.25, 0);
      g.add(lblIntact);

      const lblLosing = Core.createTextSprite(`${spec.symbol} · ${spec.lossDifficulty} · 失去中`, {
        fontSize: 25,
        color: '#fef08a',
        bg: 'rgba(15, 23, 42, 0.86)',
        border: 'rgba(250, 204, 21, 0.48)',
        scale: 0.30
      });
      lblLosing.position.set(0, -2.25, 0);
      g.add(lblLosing);

      const lblIon = Core.createTextSprite(`${spec.ionLabel} · ${spec.lossDifficulty} · ${spec.atomicRadius}→${spec.ionicRadius} pm`, {
        fontSize: 24,
        color: '#7dd3fc',
        bg: 'rgba(15, 23, 42, 0.88)',
        border: 'rgba(56, 189, 248, 0.5)',
        scale: 0.30
      });
      lblIon.position.set(0, -2.25, 0);
      g.add(lblIon);

      // 上方电离能小标牌
      const lblTop = Core.createTextSprite(`失 ${spec.valence}e⁻ · 总电离能 ${spec.totalIonization} kJ/mol`, {
        fontSize: 22,
        color: '#cbd5e1',
        bg: 'rgba(15, 23, 42, 0.72)',
        border: 'rgba(148, 163, 184, 0.25)',
        scale: 0.25
      });
      lblTop.position.set(0, 2.08, 0);
      g.add(lblTop);

      return {
        spec,
        group: g,
        outerShell,
        shellMat,
        valenceRing,
        nucGlow,
        electrons,
        lblIntact,
        lblLosing,
        lblIon
      };
    });

    periodCtx = { root, atoms };
    updatePeriod3Frame(0);
  }

  function updatePeriod3Frame(timeSec) {
    if (!periodCtx) return;
    const t = state.lossT;

    periodCtx.atoms.forEach((a) => {
      const sp = a.spec;
      const frac = smoothstep(sp.lossRange[0], sp.lossRange[1], t);
      const curR = lerp(sp.visualAtomR, sp.visualIonR, frac);

      // 外壳随失电子平滑收缩，离子态更紧致明亮
      a.outerShell.scale.setScalar(curR);
      a.shellMat.opacity = lerp(0.18, 0.30, frac);
      a.nucGlow.scale.setScalar(1 + 0.08 * Math.sin(timeSec * 2.2 + sp.posX));

      // 外轨道环随失电子淡出
      a.valenceRing.material.opacity = lerp(0.48, 0.08, frac);

      // 更新每个价电子公转与径向脱离
      a.electrons.forEach((el, idx) => {
        // 多价电子略微错开脱离顺序
        const subStart = sp.lossRange[0] + (idx / Math.max(1, sp.valence)) * 0.10;
        const subEnd = sp.lossRange[1] - ((sp.valence - 1 - idx) / Math.max(1, sp.valence)) * 0.06;
        const eFrac = smoothstep(subStart, Math.max(subStart + 0.08, subEnd), t);

        const ang = el.phase + timeSec * el.speed * (1 - 0.55 * eFrac);
        const orbitR = sp.visualAtomR + eFrac * 1.48;
        const ox = Math.cos(ang) * orbitR;
        const oy = Math.sin(ang) * orbitR * Math.cos(0.38);
        const oz = Math.sin(ang) * orbitR * Math.sin(0.38) + Math.sin(ang + idx) * el.tilt * 0.4;
        // 脱离后略向上飘散
        const liftY = eFrac * 0.55 * (idx % 2 === 0 ? 1 : 0.6);

        el.obj.position.set(ox, oy + liftY, oz);

        // 拉断虚线：脱离过程中高亮
        const tetherAttr = el.tether.geometry.getAttribute('position');
        tetherAttr.setXYZ(0, 0, 0, 0);
        tetherAttr.setXYZ(1, ox, oy + liftY, oz);
        tetherAttr.needsUpdate = true;
        el.tether.computeLineDistances();
        el.tetherMat.opacity = eFrac > 0.03 && eFrac < 0.98 ? 0.72 * Math.sin(eFrac * Math.PI) : (eFrac >= 0.98 ? 0.16 : 0.0);
        el.tetherMat.color.setHex(eFrac > 0.55 ? 0xf43f5e : 0xfbbf24);
      });

      // 状态标签切换
      const isIon = frac >= 0.85;
      const isLosing = frac > 0.08 && frac < 0.85;
      a.lblIntact.visible = !isIon && !isLosing;
      a.lblLosing.visible = isLosing;
      a.lblIon.visible = isIon;
    });
  }

  /* ===========================================================
   * 子模式 2：IA 碱金属 Li / Na / K 与水反应对比
   * =========================================================== */
  function buildAlkaliScene() {
    const THREE = global.THREE;
    host.clearContent();
    periodCtx = null;
    ampCtx = null;

    const metal = Data.ALKALI[state.alkaliId] || Data.ALKALI.Na;
    const root = new THREE.Group();
    host.contentGroup.add(root);

    // 玻璃烧杯
    const beaker = Core.createGlassBeaker(2.85, 4.8);
    const liquidLevel = 2.48;
    beaker.userData.setLiquid(liquidLevel, 0x38bdf8, 0.24);
    root.add(beaker);

    const waterY = beaker.userData.meniscus.position.y;

    // 顶部指示剂文字标签
    const topTag = Core.createTextSprite(`酚酞水溶液 · ${metal.name}（${metal.symbol}）`, {
      fontSize: 28,
      color: '#e2e8f0',
      bg: 'rgba(15, 23, 42, 0.84)',
      border: 'rgba(56, 189, 248, 0.42)',
      scale: 0.33
    });
    topTag.position.set(0, 3.05, 0);
    root.add(topTag);

    // 金属浮球容器
    const ballGroup = new THREE.Group();
    root.add(ballGroup);
    const ballMesh = Core.createAtomSphere(new THREE.Vector3(0, 0, 0), metal.visualR, metal.ballColor, metal.ballEmissive);
    ballGroup.add(ballMesh);

    const ballLbl = Core.createTextSprite(`${metal.symbol} (${metal.atomicRadius} pm)`, {
      fontSize: 25,
      color: '#f8fafc',
      bg: 'rgba(15, 23, 42, 0.80)',
      border: 'rgba(192, 132, 252, 0.45)',
      scale: 0.28
    });
    ballLbl.position.set(0, metal.visualR + 0.56, 0);
    ballGroup.add(ballLbl);

    // 放热光晕与焰色光球
    const glowMat = new THREE.MeshBasicMaterial({
      color: metal.flameColor,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const glowSphere = new THREE.Mesh(new THREE.SphereGeometry(metal.visualR * 2.15, 22, 18), glowMat);
    ballGroup.add(glowSphere);

    const flameMat = new THREE.MeshBasicMaterial({
      color: metal.flameColor,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const flameCone = new THREE.Mesh(new THREE.ConeGeometry(metal.visualR * 0.95, metal.visualR * 2.6, 16), flameMat);
    flameCone.position.set(0, metal.visualR * 1.25, 0);
    ballGroup.add(flameCone);

    // 水面涟漪环（2 个）
    const ripples = [0, 1].map((idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 36), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = waterY + 0.025;
      root.add(ring);
      return { ring, mat, phaseOffset: idx * 0.5 };
    });

    // 预分配 64 个 H2 气泡
    const bubbles = [];
    const bubbleGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(bubbleGeo, bubbleMat);
      m.visible = false;
      root.add(m);
      bubbles.push({
        mesh: m,
        seed: (i * 1.6180339) % 1,
        angle: i * 2.39996,
        radial: 0.14 + (i % 7) * 0.09,
        speed: 0.72 + (i % 5) * 0.18,
        scale: 0.58 + (i % 4) * 0.28
      });
    }

    // 预分配 24 个火花/焰色微粒
    const sparks = [];
    const sparkGeo = new THREE.SphereGeometry(0.055, 8, 6);
    for (let i = 0; i < 24; i++) {
      const sm = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? metal.flameColor : 0xfef08a,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const m = new THREE.Mesh(sparkGeo, sm);
      m.visible = false;
      root.add(m);
      sparks.push({
        mesh: m,
        mat: sm,
        seed: (i * 0.754877) % 1,
        angle: i * 2.39996
      });
    }

    // 烧杯旁现象小标牌
    const phenTag = Core.createTextSprite(`${metal.intensityLabel}`, {
      fontSize: 24,
      color: metal.id === 'K' ? '#e9d5ff' : (metal.id === 'Na' ? '#fef08a' : '#bae6fd'),
      bg: 'rgba(15, 23, 42, 0.84)',
      border: metal.id === 'K' ? 'rgba(192,132,252,0.5)' : 'rgba(148,163,184,0.35)',
      scale: 0.28
    });
    phenTag.position.set(0, -2.92, 0);
    root.add(phenTag);

    alkaliCtx = {
      root,
      metal,
      beaker,
      waterY,
      liquidLevel,
      ballGroup,
      ballMesh,
      ballLbl,
      glowSphere,
      glowMat,
      flameCone,
      flameMat,
      ripples,
      bubbles,
      sparks
    };
    updateAlkaliFrame(simTime);
  }

  function updateAlkaliFrame(timeSec) {
    if (!alkaliCtx) return;
    const ctx = alkaliCtx;
    const metal = ctx.metal;
    const p = clamp01(state.progress);

    // 液柱从无色浅蓝 0x38bdf8 渐变至酚酞品红
    const colorT = clamp01(p * metal.colorShiftSpeed);
    const liqColor = lerpColorHex(0x38bdf8, metal.targetLiquidColor, colorT);
    const liqOpacity = lerp(0.24, 0.44, colorT);
    ctx.beaker.userData.setLiquid(ctx.liquidLevel, liqColor, liqOpacity);

    // 金属球在液面游动（振幅与速率随 Li < Na < K 递增）
    const activeP = smoothstep(0.02, 0.14, p) * (1 - 0.18 * smoothstep(0.88, 1.0, p));
    const sw = timeSec * metal.swimSpeed;
    const bx = Math.sin(sw) * metal.swimAmp * activeP;
    const bz = Math.cos(sw * 0.78 + 0.5) * metal.swimAmp * 0.72 * activeP;
    const shrink = lerp(1.0, 0.42, p);
    const bob = Math.sin(timeSec * (3.5 + metal.swimSpeed)) * 0.03 * activeP;

    ctx.ballGroup.position.set(bx, ctx.waterY + metal.visualR * shrink * 0.52 + bob, bz);
    ctx.ballMesh.scale.set(
      shrink * (1 + metal.meltFactor * 0.12 * Math.sin(timeSec * 8)),
      shrink * (1 - metal.meltFactor * 0.10),
      shrink * (1 + metal.meltFactor * 0.10 * Math.cos(timeSec * 7))
    );
    ctx.ballLbl.position.y = metal.visualR * shrink + 0.56;

    // 放热光晕与焰色火焰
    const pulse = 0.8 + 0.25 * Math.sin(timeSec * (5 + metal.swimSpeed * 2));
    const reactActive = p > 0.04 && p < 0.96 ? Math.sin(clamp01((p - 0.02) / 0.94) * Math.PI) : 0;
    ctx.glowMat.opacity = metal.flameGlow * 0.52 * reactActive * pulse;
    ctx.glowSphere.scale.setScalar(0.85 + 0.55 * metal.flameGlow * pulse);

    if (metal.id === 'K') {
      ctx.flameCone.visible = reactActive > 0.05;
      ctx.flameMat.opacity = 0.46 * reactActive * pulse;
      ctx.flameCone.scale.set(0.9 + 0.22 * pulse, 0.8 + 0.45 * pulse, 0.9 + 0.22 * pulse);
      ctx.flameCone.position.y = metal.visualR * shrink * 0.9 + 0.45;
    } else if (metal.id === 'Na') {
      ctx.flameCone.visible = reactActive > 0.22;
      ctx.flameMat.opacity = 0.18 * reactActive * pulse;
      ctx.flameCone.scale.set(0.55, 0.52 + 0.2 * pulse, 0.55);
      ctx.flameCone.position.y = metal.visualR * shrink * 0.75 + 0.24;
    } else {
      ctx.flameCone.visible = false;
    }

    // 液面扩散涟漪环
    ctx.ripples.forEach((rp) => {
      const cyc = (timeSec * (0.45 + metal.swimSpeed * 0.22) + rp.phaseOffset) % 1;
      rp.ring.position.x = bx;
      rp.ring.position.z = bz;
      const rad = lerp(0.32, 1.5 + metal.swimAmp * 0.45, cyc);
      rp.ring.scale.setScalar(rad);
      rp.mat.opacity = reactActive > 0.02 ? (1 - cyc) * (0.28 + 0.22 * metal.bubbleRate) : 0;
      rp.mat.color.setHex(colorT > 0.45 ? 0xf9a8d4 : 0xbae6fd);
    });

    // H2 气泡上浮
    const activeBubbles = Math.floor(ctx.bubbles.length * metal.bubbleRate * (0.12 + 0.88 * reactActive));
    ctx.bubbles.forEach((b, i) => {
      if (i >= activeBubbles || p < 0.02) {
        b.mesh.visible = false;
        return;
      }
      b.mesh.visible = true;
      const cyc = (timeSec * b.speed + b.seed) % 1;
      const riseH = lerp(0.0, 2.05, cyc);
      const spread = b.radial * (0.6 + cyc * 1.45) * (0.7 + metal.bubbleRate * 0.5);
      const ang = b.angle + timeSec * 0.8;
      // 控制在烧杯内半径以内
      let px = bx + Math.cos(ang) * spread;
      let pz = bz + Math.sin(ang) * spread;
      const dist = Math.hypot(px, pz);
      if (dist > 2.42) {
        px *= 2.42 / dist;
        pz *= 2.42 / dist;
      }
      b.mesh.position.set(px, ctx.waterY - 0.18 + riseH, pz);
      b.mesh.scale.setScalar(b.scale * (1 - 0.35 * cyc));
    });

    // 放热飞溅火花（Li 0 个、Na 10 个、K 22 个）
    ctx.sparks.forEach((sp, i) => {
      if (i >= metal.sparkCount || reactActive < 0.06) {
        sp.mesh.visible = false;
        return;
      }
      sp.mesh.visible = true;
      const cyc = (timeSec * (1.8 + metal.swimSpeed * 0.4) + sp.seed) % 1;
      const rOut = cyc * (0.75 + metal.flameGlow * 1.15);
      const arcY = cyc * (1.45 + metal.flameGlow * 1.1) - cyc * cyc * 1.15;
      sp.mesh.position.set(
        bx + Math.cos(sp.angle + timeSec) * rOut,
        ctx.waterY + metal.visualR * shrink + 0.12 + arcY,
        bz + Math.sin(sp.angle + timeSec) * rOut
      );
      sp.mat.opacity = (1 - cyc) * (metal.id === 'K' ? 0.92 : 0.65);
      sp.mesh.scale.setScalar(lerp(1.25, 0.35, cyc));
    });
  }

  /* ===========================================================
   * 子模式 3：铝的两性 Al(OH)3
   * =========================================================== */
  function buildAmphotericScene() {
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    host.clearContent();
    periodCtx = null;
    alkaliCtx = null;

    const root = new THREE.Group();
    host.contentGroup.add(root);

    // 中心高电荷密度 Al3+
    const alGroup = new THREE.Group();
    const alSphere = Core.createAtomSphere(V(0, 0, 0), 0.44, 0x94a3b8, 0x334155);
    alGroup.add(alSphere);
    const alHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 24, 20),
      Core.createIsoMaterial(0x2dd4bf, 0.18)
    );
    alGroup.add(alHalo);
    const alLbl = Core.createTextSprite('Al³⁺ (54 pm)', {
      fontSize: 25,
      color: '#f8fafc',
      bg: 'rgba(15, 23, 42, 0.84)',
      border: 'rgba(45, 212, 191, 0.5)',
      scale: 0.28
    });
    alLbl.position.set(0, 0.82, 0);
    alGroup.add(alLbl);
    root.add(alGroup);

    // 3 个基础 OH- 配体及极化电子云瓣
    const baseDirs = [0, 1, 2].map((i) => {
      const a = (i * 2 * Math.PI) / 3 + Math.PI / 6;
      return V(Math.cos(a), -0.18, Math.sin(a)).normalize();
    });
    // 正四面体方向（供 base 态过渡）
    const tetDirs = [
      V(1, 1, 1).normalize(),
      V(1, -1, -1).normalize(),
      V(-1, 1, -1).normalize(),
      V(-1, -1, 1).normalize()
    ];

    const ligands = baseDirs.map((dir, i) => {
      const g = new THREE.Group();
      root.add(g);

      const oAtom = Core.createElementAtom('O', V(0, 0, 0), 1.04, 'O');
      const hAtom = Core.createElementAtom('H', V(0, 0, 0), 0.86, 'H');
      const extraH = Core.createElementAtom('H', V(0, 0, 0), 0.84, 'H⁺'); // 酸解时接近形成 H2O
      g.add(oAtom, hAtom, extraH);

      // 极化电子云拉伸瓣（由 O 指向 Al3+）
      const lobe = Core.createLonePairLobe(V(0, 0, 0), V(-1, 0, 0), 0.92, 0x2dd4bf);
      g.add(lobe);

      // 动态键（实线 + 虚线备选切换）
      const alOBondSolid = new THREE.Group();
      const alOBondDash = new THREE.Group();
      const ohBondSolid = new THREE.Group();
      const oh2BondSolid = new THREE.Group();
      g.add(alOBondSolid, alOBondDash, ohBondSolid, oh2BondSolid);

      return {
        index: i,
        baseDir: dir,
        tetDir: tetDirs[i],
        group: g,
        oAtom,
        hAtom,
        extraH,
        lobe,
        alOBondSolid,
        alOBondDash,
        ohBondSolid,
        oh2BondSolid
      };
    });

    // base 态的第 4 个配位 OH-
    const extraOHGroup = new THREE.Group();
    const exO = Core.createElementAtom('O', V(0, 0, 0), 1.04, 'OH⁻');
    const exH = Core.createElementAtom('H', V(0, 0, 0), 0.84, 'H');
    const exLobe = Core.createLonePairLobe(V(0, 0, 0), V(-1, 0, 0), 0.88, 0x38bdf8);
    extraOHGroup.add(exO, exH, exLobe);
    root.add(extraOHGroup);
    const extraBondHolder = new THREE.Group();
    root.add(extraBondHolder);

    // base 态正四面体精确 6 棱参考线（顶点与 4 个 OH- 配体方向严格对齐）
    const tetVerts = [];
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        tetVerts.push(tetDirs[i].clone().multiplyScalar(1.72));
        tetVerts.push(tetDirs[j].clone().multiplyScalar(1.72));
      }
    }
    const tetEdges = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(tetVerts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0 })
    );
    root.add(tetEdges);

    const tetShell = new THREE.Mesh(
      new THREE.SphereGeometry(2.25, 28, 22),
      Core.createIsoMaterial(0x38bdf8, 0.0)
    );
    root.add(tetShell);

    // 酸解态水合光环
    const acidRing = createOrbitRing(1.02, 0x38bdf8, 0.0, 48);
    acidRing.rotation.x = Math.PI / 2;
    root.add(acidRing);

    const medInfo = Data.AMPHOTERIC_STATES[state.medium] || Data.AMPHOTERIC_STATES.neutral;
    const bannerTxt = state.medium === 'acid'
      ? 'Al–O 键断裂 → Al³⁺ + 3H₂O'
      : (state.medium === 'base' ? 'O–H 极化 + 配位 → [Al(OH)₄]⁻' : '高离子势极化：Al–O 与 O–H 势均力敌');
    const banner = Core.createTextSprite(bannerTxt, {
      fontSize: 25,
      color: state.medium === 'acid' ? '#fda4af' : (state.medium === 'base' ? '#7dd3fc' : '#99f6e4'),
      bg: 'rgba(15, 23, 42, 0.86)',
      border: state.medium === 'acid' ? 'rgba(244,63,94,0.5)' : 'rgba(56,189,248,0.45)',
      scale: 0.30
    });
    banner.position.set(0, -2.25, 0);
    root.add(banner);

    const chargeTag = Core.createTextSprite(medInfo.productNote, {
      fontSize: 22,
      color: '#cbd5e1',
      bg: 'rgba(15, 23, 42, 0.72)',
      border: 'rgba(148, 163, 184, 0.25)',
      scale: 0.24
    });
    chargeTag.position.set(0, 2.38, 0);
    root.add(chargeTag);

    ampCtx = {
      root,
      alHalo,
      ligands,
      tetDir4: tetDirs[3],
      extraOHGroup,
      exO,
      exH,
      exLobe,
      extraBondHolder,
      tetEdges,
      tetShell,
      acidRing,
      exBondLastKey: ''
    };
    updateAmphotericFrame(simTime, true);
  }

  function replaceHolderChild(holder, child) {
    while (holder.children.length > 0) {
      const old = holder.children[0];
      holder.remove(old);
      Core.disposeObject3D(old);
    }
    if (child) holder.add(child);
  }

  function updateAmphotericFrame(timeSec, forceRebuildBonds) {
    if (!ampCtx) return;
    const THREE = global.THREE;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const t = clamp01(state.ampT);
    const med = state.medium;
    const breath = 1 + 0.04 * Math.sin(timeSec * 2.4);

    // 量化桶避免拖动时每像素都重建圆柱键
    const rebuildKey = `${med}_${Math.round(t * 25)}`;
    const doRebuild = forceRebuildBonds || ampCtx.lastKey !== rebuildKey;
    if (doRebuild) ampCtx.lastKey = rebuildKey;

    ampCtx.alHalo.scale.setScalar((med === 'acid' ? lerp(1.0, 1.38, t) : 1.0) * breath);
    ampCtx.acidRing.material.opacity = med === 'acid' ? lerp(0.0, 0.65, t) : 0.0;
    ampCtx.acidRing.rotation.z = timeSec * 0.45;

    ampCtx.ligands.forEach((lig) => {
      let dir = lig.baseDir.clone();
      let dist = 1.62;

      if (med === 'acid') {
        dist = lerp(1.62, 2.75, t);
      } else if (med === 'base') {
        dir = lig.baseDir.clone().lerp(lig.tetDir, t).normalize();
        dist = lerp(1.62, 1.72, t);
      }

      const oPos = dir.clone().multiplyScalar(dist);
      const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0));
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const upPerp = new THREE.Vector3().crossVectors(side, dir).normalize();

      // H 原子位置
      let hOffset = dir.clone().multiplyScalar(0.92).addScaledVector(upPerp, 0.34);
      if (med === 'acid') {
        // 形成 V 形水分子 (约 103° 接近 104.5°)
        hOffset = dir.clone().multiplyScalar(0.62).addScaledVector(side, 0.78);
      } else if (med === 'base') {
        hOffset = dir.clone().multiplyScalar(0.92 + 0.16 * t).addScaledVector(upPerp, 0.25);
      }
      const hPos = oPos.clone().add(hOffset);

      lig.oAtom.position.copy(oPos);
      lig.hAtom.position.copy(hPos);

      // 极化电子云瓣：从 O 指向中心 Al3+
      const toAl = oPos.clone().multiplyScalar(-1).normalize();
      lig.lobe.visible = med !== 'acid' || t < 0.85;
      lig.lobe.position.copy(oPos).addScaledVector(toAl, 0.18);
      lig.lobe.quaternion.setFromUnitVectors(V(0, 1, 0), toAl);
      const lobeScale = med === 'acid' ? lerp(0.96, 0.25, t) : (med === 'base' ? 0.82 : 0.96 * breath);
      lig.lobe.scale.setScalar(lobeScale);

      // 酸解时外来 H+ 接近 O 端形成 H2O
      let h2Pos = null;
      if (med === 'acid') {
        lig.extraH.visible = true;
        const startH = oPos.clone().addScaledVector(dir, 1.55).addScaledVector(side, -1.25);
        const finalH = oPos.clone().addScaledVector(dir, 0.62).addScaledVector(side, -0.78);
        h2Pos = startH.lerp(finalH, t);
        lig.extraH.position.copy(h2Pos);
      } else {
        lig.extraH.visible = false;
      }

      if (doRebuild) {
        if (med === 'acid' && t > 0.22) {
          replaceHolderChild(lig.alOBondSolid, null);
          replaceHolderChild(lig.alOBondDash, Core.createBondCylinder(V(0, 0, 0), oPos, 0.06, 0xf43f5e, 'dashed'));
        } else {
          replaceHolderChild(lig.alOBondDash, null);
          replaceHolderChild(lig.alOBondSolid, Core.createBondCylinder(V(0, 0, 0), oPos, 0.075, 0x2dd4bf, 1));
        }

        const ohColor = med === 'base' && t > 0.5 ? 0xfbbf24 : 0xe2e8f0;
        const ohOrder = med === 'base' && t > 0.72 && lig.index === 0 ? 'dashed' : 1;
        replaceHolderChild(lig.ohBondSolid, Core.createBondCylinder(oPos, hPos, 0.058, ohColor, ohOrder));

        if (med === 'acid' && h2Pos) {
          replaceHolderChild(lig.oh2BondSolid, Core.createBondCylinder(oPos, h2Pos, 0.055, 0x38bdf8, t > 0.5 ? 1 : 'dashed'));
        } else {
          replaceHolderChild(lig.oh2BondSolid, null);
        }
      }
    });

    // base 态第 4 个配位 OH-
    if (med === 'base') {
      ampCtx.extraOHGroup.visible = true;
      const dist4 = lerp(3.45, 1.72, t);
      const o4 = ampCtx.tetDir4.clone().multiplyScalar(dist4);
      const h4 = o4.clone().addScaledVector(ampCtx.tetDir4, 0.92);
      ampCtx.exO.position.copy(o4);
      ampCtx.exH.position.copy(h4);

      const toAl4 = o4.clone().multiplyScalar(-1).normalize();
      ampCtx.exLobe.position.copy(o4).addScaledVector(toAl4, 0.22);
      ampCtx.exLobe.quaternion.setFromUnitVectors(V(0, 1, 0), toAl4);
      ampCtx.exLobe.scale.setScalar(lerp(0.65, 0.92, t));

      if (doRebuild) {
        const g = new THREE.Group();
        g.add(Core.createBondCylinder(V(0, 0, 0), o4, 0.072, 0x38bdf8, t > 0.45 ? 1 : 'dashed'));
        g.add(Core.createBondCylinder(o4, h4, 0.058, 0xe2e8f0, 1));
        replaceHolderChild(ampCtx.extraBondHolder, g);
      }
      ampCtx.tetEdges.material.opacity = lerp(0.0, 0.42, t);
      ampCtx.tetShell.material.opacity = lerp(0.0, 0.11, t);
    } else {
      ampCtx.extraOHGroup.visible = false;
      ampCtx.tetEdges.material.opacity = 0.0;
      ampCtx.tetShell.material.opacity = 0.0;
      if (doRebuild) replaceHolderChild(ampCtx.extraBondHolder, null);
    }
  }

  /* ===========================================================
   * 2D Canvas 图表渲染（适配 356px 宽面板，防裁切防重叠）
   * =========================================================== */
  function drawChart() {
    const canvas = $('mtChart2D');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 320, 192);

    if (state.subMode === 'period3') {
      drawPeriod3Chart(ctx, w, h);
    } else if (state.subMode === 'alkali') {
      drawAlkaliChart(ctx, w, h);
    } else {
      drawIonicPotentialChart(ctx, w, h);
    }
  }

  function drawPeriod3Chart(ctx, w, h) {
    const padL = 40, padR = 16, padT = 30, padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const maxV = 900;

    // 水平参考网格
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    [0, 300, 600, 900].forEach((val) => {
      const y = padT + ph - (val / maxV) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), padL - 6, y + 3);
    });

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('kJ/mol', 4, 14);

    const bars = Data.PERIOD3.map((d) => ({
      sym: d.symbol,
      val: d.i1,
      col: d.symbol === 'Mg' ? '#38bdf8' : (d.symbol === 'Na' ? '#a855f7' : '#2dd4bf'),
      note: d.symbol === 'Mg' ? '3s² 全充满' : (d.symbol === 'Na' ? '3s¹' : '3s²3p¹')
    }));
    const slotW = pw / bars.length;
    const barW = Math.min(48, slotW * 0.56);
    const centers = [];

    bars.forEach((b, i) => {
      const cx = padL + slotW * (i + 0.5);
      const bh = (b.val / maxV) * ph;
      const y = padT + ph - bh;
      centers.push({ x: cx, y });

      ChemLab.ChartUtils.drawRoundRect(ctx, cx - barW / 2, y, barW, bh, 5);
      ctx.fillStyle = b.col;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(b.val), cx, y - 5);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(b.sym, cx, padT + ph + 14);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(b.note, cx, padT + ph + 26);
    });

    // Mg 高于 Al 反常折线提示
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(centers[1].x + 12, centers[1].y - 1);
    ctx.lineTo(centers[2].x - 12, centers[2].y - 1);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#fde047';
    ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Mg > Al 反常', (centers[1].x + centers[2].x) / 2 + 4, 15);
  }

  function drawAlkaliChart(ctx, w, h) {
    const padL = 36, padR = 38, padT = 28, padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const rMax = 260, iMax = 600;

    // 网格与双 Y 轴刻度
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((f) => {
      const y = padT + ph - f * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(Math.round(rMax * f)), padL - 5, y + 3);

      ctx.fillStyle = '#f59e0b';
      ctx.textAlign = 'left';
      ctx.fillText(String(Math.round(iMax * f)), w - padR + 5, y + 3);
    });

    // 顶部图例
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(padL, 8, 9, 9);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('原子半径 (pm)', padL + 13, 16);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(padL + 104, 8, 9, 9);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('I₁ (kJ/mol)', padL + 117, 16);

    const slotW = pw / Data.ALKALI_ORDER.length;
    const barW = Math.min(26, slotW * 0.30);

    Data.ALKALI_ORDER.forEach((id, i) => {
      const d = Data.ALKALI[id];
      const cx = padL + slotW * (i + 0.5);
      const isActive = id === state.alkaliId;

      if (isActive) {
        ChemLab.ChartUtils.drawRoundRect(ctx, cx - barW - 7, padT - 2, barW * 2 + 14, ph + 4, 6);
        ctx.fillStyle = 'rgba(192,132,252,0.12)';
        ctx.fill();
      }

      // 原子半径柱（青）
      const rh = (d.atomicRadius / rMax) * ph;
      const rx = cx - barW - 2;
      const ry = padT + ph - rh;
      ChemLab.ChartUtils.drawRoundRect(ctx, rx, ry, barW, rh, 4);
      ctx.fillStyle = isActive ? '#38bdf8' : 'rgba(56,189,248,0.58)';
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '600 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(d.atomicRadius), rx + barW / 2, ry - 4);

      // I1 柱（琥珀）
      const ih = (d.i1 / iMax) * ph;
      const ix = cx + 2;
      const iy = padT + ph - ih;
      ChemLab.ChartUtils.drawRoundRect(ctx, ix, iy, barW, ih, 4);
      ctx.fillStyle = isActive ? '#f59e0b' : 'rgba(245,158,11,0.58)';
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillText(String(d.i1), ix + barW / 2, iy - 4);

      ctx.fillStyle = isActive ? '#f8fafc' : '#cbd5e1';
      ctx.font = isActive ? '700 11.5px "Inter", "Microsoft YaHei UI", sans-serif' : '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(`${d.symbol} ${d.name}`, cx, padT + ph + 17);
    });
  }

  function drawIonicPotentialChart(ctx, w, h) {
    const padL = 38, padR = 16, padT = 28, padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const maxV = 6.5;

    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    [0, 2, 4, 6].forEach((val) => {
      const y = padT + ph - (val / maxV) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), padL - 6, y + 3);
    });

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Z/r (×10⁻² pm⁻¹)', padL, 14);

    // 虚线标注高极化两性区参考线
    const threshY = padT + ph - (4.2 / maxV) * ph;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(45,212,191,0.55)';
    ctx.beginPath();
    ctx.moveTo(padL, threshY);
    ctx.lineTo(w - padR, threshY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#5eead4';
    ctx.font = '9.5px "Inter", "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('强极化两性区', padL + 4, threshY - 4);

    const slotW = pw / Data.IONIC_POTENTIAL.length;
    const barW = Math.min(48, slotW * 0.56);

    Data.IONIC_POTENTIAL.forEach((it, i) => {
      const cx = padL + slotW * (i + 0.5);
      const bh = (it.phi / maxV) * ph;
      const y = padT + ph - bh;

      ChemLab.ChartUtils.drawRoundRect(ctx, cx - barW / 2, y, barW, bh, 5);
      ctx.fillStyle = it.color;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.phi.toFixed(2), cx, y - 5);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(it.symbol, cx, padT + ph + 14);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px "Inter", "Microsoft YaHei UI", sans-serif';
      const shortLbl = i === 0 ? '离子强碱' : (i === 1 ? '中强碱' : '共价两性');
      ctx.fillText(shortLbl, cx, padT + ph + 26);
    });
  }

  /* ===========================================================
   * 底部 Dock 与面板同步
   * =========================================================== */
  function syncDock() {
    if (state.subMode === 'period3') {
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-play" id="mtBtnPlay">${state.periodPlaying ? '暂停' : '演示失电子'}</button>
          <span style="font-size:11.5px;color:#cbd5e1;white-space:nowrap;">电离示意进度</span>
          <input type="range" id="mtRngLoss" min="0" max="1" step="0.01" value="${state.lossT}" aria-label="电离示意进度">
          <span class="dock-val tabular" id="mtValLoss">${Math.round(state.lossT * 100)}%</span>
        </div>
      `);
      $('mtBtnPlay').addEventListener('click', togglePlay);
      $('mtRngLoss').addEventListener('input', (e) => {
        state.periodPlaying = false;
        $('mtBtnPlay').textContent = '演示失电子';
        state.lossT = Number(e.target.value);
        $('mtValLoss').textContent = Math.round(state.lossT * 100) + '%';
        updatePeriod3Frame(simTime);
      });
    } else if (state.subMode === 'alkali') {
      const btnText = state.playing ? '暂停' : (state.progress >= 0.99 ? '重播' : '播放');
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-play" id="mtBtnPlay">${btnText}</button>
          <span style="font-size:11.5px;color:#cbd5e1;white-space:nowrap;">反应进度</span>
          <input type="range" id="mtRngProg" min="0" max="1" step="0.01" value="${state.progress}" aria-label="反应进度">
          <span class="dock-val tabular" id="mtValProg">${Math.round(state.progress * 100)}%</span>
        </div>
      `);
      $('mtBtnPlay').addEventListener('click', togglePlay);
      $('mtRngProg').addEventListener('input', (e) => {
        state.playing = false;
        $('mtBtnPlay').textContent = Number(e.target.value) >= 0.99 ? '重播' : '播放';
        state.progress = Number(e.target.value);
        $('mtValProg').textContent = Math.round(state.progress * 100) + '%';
        updateAlkaliFrame(simTime);
      });
    } else {
      ui.setDock(`
        <div class="dock-row" style="gap:6px;flex-wrap:wrap;justify-content:center;">
          <div class="segmented" id="mtDockAmpTabs" style="flex:0 0 auto;">
            <button type="button" data-med="neutral" class="${state.medium === 'neutral' ? 'is-active' : ''}">中性</button>
            <button type="button" data-med="acid" class="${state.medium === 'acid' ? 'is-active' : ''}">加 HCl</button>
            <button type="button" data-med="base" class="${state.medium === 'base' ? 'is-active' : ''}">加 NaOH</button>
          </div>
          <div style="display:inline-flex;align-items:center;gap:8px;flex:1 1 120px;min-width:110px;">
            <input type="range" id="mtRngAmp" min="0" max="1" step="0.01" value="${state.ampT}" aria-label="极化与断键进度" style="min-width:80px;flex:1 1 auto;">
            <span class="dock-val tabular" id="mtValAmp">${Math.round(state.ampT * 100)}%</span>
          </div>
        </div>
      `);
      document.querySelectorAll('#mtDockAmpTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.medium = btn.dataset.med;
          state.ampT = state.medium === 'neutral' ? 0.5 : 0.85;
          updateAll(false);
        });
      });
      $('mtRngAmp').addEventListener('input', (e) => {
        state.ampT = Number(e.target.value);
        $('mtValAmp').textContent = Math.round(state.ampT * 100) + '%';
        updateAmphotericFrame(simTime, false);
      });
    }
  }

  function togglePlay() {
    if (state.subMode === 'period3') {
      if (state.lossT >= 0.99) state.lossT = 0;
      state.periodPlaying = !state.periodPlaying;
      const btn = $('mtBtnPlay');
      if (btn) btn.textContent = state.periodPlaying ? '暂停' : '演示失电子';
    } else if (state.subMode === 'alkali') {
      if (state.progress >= 0.99) state.progress = 0;
      state.playing = !state.playing;
      const btn = $('mtBtnPlay');
      if (btn) btn.textContent = state.playing ? '暂停' : (state.progress >= 0.99 ? '重播' : '播放');
    }
  }

  function updateAll(resetCamera) {
    document.querySelectorAll('#mtSubTabs button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.sub === state.subMode);
    });
    $('mtAlkaliControls').hidden = state.subMode !== 'alkali';
    $('mtAmpControls').hidden = state.subMode !== 'amphoteric';

    if (state.subMode === 'period3') {
      ui.setHeader('金属序列：同周期 1 / 2 / 3 价递变', '气态原子的第一电离能与移走全部价电子的累计能量');
      ui.setLegend([
        { color: '#a855f7', label: 'Na（186→102 pm · 易失）' },
        { color: '#38bdf8', label: 'Mg（160→72 pm · 较难）' },
        { color: '#2dd4bf', label: 'Al（143→54 pm · 难失）' },
        { color: '#fde047', label: '最外层价电子 e⁻' }
      ]);

      $('mtChartTitle').textContent = '第一电离能 I₁（kJ/mol）与反常对比';
      $('mtChartNote').textContent = '气态基态原子移去全部价电子的累计电离能依次约为 496、2189、5139 kJ/mol。第一电离能则为 Mg > Al > Na。';
      $('mtInfoTitle').textContent = '同周期核心参数';
      $('mtKvList').innerHTML = `
        <div class="kv-item"><span>原子半径 (pm)</span><span class="tabular">Na 186 &gt; Mg 160 &gt; Al 143</span></div>
        <div class="kv-item"><span>离子半径 (pm)</span><span class="tabular">Na⁺ 102 &gt; Mg²⁺ 72 &gt; Al³⁺ 54</span></div>
        <div class="kv-item"><span>失全部价电子总能</span><span class="tabular">496 / 2189 / 5139 kJ/mol</span></div>
        <div class="kv-item"><span>水化物碱性</span><span>强碱 → 中强碱 → 两性</span></div>
      `;
      $('mtEquation').textContent = 'Na → Na⁺ + e⁻  |  Mg → Mg²⁺ + 2e⁻  |  Al → Al³⁺ + 3e⁻';
      $('mtTeachMount').innerHTML = ui.renderTeachCard(Data.TEACH_PERIOD3);

      buildPeriod3Scene();
      if (resetCamera) applyCamera(true, 0.08, 1.32, 12.6, [0, 0.12, 0], true);
    } else if (state.subMode === 'alkali') {
      document.querySelectorAll('#mtSegAlkali button').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.alk === state.alkaliId);
      });
      const m = Data.ALKALI[state.alkaliId] || Data.ALKALI.Na;
      ui.setHeader(`IA 碱金属与水：${m.name}（${m.symbol}）`, `半径 ${m.atomicRadius} pm · I₁ = ${m.i1} kJ/mol · ${m.intensityLabel}`);
      ui.setLegend([
        { color: '#38bdf8', label: '初始水溶液（含酚酞）' },
        { color: '#ec4899', label: '碱性品红色酚酞' },
        { color: '#e0f2fe', label: 'H₂ 气泡上浮' },
        { color: m.id === 'K' ? '#c084fc' : '#fbbf24', label: m.id === 'K' ? 'K 浅紫色焰色光晕' : '放热微光与火花' }
      ]);

      $('mtChartTitle').textContent = 'Li / Na / K 半径与第一电离能对比';
      $('mtChartNote').textContent = '电子层数递增 → 半径增大（152→227 pm），I₁ 降低（520→419 kJ/mol），金属性显著增强。';
      $('mtInfoTitle').textContent = `${m.symbol} 关键理化指标`;
      $('mtKvList').innerHTML = `
        <div class="kv-item"><span>原子半径 / 排布</span><span class="tabular">${m.atomicRadius} pm · ${m.config}</span></div>
        <div class="kv-item"><span>第一电离能 I₁</span><span class="tabular">${m.i1} kJ/mol</span></div>
        <div class="kv-item"><span>熔点 / 密度</span><span class="tabular">${m.meltingPoint} · ${m.density}</span></div>
        <div class="kv-item"><span>宏观现象</span><span>${m.intensityLabel}</span></div>
      `;
      $('mtEquation').textContent = m.equation;
      $('mtTeachMount').innerHTML = ui.renderTeachCard(m.teach);

      buildAlkaliScene();
      if (resetCamera) applyCamera(false, 0.34, 1.18, 9.6, [0, 0.15, 0], true);
    } else {
      document.querySelectorAll('#mtAmpTabs button').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.med === state.medium);
      });
      const med = Data.AMPHOTERIC_STATES[state.medium] || Data.AMPHOTERIC_STATES.neutral;
      ui.setHeader(`铝的两性：${med.label}`, med.subtitle);
      ui.setLegend([
        { color: '#2dd4bf', label: 'Al³⁺ / Al–O 键' },
        { color: '#ef4444', label: 'O（OH⁻/H₂O）' },
        { color: '#f43f5e', label: '加酸断键' },
        { color: '#38bdf8', label: '配位络离子' }
      ]);

      $('mtChartTitle').textContent = '阳离子离子势 Z / r 对比';
      $('mtChartNote').textContent = 'Al(OH)₃ 与酸及强碱都能反应。比较不同介质中铝的存在形式。';
      $('mtInfoTitle').textContent = '两性键型与配位状态';
      $('mtKvList').innerHTML = `
        <div class="kv-item"><span>当前介质</span><span>${med.label}</span></div>
        <div class="kv-item"><span>键型变化</span><span>${med.bondStatus}</span></div>
        <div class="kv-item"><span>空间配位</span><span>${med.coordination}</span></div>
        <div class="kv-item"><span>溶液状态</span><span>${med.productNote}</span></div>
      `;
      $('mtEquation').textContent = med.equation;
      $('mtTeachMount').innerHTML = ui.renderTeachCard(med.teach);

      buildAmphotericScene();
      if (resetCamera) applyCamera(false, 0.42, 1.16, 8.8, [0, 0.05, 0], true);
    }

    // 固定渲染跨专题衔接按钮
    ui.renderBridgeButton('mtBridgeMount', {
      label: '衔接专题：强弱碱微观对比（NaOH / NH₃·H₂O / Al(OH)₃）',
      topic: 'acidbase',
      options: { subMode: 'strength', caseId: 'bases_compare' }
    });

    syncDock();
    drawChart();
  }

  ChemLab.Platform.registerModule({
    id: 'metals',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;
      simTime = 0;

      if (options) {
        if (options.subMode && (options.subMode === 'period3' || options.subMode === 'alkali' || options.subMode === 'amphoteric')) {
          state.subMode = options.subMode;
        }
        if (options.alkaliId && Data.ALKALI[options.alkaliId]) {
          state.alkaliId = options.alkaliId;
        }
        if (options.medium && Data.AMPHOTERIC_STATES[options.medium]) {
          state.medium = options.medium;
        }
      }

      ui.getPanelMount().innerHTML = getPanelHTML();

      document.querySelectorAll('#mtSubTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.subMode = btn.dataset.sub;
          state.playing = false;
          state.periodPlaying = false;
          updateAll(true);
        });
      });

      document.querySelectorAll('#mtSegAlkali button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.alkaliId = btn.dataset.alk;
          state.progress = 0.42;
          state.playing = false;
          updateAll(false);
        });
      });

      document.querySelectorAll('#mtAmpTabs button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.medium = btn.dataset.med;
          state.ampT = state.medium === 'neutral' ? 0.5 : 0.85;
          updateAll(false);
        });
      });

      updateAll(true);
    },
    update(dt) {
      simTime += dt;
      if (state.subMode === 'period3') {
        if (state.periodPlaying) {
          state.lossT += dt * 0.24;
          if (state.lossT >= 1.0) {
            state.lossT = 1.0;
            state.periodPlaying = false;
            const btn = $('mtBtnPlay');
            if (btn) btn.textContent = '演示失电子';
          }
          const rng = $('mtRngLoss');
          const val = $('mtValLoss');
          if (rng) rng.value = state.lossT.toFixed(2);
          if (val) val.textContent = Math.round(state.lossT * 100) + '%';
        }
        updatePeriod3Frame(simTime);
      } else if (state.subMode === 'alkali') {
        if (state.playing) {
          const speed = state.alkaliId === 'K' ? 0.28 : (state.alkaliId === 'Na' ? 0.21 : 0.14);
          state.progress += dt * speed;
          if (state.progress >= 1.0) {
            state.progress = 1.0;
            state.playing = false;
            const btn = $('mtBtnPlay');
            if (btn) btn.textContent = '重播';
          }
          const rng = $('mtRngProg');
          const val = $('mtValProg');
          if (rng) rng.value = state.progress.toFixed(2);
          if (val) val.textContent = Math.round(state.progress * 100) + '%';
        }
        updateAlkaliFrame(simTime);
      } else {
        updateAmphotericFrame(simTime, false);
      }
    },
    resize() {
      drawChart();
      if (state.subMode === 'period3' && host) {
        applyCamera(true, 0.08, 1.32, 12.6, [0, 0.12, 0], false);
      }
    },
    onSpace() {
      if (state.subMode === 'period3' || state.subMode === 'alkali') {
        togglePlay();
      }
    },
    unmount() {
      state.playing = false;
      state.periodPlaying = false;
      periodCtx = null;
      alkaliCtx = null;
      ampCtx = null;
    }
  });
})(window);
