(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  const SUB_MODES = [
    { id: 'carbon', label: '碳同素异形体' },
    { id: 'co2_sio2', label: 'CO₂ / SiO₂' },
    { id: 'phosphorus', label: '白磷 / 红磷' }
  ];

  const CARBON_ALLOTROPES = {
    diamond: {
      id: 'diamond',
      name: '金刚石',
      formula: 'C (三维网状)',
      crystalType: '共价晶体',
      hybrid: 'sp³ 正四面体',
      bondAngle: '109.5°',
      bondLength: '154 pm',
      topology: '17 原子局部超晶胞 (16 键)',
      hardness: '莫氏 10 (极硬)',
      conductivity: '绝缘体 (无自由电子)',
      thermal: '受压强影响，可先石墨化',
      equation: 'C(sp³) → 4 个等长 σ 键 (键能 347 kJ/mol) → 无限三维空间网状',
      legend: [
        { color: '#64748b', label: 'C 原子 (sp³ 杂化)' },
        { color: '#94a3b8', label: 'C–C 共价 σ 键 (154 pm)' },
        { color: '#fde047', label: '正四面体键角 109.5°' }
      ],
      coreConclusion: '每个碳原子通过 sp³ 杂化与相邻 4 个碳原子形成等长共价单键，构成无限延伸的三维正四面体网状结构，是典型的共价晶体。',
      microTheory: '四个价电子全部定域在强极性低、键能高达 347 kJ/mol 的 C–C σ 键中，既无自由移动电子也无易滑移层面，因此金刚石硬度极高、纯净时通常不导电。',
      examAndApp: '易错点: 1 mol 金刚石含 C–C 键 2 mol（每个键被 2 个碳共用，4×1/2=2），最小碳环为 6 元椅式环而非平面环。应用: 地质钻头、精密切割刀具、散热基片。'
    },
    graphite: {
      id: 'graphite',
      name: '石墨',
      formula: 'C (层状网状)',
      crystalType: '混合型晶体',
      hybrid: 'sp² 平面六元环 + 大 π 键',
      bondAngle: '120°',
      bondLength: '层内 142 pm · 层间 335 pm',
      topology: '3 层 AB 堆叠蜂窝碳片',
      hardness: '莫氏 1–2 (质软)',
      conductivity: '良导体 (层内自由电子)',
      thermal: '常压下高温升华',
      equation: 'C(sp²) → 3 个 σ 键 + 1 个垂直 p 轨道 → 离域大 π 电子云 (层间范德华力)',
      legend: [
        { color: '#64748b', label: 'C 原子 (sp² 杂化)' },
        { color: '#2dd4bf', label: '离域大 π 电子云薄片' },
        { color: '#fde047', label: '层间弱范德华色散力' }
      ],
      coreConclusion: '石墨层内为 sp² 杂化平面六元环共价网（键角 120°，键长 142 pm 略短于金刚石），层间仅靠弱范德华力维系（间距 335 pm），属混合型晶体。',
      microTheory: '每个碳原子剩余 1 个未杂化的 2p 轨道垂直于碳片，肩并肩重叠形成贯穿整层的离域大 π 键，电子可在层内自由迁移而导电；层间作用力弱，受剪切力极易滑移。',
      examAndApp: '易错点: 1 mol 石墨含 C–C σ 键 1.5 mol（3×1/2=1.5）；石墨易沿层间剥离，但升华涉及层内共价键的破坏。常压升华与加压熔化不宜直接比较。应用: 电极、高温固体润滑剂、铅笔芯。'
    },
    c60: {
      id: 'c60',
      name: 'C₆₀ 足球烯',
      formula: 'C₆₀ (截角二十面体)',
      crystalType: '分子晶体',
      hybrid: '类 sp² 曲率杂化',
      bondAngle: '108° (五元环) / 120° (六元环)',
      bondLength: '6–6 键 138 pm · 5–6 键 145 pm',
      topology: '60 原子 / 90 键 / 12 五元环 + 20 六元环',
      hardness: '质脆易压碎',
      conductivity: '半导体/掺杂超导',
      thermal: '可升华，温度与压力有关',
      equation: '欧拉多面体定理: V − E + F = 60 − 90 + (12 + 20) = 2',
      legend: [
        { color: '#38bdf8', label: '6–6 键 (138 pm · 类双键)' },
        { color: '#94a3b8', label: '5–6 键 (145 pm · 类单键)' },
        { color: '#f59e0b', label: '12 个五元环 (引入曲率)' }
      ],
      coreConclusion: 'C₆₀ 是由 60 个碳原子构成的封闭足球状笼形分子，含 12 个五元环与 20 个六元环、90 条 C–C 键，固态时分子间以范德华力结合，属分子晶体。',
      microTheory: '五元环的存在迫使平面石墨烯发生弯曲闭合，形成曲率类 sp² 杂化，仍保留共轭电子云；两六元环共享边（6–6 键，138 pm）双键成分更高，五六元环共享边（5–6 键，145 pm）偏单键。',
      examAndApp: '易错点: C₆₀ 不是共价晶体，加热升华只克服分子间范德华力，因此升华温度远低于金刚石和石墨；每个 C₆₀ 分子含 90 条键（60×3/2=90）。应用: 有机光伏、靶向药物载体、K₃C₆₀ 超导体。'
    }
  };

  // 石墨 vs 金刚石 vs C60 2D 对比指标（归一化条形高度 + 真实数值标注）
  const CARBON_CHART_METRICS = [
    {
      label: '硬度',
      unit: '莫氏',
      items: [
        { id: 'diamond', name: '金刚石', value: 10, norm: 1.0, display: '10', color: '#38bdf8' },
        { id: 'graphite', name: '石墨', value: 1.5, norm: 0.16, display: '1.5', color: '#2dd4bf' },
        { id: 'c60', name: 'C₆₀', value: 2.0, norm: 0.22, display: '质脆', color: '#f59e0b' }
      ]
    },
    {
      label: '导电性',
      unit: '相对',
      items: [
        { id: 'diamond', name: '金刚石', value: 0, norm: 0.05, display: '绝缘', color: '#38bdf8' },
        { id: 'graphite', name: '石墨', value: 10, norm: 1.0, display: '良导', color: '#2dd4bf' },
        { id: 'c60', name: 'C₆₀', value: 3, norm: 0.30, display: '半导', color: '#f59e0b' }
      ]
    },
    {
      label: '热行为',
      unit: '°C',
      items: [
        { id: 'diamond', name: '金刚石', value: 3550, norm: 0.96, display: '3550', color: '#38bdf8' },
        { id: 'graphite', name: '石墨', value: 3652, norm: 1.0, display: '3652', color: '#2dd4bf' },
        { id: 'c60', name: 'C₆₀', value: 600, norm: 0.18, display: '600', color: '#f59e0b' }
      ]
    }
  ];

  const CO2_SIO2_INFO = {
    title: 'CO₂ vs SiO₂ · 同主族成键与晶体类型分异',
    subtitle: '分子晶体 (−78.5°C 升华) vs 共价晶体 (1723°C 熔化)',
    kv: [
      { label: 'CO₂ 晶体 / 杂化', val: '分子晶体 · sp 直线形' },
      { label: 'CO₂ 升华温度', val: '−78.5°C (弱色散力)' },
      { label: 'SiO₂ 晶体 / 杂化', val: '共价晶体 · sp³ 四面体网' },
      { label: 'SiO₂ 熔化温度', val: '1723°C (Si–O 强共价键)' }
    ],
    equation: '2×C–O (716) < C=O (799 kJ/mol)  |  2×Si–O (904) > Si=O (~640 kJ/mol)',
    legend: [
      { color: '#ef4444', label: 'O 原子' },
      { color: '#64748b', label: 'C 原子 (O=C=O 双键)' },
      { color: '#818cf8', label: 'Si 原子 (SiO₄ 共顶点网)' },
      { color: '#fde047', label: '分子间弱色散力' }
    ],
    coreConclusion: 'CO₂ 与 SiO₂ 虽化学式相似，但前者是由独立 O=C=O 小分子构成的分子晶体（−78.5°C 升华），后者是 SiO₄ 正四面体共顶点连接的三维共价晶体（1723°C 熔化）。',
    microTheory: '与 O₂ vs S₈ 完全同理: C 的 2p 轨道紧凑，能与 O 的 2p 轨道有效肩并肩形成强 π 键，C=O (799 kJ/mol) 胜过 2×C–O (716 kJ/mol)；而 Si 的原子半径大、3p 轨道弥散，3p–2p π 重叠极差，2×Si–O (904 kJ/mol) 远胜 Si=O (~640 kJ/mol)，因此 Si 倾向通过 4 条单键桥连 O 形成三维网状。',
    examAndApp: '易错点: 干冰升华不破坏 C=O 共价键；SiO₂ 晶体中不存在“SiO₂ 分子”，1 mol SiO₂ 含 4 mol Si–O 键（每个 Si 连 4 个 O，每个 O 被 2 个 Si 共用）。应用: 干冰制冷/人工降雨；石英玻璃、光导纤维、半导体氧化层。'
  };

  // 键能对比数据 (kJ/mol)
  const BOND_ENERGY_COMPARE = [
    {
      group: 'C–O 体系 → 倾向双键',
      conclusion: 'C=O 胜出 +83',
      bars: [
        { label: '2×C–O', value: 716, color: '#64748b' },
        { label: '1×C=O', value: 799, color: '#38bdf8' }
      ]
    },
    {
      group: 'Si–O 体系 → 倾向单键成网',
      conclusion: '2×Si–O 胜出 +264',
      bars: [
        { label: '2×Si–O', value: 904, color: '#818cf8' },
        { label: '1×Si=O', value: 640, color: '#475569' }
      ]
    }
  ];

  const PHOSPHORUS_INFO = {
    title: '白磷 P₄ vs 红磷 · 角张力与稳定性对比',
    subtitle: '正四面体 60° 极度张力 vs 开环聚合 ~100° 张力释放',
    kv: [
      { label: '键角对比', val: '60° (白磷) vs ~100° (红磷)' },
      { label: '着火点', val: '40°C (易自燃) vs 240°C (稳定)' },
      { label: '溶解性 (CS₂)', val: '易溶 (白磷) vs 不溶 (红磷)' },
      { label: '毒性与保存', val: '白磷有剧毒，红磷仍易燃' }
    ],
    equation: '白磷 P₄ (正四面体, 60°)  ⇄(隔绝空气加热 260°C)  红磷 (P₄)ₙ (链状聚合, ~100°)',
    legend: [
      { color: '#fde68a', label: '白磷 P₄ (正四面体)' },
      { color: '#f97316', label: '60° 极度角张力区' },
      { color: '#dc2626', label: '红磷 (P₄)ₙ 聚合链' },
      { color: '#38bdf8', label: '~100° 释放后键角' }
    ],
    coreConclusion: '白磷由 P₄ 分子构成，P–P–P 键角为 60°，角张力大。红磷有多种聚合结构，这里用约 100° 的局部链段对比。白磷易自燃且剧毒，红磷也有燃烧危险。',
    microTheory: '磷原子通常倾向采用接近 90°–107° 的 3p/sp³ 成键角度。白磷将 4 个 P 强行锁在正四面体顶点上，导致电子云重排偏离核间连线形成“弯曲键”，内能高、键易断裂；受热开环聚合为长链后，电子云恢复正碰重叠，能量显著降低。',
    examAndApp: '白磷与红磷互为同素异形体，二者的转化是化学变化。图中为结构示意，切勿自行操作。'
  };

  const PHOSPHORUS_METRICS = [
    { label: '键角', white: 60, red: 100, max: 120, wText: '60°', rText: '~100°' },
    { label: '着火点', white: 40, red: 240, max: 260, wText: '40°C', rText: '240°C' },
    { label: '相对角张力', white: 95, red: 16, max: 100, wText: '极高', rText: '很低' }
  ];

  ChemLab.CSiPData = {
    SUB_MODES,
    CARBON_ALLOTROPES,
    CARBON_CHART_METRICS,
    CO2_SIO2_INFO,
    BOND_ENERGY_COMPARE,
    PHOSPHORUS_INFO,
    PHOSPHORUS_METRICS
  };
})(window);
