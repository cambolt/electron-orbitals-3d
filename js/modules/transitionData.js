(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpHex(hexA, hexB, t) {
    const k = clamp01(t);
    const rA = (hexA >> 16) & 255;
    const gA = (hexA >> 8) & 255;
    const bA = hexA & 255;
    const rB = (hexB >> 16) & 255;
    const gB = (hexB >> 8) & 255;
    const bB = hexB & 255;
    const r = Math.round(lerp(rA, rB, k));
    const g = Math.round(lerp(gA, gB, k));
    const b = Math.round(lerp(bA, bB, k));
    return (r << 16) | (g << 8) | b;
  }

  function hexToCss(hex) {
    return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
  }

  const ELEMENT_STYLE = {
    Fe: { color: 0x94a3b8, emissive: 0x1e293b, radius: 0.36 },
    Fe2: { color: 0x86efac, emissive: 0x166534, radius: 0.21 },
    Fe3: { color: 0xf59e0b, emissive: 0x78350f, radius: 0.20 },
    SCN: { color: 0xdc2626, emissive: 0x7f1d1d, radius: 0.13 },
    Cu: { color: 0x38bdf8, emissive: 0x0c4a6e, radius: 0.54 },
    O: { color: 0xef4444, emissive: 0x7f1d1d, radius: 0.30 },
    N: { color: 0x3b82f6, emissive: 0x1e3a8a, radius: 0.32 },
    H: { color: 0xe2e8f0, emissive: 0x475569, radius: 0.18 }
  };

  const IRON = {
    title: 'Fe²⁺ / Fe³⁺ 变价与 KSCN 检验',
    subtitle: '氧化还原调控 3d 电子排布 · 血红色络合物显色机制',
    colors: {
      fe2: 0x86efac,
      fe3: 0xf59e0b,
      scnStart: 0xdc2626,
      scnDeep: 0x991b1b,
      cl2Tint: 0xa3e635,
      fePowder: 0x64748b
    },
    orbitalNames: ['dxy', 'dxz', 'dyz', 'dx²−y²', 'dz²'],
    species: {
      fe2: {
        label: 'Fe²⁺',
        config: '[Ar] 3d⁶',
        paired: 1,
        unpaired: 4,
        slots: [2, 1, 1, 1, 1],
        colorName: '浅绿色',
        stability: '易被强氧化剂氧化'
      },
      fe3: {
        label: 'Fe³⁺',
        config: '[Ar] 3d⁵',
        paired: 0,
        unpaired: 5,
        slots: [1, 1, 1, 1, 1],
        colorName: '黄色 / 棕黄色',
        stability: '高自旋 3d⁵，半充满'
      }
    },
    equations: {
      oxidize: '2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻',
      reduce: '2Fe³⁺ + Fe = 3Fe²⁺',
      scnRed: 'Fe³⁺ + SCN⁻ ⇌ [Fe(SCN)]²⁺（血红色）',
      scnNone: 'Fe²⁺ + SCN⁻ → 无明显血红现象（核心考点！）'
    },
    getStatus(redoxT, hasSCN) {
      const t = clamp01(redoxT);
      const fe2Pct = Math.round((1 - t) * 100);
      const fe3Pct = 100 - fe2Pct;
      const baseLiquid = lerpHex(this.colors.fe2, this.colors.fe3, t);

      let liquidHex = baseLiquid;
      let liquidOpacity = lerp(0.28, 0.34, t);
      let statusLabel = t < 0.15 ? '浅绿色（以 Fe²⁺ 为主）' : (t > 0.85 ? '棕黄色（以 Fe³⁺ 为主）' : '黄绿过渡（Fe²⁺ / Fe³⁺ 共存）');
      let appearanceShort = t < 0.15 ? '浅绿' : (t > 0.85 ? '黄色' : '黄绿');
      let isNoScnReaction = false;
      let isBloodRed = false;
      let scnIntensity = 0;

      if (hasSCN) {
        if (t <= 0.05) {
          liquidHex = this.colors.fe2;
          liquidOpacity = 0.28;
          statusLabel = '无明显血红现象（核心考点！）';
          appearanceShort = '浅绿 · 无血红';
          isNoScnReaction = true;
        } else {
          scnIntensity = clamp01((t - 0.05) / 0.95);
          const redTone = lerpHex(this.colors.scnStart, this.colors.scnDeep, scnIntensity);
          liquidHex = lerpHex(baseLiquid, redTone, Math.min(1, 0.28 + scnIntensity * 0.72));
          liquidOpacity = lerp(0.34, 0.56, scnIntensity);
          statusLabel = '[Fe(SCN)]²⁺ 显血红';
          appearanceShort = scnIntensity > 0.65 ? '深血红' : '浅血红';
          isBloodRed = true;
        }
      }

      let equation = this.equations.oxidize;
      if (hasSCN) {
        equation = isNoScnReaction ? this.equations.scnNone : this.equations.scnRed;
      } else if (t < 0.2) {
        equation = this.equations.reduce;
      }

      const swatchCss = hexToCss(liquidHex);
      const swatchColor = isBloodRed
        ? '#ef4444'
        : (t > 0.65 ? '#f59e0b' : '#86efac');

      return {
        redoxT: t,
        fe2Pct,
        fe3Pct,
        liquidHex,
        liquidCss: swatchCss,
        liquidOpacity,
        statusLabel,
        appearanceShort,
        swatchColor,
        isNoScnReaction,
        isBloodRed,
        scnIntensity,
        equation
      };
    }
  };

  const COPPER = {
    title: 'Cu²⁺ 水合离子与铜氨配合物',
    subtitle: 'Jahn-Teller 拉长正八面体 · d 轨道晶体场分裂与补色显色',
    colors: {
      aquaHalo: 0x38bdf8,
      ammineHalo: 0x1d4ed8,
      precip: 0x7dd3fc,
      cuAqua: 0x38bdf8,
      cuAmmine: 0x1e40af,
      bondAqua: 0x7dd3fc,
      bondAmmine: 0x60a5fa,
      bondAxial: 0x94a3b8
    },
    geometry: {
      eqBondLen: 1.95,
      axBondLen: 2.55,
      eqDirs: [
        [1, 0, 0],
        [0, 0, 1],
        [-1, 0, 0],
        [0, 0, -1]
      ],
      axDirs: [
        [0, 1, 0],
        [0, -1, 0]
      ],
      // 赤道面 4 个 H2O 依次被 NH3 置换的触发阈值
      replaceThresholds: [0.14, 0.36, 0.60, 0.80]
    },
    field: {
      aqua: {
        name: '[Cu(H₂O)₆]²⁺',
        delta0Cm: 12500,
        absorbColor: 0x94a3b8,
        transmitColor: 0x38bdf8,
        absorbLabel: '近红外',
        transmitLabel: '天蓝色'
      },
      ammine: {
        name: '[Cu(NH₃)₄(H₂O)₂]²⁺',
        shortName: '[Cu(NH₃)₄]²⁺',
        delta0Cm: 16667,
        absorbColor: 0xfb923c,
        transmitColor: 0x1d4ed8,
        absorbLabel: '橙光',
        transmitLabel: '深钴蓝'
      }
    },
    equations: {
      aqua: '[Cu(H₂O)₆]²⁺（天蓝 · 弱场配体 H₂O）',
      precip: 'Cu²⁺ + 2NH₃·H₂O = Cu(OH)₂↓ + 2NH₄⁺（浅蓝絮状沉淀）',
      dissolve: 'Cu(OH)₂ + 4NH₃·H₂O = [Cu(NH₃)₄]²⁺ + 2OH⁻ + 4H₂O'
    },
    getStatus(ligandT) {
      const t = clamp01(ligandT);
      const replaced = this.geometry.replaceThresholds.filter((th) => t >= th + 0.08).length;
      const inPrecipZone = t >= 0.25 && t <= 0.55;
      // 沉淀强度在 0.40 处达峰值，区间 [0.25, 0.55] 外为 0
      const precipAlpha = inPrecipZone
        ? Math.sin(((t - 0.25) / 0.30) * Math.PI)
        : 0;

      const delta0Cm = Math.round(lerp(this.field.aqua.delta0Cm, this.field.ammine.delta0Cm, t));
      // One idealized transition. Wavenumber in cm⁻¹, vacuum wavelength in nm.
      const delta0Kj = Math.round(delta0Cm * 0.01196265656);
      const absorbNm = Math.round(1e7 / delta0Cm);

      const haloHex = lerpHex(this.colors.aquaHalo, this.colors.ammineHalo, t);
      const absorbHex = absorbNm >= 780 ? this.field.aqua.absorbColor :
        absorbNm >= 620 ? 0xf87171 : this.field.ammine.absorbColor;
      const transmitHex = lerpHex(this.field.aqua.transmitColor, this.field.ammine.transmitColor, t);

      let stageLabel = '天蓝水合离子 [Cu(H₂O)₆]²⁺';
      let formula = '[Cu(H₂O)₆]²⁺';
      let equation = this.equations.aqua;

      if (inPrecipZone) {
        stageLabel = '少量氨水：浅蓝絮状 Cu(OH)₂↓ 沉淀';
        formula = 'Cu(OH)₂↓ + 过渡配离子';
        equation = this.equations.precip;
      } else if (t > 0.55 && t < 0.90) {
        stageLabel = '沉淀溶解：NH₃ 逐步取代赤道 H₂O';
        formula = replaced ? `[Cu(NH₃)${toSub(replaced)}(H₂O)${toSub(6 - replaced)}]²⁺` : this.field.aqua.name;
        equation = this.equations.dissolve;
      } else if (t >= 0.90) {
        stageLabel = '深钴蓝铜氨配合物 [Cu(NH₃)₄]²⁺';
        formula = '[Cu(NH₃)₄(H₂O)₂]²⁺';
        equation = this.equations.dissolve;
      } else if (t > 0.08) {
        stageLabel = '初滴氨水：赤道面配体开始交换';
        formula = replaced ? `[Cu(NH₃)${toSub(replaced)}(H₂O)${toSub(6 - replaced)}]²⁺` : this.field.aqua.name;
        equation = this.equations.precip;
      }

      const absorbShort = absorbNm >= 780 ? '近红外' : (absorbNm >= 620 ? '红光' : '橙光');
      const transmitShort = t < 0.35 ? '天蓝色' : (t < 0.72 ? '钴蓝色' : '深钴蓝');

      return {
        ligandT: t,
        replaced,
        inPrecipZone,
        precipAlpha,
        delta0Cm,
        delta0Kj,
        absorbNm,
        haloHex,
        haloCss: hexToCss(haloHex),
        absorbCss: hexToCss(absorbHex),
        transmitCss: hexToCss(transmitHex),
        absorbShort,
        transmitShort,
        stageLabel,
        formula,
        equation
      };
    }
  };

  function toSub(n) {
    const map = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    return String(n).split('').map((ch) => map[Number(ch)] || ch).join('');
  }

  ChemLab.TransitionData = {
    ELEMENT_STYLE,
    IRON,
    COPPER,
    clamp01,
    lerp,
    lerpHex,
    hexToCss
  };
})(window);
