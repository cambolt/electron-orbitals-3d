(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  function wavelengthToHex(nm) {
    let r = 0;
    let g = 0;
    let b = 0;
    if (nm >= 380 && nm < 440) {
      r = -(nm - 440) / (440 - 380);
      b = 1.0;
    } else if (nm >= 440 && nm < 490) {
      g = (nm - 440) / (490 - 440);
      b = 1.0;
    } else if (nm >= 490 && nm < 510) {
      g = 1.0;
      b = -(nm - 510) / (510 - 490);
    } else if (nm >= 510 && nm < 580) {
      r = (nm - 510) / (580 - 510);
      g = 1.0;
    } else if (nm >= 580 && nm < 645) {
      r = 1.0;
      g = -(nm - 645) / (645 - 580);
    } else if (nm >= 645 && nm <= 750) {
      r = 1.0;
    }

    let factor = 1.0;
    if (nm >= 380 && nm < 420) {
      factor = 0.35 + 0.65 * (nm - 380) / (420 - 380);
    } else if (nm >= 700 && nm <= 750) {
      factor = 0.35 + 0.65 * (750 - nm) / (750 - 700);
    }

    const toByte = (v) => Math.max(0, Math.min(255, Math.round(Math.pow(v * factor, 0.8) * 255)));
    const rh = toByte(r).toString(16).padStart(2, '0');
    const gh = toByte(g).toString(16).padStart(2, '0');
    const bh = toByte(b).toString(16).padStart(2, '0');
    return '#' + rh + gh + bh;
  }

  const GAS_ORDER = ['He', 'Ne', 'Ar', 'Kr', 'Xe'];

  const O2_IE1 = 1207; // kJ/mol, Bartlett 1962 类比参考线

  const GASES = {
    He: {
      symbol: 'He',
      name: '氦',
      atomicNo: 2,
      period: 1,
      config: '1s²',
      shells: [2],
      covalentRadius: 31,
      vdwRadius: 140,
      boilingC: -269,
      ie1: 2372,
      polarizability: 0.21,
      polFactor: 0.02,
      cloudRadius: 0.50,
      posX: -5.50,
      colorHex: '#fde68a',
      colorInt: 0xfde68a,
      emissiveInt: 0x92400e,
      glowLabel: '浅黄',
      glowDesc: 'He I 587.6 nm 明黄线与紫红线叠加，呈现柔和浅黄色辉光。',
      coreFeature: '最小闭壳层，极难极化，常压下至今无法固化。',
      emissionLines: [
        { nm: 388.9, rel: 0.48 },
        { nm: 447.1, rel: 0.66 },
        { nm: 471.3, rel: 0.36 },
        { nm: 492.2, rel: 0.42 },
        { nm: 501.6, rel: 0.58 },
        { nm: 587.6, rel: 1.00 },
        { nm: 667.8, rel: 0.72 },
        { nm: 706.5, rel: 0.52 }
      ],
      dischargeApp: '氦气放电常用于光谱定标光源、浅黄色指示灯及氦氖激光器辅助介质。',
      dischargeEq: 'He(1s²) + e⁻(快) → He*(1s¹2p¹) + e⁻(慢) → He + hν（特征黄光 587.6 nm）'
    },
    Ne: {
      symbol: 'Ne',
      name: '氖',
      atomicNo: 10,
      period: 2,
      config: '2s²2p⁶',
      shells: [2, 8],
      covalentRadius: 38,
      vdwRadius: 154,
      boilingC: -246,
      ie1: 2081,
      polarizability: 0.40,
      polFactor: 0.05,
      cloudRadius: 0.68,
      posX: -3.70,
      colorHex: '#ff5a36',
      colorInt: 0xff5a36,
      emissiveInt: 0x9a3412,
      glowLabel: '橙红',
      glowDesc: '585–660 nm 密集红橙发射线主导，形成穿透力极强的经典霓虹橙红光。',
      coreFeature: '典型 8 电子闭壳层，电子云紧实，极化率仍很低。',
      emissionLines: [
        { nm: 540.1, rel: 0.38 },
        { nm: 585.2, rel: 0.74 },
        { nm: 588.2, rel: 0.56 },
        { nm: 594.5, rel: 0.62 },
        { nm: 603.0, rel: 0.52 },
        { nm: 607.4, rel: 0.58 },
        { nm: 609.6, rel: 0.68 },
        { nm: 614.3, rel: 0.72 },
        { nm: 616.4, rel: 0.55 },
        { nm: 626.6, rel: 0.64 },
        { nm: 633.4, rel: 0.76 },
        { nm: 638.3, rel: 0.68 },
        { nm: 640.2, rel: 1.00 },
        { nm: 650.7, rel: 0.66 },
        { nm: 659.9, rel: 0.50 },
        { nm: 692.9, rel: 0.46 },
        { nm: 703.2, rel: 0.62 },
        { nm: 724.5, rel: 0.40 }
      ],
      dischargeApp: '经典红色霓虹招牌、雾灯指示管及高压测电笔内部小玻璃泡。',
      dischargeEq: 'Ne(2p⁶) + e⁻(快) → Ne*(2p⁵3p¹) + e⁻(慢) → Ne*(2p⁵3s¹) + hν（橙红 640.2 nm）'
    },
    Ar: {
      symbol: 'Ar',
      name: '氩',
      atomicNo: 18,
      period: 3,
      config: '3s²3p⁶',
      shells: [2, 8, 8],
      covalentRadius: 71,
      vdwRadius: 188,
      boilingC: -186,
      ie1: 1521,
      polarizability: 1.64,
      polFactor: 0.14,
      cloudRadius: 0.96,
      posX: -1.45,
      colorHex: '#818cf8',
      colorInt: 0x818cf8,
      emissiveInt: 0x3730a3,
      glowLabel: '蓝紫',
      glowDesc: '415–452 nm 紫蓝区密集强线与远红线共存，肉眼呈现柔和蓝紫色辉光。',
      coreFeature: '空气中含量最高惰性气体（约 0.93%），色散力显著高于 He/Ne。',
      emissionLines: [
        { nm: 415.9, rel: 0.78 },
        { nm: 420.1, rel: 0.86 },
        { nm: 425.9, rel: 0.66 },
        { nm: 430.0, rel: 0.60 },
        { nm: 433.4, rel: 0.56 },
        { nm: 451.1, rel: 0.62 },
        { nm: 470.2, rel: 0.34 },
        { nm: 696.5, rel: 0.94 },
        { nm: 706.7, rel: 0.88 },
        { nm: 727.3, rel: 0.64 },
        { nm: 738.4, rel: 0.76 }
      ],
      dischargeApp: '焊接保护气、白炽灯填充气，以及蓝紫/配合荧光粉的各色装饰灯管。',
      dischargeEq: 'Ar(3p⁶) + e⁻(快) → Ar*(3p⁵4p¹) + e⁻(慢) → Ar + hν（蓝紫 420.1 nm / 远红）'
    },
    Kr: {
      symbol: 'Kr',
      name: '氪',
      atomicNo: 36,
      period: 4,
      config: '4s²4p⁶',
      shells: [2, 8, 18, 8],
      covalentRadius: 88,
      vdwRadius: 202,
      boilingC: -153,
      ie1: 1351,
      polarizability: 2.48,
      polFactor: 0.24,
      cloudRadius: 1.18,
      posX: 1.30,
      colorHex: '#f1f5f9',
      colorInt: 0xf1f5f9,
      emissiveInt: 0x475569,
      glowLabel: '亮白',
      glowDesc: '蓝紫、绿（557 nm）、黄（587 nm）与红线分布均衡，视觉合成高亮度白光。',
      coreFeature: '4 层电子屏蔽明显增强，瞬时偶极易诱发，沸点跃升至 −153°C。',
      emissionLines: [
        { nm: 427.4, rel: 0.68 },
        { nm: 431.9, rel: 0.74 },
        { nm: 436.3, rel: 0.56 },
        { nm: 446.4, rel: 0.58 },
        { nm: 450.2, rel: 0.52 },
        { nm: 557.0, rel: 0.96 },
        { nm: 587.1, rel: 1.00 },
        { nm: 605.6, rel: 0.52 },
        { nm: 645.6, rel: 0.60 },
        { nm: 722.4, rel: 0.44 }
      ],
      dischargeApp: '机场跑道穿透雾霾闪光灯、高速摄影闪光管及节能中空玻璃填充气。',
      dischargeEq: 'Kr(4p⁶) + e⁻(快) → Kr*(4p⁵5p¹) + e⁻(慢) → Kr + hν（绿 557.0 / 黄 587.1 nm）'
    },
    Xe: {
      symbol: 'Xe',
      name: '氙',
      atomicNo: 54,
      period: 5,
      config: '5s²5p⁶',
      shells: [2, 8, 18, 18, 8],
      covalentRadius: 108,
      vdwRadius: 216,
      boilingC: -108,
      ie1: 1170,
      polarizability: 4.04,
      polFactor: 0.36,
      cloudRadius: 1.44,
      posX: 4.55,
      colorHex: '#38bdf8',
      colorInt: 0x38bdf8,
      emissiveInt: 0x0369a1,
      glowLabel: '天蓝',
      glowDesc: '450–492 nm 蓝青发射线密集明亮，高压下展宽为接近太阳光谱的亮蓝白光。',
      coreFeature: '第一电离能（1170 kJ/mol）甚至低于 O₂（1207 kJ/mol），可与 F₂/PtF₆ 成键。',
      emissionLines: [
        { nm: 450.1, rel: 0.62 },
        { nm: 452.5, rel: 0.58 },
        { nm: 462.4, rel: 0.78 },
        { nm: 467.1, rel: 1.00 },
        { nm: 473.4, rel: 0.66 },
        { nm: 480.7, rel: 0.68 },
        { nm: 483.0, rel: 0.60 },
        { nm: 484.4, rel: 0.54 },
        { nm: 492.3, rel: 0.64 },
        { nm: 529.2, rel: 0.42 },
        { nm: 618.2, rel: 0.46 },
        { nm: 631.8, rel: 0.44 },
        { nm: 688.2, rel: 0.50 }
      ],
      dischargeApp: '汽车 HID 氙气前照灯、IMAX 影院放映灯、航天器离子推进器工质。',
      dischargeEq: 'Xe(5p⁶) + e⁻(快) → Xe*(5p⁵6p¹) + e⁻(慢) → Xe + hν（天蓝 467.1 nm）'
    }
  };

  const FLUORIDES = {
    XeF4: {
      id: 'XeF4',
      formula: 'XeF₄',
      name: '四氟化氙',
      shape: '平面正方形',
      angle: '90°',
      bondLen: '195 pm',
      hybrid: 'sp³d²（含 2 对孤对电子，占轴向）',
      vsepr: 'AX₄E₂（八面体电子域）',
      equation: 'Xe + 2F₂ ⟶ XeF₄（400°C、0.6 MPa、Ni 容器）',
      coreConclusion: 'XeF₄ 为无色晶体，分子呈高度对称的平面正方形，所有 F–Xe–F 相邻键角均为 90°，分子本身为非极性分子。',
      microTheory: '中心 Xe 价电子数 8，与 4 个 F 形成 4 条 σ 键后剩 2 对孤对电子，构成 6 个电子域（八面体排布）。孤对-孤对斥力最大，2 对孤对分别占据最远的反式轴向（180°），逼迫 4 个 F 原子共面形成平面正方形。',
      examAndApp: '易错点：切勿误判为正四面体！判断构型必须同时计入 2 对孤对电子（VSEPR 总域数为 6）。XeF₄ 遇水迅速发生歧化与水解，是极强的氟化剂。'
    },
    XeF2: {
      id: 'XeF2',
      formula: 'XeF₂',
      name: '二氟化氙',
      shape: '直线型',
      angle: '180°',
      bondLen: '200 pm',
      hybrid: 'sp³d（含 3 对孤对电子，占赤道）',
      vsepr: 'AX₂E₃（三角双锥电子域）',
      equation: 'Xe + F₂ ⟶ XeF₂（紫外光照或高温高压，Xe 过量）',
      coreConclusion: 'XeF₂ 呈严格直线型构型，键角 180°，正负电荷中心重合，属于非极性分子，常温下为无色挥发性晶体。',
      microTheory: '中心 Xe 共有 2 条成键电子对与 3 对孤对电子，构成 5 个电子域（三角双锥）。赤道面位置只有 2 个 90° 邻位（比轴向 3 个 90° 邻位更宽松），因此 3 对肥大的孤对电子全部挤占赤道面（互呈 120°），迫使 2 个 F 处于上下轴向（180°）。',
      examAndApp: '高频考点：与 I₃⁻、ICl₂⁻ 等互为等电子体，均为 AX₂E₃ 直线型。XeF₂ 是温和且选择性好的氟化试剂，广泛用于微电子硅片无掩膜干法刻蚀。'
    }
  };

  const TEACH_TREND = {
    coreConclusion: '0 族元素（He–Xe）均具有闭壳层，单原子分子间不存在共价键与氢键；从 He 到 Xe 电子层数增多，范德华半径（140 至 216 pm）和极化率逐渐增大，色散力增强，沸点从 −269°C 单调升至 −108°C。',
    microTheory: '核外电子越多、离核越远、屏蔽越强，球对称电子云越容易在瞬间发生“歪斜”（瞬时偶极 δ⁺/δ⁻），并诱导邻近原子产生诱导偶极。这种“电子云晃动产生的静电吸引”就是伦敦色散力。',
    examAndApp: '口径辨析：教材中常用共价半径（He 31、Ne 38、Ar 71、Kr 88、Xe 108 pm）或范德华半径（He 140 至 Xe 216 pm）对比原子大小，两者均随周期增大而递增；解释沸点趋势时应使用单原子间的范德华力（色散力），而非化学键。'
  };

  const TEACH_DISCHARGE = {
    coreConclusion: '高压电场加速的自由电子撞击惰性气体原子，将价电子激发至高能级；激发态不稳定，回落低能级时放出特定能量的光子，产生特征颜色的发射明线光谱（如 Ne 经典橙红光）。',
    microTheory: '原子能级量子化，跃迁发射的光子频率严格满足 ΔE = hν = hc / λ。由于每种元素核电荷与屏蔽效应不同，其能级差指纹独一无二，因此光谱中只出现分离的明线而非连续彩虹。',
    examAndApp: '易错点：霓虹灯发光是原子物理跃迁（物理变化），并未生成新化合物，也不同于烟花中的金属离子焰色反应燃烧；注意灯管名称“霓虹”源自 Neon（氖）的音译。'
  };

  const BRIDGE_CONFIG = {
    label: '类比对比：Cl₂ vs Br₂ 电子云极化率差异',
    topic: 'elements',
    options: { family: 'ClBr', speciesId: 'Cl2_Br2' }
  };

  ChemLab.NobleGasData = {
    GAS_ORDER,
    GASES,
    O2_IE1,
    FLUORIDES,
    TEACH_TREND,
    TEACH_DISCHARGE,
    BRIDGE_CONFIG,
    wavelengthToHex
  };
})(window);
