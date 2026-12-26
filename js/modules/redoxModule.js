(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;
  const Data = ChemLab.RedoxData;

  const state = {
    kind: 'disproportionation', // 'disproportionation' | 'comproportionation'
    reactionId: 'cl2_oh',
    temperature: 25,
    progress: 0.55,
    playing: false,
    showCrossWarn: false
  };

  let host = null;
  let ui = null;
  let animGroup = null;
  let eBall = null;
  let arcCurve = null;

  const $ = (id) => document.getElementById(id);

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="rxSegKind">
          <button type="button" data-kind="disproportionation" class="is-active">歧化（一分为二）</button>
          <button type="button" data-kind="comproportionation">归中（只靠拢）</button>
        </div>
        <div class="field-row field-col" style="margin-top:12px;">
          <label class="field-label" for="rxSelReaction">经典反应实例</label>
          <select id="rxSelReaction" class="select-input"></select>
        </div>
        <div class="slider-block" id="rxTempBox">
          <div class="slider-head">
            <label for="rxRngTemp">条件对照（温度与浓度共同改变）</label>
            <span class="tabular" id="rxValTemp">冷、稀</span>
          </div>
          <input type="range" id="rxRngTemp" min="0" max="1" step="1" value="0">
        </div>
        <div class="toggle-grid" id="rxWarnRow" style="margin-top:12px;" hidden>
          <label class="switch-inline" style="grid-column:span 2;"><input type="checkbox" id="rxChkWarn"><span>显示“价态交叉”反例警示</span></label>
        </div>
      </div>

      <div class="panel-section">
        <h2>价态阶梯与双线桥电子转移</h2>
        <canvas class="chart-canvas" id="rxChartLadder" height="196"></canvas>
        <div class="kv-list">
          <div class="kv-item"><span>反应路径</span><span id="rxKvTag"></span></div>
          <div class="kv-item"><span>氧化剂 / 还原剂</span><span class="tabular" id="rxKvRatio"></span></div>
          <div class="kv-item"><span>电子转移数</span><span class="tabular" id="rxKvElec"></span></div>
        </div>
      </div>

      <div class="panel-section">
        <h2>配平方程式与规律解析</h2>
        <div class="equation-box math-font" id="rxEquation"></div>
        <div id="rxTeachMount"></div>
        <div id="rxBridgeMount"></div>
      </div>
    `;
  }

  function populateReactionSelect() {
    const sel = $('rxSelReaction');
    if (!sel) return;
    const list = Object.values(Data.REACTIONS).filter((r) => r.kind === state.kind);
    sel.innerHTML = '';
    list.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.title;
      sel.appendChild(opt);
    });
    if (!list.some((r) => r.id === state.reactionId)) {
      state.reactionId = list[0].id;
    }
    sel.value = state.reactionId;
  }

  /**
   * 构造带氧配体与化合价悬浮标签的反应原子组
   */
  function makeCluster(spec) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    g.add(Core.createElementAtom(spec.sym, new THREE.Vector3(), 1.38, spec.sym));
    const lbl = Core.createTextSprite(spec.lbl, {
      fontSize: 28,
      color: '#f8fafc',
      bg: 'rgba(15,23,42,0.82)',
      border: 'rgba(148,163,184,0.35)',
      scale: 0.34
    });
    lbl.position.set(0, -1.05, 0);
    g.add(lbl);

    const oCount = spec.withO || 0;
    for (let i = 0; i < oCount; i++) {
      const ang = (i * 2 * Math.PI) / Math.max(1, oCount) + 0.5;
      const op = new THREE.Vector3(Math.cos(ang) * 1.15, 0.45 * (i % 2 === 0 ? 1 : -1), Math.sin(ang) * 0.95);
      g.add(Core.createElementAtom('O', op, 0.85));
      g.add(Core.createBondCylinder(new THREE.Vector3(), op, 0.06, 0x94a3b8, 1));
    }
    return g;
  }

  function build3DReaction() {
    const THREE = global.THREE;
    const rx = Data.REACTIONS[state.reactionId];
    const variant = rx.getVariant(state.temperature);

    host.clearContent();
    animGroup = new THREE.Group();
    host.contentGroup.add(animGroup);

    const leftStart = new THREE.Vector3(...variant.reactants[0].pos);
    const rightStart = new THREE.Vector3(...variant.reactants[1].pos);
    const leftEnd = new THREE.Vector3(...variant.products[0].pos);
    const rightEnd = new THREE.Vector3(...variant.products[1].pos);

    const cLeft = makeCluster(state.progress < 0.5 ? variant.reactants[0] : variant.products[0]);
    const cRight = makeCluster(state.progress < 0.5 ? variant.reactants[1] : variant.products[1]);
    animGroup.add(cLeft, cRight);

    // 电子转移弧线（从低价/还原剂飞向高价/氧化剂）
    const isDisprop = rx.kind === 'disproportionation';
    const arcFrom = isDisprop ? new THREE.Vector3(0.95, 0.5, 0) : new THREE.Vector3(-1.95, 0.5, 0);
    const arcTo = isDisprop ? new THREE.Vector3(-1.95, 0.5, 0) : new THREE.Vector3(1.95, 0.5, 0);
    const arcObj = Core.createCurvedTransferArc(arcFrom, arcTo, 2.0, 0xfde047);
    arcCurve = arcObj.userData.curve;
    arcObj.visible = state.progress > 0.22 && state.progress < 0.82;
    animGroup.add(arcObj);

    eBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    const eHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.32, depthWrite: false })
    );
    eBall.add(eHalo);
    animGroup.add(eBall);

    // 按当前进度 interpolate 位置
    const t = state.progress;
    const ease = t * t * (3 - 2 * t);
    cLeft.position.lerpVectors(leftStart, leftEnd, ease);
    cRight.position.lerpVectors(rightStart, rightEnd, ease);

    // 反应物/产物间的断键或成键
    const bondOpacity = t < 0.45 ? (1 - t / 0.45) : (t > 0.55 ? (t - 0.55) / 0.45 : 0);
    if (bondOpacity > 0.08) {
      const bond = Core.createBondCylinder(cLeft.position, cRight.position, 0.075, isDisprop ? 0x4ade80 : 0x38bdf8, 1);
      if (bond.material) {
        bond.material.transparent = true;
        bond.material.opacity = bondOpacity * 0.7;
      }
      animGroup.add(bond);
    }

    if (t >= 0.22 && t <= 0.82 && arcCurve) {
      const et = (t - 0.22) / 0.6;
      eBall.visible = true;
      eBall.position.copy(arcCurve.getPoint(Math.max(0, Math.min(1, et))));
    } else {
      eBall.visible = false;
    }

    // 顶部简洁阶段提示
    const phaseText = t < 0.28 ? '反应物靠近' : (t < 0.76 ? '电子得失记账示意' : '产物生成完毕');
    const sp = Core.createTextSprite(phaseText, {
      fontSize: 30,
      color: t >= 0.28 && t < 0.76 ? '#fef08a' : '#e0f2fe',
      bg: 'rgba(15,23,42,0.78)',
      border: t >= 0.28 && t < 0.76 ? 'rgba(253,224,71,0.45)' : 'rgba(56,189,248,0.35)',
      scale: 0.36
    });
    sp.position.set(0, 2.75, 0);
    animGroup.add(sp);
  }

  /**
   * 绘制 2D 价态阶梯与双线桥电子转移图
   */
  function drawLadderChart(rx, variant) {
    const canvas = $('rxChartLadder');
    if (!canvas) return;
    const { ctx, w, h } = ChemLab.ChartUtils.setupHiDPICanvas(canvas, 320, 196);

    const hasWarnBanner = state.showCrossWarn && variant.crossWarning;
    const padL = 44, padR = 20, padT = hasWarnBanner ? 44 : 30, padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const vals = variant.valences;
    const maxV = Math.max(...vals);
    const minV = Math.min(...vals);
    const spanV = Math.max(1, maxV - minV);

    const yOf = (v) => padT + ((maxV - v) / spanV) * ph;
    const xOf = (ratio) => padL + ratio * pw;

    // 价态水平线
    ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
    vals.forEach((v) => {
      const y = yOf(v);
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(v > 0 ? `+${v}` : String(v), padL - 8, y + 4);
    });

    // 电子转移弧线箭头
    variant.arrows.forEach((ar) => {
      const a = variant.nodes[ar.from];
      const b = variant.nodes[ar.to];
      const x1 = xOf(a.x) + 28, y1 = yOf(a.v);
      const x2 = xOf(b.x) - 28, y2 = yOf(b.v);
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2 + (b.v > a.v ? -20 : 20);

      ctx.strokeStyle = ar.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();

      const ang = Math.atan2(y2 - cy, x2 - cx);
      ChemLab.ChartUtils.drawArrowHead(ctx, x2, y2, ang, 6, ar.color);

      // 标签置于弧线外侧，在归中模式下上下显著错开避开中央交叉区
      const isComprop = rx.kind === 'comproportionation';
      const labelX = isComprop ? cx + 18 : cx;
      const labelY = b.v > a.v
        ? Math.max(padT - 6, cy - (isComprop ? 12 : 4))
        : (isComprop && b.v === 0 && a.v > 0 ? Math.max(padT - 6, cy - 12) : Math.min(h - 10, cy + (isComprop ? 20 : 16)));
      ctx.fillStyle = ar.color;
      ctx.font = '11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ar.text, labelX, labelY);
    });

    // 反例“价态交叉”红虚线警示（文案置于顶部独立警示栏，绝不遮挡箭头）
    if (state.showCrossWarn && variant.crossWarning) {
      const cw = variant.crossWarning;
      const hi = variant.nodes[cw.from1];
      const lo = variant.nodes[cw.from2];
      ctx.save();
      ctx.strokeStyle = 'rgba(244,63,94,0.82)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(xOf(hi.x) + 26, yOf(hi.v));
      ctx.lineTo(xOf(0.78) - 26, yOf(lo.v));
      ctx.moveTo(xOf(lo.x) + 26, yOf(lo.v));
      ctx.lineTo(xOf(0.78) - 26, yOf(hi.v));
      ctx.stroke();
      ctx.restore();

      const bannerW = Math.min(w - 24, 198);
      ChemLab.ChartUtils.drawRoundRect(ctx, (w - bannerW) / 2, 5, bannerW, 20, 5);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`✕ ${cw.text}`, w / 2, 19);
    }

    // 绘制物种节点
    variant.nodes.forEach((n) => {
      const x = xOf(n.x), y = yOf(n.v);
      const col = n.role === 'ox' ? '#f59e0b' : (n.role === 'red' ? '#38bdf8' : '#2dd4bf');
      ChemLab.ChartUtils.drawRoundRect(ctx, x - 28, y - 13, 56, 26, 7);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 11px "Inter", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.label, x, y + 4);
    });
  }

  function syncDock() {
    ui.setDock(`
      <div class="dock-row">
        <button type="button" class="dock-play" id="rxBtnPlay">${state.playing ? '暂停' : '演示电子得失'}</button>
        <input type="range" id="rxRngProg" min="0" max="1" step="0.01" value="${state.progress}" aria-label="反应进程">
        <span class="dock-val tabular" id="rxValProg">${Math.round(state.progress * 100)}%</span>
      </div>
    `);
    $('rxBtnPlay').addEventListener('click', togglePlay);
    $('rxRngProg').addEventListener('input', (e) => {
      state.playing = false;
      $('rxBtnPlay').textContent = '演示电子得失';
      state.progress = Number(e.target.value);
      $('rxValProg').textContent = Math.round(state.progress * 100) + '%';
      build3DReaction();
    });
  }

  function togglePlay() {
    if (state.progress >= 0.99) state.progress = 0;
    state.playing = !state.playing;
    const btn = $('rxBtnPlay');
    if (btn) btn.textContent = state.playing ? '暂停' : '演示电子得失';
  }

  function updateAll(resetCamera) {
    const rx = Data.REACTIONS[state.reactionId];
    const variant = rx.getVariant(state.temperature);

    $('rxRngTemp').value = state.temperature < 60 ? '0' : '1';
    $('rxValTemp').textContent = state.temperature < 60 ? '冷、稀' : '热、浓';
    $('rxRngTemp').setAttribute('aria-valuetext', $('rxValTemp').textContent);
    $('rxTempBox').hidden = !rx.hasTemp;
    $('rxWarnRow').hidden = !variant.crossWarning;
    document.querySelectorAll('#rxSegKind button').forEach((b) => b.classList.toggle('is-active', b.dataset.kind === state.kind));

    ui.setHeader(rx.title, variant.tag);
    ui.setLegend([
      { color: '#f59e0b', label: '升价（失电子 / 还原剂）' },
      { color: '#38bdf8', label: '降价（得电子 / 氧化剂）' },
      { color: '#fde047', label: '转移电子 e⁻' }
    ]);

    $('rxKvTag').textContent = rx.kind === 'disproportionation' ? '歧化反应' : '归中反应';
    $('rxKvRatio').textContent = variant.ratio;
    $('rxKvElec').textContent = variant.electrons;
    $('rxEquation').textContent = variant.equation;
    $('rxTeachMount').innerHTML = ui.renderTeachCard({
      coreConclusion: rx.kind === 'disproportionation'
        ? `同种元素处于中间价态“一分为二”，既升价又降价（${variant.ratio}）。`
        : `同种元素高价与低价“只靠拢、不交叉”，在中间价态汇合（${variant.ratio}）。`,
      microTheory: variant.note,
      examAndApp: rx.kind === 'disproportionation'
        ? `配平口诀：先标核心元素升降价差，再按最小公倍数确定氧化产物与还原产物计量数，最后用电荷守恒补 H⁺/OH⁻、原子守恒补 H₂O。`
        : `高考铁律：归中反应严禁价态交叉！电子转移数应以“从高价降到中价”或“从低价升到中价”单侧计算（本反应：${variant.electrons}）。`
    });
    ui.renderBridgeButton('rxBridgeMount', {
      label: '回环复习：回到 Cl₂ vs Br₂ 电子云与极化率',
      topic: 'elements',
      options: { family: 'ClBr', speciesId: 'Cl2_Br2' }
    });

    drawLadderChart(rx, variant);
    build3DReaction();

    if (resetCamera) {
      host.controller.setDefaultState(0.28, 1.24, 10.6, [0, 0.4, 0]);
      host.controller.animateTo(0.28, 1.24, 10.6, [0, 0.4, 0]);
    }
  }

  ChemLab.Platform.registerModule({
    id: 'redox',
    mount(sceneHost, uiAPI, options) {
      host = sceneHost;
      ui = uiAPI;
      if (options && options.kind) state.kind = options.kind;
      if (options && options.reactionId && Data.REACTIONS[options.reactionId]) {
        state.reactionId = options.reactionId;
        state.kind = Data.REACTIONS[options.reactionId].kind;
      }
      state.progress = 0.55;
      ui.getPanelMount().innerHTML = getPanelHTML();

      populateReactionSelect();

      document.querySelectorAll('#rxSegKind button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.kind = btn.dataset.kind;
          state.playing = false;
          state.progress = 0.55;
          populateReactionSelect();
          syncDock();
          updateAll(true);
        });
      });

      $('rxSelReaction').addEventListener('change', (e) => {
        state.reactionId = e.target.value;
        state.playing = false;
        state.progress = 0.55;
        syncDock();
        updateAll(true);
      });

      $('rxRngTemp').addEventListener('input', (e) => {
        state.temperature = Number(e.target.value) ? 75 : 25;
        $('rxValTemp').textContent = state.temperature < 60 ? '冷、稀' : '热、浓';
        updateAll(false);
      });

      $('rxChkWarn').addEventListener('change', (e) => {
        state.showCrossWarn = e.target.checked;
        const rx = Data.REACTIONS[state.reactionId];
        drawLadderChart(rx, rx.getVariant(state.temperature));
      });

      syncDock();
      updateAll(true);
    },
    update(dt) {
      if (state.playing) {
        state.progress += dt * 0.32;
        if (state.progress >= 1) {
          state.progress = 1;
          state.playing = false;
          const btn = $('rxBtnPlay');
          if (btn) btn.textContent = '重播转移';
        }
        const rng = $('rxRngProg');
        const val = $('rxValProg');
        if (rng) rng.value = state.progress.toFixed(2);
        if (val) val.textContent = Math.round(state.progress * 100) + '%';
        build3DReaction();
      }
    },
    resize() {
      if (ui && ui.isPanelOpen()) {
        const rx = Data.REACTIONS[state.reactionId];
        drawLadderChart(rx, rx.getVariant(state.temperature));
      }
    },
    onSpace: togglePlay,
    unmount() {
      state.playing = false;
      animGroup = null;
      eBall = null;
      arcCurve = null;
    }
  });
})(window);
