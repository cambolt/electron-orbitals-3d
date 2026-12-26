(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  // 同周期（第三周期）1 / 2 / 3 价典型金属递变数据
  const PERIOD3 = [
    {
      id: 'Na',
      symbol: 'Na',
      name: '钠',
      chargeText: '+11',
      label: '+11 / Na',
      ionLabel: 'Na⁺',
      valence: 1,
      config: '[Ne] 3s¹',
      shells: [2, 8, 1],
      atomicRadius: 186,   // pm
      ionicRadius: 102,    // pm (六配位常见参考值)
      visualAtomR: 1.56,   // 3D 原子外壳视觉半径（按比例）
      visualIonR: 0.88,    // 3D 离子外壳视觉半径（按比例）
      i1: 496,             // kJ/mol
      i2: 4562,
      i3: 6912,
      totalIonization: 496, // 失去全部价电子成 Na+ 总电离能 (kJ/mol)
      totalLabel: 'Na⁺: 496',
      lossDifficulty: '易失',
      lossRange: [0.05, 0.42],
      coreColor: 0xc084fc,
      coreEmissive: 0x6b21a8,
      shellColor: 0xa855f7,
      oxideHydroxide: 'NaOH（强碱）',
      ionicPotential: 0.98, // Z/r, 单位 10^-2 pm^-1
      posX: -3.75
    },
    {
      id: 'Mg',
      symbol: 'Mg',
      name: '镁',
      chargeText: '+12',
      label: '+12 / Mg',
      ionLabel: 'Mg²⁺',
      valence: 2,
      config: '[Ne] 3s²',
      shells: [2, 8, 2],
      atomicRadius: 160,
      ionicRadius: 72,
      visualAtomR: 1.34,
      visualIonR: 0.65,
      i1: 738,
      i2: 1451,
      i3: 7733,
      totalIonization: 2189, // 738 + 1451 (kJ/mol)
      totalLabel: 'Mg²⁺: 2189',
      lossDifficulty: '较难',
      lossRange: [0.30, 0.72],
      coreColor: 0x38bdf8,
      coreEmissive: 0x0369a1,
      shellColor: 0x0ea5e9,
      oxideHydroxide: 'Mg(OH)₂（中强碱）',
      ionicPotential: 2.78,
      posX: 0
    },
    {
      id: 'Al',
      symbol: 'Al',
      name: '铝',
      chargeText: '+13',
      label: '+13 / Al',
      ionLabel: 'Al³⁺',
      valence: 3,
      config: '[Ne] 3s² 3p¹',
      shells: [2, 8, 3],
      atomicRadius: 143,
      ionicRadius: 54,
      visualAtomR: 1.20,
      visualIonR: 0.50,
      i1: 578,
      i2: 1817,
      i3: 2744,
      totalIonization: 5139, // NIST 精确值 577.5 + 1816.7 + 2744.8 = 5139 kJ/mol
      totalLabel: 'Al³⁺: 5139',
      lossDifficulty: '难失',
      lossRange: [0.56, 0.96],
      coreColor: 0x94a3b8,
      coreEmissive: 0x334155,
      shellColor: 0x2dd4bf,
      oxideHydroxide: 'Al(OH)₃（两性氢氧化物）',
      ionicPotential: 5.56,
      posX: 3.75
    }
  ];

  // IA 碱金属 Li / Na / K 数据
  const ALKALI = {
    Li: {
      id: 'Li',
      symbol: 'Li',
      name: '锂',
      atomicNumber: 3,
      config: '[He] 2s¹',
      shells: [2, 1],
      atomicRadius: 152,   // pm
      i1: 520,             // kJ/mol
      meltingPoint: '180.5 °C',
      density: '0.534 g/cm³',
      ballColor: 0x94a3b8,
      ballEmissive: 0x334155,
      visualR: 0.34,
      intensityLabel: '温和反应',
      equation: '2Li + 2H₂O = 2LiOH + H₂↑',
      phenomena: '浮于水面、缓慢游动、产生气泡不熔球、酚酞缓变粉红',
      flameColor: 0xfb7185,
      flameGlow: 0.08,
      sparkCount: 0,
      swimSpeed: 0.85,
      swimAmp: 0.72,
      bubbleRate: 0.34,
      colorShiftSpeed: 0.65,
      targetLiquidColor: 0xf472b6,
      meltFactor: 0.04,
      teach: {
        coreConclusion: 'Li 原子半径最小（152 pm），核对 2s¹ 电子引力最强（I₁ = 520 kJ/mol），因此与水反应最温和。',
        microTheory: '仅两个电子层使价电子距核较近，失电子活化能较高；加之锂熔点 180.5 °C 较高，反应放热不足以使其熔化成球。',
        examAndApp: '易错点：Li 的密度比煤油小（0.534 g/cm³），不能保存在煤油中，实验室须密封保存于石蜡油或固体石蜡中。'
      }
    },
    Na: {
      id: 'Na',
      symbol: 'Na',
      name: '钠',
      atomicNumber: 11,
      config: '[Ne] 3s¹',
      shells: [2, 8, 1],
      atomicRadius: 186,
      i1: 496,
      meltingPoint: '97.8 °C',
      density: '0.971 g/cm³',
      ballColor: 0xd8b4fe,
      ballEmissive: 0x6b21a8,
      visualR: 0.42,
      intensityLabel: '剧烈（熔球嘶嘶游动）',
      equation: '2Na + 2H₂O = 2NaOH + H₂↑',
      phenomena: '浮、熔、游、响、红：熔成闪亮小球迅速游动，酚酞变品红',
      flameColor: 0xfbbf24,
      flameGlow: 0.35,
      sparkCount: 10,
      swimSpeed: 1.95,
      swimAmp: 1.32,
      bubbleRate: 0.70,
      colorShiftSpeed: 1.0,
      targetLiquidColor: 0xec4899,
      meltFactor: 0.22,
      teach: {
        coreConclusion: 'Na 比 Li 多一个电子层，半径增至 186 pm、I₁ 降至 496 kJ/mol，失电子能力显著增强，与水剧烈反应。',
        microTheory: '钠熔点仅 97.8 °C 且反应放热迅速，使钠块熔成小球；底部高速逸出的 H₂ 推动钠球四处游动并产生“嘶嘶”声。',
        examAndApp: '经典口诀“浮、熔、游、响、红”分别对应：密度小于水、低熔点放热、气体反冲、反应剧烈、生成强碱 NaOH。'
      }
    },
    K: {
      id: 'K',
      symbol: 'K',
      name: '钾',
      atomicNumber: 19,
      config: '[Ar] 4s¹',
      shells: [2, 8, 8, 1],
      atomicRadius: 227,
      i1: 419,
      meltingPoint: '63.5 °C',
      density: '0.862 g/cm³',
      ballColor: 0xc4b5fd,
      ballEmissive: 0x7e22ce,
      visualR: 0.51,
      intensityLabel: '极剧烈（伴浅紫焰色）',
      equation: '2K + 2H₂O = 2KOH + H₂↑',
      phenomena: '迅速熔融燃烧、发出轻微爆鸣、伴浅紫色焰色光晕、液面秒变深品红',
      flameColor: 0xc084fc,
      flameGlow: 0.72,
      sparkCount: 22,
      swimSpeed: 3.05,
      swimAmp: 1.56,
      bubbleRate: 1.0,
      colorShiftSpeed: 1.45,
      targetLiquidColor: 0xdb2777,
      meltFactor: 0.36,
      teach: {
        coreConclusion: 'K 拥有 4 个电子层，原子半径达 227 pm，I₁ 降至 419 kJ/mol，三者中金属性最强，遇水瞬间燃烧并显浅紫色火焰。',
        microTheory: '最外层 4s¹ 电子受内层屏蔽效应明显增强，核引力骤降，极易失去形成 K⁺；反应瞬间放出大量热引燃产生的 H₂。',
        examAndApp: '易错点：观察钾的焰色反应（浅紫色）时常需透过蓝色钴玻璃，以滤除微量 Na⁺ 杂质带来的强黄光干扰。'
      }
    }
  };

  const ALKALI_ORDER = ['Li', 'Na', 'K'];

  // 离子势 Z / r（单位：10^-2 pm^-1），用于解释键型极化与 Al(OH)3 两性
  const IONIC_POTENTIAL = [
    { symbol: 'Na⁺', z: 1, r: 102, phi: 0.98, color: '#a855f7', bondType: '典型离子键 · 强碱' },
    { symbol: 'Mg²⁺', z: 2, r: 72, phi: 2.78, color: '#38bdf8', bondType: '过渡键型 · 中强碱' },
    { symbol: 'Al³⁺', z: 3, r: 54, phi: 5.56, color: '#2dd4bf', bondType: '强极化共价 · 两性' }
  ];

  // Al(OH)3 两性三种介质状态
  const AMPHOTERIC_STATES = {
    neutral: {
      id: 'neutral',
      label: '中性沉淀 Al(OH)₃',
      shortLabel: '中性 Al(OH)₃',
      subtitle: '高离子势 Al³⁺（Z/r = 5.56）强烈极化周围 3 个 OH⁻ 电子云',
      equation: 'H⁺ + AlO₂⁻ + H₂O ⇌ Al(OH)₃ ⇌ Al³⁺ + 3OH⁻',
      bondStatus: 'Al–O 与 O–H 键强接近（势均力敌）',
      coordination: '平面三角/略锥形（3 个极化 OH⁻）',
      productNote: '白色胶状沉淀，难溶于水',
      teach: {
        coreConclusion: 'Al(OH)₃ 同时存在酸式电离与碱式电离平衡，是典型的两性氢氧化物。',
        microTheory: 'Al³⁺ 电荷高达 +3 且半径仅 54 pm，离子势高达 5.56×10⁻² pm⁻¹，强烈拉拽 OH⁻ 中的电子云，使 Al–O 键具显著共价性并削弱 O–H 键，导致两条键断裂难度相当。',
        examAndApp: '应用：明矾 KAl(SO₄)₂·12H₂O 水解生成胶状 Al(OH)₃，表面积大、吸附能力强，可用于净水。'
      }
    },
    acid: {
      id: 'acid',
      label: '加盐酸 HCl',
      shortLabel: '加 HCl（碱式）',
      subtitle: 'H⁺ 进攻 OH⁻ 氧端：Al–O 键断裂，生成 Al³⁺ 与 3H₂O',
      equation: 'Al(OH)₃ + 3H⁺ = Al³⁺ + 3H₂O',
      bondStatus: 'Al–O 键断裂（虚线示意），新生成 O–H 键',
      coordination: 'Al³⁺ 释放 + 3 个游离 H₂O 分子',
      productNote: '沉淀溶解，溶液呈无色澄清（含 Al³⁺）',
      teach: {
        coreConclusion: '在强酸性介质中，Al(OH)₃ 显碱性，发生碱式电离方向移动并溶解为 Al³⁺。',
        microTheory: '大量 H⁺ 与 OH⁻ 的氧孤对电子结合成稳定的水分子 H₂O，促使 Al–O 键受拉断裂，三个水分子脱离中心 Al³⁺。',
        examAndApp: '易错点：实验室制取 Al(OH)₃ 沉淀不能用强酸或过量强碱，而常用可溶性铝盐与过量氨水反应。'
      }
    },
    base: {
      id: 'base',
      label: '加 NaOH',
      shortLabel: '加 NaOH（酸式）',
      subtitle: 'O–H 键削弱并发生配位加合：生成四面体 [Al(OH)₄]⁻',
      equation: 'Al(OH)₃ + OH⁻ = [Al(OH)₄]⁻（传统简写：AlO₂⁻ + 2H₂O）',
      bondStatus: 'O–H 键极化断裂 / 外来 OH⁻ 配位键形成',
      coordination: '正四面体 [Al(OH)₄]⁻ 络离子（sp³ 配位）',
      productNote: '沉淀溶解，溶液澄清并显强碱性',
      teach: {
        coreConclusion: '在强碱性介质中，Al(OH)₃ 显酸性，结合 OH⁻ 形成可溶性四羟基合铝酸根 [Al(OH)₄]⁻。',
        microTheory: '强极化作用下 O–H 键易断，同时空轨道丰富的 Al³⁺ 可接受外来 OH⁻ 的孤对电子形成四配位正四面体结构；教材亦保留 AlO₂⁻ + 2H₂O 的等效传统写法。',
        examAndApp: '高考提醒：向 [Al(OH)₄]⁻ 溶液中逐滴加盐酸，先产生白色沉淀，盐酸过量后沉淀溶解；但通入过量 CO₂ 只生成沉淀不溶解。'
      }
    }
  };

  const TEACH_PERIOD3 = {
    coreConclusion: '同周期从左到右（Na → Mg → Al），核电荷递增、原子半径递减，失去全部价电子越来越难，金属性依次减弱。',
    microTheory: '电子层数同为 3 层，核电荷由 +11 增至 +13 使引力增强；同时 Mg 价电子排布为 3s² 全充满稳定构型，导致其第一电离能 I₁（738 kJ/mol）反常高于 Al（578 kJ/mol），但 Al 失去 3 个电子的总电离能（5139 kJ/mol）远大于 Mg（2189 kJ/mol）与 Na（496 kJ/mol）。',
    examAndApp: '高频考点：不能仅凭 I₁ 判断 Mg 与 Al 的金属性强弱，必须结合金属与水/酸反应的剧烈程度、氢氧化物碱性强弱以及总电离能综合评价。'
  };

  ChemLab.MetalsData = {
    PERIOD3,
    ALKALI,
    ALKALI_ORDER,
    IONIC_POTENTIAL,
    AMPHOTERIC_STATES,
    TEACH_PERIOD3
  };
})(window);
