(function (global) {
  'use strict';

  const OrbitalLab = (global.OrbitalLab = global.OrbitalLab || {});
  const SQRT_PI = Math.sqrt(Math.PI);

  const factorialCache = [1, 1];
  function factorial(n) {
    if (n < 0) return 1;
    if (factorialCache[n] !== undefined) return factorialCache[n];
    let val = factorialCache[factorialCache.length - 1];
    for (let i = factorialCache.length; i <= n; i++) {
      val *= i;
      factorialCache[i] = val;
    }
    return val;
  }

  /**
   * 广义拉盖尔多项式 L_k^alpha(x)
   */
  function assocLaguerre(k, alpha, x) {
    if (k <= 0) return 1;
    let lPrev = 1;
    let lCurr = 1 + alpha - x;
    if (k === 1) return lCurr;
    for (let j = 1; j < k; j++) {
      const lNext = ((2 * j + 1 + alpha - x) * lCurr - (j + alpha) * lPrev) / (j + 1);
      lPrev = lCurr;
      lCurr = lNext;
    }
    return lCurr;
  }

  /**
   * 氢原子归一化径向波函数 R_{n,l}(r) (a_0 = 1)
   */
  function radialWavefunction(n, l, r) {
    const rho = (2 * r) / n;
    const norm = Math.sqrt(
      Math.pow(2 / n, 3) * (factorial(n - l - 1) / (2 * n * factorial(n + l)))
    );
    return norm * Math.exp(-rho * 0.5) * Math.pow(rho, l) * assocLaguerre(n - l - 1, 2 * l + 1, rho);
  }

  /**
   * 径向概率密度 P(r) = r^2 |R_{n,l}(r)|^2
   */
  function radialProbability(n, l, r) {
    const R = radialWavefunction(n, l, r);
    return r * r * R * R;
  }

  /**
   * 获取自适应空间绘制半径（单位: 玻尔半径 a_0）
   */
  function getBoxRadius(n, l) {
    return 2.1 * n * n + 4.2 + 0.6 * (n - l);
  }

  /**
   * 精确数值求根，找出全部 n - l - 1 个径向节面半径
   */
  function findRadialNodes(n, l) {
    const expected = n - l - 1;
    if (expected <= 0) return [];
    const rMax = getBoxRadius(n, l) * 1.15;
    const steps = 1200;
    const dr = rMax / steps;
    const nodes = [];
    let prevR = 0.05;
    let prevV = radialWavefunction(n, l, prevR);

    for (let i = 1; i <= steps; i++) {
      const r = 0.05 + i * dr;
      const v = radialWavefunction(n, l, r);
      if (prevV === 0) {
        nodes.push(prevR);
      } else if ((prevV > 0 && v < 0) || (prevV < 0 && v > 0)) {
        // 二分法精修
        let a = prevR;
        let b = r;
        let fa = prevV;
        for (let iter = 0; iter < 36; iter++) {
          const mid = 0.5 * (a + b);
          const fm = radialWavefunction(n, l, mid);
          if (Math.abs(fm) < 1e-12) {
            a = b = mid;
            break;
          }
          if ((fa > 0 && fm > 0) || (fa < 0 && fm < 0)) {
            a = mid;
            fa = fm;
          } else {
            b = mid;
          }
        }
        nodes.push(0.5 * (a + b));
        if (nodes.length === expected) break;
      }
      prevR = r;
      prevV = v;
    }
    return nodes;
  }

  /**
   * 全部 16 条标准实球谐基函数定义 (s, p, d, f)
   */
  const ORBITAL_BASIS = {
    0: [
      { key: 's', label: 's', subLabel: 'm = 0', formula: '1 / (2√π)', angularNodes: [] }
    ],
    1: [
      { key: 'pz', label: 'pz', subLabel: 'm = 0', formula: '√(3/4π) · z/r', angularNodes: [{ type: 'plane', normal: [0, 0, 1] }] },
      { key: 'px', label: 'px', subLabel: 'm = ±1 的组合', formula: '√(3/4π) · x/r', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }] },
      { key: 'py', label: 'py', subLabel: 'm = ±1 的组合', formula: '√(3/4π) · y/r', angularNodes: [{ type: 'plane', normal: [0, 1, 0] }] }
    ],
    2: [
      { key: 'dz2', label: 'dz²', subLabel: 'm = 0', formula: '√(5/16π) · (3z² - r²)/r²', angularNodes: [{ type: 'cone', axis: [0, 0, 1], halfAngle: Math.acos(1 / Math.sqrt(3)) }] },
      { key: 'dxz', label: 'dxz', subLabel: 'm = ±1 的组合', formula: '√(15/4π) · xz/r²', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }, { type: 'plane', normal: [0, 0, 1] }] },
      { key: 'dyz', label: 'dyz', subLabel: 'm = ±1 的组合', formula: '√(15/4π) · yz/r²', angularNodes: [{ type: 'plane', normal: [0, 1, 0] }, { type: 'plane', normal: [0, 0, 1] }] },
      { key: 'dx2y2', label: 'dx²-y²', subLabel: 'm = ±2 的组合', formula: '√(15/16π) · (x² - y²)/r²', angularNodes: [{ type: 'plane', normal: [1, -1, 0] }, { type: 'plane', normal: [1, 1, 0] }] },
      { key: 'dxy', label: 'dxy', subLabel: 'm = ±2 的组合', formula: '√(15/4π) · xy/r²', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }, { type: 'plane', normal: [0, 1, 0] }] }
    ],
    3: [
      { key: 'fz3', label: 'fz³', subLabel: 'm = 0', formula: '√(7/16π) · z(5z² - 3r²)/r³', angularNodes: [{ type: 'plane', normal: [0, 0, 1] }, { type: 'cone', axis: [0, 0, 1], halfAngle: Math.acos(Math.sqrt(3 / 5)) }] },
      { key: 'fxz2', label: 'fxz²', subLabel: 'm = ±1 的组合', formula: '√(21/32π) · x(5z² - r²)/r³', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }, { type: 'cone', axis: [0, 0, 1], halfAngle: Math.acos(1 / Math.sqrt(5)) }] },
      { key: 'fyz2', label: 'fyz²', subLabel: 'm = ±1 的组合', formula: '√(21/32π) · y(5z² - r²)/r³', angularNodes: [{ type: 'plane', normal: [0, 1, 0] }, { type: 'cone', axis: [0, 0, 1], halfAngle: Math.acos(1 / Math.sqrt(5)) }] },
      { key: 'fz_x2y2', label: 'fz(x²-y²)', subLabel: 'm = ±2 的组合', formula: '√(105/16π) · z(x² - y²)/r³', angularNodes: [{ type: 'plane', normal: [0, 0, 1] }, { type: 'plane', normal: [1, -1, 0] }, { type: 'plane', normal: [1, 1, 0] }] },
      { key: 'fxyz', label: 'fxyz', subLabel: 'm = ±2 的组合', formula: '√(105/4π) · xyz/r³', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }, { type: 'plane', normal: [0, 1, 0] }, { type: 'plane', normal: [0, 0, 1] }] },
      { key: 'fx_x2_3y2', label: 'fx(x²-3y²)', subLabel: 'm = ±3 的组合', formula: '√(35/32π) · x(x² - 3y²)/r³', angularNodes: [{ type: 'plane', normal: [1, 0, 0] }, { type: 'plane', normal: [1, Math.sqrt(3), 0] }, { type: 'plane', normal: [1, -Math.sqrt(3), 0] }] },
      { key: 'fy_3x2_y2', label: 'fy(3x²-y²)', subLabel: 'm = ±3 的组合', formula: '√(35/32π) · y(3x² - y²)/r³', angularNodes: [{ type: 'plane', normal: [0, 1, 0] }, { type: 'plane', normal: [Math.sqrt(3), 1, 0] }, { type: 'plane', normal: [Math.sqrt(3), -1, 0] }] }
    ]
  };

  // 预计算球谐归一化常数
  const C_S = 0.5 / SQRT_PI;
  const C_P = 0.5 * Math.sqrt(3 / Math.PI);
  const C_DZ2 = 0.25 * Math.sqrt(5 / Math.PI);
  const C_DXY = 0.5 * Math.sqrt(15 / Math.PI);
  const C_DX2Y2 = 0.25 * Math.sqrt(15 / Math.PI);
  const C_FZ3 = 0.25 * Math.sqrt(7 / Math.PI);
  const C_FXZ2 = 0.25 * Math.sqrt(21 / (2 * Math.PI));
  const C_FZ_X2Y2 = 0.25 * Math.sqrt(105 / Math.PI);
  const C_FXYZ = 0.5 * Math.sqrt(105 / Math.PI);
  const C_F3 = 0.25 * Math.sqrt(35 / (2 * Math.PI));

  /**
   * 实球谐函数 Y_{l,key}(x, y, z)
   * 输入为化学坐标 (x, y, z)，z 轴竖直朝上
   */
  function realSphericalHarmonic(key, x, y, z) {
    const r2 = x * x + y * y + z * z;
    if (r2 < 1e-18) {
      return key === 's' ? C_S : 0;
    }
    const r = Math.sqrt(r2);
    const invR = 1 / r;
    const ux = x * invR;
    const uy = y * invR;
    const uz = z * invR;

    switch (key) {
      case 's': return C_S;
      case 'pz': return C_P * uz;
      case 'px': return C_P * ux;
      case 'py': return C_P * uy;
      case 'dz2': return C_DZ2 * (3 * uz * uz - 1);
      case 'dxz': return C_DXY * ux * uz;
      case 'dyz': return C_DXY * uy * uz;
      case 'dx2y2': return C_DX2Y2 * (ux * ux - uy * uy);
      case 'dxy': return C_DXY * ux * uy;
      case 'fz3': return C_FZ3 * uz * (5 * uz * uz - 3);
      case 'fxz2': return C_FXZ2 * ux * (5 * uz * uz - 1);
      case 'fyz2': return C_FXZ2 * uy * (5 * uz * uz - 1);
      case 'fz_x2y2': return C_FZ_X2Y2 * uz * (ux * ux - uy * uy);
      case 'fxyz': return C_FXYZ * ux * uy * uz;
      case 'fx_x2_3y2': return C_F3 * ux * (ux * ux - 3 * uy * uy);
      case 'fy_3x2_y2': return C_F3 * uy * (3 * ux * ux - uy * uy);
      default: return C_S;
    }
  }

  /**
   * 完整氢原子波函数 psi_{n,l,key}(x, y, z)
   */
  function evaluateAtomicOrbital(n, l, key, x, y, z) {
    const r = Math.sqrt(x * x + y * y + z * z);
    return radialWavefunction(n, l, r) * realSphericalHarmonic(key, x, y, z);
  }

  /**
   * 化学坐标 (x, y, z) 与 Three.js 右手坐标 (tx, ty, tz) 互转
   * 化学 z 轴竖直朝上 -> Three.js +Y 轴朝上
   */
  function chemToThree(x, y, z) {
    return [x, z, -y];
  }

  function threeToChem(tx, ty, tz) {
    return [tx, -tz, ty];
  }

  function normalize3(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  /**
   * 全部 5 种经典杂化轨道的严格酉变换矩阵与几何信息
   */
  const S2 = 1 / Math.sqrt(2);
  const S3 = 1 / Math.sqrt(3);
  const S6 = 1 / Math.sqrt(6);
  const S12 = 1 / Math.sqrt(12);

  const HYBRID_DEFS = {
    sp: {
      id: 'sp',
      label: 'sp',
      title: 'sp 直线型杂化',
      geometryName: '直线型',
      angleLabel: '180°',
      sPercent: '50%',
      pPercent: '50%',
      dPercent: '0%',
      examples: 'C₂H₂（乙炔）、BeCl₂、CO₂',
      basis: ['s', 'px'],
      unhybridized: ['py', 'pz'],
      matrix: [
        [S2, S2],
        [S2, -S2]
      ],
      directions: [
        normalize3([1, 0, 0]),
        normalize3([-1, 0, 0])
      ],
      anglePairs: [[0, 1, '180°']],
      lobeColors: [0x38bdf8, 0x2dd4bf],
      energyLevels: {
        ground: [
          { label: '2s', e: 0.22, eText: '低', spin: 2 },
          { label: '2p', e: 0.68, eText: '高', spin: [1, 1, 0] }
        ],
        excited: [
          { label: '2s', e: 0.22, spin: 1 },
          { label: '2p', e: 0.68, spin: [1, 1, 1] }
        ],
        hybrid: [
          { label: 'sp (2)', e: 0.40, count: 2, spin: [1, 1] },
          { label: '未杂化 2p (2)', e: 0.76, count: 2, spin: [1, 1], unhybrid: true }
        ]
      }
    },
    sp2: {
      id: 'sp2',
      label: 'sp²',
      title: 'sp² 平面三角形杂化',
      geometryName: '平面三角形',
      angleLabel: '120°',
      sPercent: '33.3%',
      pPercent: '66.7%',
      dPercent: '0%',
      examples: 'C₆H₆（苯环）、C₂H₄（乙烯）、BF₃',
      basis: ['s', 'px', 'py'],
      unhybridized: ['pz'],
      matrix: [
        [S3, Math.sqrt(2 / 3), 0],
        [S3, -S6, S2],
        [S3, -S6, -S2]
      ],
      directions: [
        normalize3([1, 0, 0]),
        normalize3([-0.5, Math.sqrt(3) / 2, 0]),
        normalize3([-0.5, -Math.sqrt(3) / 2, 0])
      ],
      anglePairs: [[0, 1, '120°'], [1, 2, '120°']],
      lobeColors: [0x38bdf8, 0x2dd4bf, 0x818cf8],
      energyLevels: {
        ground: [
          { label: '2s', e: 0.22, spin: 2 },
          { label: '2p', e: 0.68, spin: [1, 1, 0] }
        ],
        excited: [
          { label: '2s', e: 0.22, spin: 1 },
          { label: '2p', e: 0.68, spin: [1, 1, 1] }
        ],
        hybrid: [
          { label: 'sp² (3)', e: 0.44, count: 3, spin: [1, 1, 1] },
          { label: '未杂化 2pz', e: 0.78, count: 1, spin: [1], unhybrid: true }
        ]
      }
    },
    sp3: {
      id: 'sp3',
      label: 'sp³',
      title: 'sp³ 正四面体型杂化',
      geometryName: '正四面体型',
      angleLabel: '109.5°',
      sPercent: '25%',
      pPercent: '75%',
      dPercent: '0%',
      examples: 'CH₄（甲烷）、CCl₄、NH₃（107°）、H₂O（104.5°）',
      basis: ['s', 'px', 'py', 'pz'],
      unhybridized: [],
      matrix: [
        [0.5, 0.5, 0.5, 0.5],
        [0.5, 0.5, -0.5, -0.5],
        [0.5, -0.5, 0.5, -0.5],
        [0.5, -0.5, -0.5, 0.5]
      ],
      directions: [
        normalize3([1, 1, 1]),
        normalize3([1, -1, -1]),
        normalize3([-1, 1, -1]),
        normalize3([-1, -1, 1])
      ],
      anglePairs: [[0, 1, '109.5°']],
      lobeColors: [0x38bdf8, 0x2dd4bf, 0x818cf8, 0x34d399],
      energyLevels: {
        ground: [
          { label: '2s', e: 0.22, spin: 2 },
          { label: '2p', e: 0.68, spin: [1, 1, 0] }
        ],
        excited: [
          { label: '2s', e: 0.22, spin: 1 },
          { label: '2p', e: 0.68, spin: [1, 1, 1] }
        ],
        hybrid: [
          { label: 'sp³ (4)', e: 0.565, count: 4, spin: [1, 1, 1, 1] }
        ]
      }
    },
    sp3d: {
      id: 'sp3d',
      label: 'sp³d',
      title: '三角双锥 · 传统 sp³d 示意',
      geometryName: '三角双锥',
      angleLabel: '120° / 90° / 180°',
      sPercent: '20%',
      pPercent: '60%',
      dPercent: '20%',
      examples: 'PCl₅、SF₄（翘翘板）、ClF₃（T 型）',
      basis: ['s', 'px', 'py', 'pz', 'dz2'],
      unhybridized: [],
      matrix: [
        [S3, Math.sqrt(2 / 3), 0, 0, 0],
        [S3, -S6, S2, 0, 0],
        [S3, -S6, -S2, 0, 0],
        [0, 0, 0, S2, S2],
        [0, 0, 0, -S2, S2]
      ],
      directions: [
        normalize3([1, 0, 0]),
        normalize3([-0.5, Math.sqrt(3) / 2, 0]),
        normalize3([-0.5, -Math.sqrt(3) / 2, 0]),
        normalize3([0, 0, 1]),
        normalize3([0, 0, -1])
      ],
      anglePairs: [[0, 1, '120°'], [0, 3, '90°']],
      lobeColors: [0x38bdf8, 0x2dd4bf, 0x818cf8, 0xf59e0b, 0xfb923c],
      energyLevels: {
        ground: [
          { label: '3s', e: 0.16, spin: 2 },
          { label: '3p', e: 0.48, spin: [1, 1, 1] },
          { label: '3d', e: 0.84, spin: [0, 0, 0, 0, 0] }
        ],
        excited: [
          { label: '3s', e: 0.16, spin: 1 },
          { label: '3p', e: 0.48, spin: [1, 1, 1] },
          { label: '3d', e: 0.84, spin: [1, 0, 0, 0, 0] }
        ],
        hybrid: [
          { label: 'sp³d (5)', e: 0.488, count: 5, spin: [1, 1, 1, 1, 1] },
          { label: '空 3d (4)', e: 0.84, count: 4, spin: [0, 0, 0, 0], unhybrid: true }
        ]
      }
    },
    sp3d2: {
      id: 'sp3d2',
      label: 'sp³d²',
      title: '正八面体 · 传统 sp³d² 示意',
      geometryName: '正八面体型',
      angleLabel: '90° / 180°',
      sPercent: '16.7%',
      pPercent: '50%',
      dPercent: '33.3%',
      examples: 'SF₆、PF₆⁻、BrF₅（四方锥）',
      basis: ['s', 'px', 'py', 'pz', 'dz2', 'dx2y2'],
      unhybridized: [],
      matrix: [
        [S6, S2, 0, 0, -S12, 0.5],
        [S6, -S2, 0, 0, -S12, 0.5],
        [S6, 0, S2, 0, -S12, -0.5],
        [S6, 0, -S2, 0, -S12, -0.5],
        [S6, 0, 0, S2, S3, 0],
        [S6, 0, 0, -S2, S3, 0]
      ],
      directions: [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ],
      anglePairs: [[0, 4, '90°'], [0, 2, '90°']],
      lobeColors: [0x38bdf8, 0x38bdf8, 0x2dd4bf, 0x2dd4bf, 0x818cf8, 0x818cf8],
      energyLevels: {
        ground: [
          { label: '3s', e: 0.14, spin: 2 },
          { label: '3p', e: 0.44, spin: [2, 1, 1] },
          { label: '3d', e: 0.84, spin: [0, 0, 0, 0, 0] }
        ],
        excited: [
          { label: '3s', e: 0.14, spin: 1 },
          { label: '3p', e: 0.44, spin: [1, 1, 1] },
          { label: '3d', e: 0.84, spin: [1, 1, 0, 0, 0] }
        ],
        hybrid: [
          { label: 'sp³d² (6)', e: 0.523, count: 6, spin: [1, 1, 1, 1, 1, 1] },
          { label: '空 3d (3)', e: 0.84, count: 3, spin: [0, 0, 0], unhybrid: true }
        ]
      }
    }
  };

  /**
   * 连续演化计算杂化轨道角向波函数
   * morphT = 0: 纯原始原子基轨道 (s, px, py, pz, dz2...)
   * morphT = 1: 严格正交等价杂化轨道
   */
  function evaluateHybridAngular(type, lobeIndex, morphT, dx, dy, dz) {
    const def = HYBRID_DEFS[type];
    if (!def) return 0;
    const t = Math.max(0, Math.min(1, morphT));
    // 使用平滑插值曲线使视觉演化自然流畅
    const ease = t * t * (3 - 2 * t);
    const coeffs = def.matrix[lobeIndex];
    const basis = def.basis;

    let pureVal = realSphericalHarmonic(basis[lobeIndex], dx, dy, dz);
    let hybVal = 0;
    for (let i = 0; i < basis.length; i++) {
      if (coeffs[i] !== 0) {
        hybVal += coeffs[i] * realSphericalHarmonic(basis[i], dx, dy, dz);
      }
    }
    return (1 - ease) * pureVal + ease * hybVal;
  }

  /**
   * 苯环 C6H6 几何参数与休克尔 π 分子轨道定义
   * 碳环半径 1.85（视觉比例），标注真实 C-C 键长 1.39 Å
   */
  const BENZENE_RING_RADIUS = 1.85;
  const BENZENE_H_RADIUS = 3.12;
  const BENZENE_CARBONS = [];
  const BENZENE_HYDROGENS = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    BENZENE_CARBONS.push([
      BENZENE_RING_RADIUS * Math.cos(angle),
      BENZENE_RING_RADIUS * Math.sin(angle),
      0
    ]);
    BENZENE_HYDROGENS.push([
      BENZENE_H_RADIUS * Math.cos(angle),
      BENZENE_H_RADIUS * Math.sin(angle),
      0
    ]);
  }

  const HUCKEL_MOS = [
    {
      index: 0,
      key: 'psi1',
      label: 'ψ₁',
      name: 'ψ₁ 成键轨道（无垂直节面）',
      energy: 'α + 2β',
      energyRel: -2,
      electrons: 2,
      kind: '成键 (Bonding)',
      nodalPlanes: 0,
      coeffs: [S6, S6, S6, S6, S6, S6],
      desc: '6 个 2pz 原子轨道同相重叠，形成上下完全贯通的环形电子云，能量最低，贡献最强的芳香稳定化。'
    },
    {
      index: 1,
      key: 'psi2',
      label: 'ψ₂',
      name: 'ψ₂ 简并成键轨道 (HOMO)',
      energy: 'α + β',
      energyRel: -1,
      electrons: 2,
      kind: '成键 (Bonding · 简并)',
      nodalPlanes: 1,
      coeffs: [0, 0.5, 0.5, 0, -0.5, -0.5],
      desc: '存在 1 个穿过 C1、C4 的垂直节面，节面两侧相位相反，上下各有两个月牙形离域区，与 ψ₃ 能量简并。'
    },
    {
      index: 2,
      key: 'psi3',
      label: 'ψ₃',
      name: 'ψ₃ 简并成键轨道 (HOMO)',
      energy: 'α + β',
      energyRel: -1,
      electrons: 2,
      kind: '成键 (Bonding · 简并)',
      nodalPlanes: 1,
      coeffs: [2 * S12, S12, -S12, -2 * S12, -S12, S12],
      desc: '垂直节面穿过 C2–C3 与 C5–C6 键中点，与 ψ₂ 相互正交且能量相等，共同容纳 4 个 π 电子。'
    },
    {
      index: 3,
      key: 'psi4',
      label: 'ψ₄*',
      name: 'ψ₄* 简并反键轨道 (LUMO)',
      energy: 'α − β',
      energyRel: 1,
      electrons: 0,
      kind: '反键 (Antibonding · 简并)',
      nodalPlanes: 2,
      coeffs: [0, 0.5, -0.5, 0, 0.5, -0.5],
      desc: '具有 2 个正交垂直节面，相邻碳原子间大部分为反相排斥，基态时无电子占据。'
    },
    {
      index: 4,
      key: 'psi5',
      label: 'ψ₅*',
      name: 'ψ₅* 简并反键轨道 (LUMO)',
      energy: 'α − β',
      energyRel: 1,
      electrons: 0,
      kind: '反键 (Antibonding · 简并)',
      nodalPlanes: 2,
      coeffs: [2 * S12, -S12, -S12, 2 * S12, -S12, -S12],
      desc: '具有 2 个垂直节面，与 ψ₄* 能量简并，紫外吸收时电子可由 HOMO 跃迁至此。'
    },
    {
      index: 5,
      key: 'psi6',
      label: 'ψ₆*',
      name: 'ψ₆* 最高反键轨道',
      energy: 'α − 2β',
      energyRel: 2,
      electrons: 0,
      kind: '反键 (Antibonding)',
      nodalPlanes: 3,
      coeffs: [S6, -S6, S6, -S6, S6, -S6],
      desc: '相邻碳原子 2pz 相位全部交替反转，出现 3 个垂直节面，能量最高、完全不稳定。'
    }
  ];

  // 用于苯环分子轨道的缩放 Slater 2pz 轨道（视觉清晰度优化，Z_eff 适中使相邻瓣自然交叠）
  const BENZENE_ZETA = 1.62;
  function slater2pz(dx, dy, dz) {
    const r = Math.hypot(dx, dy, dz);
    return dz * Math.exp(-BENZENE_ZETA * r);
  }

  /**
   * 苯环单个休克尔 π 分子轨道波函数 Ψ_k(x, y, z)
   */
  function evaluateBenzenePiMO(moIndex, x, y, z) {
    const mo = HUCKEL_MOS[moIndex];
    if (!mo) return 0;
    const c = mo.coeffs;
    let sum = 0;
    for (let j = 0; j < 6; j++) {
      if (c[j] === 0) continue;
      const cj = BENZENE_CARBONS[j];
      sum += c[j] * slater2pz(x - cj[0], y - cj[1], z - cj[2]);
    }
    return sum;
  }

  /**
   * 苯环基态占据态（ψ1, ψ2, ψ3 共 6 个 π 电子）总概率密度 rho_pi(x, y, z)
   * 结果严格具备 D6h 六重对称性，自然呈现上下连续双环形 π 电子云！
   */
  function evaluateBenzeneTotalPiDensity(x, y, z) {
    const p1 = evaluateBenzenePiMO(0, x, y, z);
    const p2 = evaluateBenzenePiMO(1, x, y, z);
    const p3 = evaluateBenzenePiMO(2, x, y, z);
    return 2 * (p1 * p1 + p2 * p2 + p3 * p3);
  }

  OrbitalLab.Math = {
    factorial,
    assocLaguerre,
    radialWavefunction,
    radialProbability,
    getBoxRadius,
    findRadialNodes,
    ORBITAL_BASIS,
    realSphericalHarmonic,
    evaluateAtomicOrbital,
    chemToThree,
    threeToChem,
    normalize3,
    HYBRID_DEFS,
    evaluateHybridAngular,
    BENZENE_RING_RADIUS,
    BENZENE_H_RADIUS,
    BENZENE_CARBONS,
    BENZENE_HYDROGENS,
    HUCKEL_MOS,
    slater2pz,
    evaluateBenzenePiMO,
    evaluateBenzeneTotalPiDensity
  };
})(window);
