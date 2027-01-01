(function (lab) {
  'use strict';
  const $ = id => document.getElementById(id);
  const cases = {
    h2: {
      title: '共价成键', equation: 'H + H → H₂',
      steps: [
        [0, '分开', '两个氢原子各有一个 1s 电子。↑ 和 ↓ 示意一组相反的自旋。'],
        [32, '靠近', '两个 1s 轨道同相叠加，核间电子密度开始增加。'],
        [63, '共用', '两个自旋相反的电子占据同一成键轨道，形成一对共用电子。'],
        [100, '平衡', '平衡核间距约 74 pm。切换参照图，比较两核之间的亮度。']
      ],
      legend: [['#54bfff','电子密度'],['#34e5bf','相对参照增加'],['#fff','氢核']],
      note: '以两个氢 1s 轨道同相组合近似成键轨道。绿色标出相对独立原子密度之和增加的区域。↑↓ 表示自旋相反。核间距取教学路径，终点用光谱数据，稳定成键还需释放能量。',
      evidence: '在同一核间距下，成键图与参照图的核间区域有什么不同？',
      row: ['两个氢核之间，电子云怎样变化？','两份电子云直接相加，就能得到氢分子的电子密度吗？',
        '拖到平衡位置，反复切换「原子参照」与「成键图」。保持视角和核间距不变。',
        '成键图中两核之间电子密度比参照图更高。体系始终只有两个电子。',
        '两个 1s 轨道同相组合形成 σ 成键轨道。基态 H₂ 的两个电子自旋相反，成对占据该轨道，体系能量降低。',
        '共用电子对同时受两个核吸引。核间距过小会使体系能量升高，并非越近越稳定。',
        '从两个中性 H 原子形成 H₂，电子总数如何变化？','仍为 2','增至 4','成键改变电子分布，两个原子各贡献一个电子。']
    },
    na: {
      title: '原子电离', equation: 'Na(g) + hν → Na⁺(g) + e⁻',
      steps: [
        [0, '基态', '气态钠原子的最外层有一个 3s 电子。蓝云只示意这个价电子。'],
        [21, '吸能', '光子入射。单光子电离基态 Na 需要至少约 5.139 eV。'],
        [43, '脱离', '钠核仍有 11 个质子，束缚电子减为 10 个。金色 e⁻ 表示逸出的电子。'],
        [100, '核对', 'Na⁺ 与 e⁻ 的电荷相抵。超过电离阈值的能量可转化为动能。']
      ],
      legend: [['#c494ff','钠原子实'],['#54bfff','3s 价电子云'],['#ffbf55','光子 / e⁻']],
      note: '只画价电子云包络，省去内层电子和径向节点。波纹表示入射光，金点标记电子去向。进度不表示光子能量，位置不代表电子的确定轨迹。',
      evidence: '比较电离前后的质子、束缚电子和自由电子数，总电荷怎样变化？',
      row: ['钠失去电子后，电荷去了哪里？','先数一数，中性 Na 有 11 个质子，失去一个电子后还束缚着几个电子？',
        '播放至金色波纹到达钠原子，再拖动滑杆，找出 Na⁺ 和逸出的 e⁻。',
        'Na 有 11 个电子。电离后 Na⁺ 有 10 个电子，另有 1 个自由电子，总电荷仍为 0。',
        '从孤立气态基态 Na 移走最外层电子需要吸收能量。由 [Ne]3s¹ 变为 [Ne]，核电荷不变。',
        '这里讨论气态原子的电离。电解质在水中电离不要求产生自由电子。',
        '单个 4.0 eV 光子能直接电离孤立的基态钠原子吗？','不能','能','4.0 eV 低于第一电离能约 5.139 eV。']
    },
    salt: {
      title: '离子成键', equation: 'Na → Na⁺ + e⁻　·　Cl + e⁻ → Cl⁻',
      steps: [
        [0, '原子', '从气态原子出发，钠有 1 个价电子，氯有 7 个价电子。'],
        [41, '失电子', '移走气态 Na 的一个电子约需 5.139 eV，电荷由 0 变为 +1。'],
        [60, '得电子', '气态 Cl 结合一个电子约释放 3.613 eV。两个孤立原子的这两步合计仍吸能。'],
        [100, '晶格', '异号离子靠近，晶格形成时放能。转动晶格，数一数中心离子的异号近邻。']
      ],
      legend: [['#c494ff','Na / Na⁺'],['#5ae297','Cl / Cl⁻'],['#ffbf55','转移的 e⁻']],
      note: '按能量收支拆分假想步骤，忽略钠升华与氯气解离。金点只记电子转移。末段淡入周围已有的离子，显示晶格截面附近的结构。球径不按比例。',
      evidence: '在晶格中，标出的每个中心离子有几个最近邻的异号离子？',
      row: ['钠把电子给氯，就算成键了吗？','先判断，形成相隔很远的 Na⁺ 和 Cl⁻ 后，还需要考虑什么相互作用？',
        '比较失电子和得电子两步，再拖到终点，旋转查看上下、左右和前后的近邻。',
        'Na 失去一个电子，Cl 得到一个电子。NaCl 晶体内部每个离子有 6 个异号最近邻。',
        '电子转移形成离子。相反电荷之间的吸引使离子靠近，吸引与短程排斥等作用共同决定平衡间距。',
        'NaCl 表示晶体中离子的最简数目比。气态原子的能量拆分也不能当作金属钠与氯气反应的实际历程。',
        'NaCl 晶体中是否有一个个独立的 NaCl 分子？','没有','有','离子向各个方向与周围离子相互作用，构成延展晶格。']
    },
    nh4: {
      title: '配位成键', equation: 'NH₃ + H⁺ → NH₄⁺',
      steps: [
        [0, '孤对', 'NH₃ 呈三角锥形。氮的孤电子对用金色标出，H⁺ 不带电子。'],
        [33, '靠近', '质子沿孤电子对方向靠近，氮提供成键所需的两个电子。'],
        [72, '共用', '孤电子对变为 N 与 H 的共用电子对，新形成一条 N–H 键。'],
        [100, '等价', '孤立 NH₄⁺ 呈正四面体形。四条 N–H 键等价，键角约 109.5°。']
      ],
      legend: [['#599fff','氮'],['#ffffff','氢核'],['#ffbf55','孤对'],['#35e4c1','成键电子对']],
      note: '用局域电子对示意质子化。金色表示电子对来源，最终四条键统一着色。H⁺ 是质子的简写，水溶液中可用 NH₃ + H₃O⁺ → NH₄⁺ + H₂O 表示。',
      evidence: '成键前后，氮周围各有几对孤电子和几对成键电子？',
      row: ['新 N–H 键的两个电子来自谁？','H⁺ 没有电子。它与 NH₃ 成键时，两个电子由谁提供？',
        '盯住金色孤电子对，观察质子靠近、电子对共用和最终四条键的颜色与长度。',
        '氮周围由 3 对成键电子和 1 对孤电子变成 4 对成键电子。总电荷保持 +1。',
        '氮用孤电子对与质子形成配位共价键。配位描述成键时电子对由同一方提供。',
        '在孤立 NH₄⁺ 中四条 N–H 键等价，不能凭键长找出哪条来自配位成键。',
        '该过程转移给 H⁺ 一个电子，生成中性氢原子了吗？','没有','是的','电子对由氮提供，成键后由氮和氢共用，产物是 NH₄⁺。']
    }
  };

  let active, draw, position, playing, reference, step, key, limit;
  const layers = {cloud:true,surface:true};
  const entries = Object.entries(cases);
  const covalent = {h2: cases.h2, ...lab.OverlapLessons};
  const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function render() {
    const i = active.steps.reduce((a, s, j) => position >= s[0] ? j : a, 0);
    const reading = draw(position / limit, reference, layers);
    $('bondRange').value = Math.round(position);
    $('bondRange').setAttribute('aria-valuetext', active.max ? reading : active.steps[i][1] + '，' + reading);
    $('bondValue').textContent = reading;
    $('bondPlay').textContent = playing ? '暂停' : position >= limit ? '重播' : position ? '继续' : '播放';
    $('bondBack').disabled = position === 0;
    const inTransit = key==='single' && position !== active.steps[i][0];
    if (i === step && !inTransit && key!=='single') return;
    step = i;
    $('sceneSubtitle').textContent = inTransit ? '右侧甲基绕轴旋转。每转过 60°，重叠式和交错式交替出现，C–C σ 键保持。' : reference ? '参照图只相加两个独立氢原子的电子密度。切回成键图，观察同一核间距下的密度变化。' : active.steps[i][2];
    $('bondPhase').textContent = (i + 1) + ' / 4　' + (inTransit ? '旋转' : active.steps[i][1]);
    document.querySelectorAll('[data-frame]').forEach((btn, n) => btn.setAttribute('aria-pressed', String(!inTransit && i === n)));
    $('bondNext').disabled = i === 3;
  }
  function seek(value) {
    playing = false;
    position = value;
    step = -1;
    render();
  }
  function toggle() {
    if (position >= limit) position = 0;
    playing = !playing;
    render();
  }
  function mount(host, ui, close, initial) {
    ui.setDock(`<div class="bond-switch" role="group" aria-label="电子云动画">
      <button id="bondClose">‹ 轨道</button>${entries.map(([key, c]) => '<button data-bond="' + key + '">' + c.title + '</button>').join('')}
      </div><div class="bond-cases" id="bondCases">
        <select id="bondCase" aria-label="选择共价成键演示">${Object.entries(covalent).map(([id,c]) =>
          '<option value="' + id + '">' + (id === 'h2' ? 's–s 头碰头 · H₂' : id==='compare' ? '单双三键对比' : c.title + ' · ' + c.equation.split(' · ')[0]) + '</option>').join('')}</select>
        <label><input type="checkbox" id="bondCloud" checked>电子云</label>
        <label><input type="checkbox" id="bondSurface" checked>形貌</label>
      </div><div class="bond-info"><span id="bondPhase"></span><span id="bondValue"></span>
      <button id="bondAxis" hidden aria-pressed="false">沿轴看</button>
      <button id="bondCompare"  aria-pressed="false">原子参照</button></div>
      <div class="dock-row"><button class="dock-step-btn" id="bondBack">上一步</button>
      <button class="dock-play" id="bondPlay">播放</button><input aria-label="成键与电离动画进度" id="bondRange" type="range" min="0" max="100" step="1" value="0">
      <button class="dock-step-btn" id="bondNext">下一步</button></div>`);
    $('bondClose').onclick = close;
    $('bondPlay').onclick = toggle;
    $('bondRange').oninput = e => seek(Number(e.target.value));
    $('bondBack').onclick = () => seek(active.steps[position > active.steps[step][0] + 0.5 ? step : Math.max(0, step - 1)][0]);
    $('bondNext').onclick = () => seek(active.steps[Math.min(3, step + 1)][0]);
    const compare = $('bondCompare'), axis = $('bondAxis');
    axis.onclick = () => {
      layers.endOn = !layers.endOn;
      axis.setAttribute('aria-pressed',String(layers.endOn));
      axis.textContent = layers.endOn ? '回斜视' : '沿轴看';
      if (layers.endOn && key!=='compare') host.controller.animateTo(Math.PI/2,Math.PI/2,14,[0,0,0]);
      else host.controller.reset();
      render();
    };
    function syncReference() {
      compare.setAttribute('aria-pressed', String(reference));
      compare.textContent = reference ? '回成键图' : '原子参照';
      ui.setLegend((reference ? [['#54bfff','独立原子密度之和'], ['#fff','氢核']] : active.legend).map(([color, label]) => ({color, label})));
    }
    compare.onclick = () => {
      reference = !reference;
      syncReference();
      seek(position);
    };
    const buttons = ui.getDockMount().querySelectorAll('[data-bond]');
    function select(id) {
      key = id;
      const isCovalent = Object.hasOwn(covalent,key);
      active = isCovalent ? covalent[key] : cases[key];
      limit = active.max || 100;
      $('bondRange').max = limit;
      $('bondRange').setAttribute('aria-label',active.max ? '右侧基团扭转角度' : '成键与电离动画进度');
      $('bondCases').hidden = !isCovalent;
      if (isCovalent) $('bondCase').value = key;
      position = 0;
      step = -1;
      reference = false;
      playing = motion();
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.bond === (isCovalent ? 'h2' : key))));
      layers.endOn = false;
      axis.hidden = !['single','double','compare'].includes(key);
      axis.textContent='沿轴看';
      axis.setAttribute('aria-pressed','false');
      compare.hidden = key !== 'h2';
      syncReference();
      $('orbViewBonding').innerHTML = `<div class="panel-section"><h2>${active.title} · 关键帧</h2>
        <div class="bond-frames">${active.steps.map(([t, name]) => '<button data-frame="' + t + '">' + name + '</button>').join('')}</div>
        <p class="body-copy">${active.note}</p><p class="plot-note">动画按教学步骤展开，点的数量不代表电子数。此处自测仅供练习，不计入学习档案。</p></div>`;
      $('orbViewBonding').querySelectorAll('button').forEach(b => b.onclick = () => seek(Number(b.dataset.frame)));
      if (isCovalent) {
        const list = document.createElement('div');
        list.className = 'bond-list';
        list.innerHTML = Object.entries(covalent).map(([k,c]) => '<button data-demo="'+k+'" aria-pressed="'+(key===k)+'">'+(k==='h2'?'s–s 头碰头':c.title)+'</button>').join('');
        list.onclick = e => {
          if (!e.target.dataset.demo) return;
          select(e.target.dataset.demo);
          if (innerWidth<=820 && ui.isPanelOpen()) $('btnTogglePanel').click();
        };
        $('orbViewBonding').prepend(list);
      }
      draw = lab.buildBondScene(host, key);
      ui.setHeader(active.title + '　' + active.equation, '');
      render();
    }
    buttons.forEach(b => b.onclick = () => select(b.dataset.bond));
    $('bondCase').onchange = e => select(e.target.value);
    for (const [id,layer] of [['bondCloud','cloud'],['bondSurface','surface']]) {
      $(id).checked=layers[layer];
      $(id).onchange = e => {
        layers[layer] = e.target.checked;
        if (!layers.cloud && !layers.surface) {
          const other = layer==='cloud' ? 'surface' : 'cloud';
          $(other==='cloud' ? 'bondCloud' : 'bondSurface').checked=layers[other]=true;
        }
        render();
      };
    }
    select(Object.hasOwn(covalent, initial) || Object.hasOwn(cases,initial) ? initial : 'h2');
  }
  lab.Bonding = {
    mount, toggle,
    get key() { return key; },
    get active() { return active; },
    update(dt) {
      if (!playing) return;
      position = Math.min(limit, position + dt * limit / 12.5);
      if (position === limit) playing = false;
      render();
    },
    resize() { if (draw) draw(position / limit, reference, layers); },
    dispose() { playing = false; draw = active = key = null; }
  };
})(window.OrbitalLab);
