(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});

  const SUBSHELL_NAMES = ['s', 'p', 'd', 'f'];

  const SUBSHELL_NOTES = {
    0: '球对称分布，无角向节面，在任意方向上电子出现概率仅取决于距核半径 r。',
    1: '双瓣哑铃形分布，存在 1 个穿过原子核的角向节平面，两瓣波函数相位符号相反。',
    2: '四瓣花瓣形（dz² 为哑铃配赤道圆环），存在 2 个角向节面，决定配位场分裂行为。',
    3: '复杂多瓣立体分布，存在 3 个角向节面（节平面或节锥面），决定镧系与锕系元素性质。'
  };

  const HYBRID_EXPLANATIONS = {
    sp: {
      summary: '由 1 条 2s 与 1 条 2px 原子轨道线性组合而成，生成 2 条夹角 180° 的等价 sp 杂化轨道，保留 2 条相互正交的未杂化 p 轨道（py、pz）。',
      highlight: '由于 s 成分高达 50%，电子云更靠近原子核，键长最短、键能最大，常形成一个 σ 键与两个正交 π 键（如乙炔三键）。'
    },
    sp2: {
      summary: '由 1 条 2s 与 2 条 2p（px、py）轨道组合生成 3 条位于 xy 平面、彼此夹角 120° 的等价 sp² 杂化轨道，留出 1 条垂直于平面的未杂化 2pz 轨道。',
      highlight: 'sp² 构成了平面共轭体系（苯环、乙烯、石墨烯）的 σ 刚性骨架，垂直的 2pz 轨道则负责肩并肩重叠形成离域 π 电子云。'
    },
    sp3: {
      summary: '由 1 条 2s 与全部 3 条 2p 轨道组合生成 4 条指向正四面体顶点的等价 sp³ 杂化轨道，理想键角 109.5°，无剩余未杂化 p 轨道。',
      highlight: '若部分杂化轨道被孤对电子占据，排斥力会压缩成键键角：CH₄（109.5°）> NH₃（107°）> H₂O（104.5°）。'
    },
    sp3d: {
      summary: '第三周期及以后元素可引入低能 3dz² 轨道，与 3s、3p 组合形成 5 条不等价但空间排布稳定的三角双锥杂化轨道：3 条赤道（120°）与 2 条轴向（180°）。',
      highlight: '由于赤道位置空间更宽敞，孤对电子优先占据赤道位置，衍生出翘翘板型（SF₄）、T 型（ClF₃）与直线型（XeF₂）。'
    },
    sp3d2: {
      summary: '引入 3dz² 与 3dx²-y² 两条 d 轨道与 3s、3p 组合成 6 条指向正八面体顶点的等价杂化轨道，相邻键角严格为 90°。',
      highlight: '常见于六配位高价主族分子（如 SF₆）与过渡金属八面体配合物，高度对称结构使其具有出色的化学惰性。'
    }
  };

  /**
   * 苯环 4 步交互式教学导览定义
   */
  const BENZENE_TOUR_STEPS = [
    {
      step: 1,
      title: 'sp² 平面六元 σ 骨架',
      desc: '6 个碳原子全部采取 sp² 杂化，头碰头形成 6 条 C–C σ 键与 6 条 C–H σ 键，键角严格为 120°，组成共面正六边形刚性骨架。',
      state: { showSigma: true, showPz: false, showPi: false, piMode: 'total', showAnnotations: true, showCloud: false },
      camera: { theta: 0.45, phi: 0.58, radius: 13.8 }
    },
    {
      step: 2,
      title: '6 条垂直未杂化 2pz 轨道',
      desc: '每个碳原子还剩 1 条垂直于环平面的 2pz 原子轨道，各携带 1 个单电子。由于全环共面且等距，相邻 2pz 具备完美的肩并肩重叠条件。',
      state: { showSigma: false, showPz: true, showPi: false, piMode: 'total', showAnnotations: true, showCloud: false },
      camera: { theta: 0.72, phi: 1.08, radius: 14.5 }
    },
    {
      step: 3,
      title: '休克尔离域大 π 键 Π₆⁶',
      desc: '6 个 2pz 电子不再局限于孤立双键，而是填入最低的 3 条成键分子轨道（ψ₁、ψ₂、ψ₃），总概率密度 ρ_π 在环平面上下形成两圈连续贯通的环形电子云。',
      state: { showSigma: false, showPz: false, showPi: true, piMode: 'total', showAnnotations: true, showCloud: true },
      camera: { theta: 0.65, phi: 0.96, radius: 13.2 }
    },
    {
      step: 4,
      title: '键长平均化与芳香稳定能',
      desc: '点击下方能级图可逐一查看 ψ₁ 至 ψ₆* 的相位与垂直节面。正是这种高度对称的闭壳层 6π 电子离域（满足休克尔 4n+2 规则），使苯环所有 C–C 键长均等为 1.39 Å，并带来约 150 kJ/mol 的芳香共振稳定能。',
      state: { showSigma: true, showPz: false, showPi: true, piMode: 'psi2', showAnnotations: true, showCloud: true },
      camera: { theta: 0.35, phi: 0.72, radius: 13.8 }
    }
  ];

  const MOLECULE_INFO = {
    benzene: {
      title: '苯环 C₆H₆',
      hybrid: 'sp² + 离域 Π₆⁶',
      angle: '120°',
      bondLength: '1.39 Å（完全平均化）',
      piSystem: '6 个 π 电子 · 3 条成键轨道',
      summary: '苯环是理解共轭效应与芳香性的经典范本。它的 C–C 键长既非典型单键（1.54 Å），也非典型双键（1.34 Å），而是介于二者之间的 1.39 Å。'
    },
    methane: {
      title: '甲烷 CH₄',
      hybrid: 'sp³',
      angle: '109.5°',
      bondLength: '1.09 Å (C–H)',
      piSystem: '无 π 键（全 σ 单键）',
      summary: '中心碳原子采用 sp³ 杂化，4 个 C–H σ 键均匀指向正四面体顶点，电子对排斥最小，对称性极高（Td 点群）。'
    },
    ethylene: {
      title: '乙烯 C₂H₄',
      hybrid: 'sp² + 定域 π 键',
      angle: '120°',
      bondLength: '1.34 Å (C=C)',
      piSystem: '2 个 π 电子 · 定域双键',
      summary: '两个碳原子以 sp² 轨道头碰头成 σ 键，剩余 2pz 轨道肩并肩形成上下双瓣定域 π 键。绕 C=C 键旋转会破坏 π 重叠，因此分子锁死在平面内。'
    },
    acetylene: {
      title: '乙炔 C₂H₂',
      hybrid: 'sp + 双重 π 键',
      angle: '180°',
      bondLength: '1.20 Å (C≡C)',
      piSystem: '4 个 π 电子 · 柱对称 2π',
      summary: '每个碳原子仅用 s 和 px 杂化，留下相互正交的 py、pz 两条轨道形成两套垂直 π 键，电子云叠加后围绕核间轴呈光滑圆柱形。'
    }
  };

  OrbitalLab.Curriculum = {
    SUBSHELL_NAMES,
    SUBSHELL_NOTES,
    HYBRID_EXPLANATIONS,
    BENZENE_TOUR_STEPS,
    MOLECULE_INFO
  };
})(window);
