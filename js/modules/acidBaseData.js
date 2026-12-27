(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});
  const KW = 1.0e-14;

  const STRENGTH_CASES = {
    hx_acids: {
      id: 'hx_acids',
      label: '无氧酸：HF vs HCl / HBr',
      title: '氢卤酸 · HF、HCl 与 HBr',
      subtitle: '水中质子转移取决于反应的自由能变化，键能只是线索',
      equation: 'HF + H₂O ⇌ H₃O⁺ + F⁻　稀水溶液中 HCl、HBr 近似完全电离',
      chartTitle: '气相 H–X 键解离能（约值，kJ/mol）',
      bars: [
        { label: 'H–F', val: 565, max: 600, unit: '565 kJ/mol', color: '#f59e0b' },
        { label: 'H–Cl', val: 431, max: 600, unit: '431 kJ/mol', color: '#38bdf8' },
        { label: 'H–Br', val: 366, max: 600, unit: '366 kJ/mol', color: '#2dd4bf' }
      ],
      coreConclusion: '在常温稀水溶液中，HF 部分电离，HCl、HBr 和 HI 可近似看作完全电离。',
      microTheory: 'H–F 键短而强。气相均裂键能不能直接换算成水中的电离常数，比较酸性还要考虑离子水合等因素。',
      examAndApp: '水对强酸有拉平效应。相同低浓度下，仅凭 pH 很难区分 HCl 与 HBr 的固有给质子能力。',
      legend: [
        { color: '#86efac', label: 'F / Cl 卤素' },
        { color: '#b45309', label: 'Br 溴原子' },
        { color: '#e2e8f0', label: 'H / 水合质子示意' },
        { color: '#f43f5e', label: '待断 / 已断共价键' }
      ]
    },
    oxo_acids: {
      id: 'oxo_acids',
      label: '含氧酸：HClO → HClO₄',
      title: '氯的含氧酸 · HClO 到 HClO₄',
      subtitle: '吸电子诱导效应 + 共轭碱负电荷离域稳定（鲍林规则）',
      equation: '酸性：HClO (pKa 7.53) < HClO₂ (2.0) < HClO₃ (−1) < HClO₄ (−10)',
      chartTitle: '酸性变化示意（柱长仅表示顺序）',
      bars: [
        { label: 'HClO (n=0)', val: 12, max: 100, unit: 'pKa +7.5', color: '#94a3b8' },
        { label: 'HClO₂ (n=1)', val: 38, max: 100, unit: 'pKa +2.0', color: '#fbbf24' },
        { label: 'HClO₃ (n=2)', val: 72, max: 100, unit: 'pKa −1.0', color: '#38bdf8' },
        { label: 'HClO₄ (n=3)', val: 98, max: 100, unit: 'pKa −10', color: '#2dd4bf' }
      ],
      coreConclusion: '比较中心原子相同、结构相似的含氧酸时，非羟基氧越多，通常越易给出质子。',
      microTheory: '末端氧的吸电子作用使 O–H 键更易极化。共轭碱中的负电荷可以分散到多个氧上，有利于失去质子。',
      examAndApp: '相同条件下比较酸性。强酸的负 pKa 属估计值，不能直接用稀水溶液的 pH 排序。酸性强弱也不能单独决定氧化性。',
      legend: [
        { color: '#22c55e', label: 'Cl 中心原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#e2e8f0', label: 'H / 水合质子示意' },
        { color: '#2dd4bf', label: '负电荷离域稳定' }
      ]
    },
    bases_compare: {
      id: 'bases_compare',
      label: '强碱 vs 弱碱：NaOH / 氨水 / Al(OH)₃',
      title: '强碱、弱碱与两性氢氧化物的成因',
      subtitle: '区分溶解、解离与质子转移',
      equation: 'NaOH 解离　·　NH₃ 与水反应　·　Al(OH)₃ 难溶且显两性',
      chartTitle: '25 °C，0.10 mol/L 溶液的解离或反应比例',
      bars: [
        { label: 'NaOH', val: 100, max: 100, unit: '≈100% 解离', color: '#38bdf8' },
        { label: 'NH₃·H₂O', val: 1.33, max: 100, unit: '≈1.3% 部分电离', color: '#fbbf24' },
        { label: 'Al(OH)₃', val: 0, max: 100, unit: '难溶，不参与比较', color: '#94a3b8' }
      ],
      coreConclusion: 'NaOH 在稀溶液中近似完全解离。氨只部分与水发生质子转移，Al(OH)₃ 是难溶的两性氢氧化物。',
      microTheory: 'NH₃ + H₂O ⇌ NH₄⁺ + OH⁻。氨的孤电子对可接受质子。Al(OH)₃ 在酸和强碱中都可以溶解，其两性须从反应来判断。',
      examAndApp: '溶解度、碱性强弱与两性是不同的性质。这里不为难溶的 Al(OH)₃ 虚构 0.10 mol/L 水溶液。',
      legend: [
        { color: '#a855f7', label: 'Na⁺ 阳离子' },
        { color: '#3b82f6', label: 'N (NH₃)' },
        { color: '#94a3b8', label: 'Al³⁺ 高价离子' },
        { color: '#38bdf8', label: 'OH⁻ 氢氧根' }
      ]
    }
  };

  const ACIDS = {
    HCl: {
      id: 'HCl', name: '盐酸 (强酸)', formula: 'HCl', anion: 'Cl⁻',
      isStrong: true, ka: Infinity,
      coreConclusion: 'HCl 为典型强酸，20.0 mL 处恰好中和时生成强酸强碱盐 NaCl，25 °C 时溶液呈中性（pH ≈ 7.0）。',
      microTheory: '在稀水溶液中 HCl 近似完全电离。指示剂变色对应滴定终点，反应物恰好按计量比反应对应等当点。',
      examAndApp: '电荷守恒：c(H⁺) + c(Na⁺) = c(OH⁻) + c(Cl⁻)；等当点 c(Na⁺) = c(Cl⁻) 且 c(H⁺) = c(OH⁻)。'
    },
    CH3COOH: {
      id: 'CH3COOH', name: '醋酸 (弱酸)', formula: 'CH₃COOH', anion: 'CH₃COO⁻',
      isStrong: false, ka: 1.75e-5,
      coreConclusion: '醋酸部分电离，滴定初期存在缓冲平台（10 mL 半滴定点 pH ≈ pKa ≈ 4.76）；等当点显碱性（pH ≈ 8.73）。',
      microTheory: '恰好中和生成 CH₃COONa，CH₃COO⁻ 水解结合 H⁺ 留下过量 OH⁻。滴定突跃偏向碱性区间，因此可选用酚酞（8.2~10.0）指示终点。',
      examAndApp: '物料守恒：c(Na⁺) = c(CH₃COO⁻) + c(CH₃COOH)（20 mL 处）。'
    },
    HClO: {
      id: 'HClO', name: '次氯酸 (极弱酸)', formula: 'HClO', anion: 'ClO⁻',
      isStrong: false, ka: 3.0e-8,
      coreConclusion: 'HClO 电离常数极小，滴定突跃极短；等当点生成 NaClO 部分水解显碱性（稀释至 0.050 mol/L，pH ≈ 10.11），呈现“越弱越水解”。',
      microTheory: '由于 HClO 无非羟基氧且 H–O 键较强，绝大多数以分子形式存在，加入 OH⁻ 后主要发生 HClO + OH⁻ = ClO⁻ + H₂O。',
      examAndApp: '生活应用：84 消毒液主要成分 NaClO 水解产生少量 HClO 实现杀菌，但不可与洁厕灵混用。'
    }
  };

  const SALTS = {
    NH4Cl: {
      id: 'NH4Cl', formula: 'NH₄Cl', color: 0xfb7185,
      nature: '强酸弱碱盐（酸性）',
      equation: 'NH₄⁺ + H₂O ⇌ NH₃ + H₃O⁺',
      coreConclusion: 'NH₄Cl 溶液呈弱酸性（pH ≈ 5.1），符合盐类水解“谁强显谁性”的判断口诀。',
      microTheory: 'NH₄⁺ 向水分子转移质子，生成 NH₃ 和 H₃O⁺。氯离子的水解可忽略，所以溶液显酸性。',
      examAndApp: '离子浓度排序：c(Cl⁻) > c(NH₄⁺) > c(H⁺) > c(OH⁻)。',
      counts: { H: 10, OH: 2, cation: 10, anion: 10, neutral: 8 }
    },
    NaClO: {
      id: 'NaClO', formula: 'NaClO', color: 0x38bdf8,
      nature: '强碱弱酸盐（碱性）',
      equation: 'ClO⁻ + H₂O ⇌ HClO + OH⁻',
      coreConclusion: 'NaClO 溶液呈较强碱性（pH ≈ 10.26），水解产生的 HClO 是其漂白消毒的活性组分。',
      microTheory: 'ClO⁻ 是极弱酸 HClO 的共轭碱，可从水分子接受质子 生成 HClO 并释放过量 OH⁻。',
      examAndApp: '注意：84 消毒液不可与酸性洁厕灵混用，否则 H⁺ 会触发归中反应产生剧毒 Cl₂！',
      counts: { H: 2, OH: 11, cation: 10, anion: 10, neutral: 9 }
    },
    CH3COONa: {
      id: 'CH3COONa', formula: 'CH₃COONa', color: 0x818cf8,
      nature: '强碱弱酸盐（弱碱性）',
      equation: 'CH₃COO⁻ + H₂O ⇌ CH₃COOH + OH⁻',
      coreConclusion: '同浓度下 pH(NaClO) > pH(CH₃COONa) > 7，直观验证“越弱越水解”。',
      microTheory: 'CH₃COO⁻ 结合 H⁺ 能力弱于 ClO⁻，因此水解程度相对较小，释放出的 OH⁻ 较少。',
      examAndApp: '离子浓度排序：c(Na⁺) > c(CH₃COO⁻) > c(OH⁻) > c(H⁺)。',
      counts: { H: 3, OH: 7, cation: 10, anion: 10, neutral: 6 }
    }
  };

  // Ideal dilute solution at 25 °C. Use electroneutrality, including water.
  function solveSalt(id, c = 0.10) {
    const acidic = id === 'NH4Cl';
    const k = KW / (acidic ? 1.8e-5 : ACIDS[id === 'NaClO' ? 'HClO' : 'CH3COOH'].ka);
    let lo = 0, hi = 1;
    for (let i = 0; i < 80; i++) {
      const x = (lo + hi) / 2;
      if (x - KW / x > c * k / (k + x)) hi = x;
      else lo = x;
    }
    const x = (lo + hi) / 2;
    const h = acidic ? x : KW / x;
    const product = c * k / (k + x);
    return { ph: -Math.log10(h), h, oh: KW / h, product,
      cation: acidic ? c - product : c, anion: acidic ? c : c - product };
  }
  for (const salt of Object.values(SALTS)) Object.assign(salt, solveSalt(salt.id));

  function solveTitration(acidId, vb) {
    const acid = ACIDS[acidId] || ACIDS.HCl;
    const va = 20.0, ca = 0.10, cb = 0.10;
    const vTot = Math.max(0.01, va + vb);
    const cNa = (cb * vb) / vTot;
    const cA0 = (ca * va) / vTot;

    const evalCharge = (ph) => {
      const h = Math.pow(10, -ph);
      const oh = KW / h;
      const aMinus = acid.isStrong ? cA0 : cA0 * (acid.ka / (acid.ka + h));
      return h + cNa - oh - aMinus;
    };

    let lo = 0.2, hi = 13.8;
    for (let i = 0; i < 48; i++) {
      const mid = 0.5 * (lo + hi);
      if (evalCharge(mid) > 0) lo = mid;
      else hi = mid;
    }
    const ph = 0.5 * (lo + hi);
    const h = Math.pow(10, -ph);
    const oh = KW / h;
    const aMinus = acid.isStrong ? cA0 : cA0 * (acid.ka / (acid.ka + h));
    const ha = acid.isStrong ? 0 : Math.max(0, cA0 - aMinus);
    return { ph, h, oh, cNa, aMinus, ha, cA0, vTot };
  }

  for (const acid of Object.values(ACIDS)) acid.eqPointPH = solveTitration(acid.id, 20).ph;

  function getIndicatorHex(indicator, ph) {
    if (indicator === 'phenolphthalein') {
      if (ph < 8.2) return { hex: 0xe0f2fe, opacity: 0.12, label: '无色' };
      if (ph < 9.0) return { hex: 0xf9a8d4, opacity: 0.30, label: '浅粉' };
      if (ph < 10.0) return { hex: 0xf472b6, opacity: 0.38, label: '粉红' };
      return { hex: 0xe11d74, opacity: 0.44, label: '玫红' };
    }
    if (ph < 5.0) return { hex: 0xf43f5e, opacity: 0.30, label: '红色' };
    if (ph < 8.0) return { hex: 0xa855f7, opacity: 0.28, label: '紫色' };
    return { hex: 0x3b82f6, opacity: 0.34, label: '蓝色' };
  }

  ChemLab.AcidBaseData = {
    STRENGTH_CASES,
    ACIDS,
    SALTS,
    solveTitration,
    solveSalt,
    getIndicatorHex
  };
})(window);
