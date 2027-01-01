(function (global) {
  'use strict';

  const ChemLab = global.ChemLab;
  const Core = ChemLab.RenderCore;

  const state = {
    subMode: 'atomic', // 'atomic' | 'bonding' | 'hybrid' | 'molecule'
    n: 3,
    l: 2,
    orbitalKey: 'dz2',
    showCloud: true,
    showIso: true,
    showNodes: false,
    showAxes: true,
    probFraction: 0.88,
    clipEnabled: false,
    clipOffset: 0.0,

    hybridType: 'sp3',
    morphT: 1.0,
    hybridPlaying: false,
    hybridPlayDir: 1,
    singleLobe: false,
    showUnhybridized: true,
    showAngles: true,

    molecule: 'benzene',
    bzShowSigma: false,
    bzShowPz: false,
    bzShowPi: true,
    bzShowCloud: true,
    bzPiMode: 'total',
    bzTourStep: 2
  };

  let host = null;
  let ui = null;
  let huckelHitRegions = [];
  let rebuildTimer = null;

  const $ = (id) => document.getElementById(id);

  function getPanelHTML() {
    return `
      <div class="panel-section">
        <div class="segmented" id="orbSubTabs" role="tablist" aria-label="原子轨道子模块">
          <button type="button" data-sub="atomic" class="is-active">s/p/d/f 轨道</button>
          <button type="button" data-sub="bonding">成键与电离</button>
          <button type="button" data-sub="hybrid">杂化理论</button>
          <button type="button" data-sub="molecule">苯环与分子</button>
        </div>
      </div>

      <div id="orbViewBonding" hidden></div>
      <div id="orbViewAtomic">
        <div class="panel-section">
          <h2>量子数参数</h2>
          <div class="field-row">
            <span class="field-label">主量子数 n</span>
            <div class="segmented" id="orbSegN">
              <button type="button" data-n="1">1</button>
              <button type="button" data-n="2">2</button>
              <button type="button" data-n="3" class="is-active">3</button>
              <button type="button" data-n="4">4</button>
              <button type="button" data-n="5">5</button>
            </div>
          </div>
          <div class="field-row">
            <span class="field-label">角量子数 l</span>
            <div class="segmented" id="orbSegL">
              <button type="button" data-l="0">s</button>
              <button type="button" data-l="1">p</button>
              <button type="button" data-l="2" class="is-active">d</button>
              <button type="button" data-l="3">f</button>
            </div>
          </div>
          <div class="field-row field-col">
            <label class="field-label" for="orbSelKey">实轨道方向</label>
            <select id="orbSelKey" class="select-input"></select>
            <p class="plot-note">pₓ、pᵧ 由 m = +1 与 −1 的态线性组合而成。颜色表示 ψ 的相位，|ψ|² 表示概率密度。</p>
          </div>
        </div>
        <div class="panel-section">
          <h2>显示图层</h2>
          <div class="toggle-grid">
            <label class="switch-inline"><input type="checkbox" id="orbChkCloud" checked><span>概率电子云</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkIso" checked><span>等值面网格</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkNodes"><span>节面几何</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkAxes" checked><span>坐标轴</span></label>
          </div>
          <div class="slider-block">
            <div class="slider-head">
              <label for="orbRngProb">等值面包络概率</label>
              <span class="tabular" id="orbValProb">88%</span>
            </div>
            <input type="range" id="orbRngProb" min="0.50" max="0.95" step="0.01" value="0.88">
          </div>
        </div>
        <div class="panel-section">
          <h2>径向分布与节面</h2>
          <div class="kv-list">
            <div class="kv-item"><span>径向节面数</span><span class="tabular" id="orbKvRad">0</span></div>
            <div class="kv-item"><span>角向节面数</span><span class="tabular" id="orbKvAng">2</span></div>
            <div class="kv-item"><span>总节面数 (n−1)</span><span class="tabular" id="orbKvTot">2</span></div>
          </div>
          <div class="formula-box math-font" id="orbFormula"></div>
          <canvas class="chart-canvas" id="orbChartRadial" height="172"></canvas>
          <p class="body-copy" id="orbAtomicDesc"></p>
        </div>
      </div>

      <div id="orbViewHybrid" hidden>
        <div class="panel-section">
          <h2>杂化类型选择</h2>
          <div class="segmented" id="orbSegHybrid">
            <button type="button" data-hybrid="sp">sp</button>
            <button type="button" data-hybrid="sp2">sp²</button>
            <button type="button" data-hybrid="sp3" class="is-active">sp³</button>
            <button type="button" data-hybrid="sp3d">sp³d</button>
            <button type="button" data-hybrid="sp3d2">sp³d²</button>
          </div>
          <div class="toggle-grid" style="margin-top:12px;">
            <label class="switch-inline"><input type="checkbox" id="orbChkSingle"><span>单瓣干涉相位</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkUnhybrid" checked><span>未杂化 p 轨道</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkAngles" checked><span>键角标注</span></label>
            <label class="switch-inline"><input type="checkbox" id="orbChkHybAxes" checked><span>坐标轴</span></label>
          </div>
        </div>
        <div class="panel-section">
          <h2>构型参数</h2>
          <div class="kv-list">
            <div class="kv-item"><span>空间构型</span><span id="orbHybGeo"></span></div>
            <div class="kv-item"><span>理想键角</span><span class="tabular" id="orbHybAngle"></span></div>
            <div class="kv-item"><span>轨道成分</span><span class="tabular" id="orbHybComp"></span></div>
            <div class="kv-item"><span>典型分子</span><span id="orbHybEx"></span></div>
          </div>
        </div>
        <div class="panel-section">
          <h2 id="orbDiagramTitle">能级示意图</h2>
          <canvas class="chart-canvas" id="orbChartHybrid" height="184"></canvas>
          <p class="body-copy" id="orbHybSum"></p>
          <p class="body-copy" id="orbHybHi"></p>
        </div>
      </div>

      <div id="orbViewMolecule" hidden>
        <div class="panel-section">
          <h2>分子演示选择</h2>
          <div class="segmented" id="orbSegMol">
            <button type="button" data-mol="benzene" class="is-active">苯环</button>
            <button type="button" data-mol="methane">甲烷</button>
            <button type="button" data-mol="ethylene">乙烯</button>
            <button type="button" data-mol="acetylene">乙炔</button>
          </div>
        </div>
        <div id="orbBzControls">
          <div class="panel-section">
            <h2>苯环轨道图层</h2>
            <div class="toggle-grid">
              <label class="switch-inline"><input type="checkbox" id="orbBzSigma"><span>sp² σ 键瓣</span></label>
              <label class="switch-inline"><input type="checkbox" id="orbBzPz"><span>未杂化 2pz</span></label>
              <label class="switch-inline"><input type="checkbox" id="orbBzPi" checked><span>离域 π 轨道</span></label>
              <label class="switch-inline"><input type="checkbox" id="orbBzCloud" checked><span>电子云粒子</span></label>
            </div>
            <div class="field-row field-col" style="margin-top:12px;">
              <label class="field-label" for="orbSelPi">休克尔 π 轨道显示模式</label>
              <select id="orbSelPi" class="select-input">
                <option value="total">总离域电子云 Π₆⁶ (6 个 π 电子双环)</option>
                <option value="psi1">ψ₁ 成键轨道 (α + 2β · 0 节面)</option>
                <option value="psi2">ψ₂ 简并成键 HOMO (α + β · 1 节面)</option>
                <option value="psi3">ψ₃ 简并成键 HOMO (α + β · 1 节面)</option>
                <option value="psi4">ψ₄* 简并反键 LUMO (α − β · 2 节面)</option>
                <option value="psi5">ψ₅* 简并反键 LUMO (α − β · 2 节面)</option>
                <option value="psi6">ψ₆* 最高反键轨道 (α − 2β · 3 节面)</option>
              </select>
            </div>
          </div>
          <div class="panel-section">
            <h2>休克尔 π 轨道能级（点击切换）</h2>
            <canvas class="chart-canvas is-clickable" id="orbChartHuckel" height="190"></canvas>
            <p class="body-copy" id="orbHuckelDesc"></p>
          </div>
        </div>
        <div class="panel-section">
          <h2 id="orbMolTitle"></h2>
          <div class="kv-list">
            <div class="kv-item"><span>杂化类型</span><span id="orbMolHyb"></span></div>
            <div class="kv-item"><span>键角</span><span class="tabular" id="orbMolAng"></span></div>
            <div class="kv-item"><span>键长特征</span><span class="tabular" id="orbMolLen"></span></div>
            <div class="kv-item"><span>π 体系</span><span id="orbMolPi"></span></div>
          </div>
          <p class="body-copy" id="orbMolDesc"></p>
        </div>
      </div>
      <div class="panel-section" style="padding-top:0;border-top:none;">
        <div id="orbBridgeMount"></div>
      </div>
    `;
  }

  function renderAtomicScene() {
    const MathLib = global.OrbitalLab.Math;
    const IsoLib = global.OrbitalLab.IsoSurface;
    const CloudLib = global.OrbitalLab.CloudSampler;

    host.clearContent();
    const basisInfo = MathLib.ORBITAL_BASIS[state.l].find((b) => b.key === state.orbitalKey) || MathLib.ORBITAL_BASIS[state.l][0];
    const rBox = MathLib.getBoxRadius(state.n, state.l);
    const scale = 4.6 / rBox;
    const evalFn = (x, y, z) => MathLib.evaluateAtomicOrbital(state.n, state.l, state.orbitalKey, x, y, z);

    host.contentGroup.add(Core.buildNucleus(0.2));

    if (state.showIso) {
      const res = state.n >= 4 ? 38 : 34;
      const grid = IsoLib.sampleFieldGrid(evalFn, [-rBox, -rBox, -rBox], [rBox, rBox, rBox], res);
      const { posGeometry, negGeometry } = IsoLib.buildPhaseIsosurfaces(grid, {
        probabilityFraction: state.probFraction,
        isDensity: false,
        scale
      });
      if (posGeometry.getAttribute('position').count > 0) {
        host.contentGroup.add(new global.THREE.Mesh(posGeometry, host.registerIsoMaterial(Core.createIsoMaterial(ChemLab.Colors.COLOR_POS, state.showCloud ? 0.34 : 0.62))));
      } else posGeometry.dispose();
      if (negGeometry && negGeometry.getAttribute('position').count > 0) {
        host.contentGroup.add(new global.THREE.Mesh(negGeometry, host.registerIsoMaterial(Core.createIsoMaterial(ChemLab.Colors.COLOR_NEG, state.showCloud ? 0.34 : 0.62))));
      } else if (negGeometry) negGeometry.dispose();
    }

    if (state.showCloud) {
      const count = state.n >= 4 ? 26000 : 21000;
      const cloud = CloudLib.sampleCloudPoints(evalFn, {
        count,
        minBound: [-rBox, -rBox, -rBox],
        maxBound: [rBox, rBox, rBox],
        scale,
        isDensity: false,
        seed: 1000 * state.n + 100 * state.l + state.orbitalKey.charCodeAt(0) * 7
      });
      const mat = host.registerCloudMaterial(Core.createCloudMaterial({
        opacity: state.showIso ? 0.48 : 0.78,
        pointScale: state.showIso ? 0.74 : 0.96
      }));
      host.contentGroup.add(Core.buildCloudPoints(cloud, mat));
    }

    const radialNodes = MathLib.findRadialNodes(state.n, state.l);
    if (state.showNodes) {
      host.contentGroup.add(Core.buildNodalSurfacesGroup(
        radialNodes,
        basisInfo.angularNodes,
        scale,
        rBox,
        host.clipActive ? [host.clipPlane] : []
      ));
    }

    return { radialNodes, basisInfo };
  }

  function populateSelect() {
    const MathLib = global.OrbitalLab.Math;
    const sel = $('orbSelKey');
    if (!sel) return;
    const list = MathLib.ORBITAL_BASIS[state.l] || MathLib.ORBITAL_BASIS[0];
    sel.innerHTML = '';
    list.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.key;
      opt.textContent = `${state.n}${item.label}  (${item.subLabel})`;
      sel.appendChild(opt);
    });
    if (!list.some((b) => b.key === state.orbitalKey)) state.orbitalKey = list[0].key;
    sel.value = state.orbitalKey;

    document.querySelectorAll('#orbSegL button').forEach((btn) => {
      const lv = Number(btn.dataset.l);
      btn.disabled = lv >= state.n;
      btn.classList.toggle('is-active', lv === state.l);
    });
    document.querySelectorAll('#orbSegN button').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.n) === state.n);
    });
  }

  function syncDock(demo) {
    if (state.subMode === 'atomic') {
      ui.setDock(`
        <div class="dock-row">
          <label class="switch-inline"><input type="checkbox" id="orbChkClip" ${state.clipEnabled ? 'checked' : ''}><span>剖面切片</span></label>
          <input type="range" id="orbRngClip" min="-4.2" max="4.2" step="0.05" value="${state.clipOffset}" aria-label="剖面切片位置" ${state.clipEnabled ? '' : 'disabled'}>
          <span class="dock-val tabular" id="orbValClip">${state.clipEnabled ? state.clipOffset.toFixed(1) : '关闭'}</span>
          <button type="button" class="dock-step-btn is-primary" id="orbBondOpen">▷ 成键与电离</button>
        </div>
      `);
      $('orbBondOpen').onclick = () => switchView('bonding');
      $('orbChkClip').addEventListener('change', (e) => {
        state.clipEnabled = e.target.checked;
        $('orbRngClip').disabled = !state.clipEnabled;
        $('orbValClip').textContent = state.clipEnabled ? state.clipOffset.toFixed(1) : '关闭';
        host.setClip(state.clipEnabled, state.clipOffset);
      });
      $('orbRngClip').addEventListener('input', (e) => {
        state.clipOffset = Number(e.target.value);
        $('orbValClip').textContent = state.clipOffset.toFixed(1);
        host.setClip(state.clipEnabled, state.clipOffset);
      });
    } else if (state.subMode === 'bonding') {
      global.OrbitalLab.Bonding.mount(host, ui, () => switchView('atomic'), demo);
    } else if (state.subMode === 'hybrid') {
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-play" id="orbBtnPlay">${state.hybridPlaying ? '暂停演化' : '播放演化'}</button>
          <input type="range" id="orbRngMorph" min="0" max="1" step="0.01" value="${state.morphT}" aria-label="杂化演化进度">
          <span class="dock-val tabular" id="orbValMorph">${Math.round(state.morphT * 100)}%</span>
        </div>
      `);
      $('orbBtnPlay').addEventListener('click', toggleHybridPlay);
      $('orbRngMorph').addEventListener('input', (e) => {
        state.hybridPlaying = false;
        $('orbBtnPlay').textContent = '播放演化';
        state.morphT = Number(e.target.value);
        $('orbValMorph').textContent = Math.round(state.morphT * 100) + '%';
        updateScene(false);
      });
    } else if (state.molecule === 'benzene') {
      const step = global.OrbitalLab.Curriculum.BENZENE_TOUR_STEPS[state.bzTourStep];
      ui.setDock(`
        <div class="dock-row">
          <button type="button" class="dock-step-btn" id="orbTourPrev">上一步</button>
          <span class="dock-tour-label" id="orbTourLabel">${step.title}（第 ${step.step} / 4 步）</span>
          <button type="button" class="dock-step-btn is-primary" id="orbTourNext">下一步</button>
        </div>
      `);
      $('orbTourPrev').addEventListener('click', () => applyBenzeneStep((state.bzTourStep + 3) % 4));
      $('orbTourNext').addEventListener('click', () => applyBenzeneStep((state.bzTourStep + 1) % 4));
    } else {
      const example = global.OrbitalLab.BondExamples[state.molecule];
      ui.setDock('<div class="dock-row"><button id="orbShowExample" class="dock-step-btn is-primary">▷ '+example.title+'</button></div>');
      $('orbShowExample').onclick = () => switchView('bonding',example.key);
    }
  }

  function syncLegend() {
    if (state.subMode === 'molecule') {
      const benzene = state.molecule === 'benzene', legend = [];
      if (!benzene || state.bzShowSigma) legend.push({color:'#78b5fc',label:'σ 键瓣'});
      if (state.molecule === 'acetylene') legend.push({color:'#2dd4bf',label:'两组 π 总密度'});
      if (benzene && state.bzShowPi && state.bzPiMode === 'total') legend.push({color:'#2dd4bf',label:'离域 π 密度'});
      if (state.molecule === 'ethylene' || (benzene && (state.bzShowPz || (state.bzShowPi && state.bzPiMode !== 'total')))) {
        legend.push({color:'#38bdf8',label:'正相位'},{color:'#f59e0b',label:'负相位'});
      }
      ui.setLegend(legend.length ? legend : [{color:'#94a3b8',label:'分子骨架'}]);
    } else if (state.subMode === 'hybrid' && !state.singleLobe) {
      ui.setLegend([
        { color: '#38bdf8', label: '杂化轨道瓣 A' },
        { color: '#f59e0b', label: '未杂化 p / 负相位' }
      ]);
    } else {
      ui.setLegend([
        { color: '#38bdf8', label: '正相位 ψ > 0' },
        { color: '#f59e0b', label: '负相位 ψ < 0' }
      ]);
    }
  }

  function syncSubUI(demo) {
    document.querySelectorAll('#orbSubTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.sub === state.subMode));
    $('orbViewAtomic').hidden = state.subMode !== 'atomic';
    $('orbViewBonding').hidden = state.subMode !== 'bonding';
    $('orbViewHybrid').hidden = state.subMode !== 'hybrid';
    $('orbViewMolecule').hidden = state.subMode !== 'molecule';
    if ($('orbBzControls')) $('orbBzControls').hidden = state.molecule !== 'benzene';
    syncLegend();
    syncDock(demo);
  }

  function toggleHybridPlay() {
    if (state.morphT >= 0.99) state.morphT = 0.0;
    state.hybridPlayDir = 1;
    state.hybridPlaying = !state.hybridPlaying;
    const btn = $('orbBtnPlay');
    if (btn) btn.textContent = state.hybridPlaying ? '暂停演化' : '播放演化';
  }

  function applyBenzeneStep(idx) {
    const steps = global.OrbitalLab.Curriculum.BENZENE_TOUR_STEPS;
    state.bzTourStep = Math.max(0, Math.min(steps.length - 1, idx));
    const s = steps[state.bzTourStep];
    state.bzShowSigma = s.state.showSigma;
    state.bzShowPz = s.state.showPz;
    state.bzShowPi = s.state.showPi;
    state.bzPiMode = s.state.piMode;
    state.bzShowCloud = s.state.showCloud;
    $('orbBzSigma').checked = state.bzShowSigma;
    $('orbBzPz').checked = state.bzShowPz;
    $('orbBzPi').checked = state.bzShowPi;
    $('orbBzCloud').checked = state.bzShowCloud;
    $('orbSelPi').value = state.bzPiMode;
    host.controller.animateTo(s.camera.theta, s.camera.phi, s.camera.radius, [0, 0, 0]);
    syncSubUI();
    updateScene(false);
    $('orbMolDesc').textContent = s.desc;
  }

  function updateScene(resetCamera) {
    if (state.subMode === 'bonding') return;
    const MathLib = global.OrbitalLab.Math;
    const Curr = global.OrbitalLab.Curriculum;
    const Charts = global.OrbitalLab.Charts;
    const MolBuilder = global.OrbitalLab.MoleculeBuilder;

    host.setAxesVisible(state.showAxes);
    host.setClip(state.subMode === 'atomic' && state.clipEnabled, state.clipOffset);

    if (state.subMode === 'atomic') {
      const { radialNodes, basisInfo } = renderAtomicScene();
      ui.setHeader(`${state.n}${basisInfo.label} 原子轨道`, `主量子数 n = ${state.n} · 角量子数 l = ${state.l} (${Curr.SUBSHELL_NAMES[state.l]}) · ${basisInfo.subLabel}`);
      $('orbKvRad').textContent = String(radialNodes.length);
      $('orbKvAng').textContent = String(state.l);
      $('orbKvTot').textContent = String(state.n - 1);
      $('orbFormula').textContent = `Y(${basisInfo.label}) = ${basisInfo.formula}`;
      $('orbAtomicDesc').textContent = Curr.SUBSHELL_NOTES[state.l];
      if (resetCamera) {
        host.controller.setDefaultState(0.76, 1.08, 12.6, [0, 0, 0]);
        host.controller.animateTo(0.76, 1.08, 12.6, [0, 0, 0]);
      }
      Charts.drawRadialChart($('orbChartRadial'), state.n, state.l);
    } else if (state.subMode === 'hybrid') {
      const def = MolBuilder.buildHybridScene(host, {
        hybridType: state.hybridType,
        morphT: state.morphT,
        singleLobe: state.singleLobe,
        showUnhybridized: state.showUnhybridized,
        showAngles: state.showAngles
      });
      const exp = Curr.HYBRID_EXPLANATIONS[state.hybridType];
      ui.setHeader(def.title, `空间构型: ${def.geometryName} · 键角 ${def.angleLabel}`);
      $('orbHybGeo').textContent = def.geometryName;
      $('orbHybAngle').textContent = def.angleLabel;
      const extended = def.dPercent !== '0%';
      $('orbDiagramTitle').textContent = extended ? '电子域方向夹角 · 理想模型' : '能级示意 · 非实测能量与时间顺序';
      $('orbHybComp').textContent = !extended ? `${def.sPercent} s · ${def.pPercent} p` : '方向示意，不推算成分';
      $('orbHybEx').textContent = def.examples;
      $('orbHybSum').textContent = exp.summary;
      $('orbHybHi').textContent = exp.highlight;
      if (resetCamera) {
        const phi = state.hybridType === 'sp2' ? 0.68 : 1.08;
        host.controller.setDefaultState(0.72, phi, 13.0, [0, 0, 0]);
        host.controller.animateTo(0.72, phi, 13.0, [0, 0, 0]);
      }
      Charts.drawHybridEnergyChart($('orbChartHybrid'), state.hybridType, state.morphT);
    } else {
      const mInfo = Curr.MOLECULE_INFO[state.molecule];
      $('orbMolTitle').textContent = mInfo.title;
      $('orbMolHyb').textContent = mInfo.hybrid;
      $('orbMolAng').textContent = mInfo.angle;
      $('orbMolLen').textContent = mInfo.bondLength;
      $('orbMolPi').textContent = mInfo.piSystem;
      $('orbMolDesc').textContent = mInfo.summary;

      if (state.molecule === 'benzene') {
        syncLegend();
        MolBuilder.buildBenzeneScene(host, {
          showSigma: state.bzShowSigma,
          showPz: state.bzShowPz,
          showPi: state.bzShowPi,
          piMode: state.bzPiMode,
          showAnnotations: true,
          showCloud: state.bzShowCloud
        });
        if (!state.bzShowPi) {
          const title=state.bzShowPz ? (state.bzShowSigma ? 'σ 骨架与垂直 2p 轨道' : '垂直 2p 轨道') :
            state.bzShowSigma ? 'sp² 平面六元 σ 骨架' : '分子骨架';
          const description=state.bzShowPz ? '沿环面观察未杂化 p 轨道的侧向重叠条件。' : '六条 C–C 与六条 C–H 构成环平面内的 σ 骨架。';
          ui.setHeader('苯环 C₆H₆ · '+title,description);
          $('orbHuckelDesc').textContent=description;
        } else if (state.bzPiMode === 'total') {
          ui.setHeader('苯环 C₆H₆ · 离域大 π 键 Π₆⁶', '6 个 sp² 碳共面成环 · 上下两圈连续离域 π 电子云');
          $('orbHuckelDesc').textContent = '基态时 6 个 π 电子成对填入 ψ₁、ψ₂、ψ₃ 三条成键轨道，总概率密度 ρ_π 在环平面上下呈完美六重对称双环。';
        } else {
          const mo = MathLib.HUCKEL_MOS.find((m) => m.key === state.bzPiMode) || MathLib.HUCKEL_MOS[0];
          ui.setHeader(`苯环 C₆H₆ · ${mo.name}`, `休克尔能量 ${mo.energy} · ${mo.nodalPlanes} 个垂直节面`);
          $('orbHuckelDesc').textContent = mo.desc;
        }
        huckelHitRegions = Charts.drawBenzeneHuckelChart($('orbChartHuckel'), state.bzPiMode === 'total' ? 'psi1' : state.bzPiMode);
        if (resetCamera) {
          host.controller.setDefaultState(0.65, 0.96, 15.2, [0, 0, 0]);
          host.controller.animateTo(0.65, 0.96, 15.2, [0, 0, 0]);
        }
      } else {
        MolBuilder.buildComparisonMolecule(host, state.molecule);
        ui.setHeader(`${mInfo.title} · ${mInfo.hybrid}`, `键角 ${mInfo.angle} · ${mInfo.bondLength}`);
        if (resetCamera) {
          const phi = state.molecule === 'ethylene' ? 0.92 : 1.12;
          host.controller.setDefaultState(0.58, phi, 13.2, [0, 0, 0]);
          host.controller.animateTo(0.58, phi, 13.2, [0, 0, 0]);
        }
      }
    }
  }

  function redrawCharts() {
    if (state.subMode === 'bonding') return global.OrbitalLab.Bonding.resize();
    if (!ui || !ui.isPanelOpen()) return;
    const Charts = global.OrbitalLab.Charts;
    if (state.subMode === 'atomic') Charts.drawRadialChart($('orbChartRadial'), state.n, state.l);
    else if (state.subMode === 'hybrid') Charts.drawHybridEnergyChart($('orbChartHybrid'), state.hybridType, state.morphT);
    else if (state.subMode === 'molecule' && state.molecule === 'benzene') huckelHitRegions = Charts.drawBenzeneHuckelChart($('orbChartHuckel'), state.bzPiMode === 'total' ? 'psi1' : state.bzPiMode);
  }

  function switchView(mode,demo) {
    clearTimeout(rebuildTimer);
    global.OrbitalLab.Bonding.dispose();
    state.subMode = mode;
    state.hybridPlaying = false;
    syncSubUI(demo);
    updateScene(true);
    if (mode === 'bonding' && innerWidth <= 820 && ui.isPanelOpen()) $('btnTogglePanel').click();
  }

  function bindEvents() {
    document.querySelectorAll('#orbSubTabs button').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.sub));
    });

    document.querySelectorAll('#orbSegN button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.n = Number(btn.dataset.n);
        if (state.l >= state.n) state.l = Math.max(0, state.n - 1);
        populateSelect();
        updateScene(false);
      });
    });

    document.querySelectorAll('#orbSegL button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = Number(btn.dataset.l);
        if (lv >= state.n) return;
        state.l = lv;
        populateSelect();
        updateScene(false);
      });
    });

    $('orbSelKey').addEventListener('change', (e) => { state.orbitalKey = e.target.value; updateScene(false); });
    $('orbChkCloud').addEventListener('change', (e) => { state.showCloud = e.target.checked; updateScene(false); });
    $('orbChkIso').addEventListener('change', (e) => { state.showIso = e.target.checked; updateScene(false); });
    $('orbChkNodes').addEventListener('change', (e) => { state.showNodes = e.target.checked; updateScene(false); });
    $('orbChkAxes').addEventListener('change', (e) => { state.showAxes = e.target.checked; $('orbChkHybAxes').checked = state.showAxes; host.setAxesVisible(state.showAxes); });
    $('orbRngProb').addEventListener('input', (e) => {
      state.probFraction = Number(e.target.value);
      $('orbValProb').textContent = Math.round(state.probFraction * 100) + '%';
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(() => updateScene(false), 60);
    });

    document.querySelectorAll('#orbSegHybrid button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hybridType = btn.dataset.hybrid;
        state.hybridPlaying = false;
        document.querySelectorAll('#orbSegHybrid button').forEach((b) => b.classList.toggle('is-active', b === btn));
        syncSubUI();
        updateScene(true);
      });
    });
    $('orbChkSingle').addEventListener('change', (e) => { state.singleLobe = e.target.checked; syncLegend(); updateScene(false); });
    $('orbChkUnhybrid').addEventListener('change', (e) => { state.showUnhybridized = e.target.checked; updateScene(false); });
    $('orbChkAngles').addEventListener('change', (e) => { state.showAngles = e.target.checked; updateScene(false); });
    $('orbChkHybAxes').addEventListener('change', (e) => { state.showAxes = e.target.checked; $('orbChkAxes').checked = state.showAxes; host.setAxesVisible(state.showAxes); });

    document.querySelectorAll('#orbSegMol button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.molecule = btn.dataset.mol;
        document.querySelectorAll('#orbSegMol button').forEach((b) => b.classList.toggle('is-active', b === btn));
        syncSubUI();
        updateScene(true);
      });
    });
    $('orbBzSigma').addEventListener('change', (e) => { state.bzShowSigma = e.target.checked; updateScene(false); });
    $('orbBzPz').addEventListener('change', (e) => { state.bzShowPz = e.target.checked; updateScene(false); });
    $('orbBzPi').addEventListener('change', (e) => { state.bzShowPi = e.target.checked; updateScene(false); });
    $('orbBzCloud').addEventListener('change', (e) => { state.bzShowCloud = e.target.checked; updateScene(false); });
    $('orbSelPi').addEventListener('change', (e) => {
      state.bzPiMode = e.target.value;
      state.bzShowPi = true;
      $('orbBzPi').checked = true;
      syncLegend();
      updateScene(false);
    });
    $('orbChartHuckel').addEventListener('click', (e) => {
      const rect = e.target.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      for (const r of huckelHitRegions) {
        if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
          state.bzPiMode = r.key;
          state.bzShowPi = true;
          $('orbBzPi').checked = true;
          $('orbSelPi').value = r.key;
          syncLegend();
          updateScene(false);
          break;
        }
      }
    });
  }

  ChemLab.Platform.registerModule({
    id: 'orbitals',
    mount(sceneHost, uiAPI, options) {
      if (options && ['atomic','bonding','hybrid','molecule'].includes(options.subMode)) state.subMode=options.subMode;
      if (options && options.subMode === 'atomic' && options.orbitalKey === 'dz2') {
        Object.assign(state, {subMode:'atomic',n:3,l:2,orbitalKey:'dz2',clipEnabled:false,showCloud:true,showIso:true});
      }
      host = sceneHost;
      ui = uiAPI;
      ui.getPanelMount().innerHTML = getPanelHTML();
      ui.renderBridgeButton('orbBridgeMount', {
        label: '下一专题：用电子云差异解释 N / O·S / Cl·Br 族',
        topic: 'elements',
        options: { family: 'OS', speciesId: 'O2_S8' }
      });
      populateSelect();
      bindEvents();
      for (const [key, value] of Object.entries({Cloud:state.showCloud,Iso:state.showIso,Nodes:state.showNodes,
        Axes:state.showAxes,HybAxes:state.showAxes,Single:state.singleLobe,Unhybrid:state.showUnhybridized,Angles:state.showAngles})) {
        $('orbChk'+key).checked = value;
      }
      for (const [key, value] of Object.entries({mol:state.molecule, hybrid:state.hybridType})) {
        document.querySelectorAll('#panelMount [data-'+key+']').forEach(b=>b.classList.toggle('is-active',b.dataset[key]===value));
      }
      if (options?.subMode === 'molecule') {
        state.molecule='benzene';
        document.querySelectorAll('#orbSegMol button').forEach(b=>b.classList.toggle('is-active',b.dataset.mol==='benzene'));
      }
      syncSubUI(options?.demo);
      updateScene(true);
    },
    update(dt) {
      if (state.subMode === 'bonding') global.OrbitalLab.Bonding.update(dt);
      if (state.subMode === 'hybrid' && state.hybridPlaying) {
        state.morphT += state.hybridPlayDir * dt * 0.42;
        if (state.morphT >= 1) {
          state.morphT = 1;
          state.hybridPlaying = false;
          const btn = $('orbBtnPlay');
          if (btn) btn.textContent = '重播演化';
        }
        const rng = $('orbRngMorph');
        const val = $('orbValMorph');
        if (rng) rng.value = state.morphT.toFixed(2);
        if (val) val.textContent = Math.round(state.morphT * 100) + '%';
        global.OrbitalLab.MoleculeBuilder.buildHybridScene(host, {
          hybridType: state.hybridType,
          morphT: state.morphT,
          singleLobe: state.singleLobe,
          showUnhybridized: state.showUnhybridized,
          showAngles: state.showAngles
        });
        global.OrbitalLab.Charts.drawHybridEnergyChart($('orbChartHybrid'), state.hybridType, state.morphT);
      }
    },
    resize: redrawCharts,
    onSpace() {
      if (state.subMode === 'bonding') global.OrbitalLab.Bonding.toggle();
      if (state.subMode === 'hybrid') toggleHybridPlay();
    },
    unmount() {
      global.OrbitalLab.Bonding.dispose();
      if (state.subMode === 'bonding') state.subMode = 'atomic';
      state.hybridPlaying = false;
      clearTimeout(rebuildTimer);
    }
  });
})(window);
