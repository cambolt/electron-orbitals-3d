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
        coreConclusion: '在 Li、Na、K 中，Li 金属半径最小，第一电离能最大。常见演示条件下，锂与水的反应相对缓和，仍然有危险。',
        microTheory: '第一电离能是气态原子失去电子的能量，不等于金属与水反应的活化能。锂熔点较高，常见条件下散热使它不易熔成小球。',
        examAndApp: '金属锂密度约 0.534 g/cm³，小于水。观察漂浮和放气时要区分密度与化学变化。仅限虚拟演示。'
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
        coreConclusion: 'Na 比 Li 多一个电子层，第一电离能约 496 kJ/mol。与水反应生成 NaOH 和 H₂。',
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
      phenomena: '剧烈放气，可能燃烧并呈浅紫色焰色。含酚酞的水溶液可显红色',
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
        coreConclusion: '钾有四个电子层，第一电离能约 419 kJ/mol。在这三种金属中，钾与水的反应通常最剧烈。',
        microTheory: '外层 4s 电子受到内层电子的屏蔽。反应可能引发燃烧和飞溅，浅紫色焰色与钾的特征发射有关。',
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
      subtitle: '以三水铝石为例，观察六个共享羟基。滑杆突出配位轮廓。',
      equation: '固体局部计数　每个 Al 周围有 6 个共享羟基，折合 6 × ½ = 3',
      bondStatus: '羟基桥连相邻的铝中心',
      coordination: '六配位，近似八面体',
      productNote: '白色胶状沉淀，难溶于水',
      teach: {
        coreConclusion: 'Al(OH)₃ 与强酸或强碱都能反应。两性由反应事实判定。',
        microTheory: '以三水铝石晶体说明局部结构。羟基由相邻两个铝共享，化学式只给出组成比。新制胶状沉淀的有序程度与晶体不同。',
        examAndApp: '应用：明矾 KAl(SO₄)₂·12H₂O 水解生成胶状 Al(OH)₃，表面积大、吸附能力强，可用于净水。'
      }
    },
    acid: {
      id: 'acid',
      label: '加盐酸 HCl',
      shortLabel: '过量 HCl',
      subtitle: '足量酸使沉淀溶解。上方显示强酸性条件下的水合离子，底部白点示意剩余固体。',
      equation: 'Al(OH)₃ + 3H⁺ = Al³⁺ + 3H₂O',
      bondStatus: '羟基接受质子，铝以水合离子存在',
      coordination: '[Al(H₂O)₆]³⁺ 近似八面体',
      productNote: '沉淀溶解，溶液呈无色澄清（含 Al³⁺）',
      teach: {
        coreConclusion: '在强酸性介质中，Al(OH)₃ 消耗 H⁺，表现出碱性。',
        microTheory: '净离子方程式中的 Al³⁺ 是水合离子的简写。若显式计入第一水合层，可写作 Al(OH)₃ + 3H⁺ + 3H₂O → [Al(H₂O)₆]³⁺。',
        examAndApp: '易错点：实验室制取 Al(OH)₃ 沉淀不能用强酸或过量强碱，而常用可溶性铝盐与过量氨水反应。'
      }
    },
    base: {
      id: 'base',
      label: '加 NaOH',
      shortLabel: '过量 NaOH',
      subtitle: '强碱过量时形成四羟基合铝酸根。滑杆示意沉淀溶解。',
      equation: 'Al(OH)₃ + OH⁻ = [Al(OH)₄]⁻（传统简写：AlO₂⁻ + 2H₂O）',
      bondStatus: '羟基配位，生成可溶阴离子',
      coordination: '[Al(OH)₄]⁻ 近似四面体',
      productNote: '沉淀溶解，溶液澄清并显强碱性',
      teach: {
        coreConclusion: '在强碱性介质中，Al(OH)₃ 显酸性，结合 OH⁻ 形成可溶性四羟基合铝酸根 [Al(OH)₄]⁻。',
        microTheory: '强碱中 OH⁻ 作为配体，铝的氧化数仍为 +3。水溶液中用 [Al(OH)₄]⁻ 描述主要配离子，AlO₂⁻ + 2H₂O 只是计量上的等效写法。',
        examAndApp: '高考提醒：向 [Al(OH)₄]⁻ 溶液中逐滴加盐酸，先产生白色沉淀，盐酸过量后沉淀溶解；但通入过量 CO₂ 只生成沉淀不溶解。'
      }
    }
  };

  const TEACH_PERIOD3 = {
    coreConclusion: '第三周期 Na、Mg、Al 的金属半径依次减小，金属性依次减弱。第一电离能在 Mg 到 Al 之间出现下降。',
    microTheory: '电子层数同为 3 层，核电荷由 +11 增至 +13 使引力增强；同时 Mg 价电子排布为 3s² 全充满稳定构型，导致其第一电离能 I₁（738 kJ/mol）反常高于 Al（578 kJ/mol），但 Al 失去 3 个电子的总电离能（5139 kJ/mol）远大于 Mg（2189 kJ/mol）与 Na（496 kJ/mol）。',
    examAndApp: '比较这三种元素的金属性时，可结合最高价氧化物对应水化物的碱性。氧化膜会影响反应现象。移去的电子数不同，累计电离能不能直接作为金属性标尺。'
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
